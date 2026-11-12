<script setup lang="ts">

import { useFocusTrap } from '@vueuse/integrations/useFocusTrap'
import { useScrollLock } from '@vueuse/core'
import { useId } from 'vue'

const props = withDefaults(defineProps<{
  open: boolean
  maxWidth?: number
}>(), {
  maxWidth: 500,
})

const emit = defineEmits<{ close: [] }>()

const panel = ref<HTMLElement | null>(null)
const uid = useId()
const titleId = `modal-title-${uid}`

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

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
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
        class="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-ink/50 p-4"
        @click.self="emit('close')"
        @keydown="onKeydown"
      >
        <div
          ref="panel"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          class="my-auto w-full overflow-hidden rounded-lg bg-white shadow-card"
          :style="{ maxWidth: `${maxWidth}px` }"
        >
        
          <div class="flex h-11 items-center justify-end px-4">
            <button
              type="button"
              class="-mr-1 grid size-8 place-items-center rounded-sm text-line transition-colors hover:text-ink"
              aria-label="Закрыть"
              @click="emit('close')"
            >
              <IconClose class="size-5" />
            </button>
          </div>

          <div class="px-6 pb-8 sm:px-[50px] sm:pb-[62px]">
            <slot :title-id="titleId" />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
