<script setup lang="ts">
import type { components } from '#shared/types/api'

const props = defineProps<{
  images: components['schemas']['Image'][]
  name: string
}>()

const index = ref(0)
const { open: lightboxOpen, mounted: lightboxMounted } = useLazyDialog()

const total = computed(() => props.images.length)
const current = computed(() => props.images[index.value])
const hasMany = computed(() => total.value > 1)

function step(delta: number) {
  if (!total.value) return
  index.value = (index.value + delta + total.value) % total.value
}

const arrowClass = 'pointer-events-auto absolute top-1/2 grid -translate-y-1/2 place-items-center '
  + 'rounded-full bg-white/40 text-ink backdrop-blur-[17px] transition-colors hover:bg-white/70 '
  + 'size-8 lg:size-13 after:absolute after:-inset-1.5'
</script>

<template>
  <div v-if="current" class="flex flex-col gap-3">
    <div class="relative">
      <button
        type="button"
        class="block w-full cursor-zoom-in overflow-hidden rounded-sm bg-surface-muted"
        :aria-label="`Открыть фотографию ${index + 1} из ${total} во весь экран`"
        @click="lightboxOpen = true"
      >
        <NuxtImg
          :key="current.src"
          :src="current.src"
          :alt="current.alt || name"
          :width="792"
          :height="792"
          sizes="343px lg:792px"
          loading="eager"
          fetchpriority="high"
          class="aspect-square w-full object-cover"
        />
      </button>

      <div v-if="hasMany" class="pointer-events-none absolute inset-0">
        <button
          type="button"
          :class="[arrowClass, 'left-3 lg:left-6']"
          aria-label="Предыдущая фотография"
          @click="step(-1)"
        >
          <IconChevronLeft class="h-[13px] w-2" />
        </button>
        <button
          type="button"
          :class="[arrowClass, 'right-3 lg:right-6']"
          aria-label="Следующая фотография"
          @click="step(1)"
        >
          <IconChevronRight class="h-[13px] w-2" />
        </button>
      </div>
    </div>

    <ul v-if="hasMany" class="-m-1 flex gap-2.5 overflow-x-auto p-1 lg:gap-3">
      <li v-for="(photo, photoIndex) in images" :key="photo.src + photoIndex" class="shrink-0">
        <button
          type="button"
          class="block overflow-hidden rounded-sm ring-brand transition"
          :class="photoIndex === index ? 'ring-2' : 'opacity-70 hover:opacity-100'"
          :aria-label="`Показать фотографию ${photoIndex + 1}`"
          :aria-current="photoIndex === index ? 'true' : undefined"
          @click="index = photoIndex"
        >
          <NuxtImg
            :src="photo.src"
            alt=""
            aria-hidden="true"
            :width="103"
            :height="100"
            loading="lazy"
            class="h-[49px] w-[49px] object-cover lg:h-[100px] lg:w-[103px]"
          />
        </button>
      </li>
    </ul>

    <LazyUiLightbox
      v-if="lightboxMounted"
      v-model:index="index"
      :images="images"
      :open="lightboxOpen"
      @close="lightboxOpen = false"
    />
  </div>
</template>
