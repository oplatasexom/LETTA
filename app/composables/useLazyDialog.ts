/** `mounted` становится true при первом открытии */
export function useLazyDialog() {
  const open = ref(false)
  const mounted = ref(false)

  watch(open, (value) => {
    if (value) mounted.value = true
  })

  return { open, mounted }
}
