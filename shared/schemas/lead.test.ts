import { describe, expect, it } from 'vitest'
import { buildLeadRequest, leadFormSchema, leadRequestSchema } from './lead'

const validForm = { name: ' Анна ', phone: '+7 (953) 577-03-04', email: '', comment: '', consent: true }

function messages(result: { success: boolean, error?: { issues: { path: PropertyKey[], message: string }[] } }) {
  return Object.fromEntries((result.error?.issues ?? []).map(issue => [String(issue.path[0]), issue.message]))
}

describe('leadFormSchema', () => {
  it('принимает заполненную форму и обрезает пробелы в имени', () => {
    const result = leadFormSchema.safeParse(validForm)
    expect(result.success).toBe(true)
    expect(result.data?.name).toBe('Анна')
  })

  it('пустые необязательные поля превращает в undefined, а не в ошибку', () => {
    const result = leadFormSchema.safeParse(validForm)
    expect(result.data?.email).toBeUndefined()
    expect(result.data?.comment).toBeUndefined()
  })

  it('отдаёт русские сообщения по каждому полю', () => {
    const result = leadFormSchema.safeParse({ name: 'А', phone: '+7 (953)', email: 'нет', comment: '', consent: true })
    expect(messages(result)).toEqual({
      name: 'Введите имя — минимум 2 символа',
      phone: 'Введите номер телефона полностью',
      email: 'Некорректный e-mail',
    })
  })

  it('не пропускает форму без согласия', () => {
    const result = leadFormSchema.safeParse({ ...validForm, consent: false })
    expect(messages(result)).toEqual({ consent: 'Нужно согласие на обработку персональных данных' })
  })
})

describe('leadRequestSchema', () => {
  it('принимает запрос, собранный из формы', () => {
    const form = leadFormSchema.parse({ ...validForm, email: 'anna@example.com' })
    const request = buildLeadRequest(form, { type: 'dealer', source: { page: '/' }, hp: '' })

    expect(request).toEqual({
      type: 'dealer',
      name: 'Анна',
      phone: '+79535770304',
      consent: true,
      email: 'anna@example.com',
      source: { page: '/' },
    })
    expect(leadRequestSchema.safeParse(request).success).toBe(true)
  })

  it('отклоняет телефон не в формате E.164 и неизвестный тип заявки', () => {
    const result = leadRequestSchema.safeParse({ type: 'spam', name: 'Анна', phone: '8 953 577 03 04', consent: true })
    expect(Object.keys(messages(result)).sort()).toEqual(['phone', 'type'])
  })

  it('заполненный honeypot не считается ошибкой валидации', () => {
    const result = leadRequestSchema.safeParse({ type: 'callback', name: 'Анна', phone: '+79535770304', consent: true, hp: 'bot' })
    expect(result.success).toBe(true)
  })
})
