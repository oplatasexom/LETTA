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
    <AppHeader />

    <main class="flex-1">
      <slot />
    </main>

    <AppFooter />
    <LazyLeadModal v-if="modalUsed" />
  </div>
</template>
