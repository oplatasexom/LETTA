import { useFocusTrap } from '@vueuse/integrations/useFocusTrap'
import { useScrollLock } from '@vueuse/core'

/** Ловушка фокуса и блокировка прокрутки, пока панель окна находится в DOM. */
export function useDialogFocus(panel: Ref<HTMLElement | null>) {
  const { activate, deactivate } = useFocusTrap(panel, {
    immediate: false,
    escapeDeactivates: false,
    allowOutsideClick: true,
    returnFocusOnDeactivate: true,
  })

  const scrollLocked = import.meta.client ? useScrollLock(document.body) : ref(false)

  // следим за элементом, а не за флагом open: лениво загруженное окно монтируется
  // уже открытым, и включать ловушку можно только после появления панели
  watch(panel, async (element) => {
    scrollLocked.value = Boolean(element)
    if (element) {
      await nextTick()
      activate()
    } else {
      deactivate()
    }
  }, { flush: 'post' })

  onBeforeUnmount(() => {
    deactivate()
    scrollLocked.value = false
  })
}
