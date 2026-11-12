<script setup lang="ts">

withDefaults(defineProps<{ as?: string }>(), { as: 'div' })
</script>

<template>
  <component :is="as" class="container-site">
    <slot />
  </component>
</template>
