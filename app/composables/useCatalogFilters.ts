import type { LocationQueryRaw } from 'vue-router'

export type CatalogSort = 'popular' | 'new' | 'price_asc' | 'price_desc'

export type FilterGroup = 'category' | 'collection' | 'color' | 'material'

export const CATALOG_SORTS: { value: CatalogSort, label: string }[] = [
  { value: 'popular', label: 'Популярные' },
  { value: 'new', label: 'Новинки' },
  { value: 'price_asc', label: 'Сначала дешёвые' },
  { value: 'price_desc', label: 'Сначала дорогие' },
]

export const PER_PAGE_OPTIONS = [12, 24, 48]

const DEFAULT_SORT: CatalogSort = 'popular'
const DEFAULT_PER_PAGE = 24

const GROUPS: FilterGroup[] = ['category', 'collection', 'color', 'material']

function toArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string' && item !== '')
  if (typeof value === 'string' && value !== '') return [value]
  return []
}

function toInt(value: unknown): number | undefined {
  const parsed = Number.parseInt(String(value ?? ''), 10)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

export interface CatalogState {
  category: string[]
  collection: string[]
  color: string[]
  material: string[]
  priceMin?: number
  priceMax?: number
  sort: CatalogSort
  perPage: number
  page: number
}

const OWNED = new Set<string>([
  'category', 'collection', 'color', 'material',
  'priceMin', 'priceMax', 'sort', 'perPage', 'page',
])

export function buildCatalogQuery(state: CatalogState, foreign: LocationQueryRaw = {}): LocationQueryRaw {
  const query: LocationQueryRaw = { ...foreign }

  for (const key of ['category', 'collection', 'color', 'material'] as const) {
    if (state[key].length) query[key] = state[key]
  }

  if (state.priceMin !== undefined) query.priceMin = String(state.priceMin)
  if (state.priceMax !== undefined) query.priceMax = String(state.priceMax)
  if (state.sort !== DEFAULT_SORT) query.sort = state.sort
  if (state.perPage !== DEFAULT_PER_PAGE) query.perPage = String(state.perPage)
  if (state.page > 1) query.page = String(state.page)

  return query
}

export function useCatalogFilters() {
  const route = useRoute()
  const router = useRouter()

  const category = computed(() => toArray(route.query.category))
  const collection = computed(() => toArray(route.query.collection))
  const color = computed(() => toArray(route.query.color))
  const material = computed(() => toArray(route.query.material))

  const priceMin = computed(() => toInt(route.query.priceMin))
  const priceMax = computed(() => toInt(route.query.priceMax))

  const sort = computed<CatalogSort>(() => {
    const value = route.query.sort
    return CATALOG_SORTS.some(item => item.value === value) ? value as CatalogSort : DEFAULT_SORT
  })

  const page = computed(() => Math.max(1, toInt(route.query.page) ?? 1))
  const perPage = computed(() => {
    const value = toInt(route.query.perPage)
    return value && PER_PAGE_OPTIONS.includes(value) ? value : DEFAULT_PER_PAGE
  })

  const groups = { category, collection, color, material }

  const activeCount = computed(() =>
    GROUPS.reduce((sum, group) => sum + groups[group].value.length, 0)
    + (priceMin.value !== undefined || priceMax.value !== undefined ? 1 : 0),
  )

  const hasActive = computed(() => activeCount.value > 0)

  const apiQuery = computed(() => ({
    ...(category.value.length ? { category: category.value } : {}),
    ...(collection.value.length ? { collection: collection.value } : {}),
    ...(color.value.length ? { color: color.value } : {}),
    ...(material.value.length ? { material: material.value } : {}),
    ...(priceMin.value !== undefined ? { priceMin: priceMin.value } : {}),
    ...(priceMax.value !== undefined ? { priceMax: priceMax.value } : {}),
    sort: sort.value,
    page: page.value,
    perPage: perPage.value,
  }))

  function snapshot(): CatalogState {
    return {
      category: category.value,
      collection: collection.value,
      color: color.value,
      material: material.value,
      priceMin: priceMin.value,
      priceMax: priceMax.value,
      sort: sort.value,
      perPage: perPage.value,
      page: page.value,
    }
  }

  function commit(patch: Partial<CatalogState>, { resetPage = true, replace = true } = {}) {
    const state: CatalogState = { ...snapshot(), ...patch }
    if (resetPage) state.page = 1

    const foreign = Object.fromEntries(
      Object.entries(route.query).filter(([key]) => !OWNED.has(key)),
    )

    const query = buildCatalogQuery(state, foreign)
    return replace ? router.replace({ query }) : router.push({ query })
  }

  function toggle(group: FilterGroup, value: string) {
    const current = groups[group].value
    const next = current.includes(value)
      ? current.filter(item => item !== value)
      : [...current, value]

    return commit({ [group]: next })
  }

  function isChecked(group: FilterGroup, value: string) {
    return groups[group].value.includes(value)
  }

  function setPrice(min?: number, max?: number) {
    return commit({ priceMin: min, priceMax: max })
  }

  function setSort(value: CatalogSort) {
    return commit({ sort: value })
  }

  function setPerPage(value: number) {
    return commit({ perPage: value })
  }

  function setPage(value: number) {
    return commit({ page: value }, { resetPage: false, replace: false })
  }

  function remove(group: FilterGroup | 'price', value?: string) {
    if (group === 'price') return setPrice(undefined, undefined)
    return toggle(group, value ?? '')
  }

  function reset() {
    return commit({
      category: [],
      collection: [],
      color: [],
      material: [],
      priceMin: undefined,
      priceMax: undefined,
    })
  }

  return {
    category,
    collection,
    color,
    material,
    priceMin,
    priceMax,
    sort,
    page,
    perPage,
    activeCount,
    hasActive,
    apiQuery,
    toggle,
    isChecked,
    setPrice,
    setSort,
    setPerPage,
    setPage,
    remove,
    reset,
  }
}
