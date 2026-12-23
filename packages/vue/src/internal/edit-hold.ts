/** Holds work that would replace a connection while someone edits its input, and runs it once the edit has settled. */
import { onBeforeUnmount, shallowRef, watch } from 'vue'

export interface EditHold {
  active(): boolean
  /** Runs the work now, or after the edit in progress. */
  request(): void
  set(active: boolean): void
  /** Ends the edit at once and forgets held work; true when there was some. */
  end(): boolean
}

export function useEditHold(work: () => void): EditHold {
  let active = false, waiting = false
  let timer: ReturnType<typeof setTimeout> | undefined
  // Running from a watcher keeps a failure in the error handling of the app.
  const settled = shallowRef(0)
  const end = (): boolean => {
    const held = waiting
    active = waiting = false
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    return held
  }
  watch(settled, () => { if (waiting && !active) { waiting = false; work() } })
  onBeforeUnmount(end)
  return {
    active: () => active,
    request: () => {
      if (active || waiting) waiting = true
      else work()
    },
    set: (next) => {
      active = next
      if (next || !waiting || timer !== undefined) return
      // The input event that commits a composition may follow its end, and focus may move on to the next input.
      timer = setTimeout(() => {
        timer = undefined
        if (!active) settled.value += 1
      }, 0)
    },
    end,
  }
}
