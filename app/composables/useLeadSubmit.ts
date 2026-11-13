import type { LeadSource, LeadType } from '#shared/schemas/lead'
import { buildLeadRequest, leadFormSchema } from '#shared/schemas/lead'

export type LeadStatus = 'idle' | 'submitting' | 'success' | 'error'

const UTM_KEYS = {
  utm_source: 'utmSource',
  utm_medium: 'utmMedium',
  utm_campaign: 'utmCampaign',
  utm_content: 'utmContent',
  utm_term: 'utmTerm',
} as const

export function useLeadSubmit(type: LeadType, options: { productSlug?: string } = {}) {
  const route = useRoute()

  const values = reactive({ name: '', phone: '', email: '', comment: '', consent: false })
  const honeypot = ref('')

  const fieldErrors = ref<Record<string, string>>({})
  const formError = ref('')
  const status = ref<LeadStatus>('idle')

  watch(() => values.consent, (checked) => {
    if (checked) delete fieldErrors.value.consent
  })

  function collectSource(): LeadSource {
    const source: LeadSource = { page: route.fullPath }

    for (const [query, field] of Object.entries(UTM_KEYS)) {
      const value = route.query[query]
      if (typeof value === 'string' && value) source[field] = value
    }

    if (import.meta.client && document.referrer) source.referrer = document.referrer

    return source
  }

  function reset() {
    values.name = ''
    values.phone = ''
    values.email = ''
    values.comment = ''
    values.consent = false
    honeypot.value = ''
    fieldErrors.value = {}
    formError.value = ''
    status.value = 'idle'
  }

  async function submit() {
    if (status.value === 'submitting') return

    fieldErrors.value = {}
    formError.value = ''

    const parsed = leadFormSchema.safeParse({
      name: values.name,
      phone: values.phone,
      email: values.email,
      comment: values.comment,
      consent: values.consent,
    })

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0] ?? 'form')
        if (!(field in fieldErrors.value)) fieldErrors.value[field] = issue.message
      }
      status.value = 'error'
      return
    }

    status.value = 'submitting'

    try {
      await apiPost('/leads', buildLeadRequest(parsed.data, {
        type,
        source: collectSource(),
        productSlug: options.productSlug,
        hp: honeypot.value,
      }))

      status.value = 'success'
      if (import.meta.client) {
        document.dispatchEvent(new CustomEvent('letta:lead-submitted', { detail: { type } }))
      }
    } catch (error) {
      const normalized = normalizeApiError(error)
      fieldErrors.value = normalized.fieldErrors
      formError.value = normalized.message
      status.value = 'error'
    }
  }

  return { values, honeypot, fieldErrors, formError, status, submit, reset }
}
