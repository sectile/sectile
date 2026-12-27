<script setup lang="ts" generic="Item extends FileListItem = FileListItem">
import { useTemporalFormatter } from '@sectile/vue/temporal/temporal-provider'
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import UIIconButton from '../button/UIIconButton.vue'
import UILightbox from '../lightbox/UILightbox.vue'
import type { LightboxItem } from '../lightbox/lightbox.contracts'
import UIOverflowText from '../overflow-text/UIOverflowText.vue'
import FileListTextPreview from './FileListTextPreview.vue'
import { useFileListMotion } from './file-list.motion'
import { isFileListText } from './file-list-text'
import type { FileListItem } from './file-list.contracts'
import { defaultTemporalFormatting } from '../temporal/temporal-display'
import { OrderedTransitionGroup } from '../shared/ordered-transition-group'
import { useFileSizeFormat } from './file-size'
import { fileMessages } from './file.messages'
import UIImage from '../image/UIImage.vue'
import { DownloadIcon, FileIcon } from '../shared/icons'
import { useMessages } from '../shared/opus.messages'

const { items, layout = 'list', label, emptyLabel } = defineProps<{
  items: readonly Item[]
  layout?: 'list' | 'grid'
  label?: string
  emptyLabel?: string
}>()

defineSlots<{
  actions?(scope: { item: Item }): unknown
  metadata?(scope: { item: Item }): unknown
  empty?(): unknown
}>()

const messages = useMessages('file', fileMessages)
const temporal = useTemporalFormatter()
const fileSize = useFileSizeFormat()
const dateFormatter = computed(() => new Intl.DateTimeFormat(fileSize.locale.value, {
  dateStyle: 'medium',
  timeZone: temporal.value?.timeZone ?? defaultTemporalFormatting.timeZone,
}))

function formatDate(value?: string) {
  if (!value) return
  const date = new Date(value)
  if (Number.isFinite(date.valueOf())) return { value: date.toISOString(), label: dateFormatter.value.format(date) }
  return undefined
}

function fileKind(item: FileListItem) {
  const dot = item.name.lastIndexOf('.')
  return dot > 0 && dot < item.name.length - 1 ? item.name.slice(dot + 1).toUpperCase() : item.contentType
}

function mediaPreview(item: FileListItem, name: string, type: string | undefined): LightboxItem | undefined {
  const { id, thumbnailURL, previewURL, downloadURL } = item
  if (!previewURL) return
  const common = {
    id, label: name,
    ...(thumbnailURL === undefined ? {} : { thumbnail: thumbnailURL }),
    ...(downloadURL === undefined ? {} : { downloadSrc: downloadURL }),
  }
  if (type?.startsWith('image/')) return { ...common, kind: 'image', src: previewURL, alt: name }
  if (type?.startsWith('video/')) {
    return { ...common, kind: 'video', sources: [{ src: previewURL }], ...(thumbnailURL === undefined ? {} : { poster: thumbnailURL }) }
  }
  return undefined
}

const display = computed(() => {
  const previews: LightboxItem[] = []
  const positions = new Map<string, number>()
  const text = messages.value
  const rows = items.map(item => {
    const name = item.name.trim() ? item.name : text.unnamedFile
    const type = item.contentType?.split(';', 1)[0]?.trim().toLowerCase()
    const media = mediaPreview(item, name, type)
    let position: number | undefined
    if (media) {
      position = previews.length
      positions.set(item.id, position)
      previews.push(media)
    }
    const textUrl = !media && item.previewURL && isFileListText(name, type) ? item.previewURL : undefined
    const thumbnailTag = !item.previewURL ? 'div' : media || textUrl ? 'button' : 'a'
    const preview = thumbnailTag === 'div' ? undefined : thumbnailTag === 'a'
      ? { title: text.previewNewTab, label: text.previewFileNewTab(name) }
      : { title: text.preview, label: text.previewFile(name) }
    return { item, name, position, textUrl, thumbnailTag, preview,
      kind: fileKind(item), size: fileSize.format(item.size), date: formatDate(item.modifiedAt) }
  })
  return { rows, previews, positions }
})

const previewOpen = ref(false)
const activePreviewID = ref<string>()
const activePosition = computed(() => activePreviewID.value === undefined ? undefined : display.value.positions.get(activePreviewID.value))
const previewIndex = computed({
  get: () => activePosition.value ?? 0,
  set: (position: number) => { activePreviewID.value = display.value.previews[position]?.id },
})
watch(activePosition, position => { if (position === undefined) previewOpen.value = false })

