import { computed, nextTick, onScopeDispose, ref, shallowRef, toValue, watch, type MaybeRefOrGetter } from "vue";
import type { StateTransitionContext } from "../../component-transitions";
import type { DataSource } from "../headless/data-source.contracts";
import { useDataSource } from "../headless/data-source.controller";
import type { ScrollAreaController, ScrollEdge } from "./scroll-area.controller";

export interface InfiniteScrollRequest {
  edge: ScrollEdge;
}

export interface InfiniteScrollOptions {
  source: MaybeRefOrGetter<DataSource<InfiniteScrollRequest, void>>;
  edge?: MaybeRefOrGetter<ScrollEdge>;
  distance?: MaybeRefOrGetter<number>;
  hasMore?: MaybeRefOrGetter<boolean>;
  enabled?: MaybeRefOrGetter<boolean>;
  auto?: MaybeRefOrGetter<boolean>;
  onLoadStatusChange?: (context: InfiniteScrollLoadStatusTransitionContext) => void;
}

type LoadStatus = "idle" | "loading" | "failed";
type LoadState = { status: "idle" | "loading" } | { status: "failed"; cause: unknown };
interface LoadRequest {
  readonly edge: ScrollEdge;
  readonly generation: number;
  readonly trigger: "automatic" | "manual";
}

export interface InfiniteScrollLoadStatusTransitionContext extends StateTransitionContext<
  LoadStatus, "start" | "completed" | "failed" | "canceled" | "reset"
> {
  readonly detail: LoadRequest & { readonly cause?: unknown };
}

export function useInfiniteScroll(scroll: ScrollAreaController, options: InfiniteScrollOptions) {
  const revision = ref(0);
  const source = computed(() => {
    const selected = toValue(options.source);
    return { selected, revision: revision.value };
  });
  const reader = useDataSource(computed(() => {
    const { selected } = source.value;
    return { read: selected.read.bind(selected) };
  }));
  const state = shallowRef<LoadState>({ status: "idle" });
  const loading = computed(() => state.value.status === "loading");
  const failure = computed(() => state.value.status === "failed" ? { cause: state.value.cause } : null);
  const edge = computed(() => toValue(options.edge) ?? "bottom");
  const distance = computed(() => Math.max(0, toValue(options.distance) ?? 48));
  const enabled = computed(() => toValue(options.enabled) ?? true);
  const auto = computed(() => toValue(options.auto) ?? true);
  const hasMore = computed(() => toValue(options.hasMore) ?? true);
  const extent = computed(() => edge.value === "top" || edge.value === "bottom"
    ? scroll.state.value.scrollHeight : scroll.state.value.scrollWidth);
  const visible = computed(() => scroll.state.value.width > 0 && scroll.state.value.height > 0);
  const nearEdge = computed(() => visible.value && scroll.state.value.distance[edge.value] <= distance.value);
  const canLoadMore = computed(() => enabled.value && hasMore.value && !!scroll.element.value && !loading.value);
  let attemptedExtent: number | undefined;
  let request: LoadRequest | undefined;
  let generation = 0;
  let disposed = false;

  function transition(next: LoadState, reason: InfiniteScrollLoadStatusTransitionContext["reason"], operation: LoadRequest) {
    const previous = state.value.status;
    state.value = next;
    if (previous !== next.status && state.value === next) {
      options.onLoadStatusChange?.({
        previous, current: next.status, reason,
        detail: { ...operation, ...(next.status === "failed" && { cause: next.cause }) },
      });
    }
  }

  async function load(trigger: LoadRequest["trigger"]) {
    if (disposed || !canLoadMore.value) return false;
    const operation = { edge: edge.value, generation: ++generation, trigger };
    request = operation;
    attemptedExtent = extent.value;
    transition({ status: "loading" }, "start", operation);
    if (request !== operation) return false;

    const outcome = await reader.request({ edge: operation.edge });
    await nextTick();
    if (request !== operation) return false;
    if (outcome.status === "succeeded") {
      try {
        scroll.refresh();
      } catch (cause) {
        if (request === operation) transition({ status: "failed", cause }, "failed", operation);
        throw cause;
      }
      if (request !== operation) return false;
      transition({ status: "idle" }, "completed", operation);
      return true;
    }
    if (outcome.status === "failed") transition({ status: "failed", cause: outcome.error }, "failed", operation);
    else transition({ status: "idle" }, "canceled", operation);
    return false;
  }

  function loadMore() {
    return load("manual");
  }

  function check() {
    if (!nearEdge.value) attemptedExtent = undefined;
    if (auto.value && canLoadMore.value && nearEdge.value && !failure.value && attemptedExtent !== extent.value) {
      void load("automatic");
    }
  }

  function reset() {
    const previous = request;
    request = undefined;
    revision.value++;
    attemptedExtent = undefined;
    if (previous) transition({ status: "idle" }, "reset", previous);
    void nextTick(check);
  }

  watch([scroll.element, edge, enabled, () => toValue(options.source)], reset, { flush: "sync" });
  watch([canLoadMore, auto, nearEdge, extent], check, { immediate: true, flush: "post" });
  onScopeDispose(() => {
    disposed = true;
    request = undefined;
    reader.cancel();
  });

  return { loading, failure, canLoadMore, loadMore, reset };
}
