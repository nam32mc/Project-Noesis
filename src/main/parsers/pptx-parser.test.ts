import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import JSZip from 'jszip'
import { parsePptx, parsePptxSlides } from './pptx-parser'

// 1 pixel PNG hợp pháp nhỏ nhất
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

function slideXml(title: string, body: string[], picRid?: string): string {
  const paragraphs = body.map((t) => `<a:p><a:r><a:t>${t}</a:t></a:r></a:p>`).join('')
  const picShape = picRid
    ? `<p:pic><p:nvPicPr><p:cNvPr id="9" name="Ảnh"/><p:cNvPicPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${picRid}"/></p:blipFill><p:spPr/></p:pic>`
    : ''
  return `<?xml version="1.0" encoding="UTF-8"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:cSpTree>
    <p:sp><p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr/>
      <p:txBody><a:bodyPr/><a:p><a:r><a:t>${title}</a:t></a:r></a:p></p:txBody>
    </p:sp>
    <p:sp><p:nvSpPr><p:cNvPr id="3" name="Content"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr/>
      <p:txBody><a:bodyPr/>${paragraphs}</p:txBody>
    </p:sp>
    <p:sp><p:nvSpPr><p:cNvPr id="4" name="Caption"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr/>
      <p:txBody><a:bodyPr/><a:p><a:r><a:t>B&#243;ng &#x1EA3;nh minh h&#x1ECD;a</a:t></a:r></a:p></p:txBody>
    </p:sp>
    ${picShape}
  </p:cSpTree>
</p:sld>`
}

async function buildFakePptx(path: string): Promise<void> {
  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>'
  )
  zip.file('ppt/slides/slide1.xml', slideXml('Đề &amp; mục', ['Dòng 1', 'Dòng 2']))
  // Đặt tên slide10 để kiểm tra thứ tự sắp xếp theo số (1 < 10) và re-index 1..2
  zip.file(
    'ppt/slides/slide10.xml',
    slideXml('Slide thứ hai', ['Nội dung 10a', 'Nội dung 10b'], 'rId7')
  )
  zip.file(
    'ppt/slides/_rels/slide1.xml.rels',
    '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>' +
      '<Relationship Id="rId7" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/>' +
      '</Relationships>'
  )
  // slide1 chỉ có blip ở slide thứ hai — gắn vào slide10 cho nó
  zip.file(
    'ppt/slides/_rels/slide10.xml.rels',
    '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId7" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/>' +
      '</Relationships>'
  )
  zip.file('ppt/media/image1.png', TINY_PNG_BASE64, { base64: true })
  const buf = await zip.generateAsync({ type: 'nodebuffer' })
  await writeFile(path, buf)
}

describe('pptx-parser', () => {
  let dir: string
  let pptxPath: string

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'noesis-pptx-'))
    pptxPath = join(dir, 'fake.pptx')
    await buildFakePptx(pptxPath)
  })

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it('sắp xếp slide theo số trong tên file và re-index từ 1', async () => {
    const slides = await parsePptxSlides(pptxPath)
    expect(slides.length).toBe(2)
    expect(slides[0].index).toBe(1)
    expect(slides[1].index).toBe(2)
    expect(slides[1].title).toBe('Slide thứ hai')
  })

  it('nhận tiêu đề từ placeholder title, tách đoạn thân, giải mã entity (kể cả hex)', async () => {
    const slides = await parsePptxSlides(pptxPath)
    expect(slides[0].title).toBe('Đề & mục')
    expect(slides[0].paragraphs).toEqual(['Dòng 1', 'Dòng 2', 'Bóng ảnh minh họa'])
  })

  it('trích xuất ảnh qua .rels với Target tương đối ../media', async () => {
    const slides = await parsePptxSlides(pptxPath)
    expect(slides[0].images ?? []).toHaveLength(0)
    expect(slides[1].images ?? []).toHaveLength(1)
    expect(slides[1].images?.[0].startsWith('data:image/png;base64,')).toBe(true)
  })

  it('parsePptx sinh block: heading cho tiêu đề, page = số slide', async () => {
    const result = await parsePptx(pptxPath)
    expect(result.kind).toBe('pptx')
    expect(result.pageCount).toBe(2)
    expect(result.blocks[0]).toMatchObject({ text: 'Đề & mục', page: 1, isHeading: true })
    expect(result.blocks.filter((b) => b.page === 2)).toHaveLength(4)
  })
})