const textPreviewOpen = ref(false)
const textPreviewID = ref<string>()
const textOpener = shallowRef<HTMLElement>()
const activeText = computed(() => display.value.rows.find(row => row.item.id === textPreviewID.value && row.textUrl))
watch(() => activeText.value?.textUrl, url => { if (!url) textPreviewOpen.value = false })

function openTextPreview(id: string, event: Event) {
  textOpener.value = event.currentTarget as HTMLElement
  textPreviewID.value = id
  textPreviewOpen.value = true
}

const frame = useTemplateRef<HTMLDivElement>('frame')
const { keepVisible } = useFileListMotion(() => frame.value, () => items.length)
</script>

<template>
  <div v-show="display.rows.length || emptyLabel || $slots['empty'] || keepVisible" ref="frame"
    class="opus-file-list" :data-layout="layout">
    <div class="opus-file-list__content">
      <UILightbox v-model:open="previewOpen" v-model:index="previewIndex" :items="display.previews" :title="messages.previews">
        <template #default="{ openAt }">
          <OrderedTransitionGroup tag="ul" name="opus-file-list-row" pin class="opus-file-list__items"
            role="list" :aria-label="label ?? messages.list" :aria-hidden="!display.rows.length || undefined"
            @before-leave="(element: Element) => element.setAttribute('inert', '')">
            <li v-for="row in display.rows" :key="row.item.id" class="opus-file-list__item opus-inset-frame">
              <component :is="row.thumbnailTag" class="opus-file-list__thumbnail"
                :type="row.thumbnailTag === 'button' ? 'button' : undefined"
                :aria-haspopup="row.thumbnailTag === 'button' ? 'dialog' : undefined"
                :href="row.thumbnailTag === 'a' ? row.item.previewURL : undefined"
                :target="row.thumbnailTag === 'a' ? '_blank' : undefined"
                :rel="row.thumbnailTag === 'a' ? 'noopener noreferrer' : undefined"
                :aria-hidden="row.thumbnailTag === 'div' || undefined"
                :aria-label="row.preview?.label" :title="row.preview?.title"
                @click="row.position !== undefined ? openAt(row.position, $event) : row.textUrl && openTextPreview(row.item.id, $event)">
                <UIImage v-if="row.item.thumbnailURL" class="opus-file-list__image"
                  :src="row.item.thumbnailURL" alt="" loading="lazy">
                  <template #fallback><FileIcon aria-hidden="true" /></template>
                </UIImage>
                <FileIcon v-else aria-hidden="true" />
              </component>

              <div class="opus-file-list__details">
                <UIOverflowText class="opus-file-list__name" :text="row.name" :title="row.name" preserve-extension />
                <div v-if="row.kind || row.size || row.date || $slots['metadata']" class="opus-file-list__metadata">
                  <span v-if="row.kind">{{ row.kind }}</span>
                  <span v-if="row.size">{{ row.size }}</span>
                  <time v-if="row.date" :datetime="row.date.value">{{ row.date.label }}</time>
                  <slot name="metadata" :item="row.item" />
                </div>
              </div>

              <div v-if="row.item.downloadURL || $slots['actions']" class="opus-file-list__actions">
                <UIIconButton v-if="row.item.downloadURL" variant="ghost" size="sm" layout="neutral-icon" :icon="DownloadIcon"
                  :href="row.item.downloadURL" :download="row.name" external
                  :label="messages.downloadFile(row.name)" :title="messages.download" />
                <slot name="actions" :item="row.item" />
              </div>
            </li>
          </OrderedTransitionGroup>
        </template>
        <template #actions="{ item }">
          <UIIconButton v-if="item.downloadSrc" variant="ghost" size="sm" :icon="DownloadIcon"
            :href="item.downloadSrc" :download="item.label" external :label="messages.downloadFile(item.label)" />
        </template>
      </UILightbox>
      <Transition name="opus-file-list-empty" @before-leave="element => element.setAttribute('inert', '')">
        <div v-if="!display.rows.length && (emptyLabel || $slots['empty'])">
          <slot name="empty"><p class="opus-file-list__empty">{{ emptyLabel }}</p></slot>
        </div>
      </Transition>
    </div>
    <FileListTextPreview v-if="activeText?.textUrl" v-model:open="textPreviewOpen"
      :fileID="activeText.item.id" :name="activeText.name" :url="activeText.textUrl"
      :downloadURL="activeText.item.downloadURL" :opener="textOpener" />
  </div>
