export function useCatalogSeo(title: () => string, description: () => string) {
  const filters = useCatalogFilters()
  const page = computed(() => filters.page.value)

  useSeoMeta({
    title: () => (page.value > 1 ? `${title()} — страница ${page.value}` : title()),
    description: () => (page.value > 1 ? `${description()} Страница ${page.value}.` : description()),
  })

  // выдачи с фильтрами - бесконечные сочетания одного списка, в индекс их не пускаем
  if (filters.hasActive.value) useRobotsRule('noindex, follow')
}
