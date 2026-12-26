<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { isCompositionKey } from '../../utils/composition-key'
import UIButton from '../button/UIButton.vue'
import UIIconButton from '../button/UIIconButton.vue'
import UIToggleButton from '../button/UIToggleButton.vue'
import { useAsyncAction } from '../headless/async-action.controller'
import UICopyToClipboard from '../headless/UICopyToClipboard.vue'
import UISearchField from '../text-input/UISearchField.vue'
import { fileListTextPreviewBytes, findFileListTextMatches, readFileListText } from './file-list-text'
import { fileMessages } from './file.messages'
import { OverlayPanelToolbar } from '../overlay/OverlayPanelSections.vue'
import { ControlledDialog } from '../overlay/overlay-panel.composition'
import { CopiedIcon, CopyIcon, DownIcon, DownloadIcon, UpIcon, WrapLinesIcon } from '../shared/icons'
import { useMessages } from '../shared/opus.messages'

const { fileID, name, url, downloadURL, opener } = defineProps<{
  fileID: string
  name: string
  url: string
  downloadURL?: string | undefined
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

watch([open, () => fileID, () => url], ([visible]) => {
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
  <ControlledDialog v-model:open="open" :title="name" v-bind="opener === undefined ? {} : { restoreFocusTarget: opener }" panel-class="opus-file-list-text-preview">
    <template #body>
      <OverlayPanelToolbar>
        <div class="opus-file-list-text-preview__search" role="search" :aria-label="messages.textSearchRegion">
          <!-- Enter moves to the next match and Shift+Enter to the previous one, so the key handler stays beside the search events. -->
          <UISearchField v-model="query" size="sm" :label="messages.textSearch" :placeholder="messages.textSearch"
            :disabled="!text" @keydown.enter="searchKey">
            <template v-if="query" #trailing>
              <output class="opus-file-list-text-preview__match-count" :aria-label="messages.searchResults">
                {{ matches.length ? `${matchIndex + 1} / ${matches.length}` : messages.noMatches }}
              </output>
              <UIIconButton :label="messages.previousResult" :title="messages.previousResult" :icon="UpIcon" variant="ghost" size="sm"
                :disabled="matches.length < 2" @click="moveMatch(-1)" />
              <UIIconButton :label="messages.nextResult" :title="messages.nextResult" :icon="DownIcon" variant="ghost" size="sm"
                :disabled="matches.length < 2" @click="moveMatch(1)" />
            </template>
          </UISearchField>
        </div>
      </OverlayPanelToolbar>
      <p v-if="state.status === 'pending'" class="opus-file-list-text-preview__status" role="status">{{ messages.textLoading }}</p>
      <div v-else-if="state.status === 'failed'">
        <p class="opus-file-list-text-preview__status" role="alert">{{ messages.textLoadFailed }}</p>
        <UIButton variant="outline" size="sm" @click="run(url)">{{ messages.retry }}</UIButton>
      </div>
      <template v-else-if="state.status === 'succeeded'">
        <p v-if="state.result.truncated" class="opus-file-list-text-preview__status" role="status">
          {{ messages.textTruncated(fileListTextPreviewBytes / 1024) }}
        </p>
        <pre v-if="text" class="opus-file-list-text-preview__text" :data-wrap="wrap || undefined">{{ segments.before }}<mark
          v-if="activeMatch" ref="highlight" class="opus-file-list-text-preview__highlight"
        >{{ segments.current }}</mark>{{ segments.after }}</pre>
        <p v-else class="opus-file-list-text-preview__status">{{ messages.emptyFile }}</p>
      </template>
    </template>
    <template #footer-leading>
      <UIToggleButton v-model="wrap" variant="outline" size="sm" :icon="WrapLinesIcon">{{ messages.wrapLines }}</UIToggleButton>
    </template>
    <template #actions>
      <UICopyToClipboard :value="text" v-slot="{ action, copied, status }">
        <UIButton variant="outline" size="sm" :icon="copied ? CopiedIcon : CopyIcon" :action="action"
          :disabled="!text" :title="messages.copyPreviewText">
          <span aria-live="polite">{{ copied ? messages.copied : status === "failed" ? messages.copyAgain : messages.copy }}</span>
        </UIButton>
      </UICopyToClipboard>
      <UIButton v-if="downloadURL" variant="outline" size="sm" :icon="DownloadIcon" :href="downloadURL" :download="name" external>{{ messages.download }}</UIButton>
    </template>
  </ControlledDialog>
</template>

<style scoped>
:global(.opus-file-list-text-preview[data-part="content"]) {
  inline-size: min(48rem, calc(100dvw - 2 * var(--opus-space-md)));
  block-size: min(28rem, 82dvh);
}

:global(.opus-file-list-text-preview > .opus-dialog__surface) {
  flex: 1 1 auto;
}

:global(.opus-file-list-text-preview .opus-overlay-panel-sections__scroll) {
  margin-block-start: var(--opus-space-md);
  margin-inline: var(--opus-dialog-padding);
}

:global(.opus-file-list-text-preview[data-part="content"] .opus-overlay-panel-sections__scroll > .opus-scroll-area__frame) {
  border-radius: var(--opus-radius-sm);
  background: var(--opus-color-surface-muted);
}

:global(.opus-file-list-text-preview .opus-scroll-area__content:has(.opus-file-list-text-preview__text:not([data-wrap]))) {
  inline-size: max-content;
}

:global(.opus-file-list-text-preview[data-part="content"] .opus-dialog__surface .opus-overlay-panel-sections__scroll .opus-scroll-area__content > .opus-overlay-panel-sections__body) {
  padding: var(--opus-space-md);
  padding-inline-end: max(0px, calc(var(--opus-space-md) - var(--opus-scroll-gutter)));
}

.opus-file-list-text-preview__search {
  margin-block-start: var(--opus-space-md);
}

.opus-file-list-text-preview__match-count {
  min-inline-size: 4ch;
  padding-inline-end: var(--opus-space-xs);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
  text-align: end;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.opus-file-list-text-preview__text {
  margin: 0;
  font-family: var(--opus-font-mono);
  font-size: var(--opus-font-size-body-sm);
  white-space: pre;
}

.opus-file-list-text-preview__text[data-wrap] {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.opus-file-list-text-preview__highlight {
  border-radius: var(--opus-radius-2xs);
  background: var(--opus-color-accent);
  color: var(--opus-color-on-accent);
}

.opus-file-list-text-preview__status {
  margin-block: 0 var(--opus-space-sm);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
}
</style>
