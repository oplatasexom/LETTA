import { appendFile, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { components } from '#shared/types/api'
import { leadRequestSchema } from '#shared/schemas/lead'

const ACCEPTED_LIMIT = 5
const REQUEST_LIMIT = 30
const RATE_WINDOW_MS = 60_000

const LOG_PATH = join(process.cwd(), 'server', 'mocks', 'leads.log.json')

function networkDelay() {
  return new Promise(resolve => setTimeout(resolve, 400 + Math.random() * 400))
}

async function logLead(entry: unknown) {
  try {
    await mkdir(dirname(LOG_PATH), { recursive: true })
    await appendFile(LOG_PATH, `${JSON.stringify(entry)}\n`, 'utf8')
  } catch {
    // Лог не критичен, поэтому ошибки игнорируем
  }
}

export default defineEventHandler(async (event): Promise<components['schemas']['LeadAccepted'] | components['schemas']['ValidationError'] | components['schemas']['ApiError']> => {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'

  const tooManyRequests = (retryAfter: number) => {
    setResponseStatus(event, 429)
    setResponseHeader(event, 'Retry-After', retryAfter)
    return {
      message: 'Слишком много заявок за короткое время. Попробуйте через минуту или позвоните нам.',
      code: 'rate_limited',
    }
  }

  const requestLimit = consumeRateLimit(`leads:req:${ip}`, REQUEST_LIMIT, RATE_WINDOW_MS)
  if (!requestLimit.ok) return tooManyRequests(requestLimit.retryAfter)

  const body = await readBody(event)
  const parsed = leadRequestSchema.safeParse(body)

  if (!parsed.success) {
    setResponseStatus(event, 422)
    return {
      message: 'Проверьте правильность заполнения формы.',
      code: 'validation_failed',
      errors: parsed.error.issues.map(issue => ({
        field: issue.path.join('.') || 'root',
        message: issue.message,
      })),
    }
  }

  const acceptedLimit = consumeRateLimit(`leads:ok:${ip}`, ACCEPTED_LIMIT, RATE_WINDOW_MS)
  if (!acceptedLimit.ok) return tooManyRequests(acceptedLimit.retryAfter)

  const lead = parsed.data
  const accepted: components['schemas']['LeadAccepted'] = {
    id: randomUUID(),
    status: 'accepted',
    createdAt: new Date().toISOString(),
  }

  if (lead.hp) {
    await networkDelay()
    setResponseStatus(event, 202)
    return accepted
  }

  await logLead({ ...accepted, ip, lead })
  await networkDelay()

  setResponseStatus(event, 202)
  return accepted
})
