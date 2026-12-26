/**
 * The password-recovery event fires while the client starts up, possibly before any screen is listening.
 * This tiny store records it at module load so the app can still show the "set a new password" screen.
 */
let recovery = false
const listeners = new Set<() => void>()
export const isRecovery = () => recovery
export const markRecovery = () => {
  recovery = true
  listeners.forEach((l) => l())
}
export const clearRecovery = () => {
  recovery = false
  listeners.forEach((l) => l())
}
export const onRecoveryChange = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
