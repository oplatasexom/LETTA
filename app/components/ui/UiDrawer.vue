<script setup lang="ts">

import { useFocusTrap } from '@vueuse/integrations/useFocusTrap'
import { useScrollLock } from '@vueuse/core'
import { useId } from 'vue'

const props = defineProps<{
  open: boolean
  title: string
}>()

const emit = defineEmits<{ close: [] }>()

const panel = ref<HTMLElement | null>(null)
const uid = useId()
const titleId = `drawer-title-${uid}`

const { activate, deactivate } = useFocusTrap(panel, {
  immediate: false,
  escapeDeactivates: false, // Esc обрабатываем сами, чтобы ещё и закрыть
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

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
}
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-200 ease-out motion-reduce:transition-none"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-150 ease-in motion-reduce:transition-none"
      leave-to-class="opacity-0"
    >
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex items-end bg-ink/50"
        @click.self="emit('close')"
        @keydown="onKeydown"
      >
        <Transition
          appear
          enter-active-class="transition-transform duration-250 ease-out-soft motion-reduce:transition-none"
          enter-from-class="translate-y-full"
          leave-active-class="transition-transform duration-200 ease-in motion-reduce:transition-none"
          leave-to-class="translate-y-full"
        >
          <div
            ref="panel"
            role="dialog"
            aria-modal="true"
            :aria-labelledby="titleId"
            class="flex max-h-[85dvh] w-full flex-col rounded-t-lg bg-white"
          >
            <div class="flex shrink-0 items-center justify-between gap-4 border-b border-surface-muted px-4 py-4">
              <h2 :id="titleId" class="text-[20px] leading-[26px] font-semibold text-ink">
                {{ title }}
              </h2>
              <button
                type="button"
                class="-mr-2 grid size-10 shrink-0 place-items-center rounded-sm text-ink-muted transition-colors hover:text-ink"
                aria-label="Закрыть"
                @click="emit('close')"
              >
                <IconClose class="size-5" />
              </button>
            </div>

            <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5">
              <slot />
            </div>

            <div v-if="$slots.footer" class="shrink-0 border-t border-surface-muted px-4 py-4">
              <slot name="footer" />
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
