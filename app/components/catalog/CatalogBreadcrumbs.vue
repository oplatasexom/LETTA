<script setup lang="ts">
export interface Crumb {
  name: string
  to?: string
}

const props = defineProps<{ items: Crumb[] }>()

useSchemaOrg([
  defineBreadcrumb({
    itemListElement: props.items.map(item => ({
      name: item.name,
      ...(item.to ? { item: item.to } : {}),
    })),
  }),
])
</script>

<template>
  <nav aria-label="Хлебные крошки" class="py-4">
    <TheContainer>
      <ol class="flex flex-wrap items-center text-[12px] leading-4 text-ink-muted">
        <li v-for="(item, index) in items" :key="item.name" class="flex items-center">
          <span v-if="index > 0" class="px-1.5" aria-hidden="true">
            <span class="block h-px w-2.5 bg-divider" />
          </span>

          <NuxtLink
            v-if="item.to"
            :to="item.to"
            class="-my-2 inline-block py-2 transition-colors hover:text-brand"
          >
            {{ item.name }}
          </NuxtLink>
          <span v-else aria-current="page">{{ item.name }}</span>
        </li>
      </ol>
    </TheContainer>
  </nav>
</template>
