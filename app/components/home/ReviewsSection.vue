<script setup lang="ts">
import type { components } from '#shared/types/api'

const { data } = await useApiData('/reviews')

const ratings = computed(() => data.value?.ratings ?? [])
const reviews = computed(() => data.value?.items ?? [])
const total = computed(() => data.value?.total ?? reviews.value.length)

const index = ref(0)
const current = computed(() => reviews.value[index.value])

function step(delta: number) {
  const count = reviews.value.length
  if (!count) return
  index.value = (index.value + delta + count) % count
}

const RATING_LOGOS: Partial<Record<
  components['schemas']['RatingSummary']['source'],
  { src: string, width: number, height: number }
>> = {
  yandex: { src: '/images/reviews/rating-yandex.webp', width: 65, height: 18 },
  wildberries: { src: '/images/reviews/rating-2.webp', width: 133, height: 20 },
  ozon: { src: '/images/reviews/rating-ozon.svg', width: 73, height: 16 },
}

const ratingBadges = computed(() => ratings.value.map(rating => ({
  ...rating,
  logo: RATING_LOGOS[rating.source],
})))

const photos = computed(() => current.value?.photos ?? [])
const productImage = computed(() => current.value?.product?.image)

const gallery = computed(() => [
  ...(productImage.value ? [productImage.value] : []),
  ...photos.value,
])

const thumbOffset = computed(() => (productImage.value ? 1 : 0))

const galleryIndex = ref(0)
const activeImage = computed(() => gallery.value[galleryIndex.value])

watch(index, () => {
  galleryIndex.value = 0
})

const { open: lightboxOpen, mounted: lightboxMounted } = useLazyDialog()
</script>

<template>
  <section v-if="current" class="bg-surface-muted py-10 lg:py-[102px]" aria-labelledby="reviews-title">
    <TheContainer>
      <div class="flex flex-col gap-6 lg:gap-8">
        <h2
          id="reviews-title"
          class="text-[28px] leading-[34px] font-semibold text-ink lg:text-[40px] lg:leading-[48px]"
        >
          Что говорят покупатели о LETTA
        </h2>

        <div class="flex flex-col gap-6">
          <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <ul class="flex flex-wrap items-center gap-3.5">
              <li
                v-for="rating in ratingBadges"
                :key="rating.source"
                class="flex h-[52px] items-center gap-4 rounded-lg bg-surface-card px-5"
              >
                <img
                  v-if="rating.logo"
                  :src="rating.logo.src"
                  :alt="rating.label"
                  :width="rating.logo.width"
                  :height="rating.logo.height"
                  class="w-auto shrink-0"
                  :style="{ height: `${rating.logo.height}px` }"
                  loading="lazy"
                >
                <span v-else class="text-[16px] leading-5 font-semibold text-ink">{{ rating.label }}</span>
                <span class="text-[18px] leading-5 font-semibold text-black">
                  {{ rating.score.toFixed(1) }}
                </span>
              </li>
            </ul>

            <div class="flex items-center justify-between gap-4 lg:justify-end">
              <p class="text-[16px] leading-5 text-black" aria-live="polite">
                Просмотрено {{ index + 1 }} / {{ total }}
              </p>
              <div class="flex gap-1.5">
                <button
                  type="button"
                  class="grid size-[50px] place-items-center rounded-sm border-2 border-surface-muted bg-white text-ink transition-colors hover:border-brand hover:text-brand"
                  aria-label="Предыдущий отзыв"
                  @click="step(-1)"
                >
                  <IconChevronLeft class="h-[13px] w-2" />
                </button>
                <button
                  type="button"
                  class="grid size-[50px] place-items-center rounded-sm border-2 border-surface-muted bg-white text-ink transition-colors hover:border-brand hover:text-brand"
                  aria-label="Следующий отзыв"
                  @click="step(1)"
                >
                  <IconChevronRight class="h-[13px] w-2" />
                </button>
              </div>
            </div>
          </div>

          <article class="rounded-lg bg-white p-6 lg:p-[52px]">
            <div class="flex flex-col gap-8 md:flex-row lg:gap-13">
              <!-- Клик по большому кадру открывает его во весь экран -->
              <button
                v-if="activeImage"
                type="button"
                class="w-full shrink-0 cursor-zoom-in self-start overflow-hidden rounded-lg md:size-[300px] lg:size-[400px] xl:size-[522px]"
                :aria-label="`Открыть фотографию ${galleryIndex + 1} из ${gallery.length} во весь экран`"
                @click="lightboxOpen = true"
              >
                <NuxtImg
                  :key="activeImage.src"
                  :src="activeImage.src"
                  :alt="activeImage.alt"
                  :width="522"
                  :height="523"
                  sizes="343px lg:522px"
                  loading="lazy"
                  class="aspect-square w-full object-cover lg:size-full"
                />
              </button>

              <div class="flex min-w-0 flex-1 flex-col gap-8">
                <div class="flex items-center gap-6">
                  <NuxtImg
                    v-if="current.avatar"
                    :src="current.avatar.src"
                    alt=""
                    aria-hidden="true"
                    :width="52"
                    :height="52"
                    loading="lazy"
                    class="size-13 shrink-0 rounded-full object-cover"
                  />
                  <div class="flex min-w-0 flex-col gap-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="text-[18px] leading-[22px] font-semibold text-ink-strong">
                        {{ current.author }}
                      </span>
                      <span class="flex items-center" role="img" :aria-label="`Оценка ${current.rating} из 5`">
                        <IconStar
                          v-for="n in 5"
                          :key="n"
                          class="size-[18px]"
                          :class="n <= current.rating ? 'text-star' : 'text-line'"
                        />
                      </span>
                    </div>
                    <time :datetime="current.publishedAt" class="text-[14px] leading-5 text-ink-strong">
                      {{ formatDateRu(current.publishedAt) }}
                    </time>
                  </div>
                </div>

                <p class="text-[16px] leading-6 text-ink-strong">
                  {{ current.text }}
                </p>

                <ul v-if="photos.length" class="flex flex-wrap gap-2">
                  <li v-for="(photo, photoIndex) in photos" :key="photo.src + photoIndex">
                    <button
                      type="button"
                      class="block cursor-pointer rounded-lg ring-brand transition hover:ring-2"
                      :class="galleryIndex === photoIndex + thumbOffset ? 'ring-2' : ''"
                      :aria-label="`Показать фотографию ${photoIndex + 1} из ${photos.length} в большом кадре`"
                      :aria-current="galleryIndex === photoIndex + thumbOffset ? 'true' : undefined"
                      @click="galleryIndex = photoIndex + thumbOffset"
                    >
                      <NuxtImg
                        :src="photo.src"
                        :alt="photo.alt"
                        :width="95"
                        :height="123"
                        loading="lazy"
                        class="h-[123px] w-[95px] rounded-lg object-cover"
                      />
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </article>
        </div>
      </div>
    </TheContainer>

    <LazyUiLightbox
      v-if="lightboxMounted"
      v-model:index="galleryIndex"
      :images="gallery"
      :open="lightboxOpen"
      @close="lightboxOpen = false"
    />
  </section>
</template>
