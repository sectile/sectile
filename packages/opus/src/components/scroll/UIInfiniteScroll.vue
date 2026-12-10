<script setup lang="ts">
import { createTransitionReporter, type TransitionHandler } from "../../component-transitions";
import { useScrollArea, type ScrollEdge } from "./scroll-area.controller";
import { useInfiniteScroll, type InfiniteScrollLoadStatusTransitionContext, type InfiniteScrollRequest } from "./infinite-scroll";
import type { DataSource } from "../headless/data-source.contracts";

type Transitions = { status: InfiniteScrollLoadStatusTransitionContext };
const props = withDefaults(defineProps<{
  target?: HTMLElement | null;
  content?: HTMLElement | null;
  source: DataSource<InfiniteScrollRequest, void>;
  edge?: ScrollEdge;
  distance?: number;
  hasMore?: boolean;
  enabled?: boolean;
  auto?: boolean;
  transition?: TransitionHandler<Transitions>;
}>(), { edge: "bottom", distance: 48, hasMore: true, enabled: true, auto: true });

const report = createTransitionReporter<Transitions>(() => props.transition);

defineSlots<{
  default(state: { loading: boolean; failure: { readonly cause: unknown } | null;
    canLoadMore: boolean; loadMore(): Promise<boolean>; reset(): void }): unknown;
}>();

const scroll = useScrollArea(() => props.target, { content: () => props.content });
const { loading, failure, canLoadMore, loadMore, reset } = useInfiniteScroll(scroll, {
  source: () => props.source,
  edge: () => props.edge,
  distance: () => props.distance,
  enabled: () => props.enabled,
  hasMore: () => props.hasMore,
  auto: () => props.auto,
  onLoadStatusChange: context => report({ name: "status", ...context }),
});
</script>

<template>
  <slot :loading="loading" :failure="failure" :can-load-more="canLoadMore" :load-more="loadMore" :reset="reset" />
</template>
