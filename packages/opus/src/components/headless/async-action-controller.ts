import { computed, getCurrentScope, onScopeDispose, shallowRef } from "vue";
import { startAsyncWork, type AsyncWork, type AsyncWorkOutcome } from "./actions";

export type AsyncActionState<Result> =
  | { readonly status: "idle" | "pending" }
  | Exclude<AsyncWorkOutcome<Result>, { status: "canceled" }>;

export type AsyncActionOutcome<Result> = AsyncWorkOutcome<Result> | { readonly status: "busy" };

export function useAsyncAction<Input, Result>(work: AsyncWork<Input, Result>) {
  const state = shallowRef<AsyncActionState<Awaited<Result>>>({ status: "idle" });
  let active: AbortController | undefined;
  let disposed = false;
  const disposedReason = () => new DOMException("The action was disposed.", "AbortError");

  function cancel(reason: unknown = new DOMException("The operation was aborted.", "AbortError")) {
    const owner = active;
    if (!owner) return;
    active = undefined;
    owner.abort(reason);
    if (!active && state.value.status === "pending") state.value = { status: "idle" };
  }

  async function run(input: Input): Promise<AsyncActionOutcome<Awaited<Result>>> {
    if (disposed) return { status: "canceled", reason: disposedReason() };
    if (active) return { status: "busy" };
    const owner = new AbortController();
    active = owner;
    state.value = { status: "pending" };
    const outcome = await startAsyncWork({ work, input, signal: owner.signal }).outcome;
    if (active !== owner) return { status: "canceled", reason: owner.signal.reason };
    active = undefined;
    state.value = outcome.status === "canceled" ? { status: "idle" } : outcome;
    return outcome;
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      disposed = true;
      cancel(disposedReason());
    });
  }

  return { state: computed(() => state.value), run, cancel };
}
