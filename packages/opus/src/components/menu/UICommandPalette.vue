<script setup lang="ts" generic="Item extends CommandPaletteItem">
import { SearchIcon } from '../shared/icons'
import { createSequence } from '@sectile/core/sequence'
import { DialogClose, requestOpenChange, type PopupOpenChangeRequestDetails } from '@sectile/vue/dialog'
import { computed, ref, useId, useTemplateRef, watch, type HTMLAttributes } from 'vue'
import { isCompositionKey } from '../../utils/composition-key'
import UIItemIcon from '../shared/UIItemIcon.vue'
import UIButton from '../button/UIButton.vue'
import { useControlValue } from '../shared/control-model'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import { useShortcuts } from '../headless/keyboard-shortcuts'
import UISpinner from '../progress/UISpinner.vue'
import UITextField from '../text-input/UITextField.vue'
import type { TextFieldExpose } from '../text-input/text-input.contracts'
import { useScrollGutter } from '../scroll/scroll-gutter'
import CommandPaletteFrame from './CommandPaletteFrame.vue'
import { CommandPaletteLink } from './command-palette-link'
import { useCommandPalette, type CommandPaletteExpose, type CommandPaletteGroup, type CommandPaletteItem } from './command-palette'
import { menuMessages } from './menu.messages'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  groups: readonly CommandPaletteGroup<Item>[]
  active?: boolean
  label?: string
  placeholder?: string
  size?: ControlSize
  clearable?: boolean
  clearLabel?: string
} & ({
  /** Shows the palette as part of the page instead of in a dialog. */
  inline?: false
  title?: string
  open?: boolean | undefined
  defaultOpen?: boolean
  closeOnEscape?: boolean
  closeOnInteractOutside?: boolean
  unmountOnExit?: boolean
  shortcut?: string | false
  shortcutTarget?: HTMLElement | null
} | {
  inline: true
  title?: never
  open?: never
  defaultOpen?: never
  closeOnEscape?: never
  closeOnInteractOutside?: never
  unmountOnExit?: never
  shortcut?: never
  shortcutTarget?: never
})>(), {
  active: true, size: 'md', clearable: true,
  open: undefined, closeOnEscape: true, closeOnInteractOutside: true, shortcut: 'Mod+K',
})
const query = defineModel<string>({ default: '' })
const emit = defineEmits<{
  invoke: [item: Item]
  'update:open': [open: boolean]
  /** A request to open or close the dialog, before it is applied; `cancel()` refuses it. */
  openChangeRequest: [details: PopupOpenChangeRequestDetails]
  afterClose: []
}>()
const slots = defineSlots<{
  trigger?(scope: { open: boolean }): unknown
  item?(scope: { item: Item; highlighted: boolean }): unknown
  option?(scope: { item: Item; bindings: HTMLAttributes; invoke(): void }): unknown
  /** `item` is the highlighted one, or undefined while there is no result. */
  footer?(scope: { item: Item | undefined; invoke(): void; close?: (() => void) | undefined }): unknown
}>()

const messages = useMessages('menu', menuMessages)
const searchLabel = computed(() => props.label ?? messages.value.search)
const dialog = computed(() => !props.inline)
const { value: open, set: setOpen } = useControlValue(() => props.open, props.defaultOpen === true, value => emit('update:open', value))
const active = computed(() => props.active && (!dialog.value || open.value))
const results = useCommandPalette({ groups: () => props.groups, query, active })
const prefix = useId()
const list = `${prefix}-results`
const optionId = (group: string, item: Item) => `${prefix}-${encodeURIComponent(JSON.stringify([group, item.id]))}`
const options = computed(() => results.value.flatMap(group => group.items.map(item => ({ id: optionId(group.id, item), item }))))
const navigation = computed(() => createSequence(Array.from(options.value.keys()), { maxItems: Math.max(1, options.value.length) }))
const activeOption = ref<string>()
const palette = useTemplateRef<HTMLElement>('palette')
const search = useTemplateRef<Pick<TextFieldExpose, 'element' | 'focus'>>('search')
const viewport = useTemplateRef<HTMLDivElement>('viewport')
const gutter = useScrollGutter(() => dialog.value ? viewport.value : null)
const inputElement = computed(() => {
  if (typeof HTMLInputElement === 'undefined') return
  const element = search.value?.element
  return element && element instanceof HTMLInputElement ? element : undefined
})
const highlighted = computed(() => options.value.find(option => option.id === activeOption.value) ?? options.value[0])
const failures = computed(() => results.value.filter(group => group.retry))
const pending = computed(() => results.value.some(group => group.status === 'pending'))
const frame = useTemplateRef<InstanceType<typeof CommandPaletteFrame>>('frame')
const requestClose: CommandPaletteExpose['requestClose'] = reason => { frame.value?.requestClose(reason) }
defineExpose<CommandPaletteExpose>({ get inputElement() { return inputElement.value }, requestClose })
watch([query, active], () => {
  activeOption.value = undefined
  viewport.value?.scrollTo({ top: 0 })
}, { flush: 'sync' })
// A refused close leaves the dialog open and keeps the query.
watch(open, visible => {
  if (dialog.value && !visible) query.value = ''
})

