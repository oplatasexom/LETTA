<script setup lang="ts">

import type { components } from '#shared/types/api'

defineProps<{
  slides: components['schemas']['Slide'][]
}>()
</script>

<template>

  <section class="relative overflow-hidden pt-4 lg:pt-0" aria-label="О партнёрстве с LETTA">
    <img
      src="/images/decor/hero-circle.webp"
      alt=""
      aria-hidden="true"
      width="836"
      height="836"
      fetchpriority="low"
      decoding="async"
      class="pointer-events-none absolute top-[82px] left-[calc(50%-50px)] hidden size-[836px] max-w-none select-none lg:block"
    >

    <HeroSlider :slides="slides" class="relative z-10" />

    <TheContainer>
      <div class="relative z-20 mt-4 lg:-mt-16 lg:ml-[26px] lg:w-[757px]">
        <HeroLeadCard />
      </div>
    </TheContainer>
  </section>
</template>
