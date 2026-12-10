<script setup lang="ts">
import { Check, ChevronDown, ChevronUp, Copy, Download, Search, TextWrap } from '@lucide/vue'
import { computed, ref, useTemplateRef, watch } from 'vue'
import { isCompositionKey } from '../../utils/composition-key'
import UIButton from '../button/UIButton.vue'
import UIToggleButton from '../button/UIToggleButton.vue'
import { useAsyncAction } from '../headless/async-action.controller'
import UICopyToClipboard from '../headless/UICopyToClipboard.vue'
import UIInput from '../text-input/UIInput.vue'
import { fileListTextPreviewBytes, findFileListTextMatches, readFileListText } from './file-list-text'
import { fileMessages } from './file.messages'
import { OverlayPanelToolbar } from '../overlay/OverlayPanelSections.vue'
import { UIDialog } from '../overlay/overlay-panel.composition'
import { useMessages } from '../shared/opus.messages'

const { fileId, name, url, downloadUrl, opener } = defineProps<{
  fileId: string
  name: string
  url: string
  downloadUrl?: string | undefined
  opener?: HTMLElement | undefined
}>()

const open = defineModel<boolean>('open', { required: true })
const messages = useMessages('file', fileMessages)
const wrap = ref(false)
const query = ref('')
const matchIndex = ref(0)
const highlight = useTemplateRef<HTMLElement>('highlight')
const { state, run, cancel } = useAsyncAction(readFileListText)
const text = computed(() => state.value.status === 'succeeded' ? state.value.result.text : '')
const matches = computed(() => findFileListTextMatches(text.value, query.value))
const activeMatch = computed(() => matches.value[matchIndex.value])
const segments = computed(() => {
  const match = activeMatch.value
  if (!match) return { before: text.value, current: '', after: '' }
  return {
    before: text.value.slice(0, match.start),
    current: text.value.slice(match.start, match.end),
    after: text.value.slice(match.end),
  }
})

watch([open, () => fileId, () => url], ([visible]) => {
  query.value = ''
  cancel()
  if (visible) void run(url)
}, { immediate: true })
watch([query, text], () => { matchIndex.value = 0 })
watch([highlight, activeMatch, wrap], ([element, match]) => {
  if (open.value && match) element?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
}, { flush: 'post' })

function moveMatch(direction: -1 | 1) {
  const count = matches.value.length
  if (count) matchIndex.value = (matchIndex.value + direction + count) % count
}

function searchKey(event: KeyboardEvent) {
  if (isCompositionKey(event)) return
  event.preventDefault()
  moveMatch(event.shiftKey ? -1 : 1)
}
</script>

<template>
  <UIDialog v-model:open="open" :title="name" v-bind="opener === undefined ? {} : { restoreFocusTarget: opener }" panel-class="ui-file-list-text-preview">
    <template #body>
      <OverlayPanelToolbar>
        <div class="ui-file-list-text-preview__search" role="search" :aria-label="messages.textSearchRegion">
          <UIInput v-model="query" size="sm" :icon="Search" :label="messages.textSearch" :placeholder="messages.textSearch"
            :disabled="!text" clearable autocomplete="off" @keydown.enter="searchKey">
            <template v-if="query" #trailing>
              <output class="ui-file-list-text-preview__match-count" :aria-label="messages.searchResults">
                {{ matches.length ? `${matchIndex + 1} / ${matches.length}` : messages.noMatches }}
              </output>
              <UIButton :label="messages.previousResult" :title="messages.previousResult" :icon="ChevronUp" variant="ghost" size="sm"
                :disabled="matches.length < 2" @click="moveMatch(-1)" />
              <UIButton :label="messages.nextResult" :title="messages.nextResult" :icon="ChevronDown" variant="ghost" size="sm"
                :disabled="matches.length < 2" @click="moveMatch(1)" />
            </template>
          </UIInput>
        </div>
      </OverlayPanelToolbar>
      <p v-if="state.status === 'pending'" class="ui-file-list-text-preview__status" role="status">{{ messages.textLoading }}</p>
      <div v-else-if="state.status === 'failed'">
        <p class="ui-file-list-text-preview__status" role="alert">{{ messages.textLoadFailed }}</p>
        <UIButton variant="outline" size="sm" @click="run(url)">{{ messages.retry }}</UIButton>
      </div>
      <template v-else-if="state.status === 'succeeded'">
        <p v-if="state.result.truncated" class="ui-file-list-text-preview__status" role="status">
          {{ messages.textTruncated(fileListTextPreviewBytes / 1024) }}
        </p>
        <pre v-if="text" class="ui-file-list-text-preview__text" :data-wrap="wrap || undefined">{{ segments.before }}<mark
          v-if="activeMatch" ref="highlight" class="ui-file-list-text-preview__highlight"
        >{{ segments.current }}</mark>{{ segments.after }}</pre>
        <p v-else class="ui-file-list-text-preview__status">{{ messages.emptyFile }}</p>
      </template>
    </template>
    <template #footer-leading>
      <UIToggleButton v-model="wrap" variant="outline" size="sm" :icon="TextWrap">{{ messages.wrapLines }}</UIToggleButton>
    </template>
    <template #actions>
      <UICopyToClipboard :value="text" v-slot="{ action, copied, status }">
        <UIButton variant="outline" size="sm" :icon="copied ? Check : Copy" :action="action"
          :disabled="!text" :title="messages.copyPreviewText">
          <span aria-live="polite">{{ copied ? messages.copied : status === "failed" ? messages.copyAgain : messages.copy }}</span>
        </UIButton>
      </UICopyToClipboard>
      <UIButton v-if="downloadUrl" variant="outline" size="sm" :icon="Download" :href="downloadUrl" :download="name" external>{{ messages.download }}</UIButton>
    </template>
  </UIDialog>
</template>

<style scoped>
:global(.ui-file-list-text-preview[data-part="content"]) {
  inline-size: min(48rem, calc(100dvw - 2 * var(--ui-space-md)));
  block-size: min(28rem, 82dvh);
}

:global(.ui-file-list-text-preview > .ui-dialog__surface) {
  flex: 1 1 auto;
}

:global(.ui-file-list-text-preview .ui-overlay-panel-sections__scroll) {
  margin-block-start: var(--ui-space-md);
  margin-inline: var(--ui-dialog-padding);
}

:global(.ui-file-list-text-preview[data-part="content"] .ui-overlay-panel-sections__scroll > .ui-scroll-area__frame) {
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-surface-muted);
}

:global(.ui-file-list-text-preview .ui-scroll-area__content:has(.ui-file-list-text-preview__text:not([data-wrap]))) {
  inline-size: max-content;
}

:global(.ui-file-list-text-preview[data-part="content"] .ui-dialog__surface .ui-overlay-panel-sections__scroll .ui-scroll-area__content > .ui-overlay-panel-sections__body) {
  padding: var(--ui-space-md);
}

.ui-file-list-text-preview__search {
  margin-block-start: var(--ui-space-md);
}

.ui-file-list-text-preview__match-count {
  min-inline-size: 4ch;
  padding-inline-end: var(--ui-space-xs);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  text-align: end;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ui-file-list-text-preview__text {
  margin: 0;
  font-family: var(--ui-font-mono);
  font-size: var(--ui-font-size-body-sm);
  white-space: pre;
}

.ui-file-list-text-preview__text[data-wrap] {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.ui-file-list-text-preview__highlight {
  border-radius: var(--ui-radius-2xs);
  background: var(--ui-color-accent);
  color: var(--ui-color-on-accent);
}

.ui-file-list-text-preview__status {
  margin-block: 0 var(--ui-space-sm);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}
</style>
