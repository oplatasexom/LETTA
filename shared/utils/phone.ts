export const PHONE_E164_PATTERN = /^\+7\d{10}$/

export const PHONE_MASK_OPTIONS = {
  mask: '+7 (###) ###-##-##',
  preProcess: (value: string) => value.replace(/^[78]\s*/, ''),
}

function digitsOf(input: string): string {
  return input.replace(/\D/g, '')
}

export function normalizePhone(input: string): string | null {
  let d = digitsOf(input)

  if (d.length === 10) {
    d = `7${d}` // ввели без кода страны
  } else if (d.length === 11 && d.startsWith('8')) {
    d = `7${d.slice(1)}` // привычная «восьмёрка»
  }

  if (d.length !== 11 || !d.startsWith('7')) return null

  return `+${d}`
}

export function isValidPhone(input: string): boolean {
  return normalizePhone(input) !== null
}

export function formatPhone(e164: string): string {
  const d = digitsOf(e164)
  if (d.length !== 11) return e164

  return `+7 ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9, 11)}`
}
