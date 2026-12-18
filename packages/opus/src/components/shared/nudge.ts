import { nextTick, ref } from 'vue'

/**
 * A short sideways nudge for an input that refused what was typed or pasted, without any text. Spread `attributes`
 * onto the element that should move and call `nudge()` when the input is refused; the shared `data-opus-nudge` rule in
 * interaction.css plays the motion (a border flash alone with reduced motion) and the element is released when it ends.
 */
export function useNudge() {
  const active = ref(false)
  function nudge() {
    // Leaving the attribute off for a tick restarts the animation when it is refused again while still playing.
    active.value = false
    void nextTick(() => { active.value = true })
  }
  function release(event: Event) {
    if (event.target === event.currentTarget) active.value = false
  }
  return {
    nudge,
    /** Bind these to the element that moves. */
    attributes: () => ({ 'data-opus-nudge': active.value ? '' : undefined, onAnimationend: release }),
  }
}