useShortcuts(() => props.shortcut ? { [props.shortcut]: {
  allowInEditable: true,
  handler(event) {
    if (open.value) search.value?.focus({ preventScroll: true })
    else if (requestOpenChange(details => emit('openChangeRequest', details), true, { inputMethod: 'keyboard', event })) setOpen(true)
  },
} } : {}, {
  target: () => {
    if (!dialog.value || !props.shortcut) return null
    if (open.value && palette.value) return palette.value
    return props.shortcutTarget === undefined ? document : props.shortcutTarget
  },
})

function move(event: KeyboardEvent, direction: -1 | 1) {
  if (isCompositionKey(event) || !highlighted.value) return
  event.preventDefault()
  const current = options.value.indexOf(highlighted.value)
  const movement = navigation.value.move(current, direction, 'wrap')
  const next = options.value[movement.kind === 'found' ? movement.id : current]!
  activeOption.value = next.id
  if (event.currentTarget && event.currentTarget instanceof HTMLElement) {
    event.currentTarget.ownerDocument.getElementById(next.id)?.scrollIntoView({ block: 'nearest' })
  }
}

function choose(event: KeyboardEvent) {
  if (isCompositionKey(event) || !highlighted.value) return
  event.preventDefault()
  invokeHighlighted()
}

function invokeHighlighted() {
  const option = highlighted.value
  if (!option) return
  if (option.item.href && !slots.option) {
    const link = viewport.value?.ownerDocument.getElementById(option.id)
    if (link) {
      link.click()
      return
    }
  }
  invokeItem(option.item)
}

/** The footer's own close button asks as the built-in one does. */
function close() {
  requestClose('close-button')
}

function invokeItem(item: Item) {
  emit('invoke', item)
  requestClose('select')
}

