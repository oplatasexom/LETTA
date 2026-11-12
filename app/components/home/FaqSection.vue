<script setup lang="ts">

const { data } = await useApiData('/faq')

const items = computed(() => data.value?.items ?? [])
</script>

<template>
  <TheContainer v-if="items.length" as="section" aria-labelledby="faq-title">
    <div class="flex flex-col gap-8 lg:flex-row lg:gap-8">
      <div class="lg:w-[380px] lg:shrink-0">
        <h2
          id="faq-title"
          class="text-[28px] leading-[34px] font-semibold text-ink lg:text-[40px] lg:leading-[48px]"
        >
          Почему мебель стоит заказать в «LETTA»?
        </h2>
        <svg
          class="mt-8 hidden h-2 w-[70px] text-brand lg:block"
          viewBox="0 0 70 8"
          fill="none"
          aria-hidden="true"
        >
          <path d="M0 4h66m0 0-5-3.5M66 4l-5 3.5" stroke="currentColor" stroke-width="1.5" />
        </svg>
      </div>

      <FaqAccordion :items="items" />
    </div>
  </TheContainer>
</template>
