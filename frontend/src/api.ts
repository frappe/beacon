import type { MaybeRefOrGetter, Ref } from 'vue'
import { onUnmounted, ref, toValue, watch } from 'vue'

type Params = Record<string, string>

const query = (params: Params) => new URLSearchParams(params)

// Views that load the same method at the same time share one request.
const pending = new Map<string, Promise<unknown>>()

export const call = async <T>(method: string, params: Params = {}): Promise<T> => {
  if (import.meta.env.DEV) {
    const { demoCall, demoState } = await import('@/demo.ts')
    const demo = demoState()

    if (demo) return demoCall(method, demo, params) as T
  }

  const url = `/api/method/beacon.api.status.${method}?${query(params)}`

  if (!pending.has(url)) pending.set(url, fetchMessage(url).finally(() => pending.delete(url)))

  return pending.get(url) as Promise<T>
}

const fetchMessage = async (url: string) => {
  const response = await fetch(url)

  if (!response.ok)
    throw new Error(response.status === 404 ? 'Not found' : 'Service temporarily unavailable')

  return (await response.json()).message
}

export const post = async <T>(method: string, params: Params): Promise<T> => {
  const response = await fetch(`/api/method/beacon.api.status.${method}`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'X-Frappe-CSRF-Token': window.frappe?.csrf_token ?? '',
    },
    body: query(params),
  })

  if (response.status === 429) throw new Error('Too many requests. Try again later.')
  if (!response.ok)
    throw new Error(
      response.status === 404 ? 'Not found' : 'Something went wrong. Try again later.',
    )

  return (await response.json()).message
}

export const feedUrl = (params: Params) =>
  `/api/method/beacon.api.status.get_incident_feed?${query(params)}`

const localTime = (value: string, options: Intl.DateTimeFormatOptions) => {
  const date = new Date(/[Zz]$|[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`)

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    ...options,
  }).format(date)
}

export const formatTime = (value: string | null | undefined) =>
  value ? localTime(value, { year: 'numeric', timeZoneName: 'short' }) : 'Not available'

export const formatShortTime = (value: string | null | undefined) =>
  value ? localTime(value, {}) : 'Not available'

export const useCall = <T>(
  method: MaybeRefOrGetter<string>,
  params: () => Params = () => ({}),
  refreshSeconds = 0,
) => {
  const data = ref(null) as Ref<T | null>
  const error = ref('')
  let request = 0

  const load = async (reset = false) => {
    const current = ++request

    if (reset) {
      data.value = null
      error.value = ''
    }

    try {
      const result = await call<T>(toValue(method), params())

      if (current !== request) return

      data.value = result
      error.value = ''
    } catch (failure) {
      if (current === request) error.value = (failure as Error).message
    }
  }

  watch(
    () => JSON.stringify([toValue(method), params()]),
    () => load(true),
    { immediate: true },
  )

  const timer = refreshSeconds ? setInterval(() => load(), refreshSeconds * 1000) : undefined

  onUnmounted(() => {
    request++
    clearInterval(timer)
  })

  return { data, error, load }
}
