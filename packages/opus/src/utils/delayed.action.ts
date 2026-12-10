import { onScopeDispose } from "vue";

export function useDelayedAction() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;

  function cancel() {
    clearTimeout(timer);
    timer = undefined;
  }

  function schedule(action: () => void, delay: number) {
    if (disposed) return;
    cancel();
    if (delay <= 0) {
      action();
      return;
    }
    timer = setTimeout(() => {
      timer = undefined;
      action();
    }, delay);
  }

  onScopeDispose(() => {
    disposed = true;
    cancel();
  });
  return { schedule, cancel };
}
