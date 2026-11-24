import { computed, nextTick, onScopeDispose, ref, toValue, watch, type MaybeRefOrGetter } from "vue";
import type { DataSource } from "../headless/data-source";
import { useDataSource } from "../headless/useDataSource";
import type { UIScrollAreaController, UIScrollEdge } from "./useScrollArea";

export interface UIInfiniteScrollRequest {
  edge: UIScrollEdge;
}

export interface UIInfiniteScrollOptions {
  source: MaybeRefOrGetter<DataSource<UIInfiniteScrollRequest, void>>;
  edge?: MaybeRefOrGetter<UIScrollEdge>;
  distance?: MaybeRefOrGetter<number>;
  hasMore?: MaybeRefOrGetter<boolean>;
  enabled?: MaybeRefOrGetter<boolean>;
  auto?: MaybeRefOrGetter<boolean>;
}

export function useInfiniteScroll(scroll: UIScrollAreaController, options: UIInfiniteScrollOptions) {
  const revision = ref(0);
  const source = computed(() => {
    const selected = toValue(options.source);
    return { selected, revision: revision.value };
  });
  const reader = useDataSource(computed(() => {
    const { selected } = source.value;
    return { read: selected.read.bind(selected) };
  }));
  const syncing = ref(false);
  const loading = computed(() => syncing.value || reader.snapshot.value.status === "pending");
  const failure = computed(() => reader.snapshot.value.status === "failed" ? { cause: reader.snapshot.value.error } : null);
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
  let disposed = false;

  async function loadMore() {
    if (disposed || !canLoadMore.value) return false;
    const generation = revision.value;
    attemptedExtent = extent.value;
    syncing.value = true;
    try {
      const outcome = await reader.request({ edge: edge.value });
      await nextTick();
      if (outcome.status !== "succeeded" || generation !== revision.value) return false;
      scroll.refresh();
      return true;
    } finally {
      if (generation === revision.value) syncing.value = false;
    }
  }

  function check() {
    if (!nearEdge.value) attemptedExtent = undefined;
    if (auto.value && canLoadMore.value && nearEdge.value && !failure.value && attemptedExtent !== extent.value) {
      void loadMore();
    }
  }

  function reset() {
    revision.value++;
    syncing.value = false;
    attemptedExtent = undefined;
    void nextTick(check);
  }

  watch([scroll.element, edge, enabled, () => toValue(options.source)], reset, { flush: "sync" });
  watch([canLoadMore, auto, nearEdge, extent], check, { immediate: true, flush: "post" });
  onScopeDispose(() => {
    disposed = true;
    reader.cancel();
  });

  return { loading, failure, canLoadMore, loadMore, reset };
}
