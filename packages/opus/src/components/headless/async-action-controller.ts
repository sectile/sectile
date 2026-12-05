import { computed, getCurrentScope, onScopeDispose, shallowRef } from "vue";
import type { StateTransitionContext } from "../../component-transitions";
import { startAsyncWork, type AsyncWork, type AsyncWorkOutcome } from "./actions";
import { createAsyncRequestOwner } from "./async-request-owner";

export type AsyncActionState<Result> =
  | { readonly status: "idle" | "pending" }
  | Exclude<AsyncWorkOutcome<Result>, { status: "canceled" }>;

export type AsyncActionOutcome<Result> = AsyncWorkOutcome<Result> | { readonly status: "busy" };

export type AsyncActionStatusTransitionContext<Result> = StateTransitionContext<AsyncActionState<Result>["status"]> & (
  | { readonly current: "pending"; readonly reason: "start" }
  | { readonly current: "idle"; readonly reason: "canceled"; readonly detail: { readonly cause: unknown } }
  | { readonly current: "succeeded"; readonly reason: "succeeded"; readonly detail: { readonly result: Result } }
  | { readonly current: "failed"; readonly reason: "failed"; readonly detail: { readonly error: unknown } }
);

export function useAsyncAction<Input, Result>(
  work: AsyncWork<Input, Result>,
  onStatusChange?: (context: AsyncActionStatusTransitionContext<Awaited<Result>>) => void,
) {
  const state = shallowRef<AsyncActionState<Awaited<Result>>>({ status: "idle" });
  const requests = createAsyncRequestOwner();
  let disposed = false;
  const disposedReason = () => new DOMException("The action was disposed.", "AbortError");

  function update(next: AsyncActionState<Awaited<Result>>, cause?: unknown) {
    const previous = state.value.status;
    state.value = next;
    if (!onStatusChange || previous === next.status || state.value !== next) return;
    switch (next.status) {
      case "idle": onStatusChange({ previous, current: "idle", reason: "canceled", detail: { cause } }); break;
      case "pending": onStatusChange({ previous, current: "pending", reason: "start" }); break;
      case "succeeded": onStatusChange({ previous, current: "succeeded", reason: "succeeded", detail: { result: next.result } }); break;
      case "failed": onStatusChange({ previous, current: "failed", reason: "failed", detail: { error: next.error } }); break;
    }
  }

  function cancel(reason: unknown = new DOMException("The operation was aborted.", "AbortError")) {
    const request = requests.current;
    if (!request) return;
    request.cancel(reason);
    if (!requests.current && state.value.status === "pending") update({ status: "idle" }, reason);
  }

  async function run(input: Input): Promise<AsyncActionOutcome<Awaited<Result>>> {
    if (disposed) return { status: "canceled", reason: disposedReason() };
    if (requests.current) return { status: "busy" };
    const { request } = requests.reserve(undefined);
    update({ status: "pending" });
    const outcome = await startAsyncWork({ work, input, signal: request.signal }).outcome;
    if (!request.release()) return { status: "canceled", reason: request.signal.reason };
    if (outcome.status === "canceled") update({ status: "idle" }, outcome.reason);
    else update(outcome);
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
