// Отдельно от /healthz: каталог остается доступным при сбое доставки.
export default defineEventHandler((event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  setResponseHeader(event, 'x-robots-tag', 'noindex')
  if (useLeadService().ready()) return 'ok'
  setResponseStatus(event, 503)
  return 'unavailable'
})
