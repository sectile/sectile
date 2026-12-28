<script setup lang="ts" generic="Data, Query = unknown">
import { computed, useTemplateRef } from 'vue'
import {
  AsyncContent, type AsyncContentErrorSlotProps, type AsyncContentExpose, type AsyncContentSlotProps, type ContentState,
} from '@sectile/vue/async-content'
import type { DataSource, DataValue } from '@sectile/vue/data-source'
import UIButton from '../button/UIButton.vue'
import UISpinner from '../progress/UISpinner.vue'
import { useMessages } from '../shared/opus.messages'
import { asyncContentMessages } from './async-content.messages'

const props = withDefaults(defineProps<{
  /** Reads the content: once at first, and again for each change of `query`. Keep the object between renders. */
  source?: DataSource<Query, Data> | undefined
  /** What the source is asked for. An object that says the same asks for nothing new. */
  query?: Query | undefined
  /** Content that is there from the start, such as what a server rendered. It is not read again for the same query. */
  initial?: DataValue<Query, Data> | undefined
  /** Content that is loaded elsewhere, such as by `usePagedSource`. Give it in place of a source. */
  state?: ContentState<Data> | undefined
  /** Whether loaded data holds nothing to show. Without it, an empty array does. */
  empty?: boolean | ((data: Data) => boolean) | undefined
  loadingLabel?: string | undefined
  emptyLabel?: string | undefined
  errorLabel?: string | undefined
  retryLabel?: string | undefined
}>(), { empty: undefined })

defineSlots<{
  /** The content. `busy` tells that other content is on its way, while this one stays. */
  default?(scope: AsyncContentSlotProps<Data>): unknown
  /** Laid out as the content is, so shapes of the content stand where it will. */
  loading?(): unknown
  empty?(): unknown
  /** `hasContent` tells a failed reload, whose content stays, from a first load that failed. */
  error?(scope: AsyncContentErrorSlotProps): unknown
}>()

const messages = useMessages('asyncContent', asyncContentMessages)
const text = computed(() => ({
  loading: props.loadingLabel ?? messages.value.loading,
  loaded: messages.value.loaded,
  empty: props.emptyLabel ?? messages.value.empty,
  error: props.errorLabel ?? messages.value.error,
}))

const content = useTemplateRef<AsyncContentExpose>('content')
defineExpose({
  /** Reads the content again. */
  reload() { content.value?.reload() },
})
</script>

<template>
  <AsyncContent ref="content" class="opus-async-content" :class="{ 'opus-async-content--shaped': $slots['loading'] }"
    :source :query :initial :state :empty :texts="text">
    <template #default="scope"><slot v-bind="scope" /></template>
    <template #loading>
      <slot name="loading"><UISpinner aria-hidden="true" /><span>{{ text.loading }}</span></slot>
    </template>
    <template #empty>
      <slot name="empty">{{ text.empty }}</slot>
    </template>
    <template #error="scope">
      <slot name="error" v-bind="scope">
        <span>{{ text.error }}</span>
        <UIButton v-if="scope.retryable" size="sm" variant="soft" @click="scope.retry()">{{ retryLabel ?? messages.retry }}</UIButton>
      </slot>
    </template>
  </AsyncContent>
</template>

<style>
.opus-async-content {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: 1fr;
}

.opus-async-content:focus { outline: none; }

.opus-async-content:focus-visible {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: calc(-1 * var(--opus-focus-ring-width));
}

/* A reload that ends within a moment leaves the content as it is. */
.opus-async-content > [data-part="content"] {
  min-inline-size: 0;
  transition: opacity var(--opus-motion-fast) var(--opus-ease-out);
}

.opus-async-content[aria-busy="true"] > [data-part="content"] {
  opacity: 0.6;
  transition-delay: 200ms;
}

.opus-async-content > [data-part="notice"] {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
  padding: var(--opus-space-lg);
  color: var(--opus-color-text-muted);
  text-align: center;
  overflow-wrap: anywhere;
}

.opus-async-content > [data-notice="error"] { color: var(--opus-color-danger-ink); }

/* A wait that an application draws stands where the content will. */
.opus-async-content--shaped > [data-notice="loading"] {
  display: block;
  padding: 0;
  color: inherit;
  text-align: inherit;
}

/* Takes its place at once, so nothing moves when it shows. */
.opus-async-content > [data-notice="loading"] {
  animation: opus-async-content-appear var(--opus-motion-fast) var(--opus-ease-out) 200ms backwards;
}

/* Follows the content it is about and stays in view while that is. */
.opus-async-content[data-content] > [data-part="notice"] {
  position: sticky;
  inset-block-end: var(--opus-space-xs);
  z-index: 1;
  justify-self: center;
  margin-block-start: var(--opus-space-xs);
  padding: var(--opus-space-xs) var(--opus-space-sm);
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--opus-radius-lg);
  background: var(--opus-color-raised);
  box-shadow: var(--opus-shadow-elevated);
}

@keyframes opus-async-content-appear {
  from { opacity: 0; }
}
</style>
