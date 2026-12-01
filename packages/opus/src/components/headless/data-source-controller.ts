import { computed, getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from "vue";
import { startAsyncWork, type AsyncWorkOutcome } from "./actions";
import type { DataSnapshot, DataSource, DataValue } from "./data-source";

export interface DataController<Query, Result> {
  readonly snapshot: Readonly<Ref<DataSnapshot<Query, Result>>>;
  request(query: Query): Promise<AsyncWorkOutcome<Result>>;
  retry(): Promise<AsyncWorkOutcome<Result> | undefined>;
  cancel(reason?: unknown): void;
}

export interface DataSourceOptions<Query, Result> {
  readonly initial?: DataValue<Query, Result>;
  readonly key?: (query: Query) => string | number;
}

interface Request<Result> {
  key: unknown;
  controller: AbortController;
  outcome: Promise<AsyncWorkOutcome<Result>>;
}

export function useDataSource<Query, Result>(
  source: MaybeRefOrGetter<DataSource<Query, Result>>,
  options: DataSourceOptions<NoInfer<Query>, NoInfer<Awaited<Result>>> = {},
): DataController<Query, Awaited<Result>> {
  type ResultValue = Awaited<Result>;
  let data: DataValue<Query, ResultValue> | undefined = options.initial;
  const restored = (): DataSnapshot<Query, ResultValue> =>
    data ? { status: "ready", query: data.query, data } : { status: "idle" };
  const snapshot = shallowRef(restored());
  let active: Request<ResultValue> | undefined;
  let disposed = false;
  let currentSource = toValue(source);
  const abortReason = (message: string) => new DOMException(message, "AbortError");
  const disposedOutcome = () => Promise.resolve({ status: "canceled", reason: abortReason("The source was disposed.") } as const);

  function cancel(reason: unknown = abortReason("The request was canceled.")) {
    const current = active;
    if (!current) return;
    active = undefined;
    current.controller.abort(reason);
    if (!active) snapshot.value = restored();
  }

  function request(query: Query): Promise<AsyncWorkOutcome<ResultValue>> {
    if (disposed) return disposedOutcome();
    let key: unknown;
    try {
      key = options.key ? options.key(query) : query;
    } catch (error) {
      if (disposed) return disposedOutcome();
      if (!active) snapshot.value = { status: "failed", query, data, error };
      return Promise.resolve({ status: "failed", error });
    }
    if (disposed) return disposedOutcome();
    if (active && Object.is(active.key, key)) return active.outcome;
    const previous = active;
    const controller = new AbortController();
    const selected = currentSource;
    let resolve!: (value: AsyncWorkOutcome<ResultValue>) => void;
    const outcome = new Promise<AsyncWorkOutcome<ResultValue>>(done => { resolve = done; });
    const owner: Request<ResultValue> = { key, controller, outcome };
    active = owner;
    previous?.controller.abort(abortReason("The request was replaced."));
    if (active === owner) snapshot.value = { status: "pending", query, data };

    void startAsyncWork({
      work: (input, context) => selected.read(input, context),
      input: query,
      signal: controller.signal,
    }).outcome.then(result => {
      if (active !== owner) {
        resolve({ status: "canceled", reason: controller.signal.reason });
        return;
      }
      active = undefined;
      if (result.status === "succeeded") {
        data = { query, result: result.result };
        snapshot.value = restored();
      } else if (result.status === "failed") {
        snapshot.value = { status: "failed", query, data, error: result.error };
      } else {
        snapshot.value = restored();
      }
      resolve(result);
    });
    return outcome;
  }

  function retry() {
    return snapshot.value.status === "failed" ? request(snapshot.value.query) : Promise.resolve(undefined);
  }

  const stop = watch(() => toValue(source), next => {
    currentSource = next;
    data = undefined;
    if (active) cancel(abortReason("The source changed."));
    else snapshot.value = restored();
  }, { flush: "sync" });

  if (getCurrentScope()) {
    onScopeDispose(() => {
      disposed = true;
      stop();
      cancel(abortReason("The source was disposed."));
    });
  }

  return { snapshot: computed(() => snapshot.value), request, retry, cancel };
}
