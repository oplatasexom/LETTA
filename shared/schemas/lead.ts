import * as z from 'zod/mini'
import type { components } from '#shared/types/api'
import { PHONE_E164_PATTERN, isValidPhone, normalizePhone } from '#shared/utils/phone'

export const leadTypeSchema = z.enum(['dealer', 'price_list', 'callback'])

const optionalText = z.optional(z.string())

export const leadSourceSchema = z.object({
  page: optionalText,
  referrer: optionalText,
  utmSource: optionalText,
  utmMedium: optionalText,
  utmCampaign: optionalText,
  utmContent: optionalText,
  utmTerm: optionalText,
})

const nameSchema = z.string().check(
  z.trim(),
  z.minLength(2, { error: 'Введите имя — минимум 2 символа' }),
  z.maxLength(80, { error: 'Слишком длинное имя' }),
)

const emailSchema = z.email({ error: 'Некорректный e-mail' })
const commentSchema = z.string().check(z.maxLength(1000, { error: 'Комментарий слишком длинный' }))
const consentSchema = z.literal(true, { error: 'Отметьте согласие на обработку персональных данных' })

export const leadRequestSchema = z.object({
  type: leadTypeSchema,
  name: nameSchema,
  phone: z.string().check(z.regex(PHONE_E164_PATTERN, { error: 'Некорректный номер телефона' })),
  email: z.optional(emailSchema),
  city: z.optional(z.string().check(z.maxLength(120))),
  productSlug: optionalText,
  comment: z.optional(commentSchema),
  consent: consentSchema,
  source: z.optional(leadSourceSchema),
  // honeypot: без ограничений, иначе 422 выдаст боту, что ловушка сработала
  hp: optionalText,
})

const blankToUndefined = z.transform((value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value,
)

const optionalField = <T extends z.ZodMiniType>(schema: T) => z.pipe(blankToUndefined, z.optional(schema))

export const leadFormSchema = z.object({
  name: nameSchema,
  phone: z.string().check(z.refine(isValidPhone, { error: 'Введите номер телефона полностью' })),
  email: optionalField(emailSchema),
  comment: optionalField(commentSchema),
  consent: consentSchema,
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
    consent: values.consent,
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
