import { z } from 'zod'

export const GoldenGoldItemSchema = z.object({
  file: z.string().min(1),
  page: z.number().int().positive().optional()
})

export const GoldenItemSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['factual', 'reasoning', 'multihop']),
  question: z.string().min(1),
  ground_truth: z.string().min(1),
  gold: z.array(GoldenGoldItemSchema).min(1)
})

export const GoldenSetSchema = z.array(GoldenItemSchema)

export type GoldenGoldItem = z.infer<typeof GoldenGoldItemSchema>
export type GoldenItem = z.infer<typeof GoldenItemSchema>
export type GoldenSet = z.infer<typeof GoldenSetSchema>

export function validateGoldenSet(data: unknown): GoldenSet {
  return GoldenSetSchema.parse(data)
}
