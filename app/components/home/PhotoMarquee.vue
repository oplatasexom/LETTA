<script setup lang="ts">

import type { components } from '#shared/types/api'

const props = defineProps<{
  items: components['schemas']['ShowcaseItem'][]
}>()

const catalog = useCatalogLink()

function isWide(index: number) {
  return index % 5 === 2
}

const duration = computed(() => `${Math.max(24, props.items.length * 6)}s`)

const track = computed(() => {
  const copy = props.items.map((item, index) => ({ item, wide: isWide(index) }))
  return [
    ...copy.map(entry => ({ ...entry, clone: false })),
    ...copy.map(entry => ({ ...entry, clone: true })),
  ]
})

const NuxtLink = resolveComponent('NuxtLink')
</script>

<template>
  <section aria-label="Интерьеры с мебелью LETTA" class="group overflow-hidden">
    <ul
      class="flex w-max animate-marquee group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused] motion-reduce:w-full motion-reduce:animate-none motion-reduce:snap-x motion-reduce:overflow-x-auto"
      :style="{ '--marquee-duration': duration }"
    >
      <li
        v-for="{ item, wide, clone } in track"
        :key="`${item.id}-${clone ? 'clone' : 'origin'}`"
        class="mr-[14px] shrink-0 snap-start lg:mr-[30px]"
        :aria-hidden="clone ? 'true' : undefined"
      >
        <component
          :is="catalog.productEnabled.value && !clone ? NuxtLink : 'div'"
          :to="clone ? undefined : catalog.toProduct(item.slug)"
          class="block"
        >
          <NuxtImg
            :src="item.image.src"
            :alt="clone ? '' : item.image.alt"
            :aria-hidden="clone ? 'true' : undefined"
            :width="wide ? 480 : 330"
            :height="369"
            sizes="200px lg:480px"
            loading="lazy"
            class="h-[177px] rounded-sm object-cover lg:h-[369px]"
            :class="wide ? 'w-[230px] lg:w-[480px]' : 'w-[158px] lg:w-[330px]'"
          />
        </component>
      </li>
    </ul>
  </section>
</template>
