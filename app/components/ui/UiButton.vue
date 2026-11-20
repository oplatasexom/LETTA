<script setup lang="ts">
withDefaults(defineProps<{
  variant?: 'primary' | 'outline' | 'secondary'
  rounded?: 'xs' | 'sm'
  loading?: boolean
  disabled?: boolean
  type?: 'button' | 'submit'
  to?: string
  href?: string
  block?: boolean
}>(), {
  variant: 'primary',
  rounded: 'sm',
  loading: false,
  disabled: false,
  type: 'button',
  block: false,
})

const NuxtLink = resolveComponent('NuxtLink')
</script>

<template>
  <component
    :is="to ? NuxtLink : href ? 'a' : 'button'"
    :to="to"
    :href="href"
    :type="to || href ? undefined : type"
    :disabled="to || href ? undefined : disabled || loading"
    :aria-busy="loading || undefined"
    class="inline-flex h-[46px] items-center justify-center gap-2.5 text-[16px] leading-[22px] transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 md:h-[50px]"
    :class="[
      variant === 'primary'
        ? 'bg-brand font-semibold text-white hover:bg-brand-hover active:bg-brand-active'
        : variant === 'secondary'
          ? 'border border-brand bg-transparent font-semibold text-ink hover:bg-brand-soft'
          : 'border border-brand bg-transparent text-brand-ink hover:bg-brand-soft',
      rounded === 'xs' ? 'rounded-xs' : 'rounded-sm',
      block ? 'w-full' : '',
      variant === 'outline' ? 'px-[18px]' : 'px-[23px]',
    ]"
  >
    <UiSpinner v-if="loading" />
    <slot />
  </component>
</template>
