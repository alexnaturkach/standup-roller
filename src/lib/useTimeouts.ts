import { onUnmounted } from 'vue'

/** setTimeout that is cancelled when the component unmounts (e.g. the user leaves a game mid-reveal). */
export const useTimeouts = () => {
  const pending = new Set<number>()
  onUnmounted(() => pending.forEach((id) => clearTimeout(id)))

  return (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      pending.delete(id)
      fn()
    }, ms)
    pending.add(id)
  }
}
