export type ModalName = 'dealer' | 'price-list'

export interface ModalPayload {
  productSlug?: string
  productName?: string
}

export function useModal() {
  const active = useState<ModalName | null>('modal:active', () => null)
  const payload = useState<ModalPayload>('modal:payload', () => ({}))

  function open(name: ModalName, context: ModalPayload = {}) {
    payload.value = context
    active.value = name
  }

  function close() {
    active.value = null
    payload.value = {}
  }

  function isOpen(name: ModalName) {
    return active.value === name
  }

  return { active, payload, open, close, isOpen }
}