function onOptionClick(event: MouseEvent, item: Item) {
  if (item.href && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return
  invokeItem(item)
}

function optionBindings(group: string, item: Item): HTMLAttributes {
  const id = optionId(group, item)
  return {
    id,
    class: 'opus-command-palette__option',
    role: 'option',
    tabindex: -1,
    'aria-selected': id === highlighted.value?.id,
    onPointermove: () => { activeOption.value = id },
    onMousedown(event) {
      if (event.button === 0) event.preventDefault()
    },
  }
}

function retrySearch(retry?: () => unknown) {
  search.value?.focus({ preventScroll: true })
  void retry?.()
}
</script>

<template>
  <CommandPaletteFrame ref="frame" :dialog :open :title="title ?? searchLabel" :input-element="dialog ? inputElement : undefined"
    :close-on-escape="closeOnEscape" :close-on-interact-outside="closeOnInteractOutside" :unmount-on-exit="unmountOnExit === true"
    @update:open="setOpen" @open-change-request="emit('openChangeRequest', $event)" @after-close="emit('afterClose')">
    <template v-if="$slots['trigger']" #trigger><slot name="trigger" :open /></template>
    <div ref="palette" v-bind="{ ...$attrs, ...controlRecipe({ size }).root }" class="opus-command-palette" :class="{ 'opus-command-palette--dialog': dialog }">
      <UITextField :id="`${prefix}-input`" ref="search" v-model="query" class="opus-command-palette__input" :label="searchLabel" :placeholder="placeholder"
        :icon="SearchIcon" variant="soft" :size="size" :clearable="clearable" :clear-label="clearLabel"
        role="combobox" aria-autocomplete="list"
        :aria-controls="list" :aria-expanded="active" :aria-activedescendant="highlighted?.id"
        autocomplete="off" @keydown.down="move($event, 1)" @keydown.up="move($event, -1)" @keydown.enter="choose" />
      <div ref="viewport" class="opus-command-palette__viewport opus-scrollbar" :style="gutter">
        <div class="opus-command-palette__viewport-content" :data-empty="!options.length || undefined">
          <div :id="list" role="listbox" :aria-label="searchLabel" :aria-busy="pending" class="opus-command-palette__results">
            <div v-for="group in results" :key="group.id" v-show="group.items.length" class="opus-command-palette__group"
              role="group" :aria-label="group.label">
              <div class="opus-command-palette__label" aria-hidden="true">{{ group.label }}</div>
              <template v-for="item in group.items" :key="item.id">
                <slot name="option" :item :bindings="optionBindings(group.id, item)" :invoke="() => invokeItem(item)">
                  <component :is="item.href ? CommandPaletteLink : 'div'" v-bind="optionBindings(group.id, item)" :href="item.href || undefined"
                    @click="onOptionClick($event, item)">
                    <slot name="item" :item :highlighted="optionId(group.id, item) === highlighted?.id">
                      <UIItemIcon v-if="item.icon" :icon="item.icon" class="opus-command-palette__icon" />
                      <span class="opus-command-palette__item-text">
                        <span>{{ item.label }}</span>
                        <small v-if="item.description" class="opus-command-palette__item-description">{{ item.description }}</small>
                      </span>
                      <small v-if="item.detail" class="opus-command-palette__detail">{{ item.detail }}</small>
                    </slot>
                  </component>
                </slot>
              </template>
            </div>
          </div>
          <div v-if="pending" class="opus-command-palette__status" role="status"><UISpinner /> {{ messages.searching }}</div>
          <div v-else-if="!options.length && !failures.length" class="opus-command-palette__status" role="status">{{ messages.noResults }}</div>
          <div v-for="group in failures" :key="group.id" class="opus-command-palette__status opus-command-palette__status--error">
            <span role="status">{{ messages.searchFailed(group.label) }}</span>
            <UIButton size="sm" variant="outline" @click="retrySearch(group.retry)">{{ messages.retry }}</UIButton>
          </div>
        </div>
      </div>
      <slot name="footer" :item="highlighted?.item" :invoke="invokeHighlighted" :close="dialog ? close : undefined">
        <div v-if="dialog" class="opus-command-palette__footer">
          <span class="opus-command-palette__hint" aria-hidden="true"><kbd data-symbol>↑</kbd><kbd data-symbol>↓</kbd> {{ messages.navigate }}</span>
          <UIButton class="opus-command-palette__action" size="sm" variant="ghost" :disabled="!highlighted" @click="invokeHighlighted">
            {{ messages.open }} <kbd data-symbol aria-hidden="true">↵</kbd>
          </UIButton>
          <DialogClose as-child>
            <UIButton class="opus-command-palette__action" size="sm" variant="ghost">
              {{ messages.close }} <kbd v-if="closeOnEscape" aria-hidden="true">Esc</kbd>
            </UIButton>
          </DialogClose>
        </div>
      </slot>
    </div>
  </CommandPaletteFrame>
</template>

<style scoped>
.opus-command-palette {
  --opus-command-palette-label-height: 2rem;

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--opus-command-palette-gap, var(--opus-space-md));
  inline-size: min(100%, var(--opus-command-palette-width, 44rem));
  min-inline-size: 0;
  padding: 0;
}

.opus-command-palette--dialog {
  grid-template-rows: auto minmax(0, auto);
  gap: var(--opus-command-palette-gap, var(--opus-command-palette-dialog-gap, var(--opus-space-md)));
  min-block-size: 0;
}

.opus-command-palette__input {
  --opus-control-size-padding-inline: var(--opus-command-palette-padding-inline, var(--opus-space-md));

  box-sizing: border-box;
  inline-size: 100%;
}

.opus-command-palette__viewport {
  min-block-size: var(--opus-command-palette-min-height, min(6rem, 20dvh));
  max-block-size: var(--opus-command-palette-max-height, min(26rem, 52dvh));
  overflow: auto;
  overscroll-behavior: contain;
  /* The highlighted option stops below the group label that stays at the top. */
  scroll-padding-block-start: calc(var(--opus-command-palette-label-height) + var(--opus-space-2xs));
}

.opus-command-palette--dialog > .opus-command-palette__viewport {
  min-block-size: 0;
  /* The scrollbar takes its room from the padding of the dialog, so the rows end where the search field does. */
  margin-inline-end: calc(-1 * min(var(--opus-scroll-gutter), var(--opus-command-palette-dialog-padding, var(--opus-space-lg))));
}

.opus-command-palette__viewport-content {
  min-block-size: var(--opus-command-palette-min-height, min(6rem, 20dvh));
}

.opus-command-palette__viewport-content[data-empty] { display: grid; align-content: safe center; }
.opus-command-palette__viewport-content[data-empty] > .opus-command-palette__status:not(.opus-command-palette__status--error) {
  justify-content: center;
  text-align: center;
}

.opus-command-palette__results,
.opus-command-palette__group {
  display: grid;
  gap: var(--opus-space-2xs);
}

.opus-command-palette__results { gap: var(--opus-space-md); }

