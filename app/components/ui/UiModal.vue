<script setup lang="ts">
withDefaults(defineProps<{
  open: boolean
  maxWidth?: number
}>(), {
  maxWidth: 500,
})

const emit = defineEmits<{ close: [] }>()

const panel = ref<HTMLElement | null>(null)
const titleId = `modal-title-${useId()}`

useDialogFocus(panel)

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
}
</script>

<template>
  <Teleport to="body">
    <Transition
      appear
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
              class="-mr-2.5 grid size-11 place-items-center rounded-sm text-control transition-colors hover:text-ink"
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
