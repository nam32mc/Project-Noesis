import { SNAPSHOT_MAX_SIDE } from '@shared/constants'

export interface SelRect {
  x: number
  y: number
  w: number
  h: number
} // pixel trong hệ toạ độ hiển thị của trang

export function cropCanvas(
  src: HTMLCanvasElement,
  sel: SelRect,
  displayW: number,
  displayH: number
): string {
  const sx = (sel.x / displayW) * src.width
  const sy = (sel.y / displayH) * src.height
  const sw = (sel.w / displayW) * src.width
  const sh = (sel.h / displayH) * src.height
  const k = Math.min(1, SNAPSHOT_MAX_SIDE / Math.max(sw, sh)) // giảm kích thước để gọn payload

  const out = document.createElement('canvas')
  out.width = Math.max(1, Math.round(sw * k))
  out.height = Math.max(1, Math.round(sh * k))
  const ctx = out.getContext('2d')
  if (!ctx) throw new Error('canvas 2d unavailable')

  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, out.width, out.height)
  ctx.drawImage(src, sx, sy, sw, sh, 0, 0, out.width, out.height)
  return out.toDataURL('image/png')
}

export function makeThumb(dataUrl: string, maxW = 240): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, maxW / img.width)
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k)
      c.height = Math.round(img.height * k)
      c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height)
      resolve(c.toDataURL('image/jpeg', 0.7))
    }
    img.onerror = () => reject(new Error('thumb failed'))
    img.src = dataUrl
  })
}
