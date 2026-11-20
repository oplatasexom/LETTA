<script setup lang="ts">
const modal = useModal()
const modalUsed = ref(false)

watch(modal.active, (name) => {
  if (name) modalUsed.value = true
})

// код модалки подтягивается в простое, чтобы первый клик по кнопке не ждал сеть
onNuxtReady(() => import('~/components/forms/LeadModal.vue'))
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <a
      href="#main"
      class="fixed top-2 left-2 z-[60] -translate-y-[200%] rounded-sm bg-white px-4 py-3 text-[16px] leading-[22px] font-semibold text-ink shadow-card focus:translate-y-0"
    >
      Перейти к содержимому
    </a>

    <AppHeader />

    <main id="main" tabindex="-1" class="flex-1 focus:outline-none">
      <slot />
    </main>

    <AppFooter />
    <LazyLeadModal v-if="modalUsed" />
  </div>
</template>
