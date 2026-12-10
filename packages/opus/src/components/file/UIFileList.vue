<script setup lang="ts" generic="Item extends FileListItem = FileListItem">
import { Download, File as FileIcon } from '@lucide/vue'
import { useTemporalFormatter } from '@sectile/vue/temporal/temporal-provider'
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import UIButton from '../button/UIButton.vue'
import UILightbox from '../lightbox/UILightbox.vue'
import type { LightboxItem } from '../lightbox/lightbox.contracts'
import UIOverflowText from '../overflow-text/UIOverflowText.vue'
import FileListTextPreview from './FileListTextPreview.vue'
import { useFileListMotion } from './file-list.motion'
import { isFileListText } from './file-list-text'
import type { FileListItem } from './file-list.contracts'
import { defaultTemporalFormatting } from '../temporal/temporal-display'
import UIImage from '../image/UIImage.vue'

const { items, layout = 'list', label = '파일 목록', emptyLabel } = defineProps<{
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

const temporal = useTemporalFormatter()
const locale = computed(() => temporal.value?.locale ?? defaultTemporalFormatting.locale)
const dateFormatter = computed(() => new Intl.DateTimeFormat(locale.value, {
  dateStyle: 'medium',
  timeZone: temporal.value?.timeZone ?? defaultTemporalFormatting.timeZone,
}))
const numbers = computed(() => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1 }))
const sizeUnits = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB']

function formatSize(bytes?: number) {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < sizeUnits.length - 1) {
    value /= 1024
    unit++
  }
  return `${numbers.value.format(value)} ${sizeUnits[unit]}`
}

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
  const { id, thumbnailUrl, previewUrl, downloadUrl } = item
  if (!previewUrl) return
  const common = {
    id, label: name,
    ...(thumbnailUrl === undefined ? {} : { thumbnail: thumbnailUrl }),
    ...(downloadUrl === undefined ? {} : { downloadSrc: downloadUrl }),
  }
  if (type?.startsWith('image/')) return { ...common, kind: 'image', src: previewUrl, alt: name }
  if (type?.startsWith('video/')) {
    return { ...common, kind: 'video', sources: [{ src: previewUrl }], ...(thumbnailUrl === undefined ? {} : { poster: thumbnailUrl }) }
  }
  return undefined
}

