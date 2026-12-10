export interface AsyncActionContext {
  readonly signal: AbortSignal;
}

export type AsyncWork<Input, Result> =
  (input: Input, context: AsyncActionContext) => Result | PromiseLike<Result>;

export type AsyncWorkOutcome<Result> =
  | { readonly status: "succeeded"; readonly result: Result }
  | { readonly status: "failed"; readonly error: unknown }
  | { readonly status: "canceled"; readonly reason: unknown };

export interface AsyncRun<Result> {
  readonly outcome: Promise<AsyncWorkOutcome<Result>>;
  cancel(reason?: unknown): void;
}

export interface StartAsyncWorkOptions<Input, Result> {
  readonly work: AsyncWork<Input, Result>;
  readonly input: Input;
  readonly signal?: AbortSignal;
}

export function startAsyncWork<Input, Result>({ work, input, signal }: StartAsyncWorkOptions<Input, Result>): AsyncRun<Awaited<Result>> {
  const controller = new AbortController();
  let settled = false;
  let resolveOutcome!: (outcome: AsyncWorkOutcome<Awaited<Result>>) => void;
  const outcome = new Promise<AsyncWorkOutcome<Awaited<Result>>>(resolve => { resolveOutcome = resolve; });

  function settle(value: AsyncWorkOutcome<Awaited<Result>>) {
    if (settled) return false;
    settled = true;
    signal?.removeEventListener("abort", onAbort);
    resolveOutcome(value);
    return true;
  }

  function cancel(reason: unknown = new DOMException("The operation was aborted.", "AbortError")) {
    if (settle({ status: "canceled", reason })) controller.abort(reason);
  }

  function onAbort() {
    cancel(signal?.reason);
  }

  if (signal?.aborted) onAbort();
  else {
    signal?.addEventListener("abort", onAbort, { once: true });
    let value: Result | PromiseLike<Result>;
    try {
      value = work(input, { signal: controller.signal });
    } catch (error) {
      // A synchronous throw uses the same observation boundary as a rejection.
      void Promise.resolve().then(() => settle({ status: "failed", error }));
      return { outcome, cancel };
    }
    void Promise.resolve(value).then(
      result => settle({ status: "succeeded", result }),
      error => settle({ status: "failed", error }),
    );
  }
  return { outcome, cancel };
}
