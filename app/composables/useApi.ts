import type { FetchError } from 'ofetch'
import type { components, paths } from '#shared/types/api'

type JsonBody<T> = T extends { content: { 'application/json': infer B } } ? B : never

/** Тело успешного ответа: 200 для чтения, 202 для принятых заявок. */
type SuccessBody<Op> = Op extends { responses: infer R }
  ? R extends { 200: infer S }
    ? JsonBody<S>
    : R extends { 202: infer S }
      ? JsonBody<S>
      : never
  : never

type QueryOf<Op> = Op extends { parameters: { query?: infer Q } } ? NonNullable<Q> : never
type PathParamsOf<Op> = Op extends { parameters: { path?: infer P } } ? NonNullable<P> : never
type RequestBodyOf<Op> = Op extends { requestBody: infer B } ? JsonBody<B> : never

type PathsWith<M extends string> = {
  [P in keyof paths]: paths[P] extends Record<M, infer Op>
    ? Op extends undefined ? never : P
    : never
}[keyof paths]

export type GetPath = PathsWith<'get'>
export type PostPath = PathsWith<'post'>

type GetOp<P extends GetPath> = paths[P] extends { get: infer Op } ? Op : never
type PostOp<P extends PostPath> = paths[P] extends { post: infer Op } ? Op : never

export type GetResult<P extends GetPath> = SuccessBody<GetOp<P>>
export type PostResult<P extends PostPath> = SuccessBody<PostOp<P>>
export type PostBody<P extends PostPath> = RequestBodyOf<PostOp<P>>

type RequestOptions<Op>
  = & ([QueryOf<Op>] extends [never] ? { query?: undefined } : { query?: QueryOf<Op> })
    & ([PathParamsOf<Op>] extends [never] ? { params?: undefined } : { params: PathParamsOf<Op> })

export type ApiError = components['schemas']['ApiError']
export type ValidationError = components['schemas']['ValidationError']

export interface NormalizedApiError {
  status: number
  message: string
  fieldErrors: Record<string, string>
  retryAfter?: number
}

function isFetchError(error: unknown): error is FetchError<unknown> {
  return typeof error === 'object' && error !== null && 'response' in error
}

export function normalizeApiError(error: unknown): NormalizedApiError {
  if (!isFetchError(error)) {
    return {
      status: 0,
      message: 'Не удалось связаться с сервером. Проверьте соединение и попробуйте ещё раз.',
      fieldErrors: {},
    }
  }

  const status = error.response?.status ?? 0
  const data = error.data as Partial<ValidationError> | undefined

  const fieldErrors: Record<string, string> = {}
  for (const item of data?.errors ?? []) {
    if (!(item.field in fieldErrors)) fieldErrors[item.field] = item.message
  }

  const fallback = status === 429
    ? 'Слишком много попыток. Подождите немного и отправьте ещё раз.'
    : 'Не удалось отправить. Попробуйте ещё раз или позвоните нам.'

  const retryAfterHeader = error.response?.headers?.get('retry-after')

  return {
    status,
    message: data?.message ?? fallback,
    fieldErrors,
    ...(retryAfterHeader ? { retryAfter: Number(retryAfterHeader) } : {}),
  }
}

function resolveUrl(path: string, params?: Record<string, unknown>): string {
  const base = useRuntimeConfig().public.apiBase
  const filled = params
    ? path.replace(/\{(\w+)\}/g, (_, key: string) => encodeURIComponent(String(params[key])))
    : path

  return `${base}${filled}`
}

export function apiGet<P extends GetPath>(
  path: P,
  options?: RequestOptions<GetOp<P>> & { retry?: number },
): Promise<GetResult<P>> {
  return $fetch<GetResult<P>>(resolveUrl(path, options?.params as Record<string, unknown>), {
    retry: options?.retry,
    query: options?.query as Record<string, unknown> | undefined,
  })
}

export function apiPost<P extends PostPath>(
  path: P,
  body: PostBody<P>,
  options?: RequestOptions<PostOp<P>>,
): Promise<PostResult<P>> {
  return $fetch<PostResult<P>>(resolveUrl(path, options?.params as Record<string, unknown>), {
    method: 'POST',
    body: body as Record<string, unknown>,
    query: options?.query as Record<string, unknown> | undefined,
  })
}

interface ApiDataOptions<Result, Data> {
  retry?: number
  key?: string
  lazy?: boolean
  server?: boolean
  /** Оставляет в payload только нужное. С `transform` обязателен свой `key`. */
  transform?: (result: Result) => Data
}

export function useApiData<P extends GetPath, Data = GetResult<P>>(
  path: P,
  options?: RequestOptions<GetOp<P>> & ApiDataOptions<GetResult<P>, Data>,
) {
  const key = options?.key
    ?? `api:${path}:${JSON.stringify(options?.params ?? {})}:${JSON.stringify(options?.query ?? {})}`

  return useAsyncData<GetResult<P>, unknown, Data>(
    key,
    () => apiGet(path, options),
    {
      lazy: options?.lazy,
      server: options?.server,
      transform: options?.transform,
    },
  )
}