const display = computed(() => {
  const previews: LightboxItem[] = []
  const positions = new Map<string, number>()
  const rows = items.map(item => {
    const name = item.name.trim() ? item.name : '이름 없는 파일'
    const type = item.contentType?.split(';', 1)[0]?.trim().toLowerCase()
    const media = mediaPreview(item, name, type)
    let position: number | undefined
    if (media) {
      position = previews.length
      positions.set(item.id, position)
      previews.push(media)
    }
    const textUrl = !media && item.previewUrl && isFileListText(name, type) ? item.previewUrl : undefined
    const thumbnailTag = !item.previewUrl ? 'div' : media || textUrl ? 'button' : 'a'
    const previewLabel = thumbnailTag === 'div' ? undefined : thumbnailTag === 'a' ? '미리보기 (새 탭)' : '미리보기'
    return { item, name, position, textUrl, thumbnailTag, previewLabel,
      kind: fileKind(item), size: formatSize(item.size), date: formatDate(item.modifiedAt) }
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
const { keepVisible, pinLeavingRow } = useFileListMotion(() => frame.value, () => items.length)
</script>

<template>
  <div v-show="display.rows.length || emptyLabel || $slots['empty'] || keepVisible" ref="frame"
    class="ui-file-list" :data-layout="layout">
    <div class="ui-file-list__content">
      <UILightbox v-model:open="previewOpen" v-model:index="previewIndex" :items="display.previews" label="파일 미리보기">
        <template #default="{ openAt }">
          <TransitionGroup tag="ul" name="ui-file-list-row" class="ui-file-list__items"
            role="list" :aria-label="label" :aria-hidden="!display.rows.length || undefined" @before-leave="pinLeavingRow">
            <li v-for="row in display.rows" :key="row.item.id" class="ui-file-list__item ui-inset-frame">
              <component :is="row.thumbnailTag" class="ui-file-list__thumbnail"
                :type="row.thumbnailTag === 'button' ? 'button' : undefined"
                :aria-haspopup="row.thumbnailTag === 'button' ? 'dialog' : undefined"
                :href="row.thumbnailTag === 'a' ? row.item.previewUrl : undefined"
                :target="row.thumbnailTag === 'a' ? '_blank' : undefined"
                :rel="row.thumbnailTag === 'a' ? 'noopener noreferrer' : undefined"
                :aria-hidden="row.thumbnailTag === 'div' || undefined"
                :aria-label="row.previewLabel && `${row.name} ${row.previewLabel}`" :title="row.previewLabel"
                @click="row.position !== undefined ? openAt(row.position, $event) : row.textUrl && openTextPreview(row.item.id, $event)">
                <UIImage v-if="row.item.thumbnailUrl" class="ui-file-list__image"
                  :src="row.item.thumbnailUrl" alt="" loading="lazy">
                  <template #fallback><FileIcon aria-hidden="true" /></template>
                </UIImage>
                <FileIcon v-else aria-hidden="true" />
              </component>

              <div class="ui-file-list__details">
                <UIOverflowText class="ui-file-list__name" :text="row.name" :title="row.name" preserve-extension />
                <div v-if="row.kind || row.size || row.date || $slots['metadata']" class="ui-file-list__metadata">
                  <span v-if="row.kind">{{ row.kind }}</span>
                  <span v-if="row.size">{{ row.size }}</span>
                  <time v-if="row.date" :datetime="row.date.value">{{ row.date.label }}</time>
                  <slot name="metadata" :item="row.item" />
                </div>
              </div>

              <div v-if="row.item.downloadUrl || $slots['actions']" class="ui-file-list__actions">
                <UIButton v-if="row.item.downloadUrl" variant="ghost" size="sm" layout="neutral-icon" :icon="Download"
                  :href="row.item.downloadUrl" :download="row.name" external
                  :label="`${row.name} 다운로드`" title="다운로드" />
                <slot name="actions" :item="row.item" />
              </div>
            </li>
          </TransitionGroup>
        </template>
        <template #actions="{ item }">
          <UIButton v-if="item.downloadSrc" variant="ghost" size="sm" :icon="Download"
            :href="item.downloadSrc" :download="item.label" external :label="`${item.label} 다운로드`" />
        </template>
      </UILightbox>
      <Transition name="ui-file-list-empty" @before-leave="element => element.setAttribute('inert', '')">
        <div v-if="!display.rows.length && (emptyLabel || $slots['empty'])">
          <slot name="empty"><p class="ui-file-list__empty">{{ emptyLabel }}</p></slot>
        </div>
      </Transition>
    </div>
    <FileListTextPreview v-if="activeText?.textUrl" v-model:open="textPreviewOpen"
      :file-id="activeText.item.id" :name="activeText.name" :url="activeText.textUrl"
      :download-url="activeText.item.downloadUrl" :opener="textOpener" />
  </div>
</template>

<style scoped>
.ui-file-list {
  container: ui-file-list / inline-size;
  min-inline-size: 0;
}

.ui-file-list__content {
  position: relative;
  display: flow-root;
}

.ui-file-list__items {
  position: relative;
  display: grid;
  gap: var(--ui-space-sm);
  margin: 0;
  padding: 0;
  list-style: none;
}

.ui-file-list__item {
  --ui-frame-padding: var(--ui-space-sm);
  --ui-frame-radius: var(--ui-radius-lg);

  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: var(--ui-space-sm);
  min-inline-size: 0;
  padding: var(--ui-frame-padding);
  border: var(--ui-frame-border-width) solid var(--ui-color-border);
  border-radius: var(--ui-frame-radius);
  background: var(--ui-color-surface);
}

.ui-file-list__thumbnail {
  display: grid;
  align-self: start;
  place-items: center;
  inline-size: var(--ui-control-height);
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: var(--ui-inset-radius);
  background: var(--ui-color-surface-muted);
  color: var(--ui-color-text-muted);
}

.ui-file-list__thumbnail:is(button, a) {
  padding: 0;
  border: 0;
  cursor: pointer;
}

.ui-file-list__thumbnail:focus-visible {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: var(--ui-focus-ring-offset);
}

.ui-file-list__image {
  --ui-control-radius: 0px;

  inline-size: 100%;
  block-size: 100%;
}

.ui-file-list__image :deep(.ui-image__fallback) {
  padding: 0;
}

.ui-file-list__thumbnail :deep(svg) {
  inline-size: 1.125rem;
  block-size: 1.125rem;
}

.ui-file-list__details {
  display: grid;
  gap: var(--ui-space-2xs);
  min-inline-size: 0;
}

.ui-file-list__name {
  color: var(--ui-color-text);
  font-weight: 600;
}

.ui-file-list__metadata,
.ui-file-list__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--ui-space-2xs) var(--ui-space-sm);
}

.ui-file-list__metadata,
.ui-file-list__empty {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  overflow-wrap: anywhere;
}

.ui-file-list__empty {
  margin: 0;
  padding-block: var(--ui-space-md);
}

.ui-file-list__actions {
  grid-column: 3;
  justify-content: end;
  gap: var(--ui-space-2xs);
}

.ui-file-list__actions:empty {
  display: none;
}

.ui-file-list__actions > :deep(.ui-button) {
  --ui-control-size-radius: var(--ui-inset-radius);
}

.ui-file-list[data-layout="grid"] .ui-file-list__items {
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 12.5rem), 1fr));
}

.ui-file-list[data-layout="grid"] .ui-file-list__item {
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto 1fr;
  align-items: start;
}

.ui-file-list[data-layout="grid"] .ui-file-list__thumbnail {
  inline-size: 100%;
  aspect-ratio: 4 / 3;
}

.ui-file-list[data-layout="grid"] .ui-file-list__actions {
  grid-column: 1;
}

@container ui-file-list (inline-size < 20rem) {
  .ui-file-list[data-layout="list"] .ui-file-list__actions {
    grid-column: 2;
    justify-content: start;
  }
}

@media (prefers-reduced-motion: no-preference) {
  .ui-file-list-row-move {
    transition: transform var(--ui-motion-standard) var(--ui-ease-out);
  }

  .ui-file-list-row-enter-active {
    transition: opacity var(--ui-motion-fast) var(--ui-ease-out),
      translate var(--ui-motion-standard) var(--ui-ease-out);
  }

  .ui-file-list-row-enter-from {
    translate: 0 var(--ui-space-xs);
  }

  .ui-file-list-row-leave-active,
  .ui-file-list-empty-leave-active {
    position: absolute;
    pointer-events: none;
  }

  .ui-file-list-row-leave-active {
    box-sizing: border-box;
    transform: none;
  }

  .ui-file-list-empty-leave-active {
    inset: 0 0 auto;
  }

  .ui-file-list-row-leave-active,
  .ui-file-list-empty-enter-active,
  .ui-file-list-empty-leave-active {
    transition: opacity var(--ui-motion-fast) var(--ui-ease-out);
  }

  .ui-file-list-row-enter-from,
  .ui-file-list-row-leave-to,
  .ui-file-list-empty-enter-from,
  .ui-file-list-empty-leave-to {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-file-list-row-leave-active,
  .ui-file-list-empty-leave-active {
    display: none;
  }
}
</style>
