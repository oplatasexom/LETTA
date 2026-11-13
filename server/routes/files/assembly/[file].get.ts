const FILE_NAME = /^[0-9a-f]{64}\.pdf$/

export default defineEventHandler((event) => {
  const name = getRouterParam(event, 'file') ?? ''
  const serviceUrl = useRuntimeConfig(event).assemblyApiUrl

  if (!FILE_NAME.test(name) || !serviceUrl) {
    throw createError({ statusCode: 404, statusMessage: 'Файл не найден' })
  }

  return proxyRequest(event, `${serviceUrl}/files/assembly/${name}`)
})
