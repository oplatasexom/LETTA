export function useCatalogLink() {
  const features = computed(() => useRuntimeConfig().public.features)

  /** Разделы каталога */
  const enabled = computed(() => features.value.catalog)

  /** Карточки товаров */
  const productEnabled = computed(() => features.value.product)

  function to(path: string): string | undefined {
    return enabled.value ? path : undefined
  }

  /** Адрес карточки товара */
  function toProduct(slug: string): string | undefined {
    return productEnabled.value ? `/product/${slug}` : undefined
  }

  /** Адрес раздела каталога */
  function toCategory(slug: string): string | undefined {
    return to(`/catalog/${slug}`)
  }

  return { enabled, productEnabled, to, toProduct, toCategory }
}
