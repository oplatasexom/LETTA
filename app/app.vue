<script setup lang="ts">
const { data: settings } = await useApiData('/site-settings')

useSeoMeta({
  ogImage: '/og/default.jpg',
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageAlt: 'Интерьер с мебелью LETTA',
})

if (import.meta.server) {
  const site = settings.value

  // адрес без пути — главная страница площадки, а не профиль LETTA: в sameAs ему не место
  const profiles = [...(site?.socials ?? []), ...(site?.marketplaces ?? [])]
    .map(item => item.url)
    .filter(url => new URL(url).pathname.length > 1)

  useSchemaOrg([
    defineOrganization({
      name: 'LETTA',
      alternateName: 'ЛЕТТА',
      description: 'Группа компаний LETTA — производитель корпусной мебели: комоды, тумбы, столы, шкафы и стеллажи. '
        + 'Розничные продажи через маркетплейсы, оптовые — напрямую с производства.',
      logo: '/logo.svg',
      foundingDate: '2006',
      telephone: site?.phone.e164,
      email: site?.email,
      address: { addressCountry: 'RU', addressLocality: 'Нижний Новгород' },
      ...(profiles.length ? { sameAs: profiles } : {}),
    }),
  ])
}
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
