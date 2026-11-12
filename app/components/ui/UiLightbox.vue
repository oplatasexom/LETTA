<script setup lang="ts">

import { useFocusTrap } from '@vueuse/integrations/useFocusTrap'
import { useScrollLock } from '@vueuse/core'
import { useId } from 'vue'
import type { components } from '#shared/types/api'

const props = defineProps<{
  images: components['schemas']['Image'][]
  open: boolean
}>()

const emit = defineEmits<{ close: [] }>()

const index = defineModel<number>('index', { default: 0 })

const panel = ref<HTMLElement | null>(null)
const uid = useId()
const titleId = `lightbox-title-${uid}`

const { activate, deactivate } = useFocusTrap(panel, {
  immediate: false,
  escapeDeactivates: false, // Esc обрабатываем сами, чтобы еще и закрыть окно
  allowOutsideClick: true,
  returnFocusOnDeactivate: true,
})

const scrollLocked = import.meta.client ? useScrollLock(document.body) : ref(false)

watch(() => props.open, async (isOpen) => {
  scrollLocked.value = isOpen
  if (isOpen) {
    await nextTick()
    activate()
  } else {
    deactivate()
  }
})

onBeforeUnmount(() => {
  deactivate()
  scrollLocked.value = false
})

const total = computed(() => props.images.length)
const current = computed(() => props.images[index.value])

function step(delta: number) {
  if (!total.value) return
  index.value = (index.value + delta + total.value) % total.value
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
  else if (event.key === 'ArrowLeft') step(-1)
  else if (event.key === 'ArrowRight') step(1)
}

const SWIPE_THRESHOLD = 50
let startX = 0
let swiping = false

function onPointerDown(event: PointerEvent) {
  if (event.pointerType === 'mouse') return
  startX = event.clientX
  swiping = true
}

function onPointerUp(event: PointerEvent) {
  if (!swiping) return
  swiping = false
  const shift = event.clientX - startX
  if (Math.abs(shift) > SWIPE_THRESHOLD) step(shift < 0 ? 1 : -1)
}
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
      enter-from-class="opacity-0"
      leave-active-class="transition duration-150 ease-in motion-reduce:transition-none"
      leave-to-class="opacity-0"
    >
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex flex-col gap-4 overscroll-contain bg-ink/90 p-4 lg:gap-6 lg:p-6"
        @click.self="emit('close')"
        @keydown="onKeydown"
      >
        <div
          ref="panel"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          class="flex min-h-0 flex-1 flex-col gap-4 lg:gap-6"
          @click.self="emit('close')"
        >
          <div class="flex shrink-0 items-center justify-between gap-4">
            <p :id="titleId" class="text-[16px] leading-5 text-white" aria-live="polite">
              Фотография {{ index + 1 }} из {{ total }}
            </p>

            <button
              type="button"
              class="-mr-1 grid size-10 shrink-0 place-items-center rounded-sm text-white/70 transition-colors hover:text-white"
              aria-label="Закрыть"
              @click="emit('close')"
            >
              <IconClose class="size-6" />
            </button>
          </div>

          <div
            class="relative flex min-h-0 flex-1 items-center justify-center"
            @click.self="emit('close')"
            @pointerdown="onPointerDown"
            @pointerup="onPointerUp"
          >
            <NuxtImg
              v-if="current"
              :key="current.src"
              :src="current.src"
              :alt="current.alt"
              :width="current.width"
              :height="current.height"
              densities="1x"
              loading="eager"
              class="max-h-full w-auto rounded-lg object-contain"
              :style="{ maxWidth: `${current.width}px` }"
              draggable="false"
            />

            <template v-if="total > 1">
              <button
                type="button"
                class="absolute top-1/2 left-0 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/20 text-white backdrop-blur-[17px] transition-colors hover:bg-white/40 lg:size-12"
                aria-label="Предыдущая фотография"
                @click="step(-1)"
              >
                <IconChevronLeft class="h-[13px] w-2" />
              </button>

              <button
                type="button"
                class="absolute top-1/2 right-0 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/20 text-white backdrop-blur-[17px] transition-colors hover:bg-white/40 lg:size-12"
                aria-label="Следующая фотография"
                @click="step(1)"
              >
                <IconChevronRight class="h-[13px] w-2" />
              </button>
            </template>
          </div>

          <ul v-if="total > 1" class="flex shrink-0 justify-center gap-2 overflow-x-auto">
            <li v-for="(photo, photoIndex) in images" :key="photo.src + photoIndex">
              <button
                type="button"
                class="block rounded-sm transition-opacity"
                :class="photoIndex === index ? '' : 'opacity-50 hover:opacity-100'"
                :aria-label="`Показать фотографию ${photoIndex + 1}`"
                :aria-current="photoIndex === index ? 'true' : undefined"
                @click="index = photoIndex"
              >
                <NuxtImg
                  :src="photo.src"
                  alt=""
                  aria-hidden="true"
                  :width="60"
                  :height="78"
                  loading="lazy"
                  class="h-[78px] w-[60px] rounded-sm object-cover"
                  :class="photoIndex === index ? 'ring-2 ring-brand' : ''"
                />
              </button>
            </li>
          </ul>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
