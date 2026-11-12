import { z } from 'zod'
import type { components } from '#shared/types/api'
import { PHONE_E164_PATTERN, isValidPhone, normalizePhone } from '#shared/utils/phone'

export const leadTypeSchema = z.enum(['dealer', 'price_list', 'callback'])

export const leadSourceSchema = z.object({
  page: z.string().optional(),
  referrer: z.string().optional(),
  utmSource: z.string().optional(),
  utmMedium: z.string().optional(),
  utmCampaign: z.string().optional(),
  utmContent: z.string().optional(),
  utmTerm: z.string().optional(),
})

const nameSchema = z
  .string()
  .trim()
  .min(2, { error: 'Введите имя — минимум 2 символа' })
  .max(80, { error: 'Слишком длинное имя' })

export const leadRequestSchema = z.object({
  type: leadTypeSchema,
  name: nameSchema,
  phone: z.string().regex(PHONE_E164_PATTERN, { error: 'Некорректный номер телефона' }),
  email: z.email({ error: 'Некорректный e-mail' }).optional(),
  city: z.string().max(120).optional(),
  productSlug: z.string().optional(),
  comment: z.string().max(1000, { error: 'Комментарий слишком длинный' }).optional(),
  consent: z.literal(true, { error: 'Нужно согласие на обработку персональных данных' }),
  source: leadSourceSchema.optional(),
  hp: z.string().optional(),
})

const optional = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess(value => (typeof value === 'string' && value.trim() === '' ? undefined : value), schema)

export const leadFormSchema = z.object({
  name: nameSchema,
  phone: z.string().refine(isValidPhone, { error: 'Введите номер телефона полностью' }),
  email: optional(z.email({ error: 'Некорректный e-mail' }).optional()),
  comment: optional(z.string().max(1000, { error: 'Комментарий слишком длинный' }).optional()),
  consent: z.literal(true, { error: 'Нужно согласие на обработку персональных данных' }),
})

export type LeadType = z.infer<typeof leadTypeSchema>
export type LeadSource = z.infer<typeof leadSourceSchema>
export type LeadRequest = z.infer<typeof leadRequestSchema>
export type LeadFormValues = z.infer<typeof leadFormSchema>

export function buildLeadRequest(
  values: LeadFormValues,
  extra: { type: LeadType, source?: LeadSource, productSlug?: string, hp?: string },
): LeadRequest {
  return {
    type: extra.type,
    name: values.name.trim(),
    phone: normalizePhone(values.phone)!,
    consent: true,
    ...(values.email ? { email: values.email } : {}),
    ...(values.comment ? { comment: values.comment } : {}),
    ...(extra.productSlug ? { productSlug: extra.productSlug } : {}),
    ...(extra.source ? { source: extra.source } : {}),
    ...(extra.hp ? { hp: extra.hp } : {}),
  }
}

type Expect<T extends true> = T

export type LeadRequestMatchesSpec = Expect<
  LeadRequest extends components['schemas']['LeadRequest'] ? true : false
>
