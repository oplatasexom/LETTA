/** `mounted` становится true при первом открытии: до него код окна не загружается. */
export function useLazyDialog() {
  const open = ref(false)
  const mounted = ref(false)

  watch(open, (value) => {
    if (value) mounted.value = true
  })

  return { open, mounted }
}