</template>

<style scoped>
.opus-file-list {
  container: opus-file-list / inline-size;
  min-inline-size: 0;
}

.opus-file-list__content {
  position: relative;
  display: flow-root;
}

.opus-file-list__items {
  position: relative;
  display: grid;
  gap: var(--opus-space-sm);
  margin: 0;
  padding: 0;
  list-style: none;
}

.opus-file-list__item {
  --opus-own-frame-padding: var(--opus-space-sm);
  --opus-own-frame-radius: var(--opus-radius-lg);

  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
  padding: var(--opus-own-frame-padding);
  border: var(--opus-frame-border-width) solid var(--opus-color-border);
  border-radius: var(--opus-own-frame-radius);
  background: var(--opus-color-surface);
}

.opus-file-list__thumbnail {
  display: grid;
  align-self: start;
  place-items: center;
  inline-size: var(--opus-control-height-md);
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: var(--opus-inset-radius);
  background: var(--opus-color-surface-muted);
  color: var(--opus-color-text-muted);
}

.opus-file-list__thumbnail:is(button, a) {
  padding: 0;
  border: 0;
  cursor: pointer;
}

.opus-file-list__thumbnail:focus-visible {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: var(--opus-focus-ring-offset);
}

.opus-file-list__thumbnail > .opus-file-list__image {
  inline-size: 100%;
  block-size: 100%;
  border-radius: 0;
}

.opus-file-list__image :deep(.opus-image__fallback) {
  padding: 0;
}

.opus-file-list__thumbnail :deep(svg) {
  inline-size: 1.125rem;
  block-size: 1.125rem;
}

.opus-file-list__details {
  display: grid;
  gap: var(--opus-space-2xs);
  min-inline-size: 0;
}

.opus-file-list__name {
  color: var(--opus-color-text);
  font-weight: var(--opus-font-weight-semibold);
}

.opus-file-list__metadata,
.opus-file-list__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--opus-space-2xs) var(--opus-space-sm);
}

.opus-file-list__metadata,
.opus-file-list__empty {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
  overflow-wrap: anywhere;
}

.opus-file-list__empty {
  margin: 0;
  padding-block: var(--opus-space-md);
}

.opus-file-list__actions {
  grid-column: 3;
  justify-content: end;
  gap: var(--opus-space-2xs);
}

.opus-file-list__actions:empty {
  display: none;
}

.opus-file-list__actions > :deep(.opus-button) {
  --opus-control-size-radius: var(--opus-inset-radius);
}

.opus-file-list[data-layout="grid"] .opus-file-list__items {
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 12.5rem), 1fr));
}

.opus-file-list[data-layout="grid"] .opus-file-list__item {
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto 1fr;
  align-items: start;
}

.opus-file-list[data-layout="grid"] .opus-file-list__thumbnail {
  inline-size: 100%;
  aspect-ratio: 4 / 3;
}

.opus-file-list[data-layout="grid"] .opus-file-list__actions {
  grid-column: 1;
}

@container opus-file-list (inline-size < 20rem) {
  .opus-file-list[data-layout="list"] .opus-file-list__actions {
    grid-column: 2;
    justify-content: start;
  }
}

@media (prefers-reduced-motion: no-preference) {
  .opus-file-list-row-move {
    transition: transform var(--opus-motion-standard) var(--opus-ease-out);
  }

  .opus-file-list-row-enter-active {
    transition: opacity var(--opus-motion-fast) var(--opus-ease-out),
      translate var(--opus-motion-standard) var(--opus-ease-out);
  }

  .opus-file-list-row-enter-from {
    translate: 0 var(--opus-space-xs);
  }

  .opus-file-list-row-leave-active,
  .opus-file-list-empty-leave-active {
    position: absolute;
    pointer-events: none;
  }

  .opus-file-list-row-leave-active {
    box-sizing: border-box;
    transform: none;
  }

  .opus-file-list-empty-leave-active {
    inset: 0 0 auto;
  }

  .opus-file-list-row-leave-active,
  .opus-file-list-empty-enter-active,
  .opus-file-list-empty-leave-active {
    transition: opacity var(--opus-motion-fast) var(--opus-ease-out);
  }

  .opus-file-list-row-enter-from,
  .opus-file-list-row-leave-to,
  .opus-file-list-empty-enter-from,
  .opus-file-list-empty-leave-to {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .opus-file-list-row-leave-active,
  .opus-file-list-empty-leave-active {
    display: none;
  }
}
</style>
