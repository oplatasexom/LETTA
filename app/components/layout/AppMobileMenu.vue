<script setup lang="ts">

import { useFocusTrap } from '@vueuse/integrations/useFocusTrap'
import { useScrollLock } from '@vueuse/core'
import type { components } from '#shared/types/api'

const props = defineProps<{
  open: boolean
  items: components['schemas']['NavItem'][]
  phone?: components['schemas']['Phone']
}>()

const emit = defineEmits<{ close: [], dealer: [] }>()

const panel = ref<HTMLElement | null>(null)
const { activate, deactivate } = useFocusTrap(panel, {
  immediate: false,
  escapeDeactivates: false,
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

const route = useRoute()
watch(() => route.fullPath, () => emit('close'))
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-200 motion-reduce:transition-none"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-150 motion-reduce:transition-none"
      leave-to-class="opacity-0"
    >
      <div
        v-if="open"
        class="fixed inset-0 z-50 bg-ink/50 lg:hidden"
        @click.self="emit('close')"
        @keydown.esc="emit('close')"
      >
        <div
          ref="panel"
          role="dialog"
          aria-modal="true"
          aria-label="Меню"
          class="flex h-full w-[85%] max-w-[340px] flex-col bg-white"
        >
          <div class="flex h-[76px] shrink-0 items-center justify-between border-b border-surface-muted px-4">
            <IconLogo class="h-10 w-[124px]" />
            <button
              type="button"
              class="grid size-10 place-items-center rounded-sm text-ink"
              aria-label="Закрыть меню"
              @click="emit('close')"
            >
              <IconClose class="size-5" />
            </button>
          </div>

          <nav class="flex-1 overflow-y-auto px-4 py-6" aria-label="Основная навигация">
            <ul class="flex flex-col gap-1">
              <li v-for="item in items" :key="item.href">
                <NuxtLink
                  :to="item.href"
                  class="block rounded-sm py-3 text-[14px] leading-6 font-semibold text-nav uppercase transition-colors hover:text-brand"
                >
                  {{ item.label }}
                </NuxtLink>
              </li>
            </ul>
          </nav>

          <div class="flex shrink-0 flex-col gap-4 border-t border-surface-muted px-4 py-6">
            <a
              v-if="phone"
              :href="`tel:${phone.e164}`"
              class="flex items-center gap-3 text-[18px] leading-[22px] font-semibold text-ink"
            >
              <span class="grid size-[38px] shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                <IconPhone class="size-5" />
              </span>
              {{ phone.formatted }}
            </a>
            <UiButton variant="outline" block @click="emit('dealer')">
              Стать дилером
            </UiButton>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
