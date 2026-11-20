<script setup lang="ts">
import emblaCarouselVue from 'embla-carousel-vue'
import Autoplay from 'embla-carousel-autoplay'
import { usePreferredReducedMotion } from '@vueuse/core'
import type { components } from '#shared/types/api'

const props = defineProps<{
  slides: components['schemas']['Slide'][]
}>()

const selected = defineModel<number>('selected', { default: 0 })

const reducedMotion = usePreferredReducedMotion()

const [emblaRef, emblaApi] = emblaCarouselVue(
  { loop: true, align: 'center', containScroll: false, duration: 30 },
  [Autoplay({ delay: 5000, stopOnInteraction: false, stopOnMouseEnter: true, stopOnFocusIn: true })],
)

watch(emblaApi, (api) => {
  if (!api) return

  const sync = () => {
    selected.value = api.selectedScrollSnap()
  }
  api.on('select', sync)
  api.on('reInit', sync)
  sync()

  if (reducedMotion.value === 'reduce') api.plugins().autoplay?.stop()
})

watch(reducedMotion, (value) => {
  const autoplay = emblaApi.value?.plugins().autoplay
  if (!autoplay) return
  if (value === 'reduce') autoplay.stop()
  else autoplay.play()
})

function scrollPrev() {
  emblaApi.value?.scrollPrev()
}
function scrollNext() {
  emblaApi.value?.scrollNext()
}
function scrollTo(index: number) {
  emblaApi.value?.scrollTo(index)
}

const total = computed(() => props.slides.length)
</script>

<template>
  <div
    class="relative"
    role="region"
    aria-roledescription="карусель"
    aria-label="Интерьеры с мебелью LETTA"
  >
    <div ref="emblaRef" class="overflow-hidden">
      <div class="flex touch-pan-y">
        <div
          v-for="(slide, index) in slides"
          :key="slide.id"
          class="mr-[14px] w-[min(1200px,calc(100%-2rem))] min-w-0 shrink-0 grow-0 origin-bottom transition-[scale] duration-500 ease-out-soft motion-reduce:transition-none md:w-[min(1200px,calc(100%-4rem))] lg:mr-[30px]"
          :class="index === selected ? 'scale-y-100' : 'lg:scale-y-[0.892]'"
          role="group"
          aria-roledescription="слайд"
          :aria-label="`${index + 1} из ${total}`"
        >
          <NuxtImg
            :src="slide.image.src"
            :alt="slide.image.alt"
            :width="1200"
            :height="758"
            sizes="343px sm:768px lg:1200px"
            :loading="index === 0 ? 'eager' : 'lazy'"
            :preload="index === 0"
            :fetchpriority="index === 0 ? 'high' : 'auto'"
            class="aspect-[343/240] w-full rounded-sm object-cover lg:aspect-[1200/758]"
          />
        </div>
      </div>
    </div>

    <div class="pointer-events-none absolute inset-0 flex justify-center">
      <div class="relative w-[min(1200px,calc(100%-2rem))] md:w-[min(1200px,calc(100%-4rem))]">
        <button
          type="button"
          class="pointer-events-auto absolute top-1/2 left-2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/40 text-ink backdrop-blur-[17px] transition-colors hover:bg-white/70 lg:left-4 after:absolute after:-inset-1.5"
          aria-label="Предыдущий слайд"
          @click="scrollPrev"
        >
          <IconChevronLeft class="h-[13px] w-2" />
        </button>

        <button
          type="button"
          class="pointer-events-auto absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/40 text-ink backdrop-blur-[17px] transition-colors hover:bg-white/70 lg:right-4 after:absolute after:-inset-1.5"
          aria-label="Следующий слайд"
          @click="scrollNext"
        >
          <IconChevronRight class="h-[13px] w-2" />
        </button>

        <div class="pointer-events-auto absolute right-6 bottom-6 hidden items-center gap-2 lg:flex">
          <button
            v-for="(slide, index) in slides"
            :key="slide.id"
            type="button"
            class="size-[9px] rounded-full transition-colors"
            :class="index === selected ? 'bg-brand' : 'bg-white/80 hover:bg-white'"
            :aria-label="`Перейти к слайду ${index + 1}`"
            :aria-current="index === selected ? 'true' : undefined"
            @click="scrollTo(index)"
          />
        </div>
      </div>
    </div>

    <p class="sr-only" aria-live="polite">
      Слайд {{ selected + 1 }} из {{ total }}
    </p>
  </div>
</template>