.opus-command-palette__label {
  position: sticky;
  z-index: 1;
  inset-block-start: 0;
  box-sizing: border-box;
  min-block-size: var(--opus-command-palette-label-height);
  align-content: center;
  padding: var(--opus-space-xs) var(--opus-command-palette-padding-inline, var(--opus-space-md));
  color: var(--opus-color-text-muted);
  background: var(--opus-color-surface);
  font-size: var(--opus-font-size-body-sm);
  font-weight: var(--opus-font-weight-bold);
}

.opus-command-palette__option,
:slotted(.opus-command-palette__option) {
  display: flex;
  align-items: center;
  gap: var(--opus-space-sm);
  box-sizing: border-box;
  min-block-size: var(--opus-control-size-height);
  /* One line of text fits the height of the row at every size; more lines keep the padding. */
  padding: min(var(--opus-space-sm), var(--opus-control-size-padding-block)) var(--opus-command-palette-padding-inline, var(--opus-space-md));
  border: var(--opus-frame-border-width) solid transparent;
  border-radius: var(--opus-control-radius);
  color: var(--opus-color-text);
  font-size: var(--opus-control-size-font);
  cursor: pointer;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.opus-command-palette__option[aria-selected="true"],
:slotted(.opus-command-palette__option[aria-selected="true"]) { background: var(--opus-color-selected); }

.opus-command-palette__icon {
  --opus-icon-size: var(--opus-control-size-icon);

  color: var(--opus-color-accent-ink);
}

.opus-command-palette__item-text {
  display: grid;
  flex: 1 1 auto;
  min-inline-size: 0;
}

.opus-command-palette__detail {
  max-inline-size: min(13ch, 40%);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
  text-align: end;
}

.opus-command-palette__item-description,
.opus-command-palette__status {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
}

.opus-command-palette__item-description {
  font-size: max(var(--opus-font-size-caption), 0.875em);
}

.opus-command-palette__status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-xs);
  padding: var(--opus-space-sm);
}

.opus-command-palette__status--error {
  justify-content: space-between;
  margin-block-start: var(--opus-space-xs);
  border: var(--opus-frame-border-width) solid var(--opus-color-divider);
  border-radius: var(--opus-radius-sm);
}

.opus-command-palette__footer {
  --opus-command-palette-key-size: calc(var(--opus-space-lg) + var(--opus-space-xs));

  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  justify-self: end;
  gap: var(--opus-space-2xs);
  box-sizing: border-box;
  max-inline-size: 100%;
  padding: var(--opus-space-2xs) var(--opus-space-xs);
  border: var(--opus-frame-border-width) solid var(--opus-color-border);
  border-radius: var(--opus-radius-full);
  background: var(--opus-color-surface-floating);
  backdrop-filter: var(--opus-floating-surface-filter);
  box-shadow: var(--opus-shadow-elevated);
}

.opus-command-palette__action {
  --opus-control-size-height: calc(var(--opus-control-height-sm) - 3 * var(--opus-space-2xs));
  --opus-control-size-radius: var(--opus-radius-full);
  --opus-control-size-padding-block: 0;
  --opus-control-size-padding-inline: var(--opus-space-sm);

  font-weight: var(--opus-font-weight-medium);
}

.opus-command-palette__hint {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-xs);
  padding-inline: var(--opus-space-sm);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}

@media (width <= 36rem), (height <= 36rem) and (pointer: coarse) {
  .opus-command-palette--dialog {
    flex: 1 1 auto;
    grid-template-rows: auto minmax(0, 1fr);
    inline-size: min(100%, var(--opus-command-palette-width, 100%));
  }

  .opus-command-palette--dialog > .opus-command-palette__viewport {
    max-block-size: var(--opus-command-palette-max-height, none);
  }

  .opus-command-palette__hint { display: none; }
}

.opus-command-palette__footer kbd {
  display: inline-grid;
  flex: none;
  place-items: center;
  box-sizing: border-box;
  min-inline-size: calc(var(--opus-command-palette-key-size) + var(--opus-space-sm));
  block-size: var(--opus-command-palette-key-size);
  padding-inline: var(--opus-space-2xs);
  border: var(--opus-frame-border-width) solid var(--opus-color-divider);
  border-radius: var(--opus-radius-xs);
  color: var(--opus-color-text-muted);
  font: var(--opus-font-weight-regular) var(--opus-font-size-caption) / 1 var(--opus-font-mono);
}

.opus-command-palette__footer kbd[data-symbol] {
  min-inline-size: 0;
  inline-size: var(--opus-command-palette-key-size);
  padding-inline: 0;
  font: var(--opus-font-weight-regular) var(--opus-font-size-body) / 1 var(--opus-font-sans);
}
</style>
