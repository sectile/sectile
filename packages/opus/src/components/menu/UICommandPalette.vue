<script setup lang="ts" generic="Item extends CommandPaletteItem">
import { SearchIcon } from '../shared/icons'
import { createSequence } from '@sectile/core/sequence'
import { DialogClose, requestOpenChange, type PopupOpenChangeRequestDetails } from '@sectile/vue/dialog'
import { computed, ref, useId, useTemplateRef, watch, type HTMLAttributes } from 'vue'
import { isCompositionKey } from '../../utils/composition-key'
import UIItemIcon from '../shared/UIItemIcon.vue'
import UIButton from '../button/UIButton.vue'
import { outerAttrs } from '../shared/control.attributes'
import { useControlValue } from '../shared/control-model'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import { useShortcuts } from '../headless/keyboard-shortcuts'
import UIKbd from '../kbd/UIKbd.vue'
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
  /** Names the dialog, the search field and the results. */
  label?: string
  /** What an empty search field shows; the label without it. */
  placeholder?: string
  size?: ControlSize
  clearable?: boolean
  clearLabel?: string
} & ({
  /** Shows the palette as part of the page instead of in a dialog. */
  inline?: false
  open?: boolean | undefined
  defaultOpen?: boolean
  closeOnEscape?: boolean
  closeOnInteractOutside?: boolean
  unmountOnExit?: boolean
  shortcut?: string | false
  shortcutTarget?: HTMLElement | null
} | {
  inline: true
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
  /** A bar below the results. `item` is the highlighted one, or undefined while there is no result. */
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
const gutter = useScrollGutter(() => viewport.value)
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
  <CommandPaletteFrame ref="frame" :dialog :open :label="searchLabel" :input-element="dialog ? inputElement : undefined"
    :close-on-escape="closeOnEscape" :close-on-interact-outside="closeOnInteractOutside" :unmount-on-exit="unmountOnExit === true"
    @update:open="setOpen" @open-change-request="emit('openChangeRequest', $event)" @after-close="emit('afterClose')">
    <template v-if="$slots['trigger']" #trigger><slot name="trigger" :open /></template>
    <div ref="palette" v-bind="{ ...$attrs, ...outerAttrs($attrs), ...controlRecipe({ size }).root }" class="opus-command-palette"
      :class="dialog ? 'opus-command-palette--dialog' : 'opus-command-palette--inline'" :style="gutter">
      <UITextField :id="`${prefix}-input`" ref="search" v-model="query" class="opus-command-palette__input" :label="searchLabel" :placeholder="placeholder ?? searchLabel"
        :icon="SearchIcon" :size="size" :clearable="clearable" :clear-label="clearLabel"
        role="combobox" aria-autocomplete="list"
        :aria-controls="list" :aria-expanded="active" :aria-activedescendant="highlighted?.id"
        autocomplete="off" @keydown.down="move($event, 1)" @keydown.up="move($event, -1)" @keydown.enter="choose" />
      <div ref="viewport" class="opus-command-palette__viewport opus-scrollbar">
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
      <div v-if="$slots['footer']" class="opus-command-palette__footer">
        <slot name="footer" :item="highlighted?.item" :invoke="invokeHighlighted" :close="dialog ? close : undefined" />
      </div>
      <div v-else-if="dialog" class="opus-command-palette__footer opus-command-palette__footer--keys">
        <span class="opus-command-palette__hint" aria-hidden="true"><UIKbd shortcut="ArrowUp" /><UIKbd shortcut="ArrowDown" /> {{ messages.navigate }}</span>
        <UIButton class="opus-command-palette__open" size="xs" variant="ghost" :disabled="!highlighted" @click="invokeHighlighted">
          {{ messages.open }} <UIKbd shortcut="Enter" aria-hidden="true" />
        </UIButton>
        <DialogClose as-child>
          <UIButton class="opus-command-palette__close" size="xs" variant="ghost">
            {{ messages.close }} <UIKbd v-if="closeOnEscape" class="opus-command-palette__key" shortcut="Escape" aria-hidden="true" />
          </UIButton>
        </DialogClose>
      </div>
    </div>
  </CommandPaletteFrame>
</template>

<style scoped>
.opus-command-palette {
  --opus-command-palette-label-height: calc(var(--opus-control-height-xs) + var(--opus-space-xs));
  /* From a row to the edge of the palette. The scrollbar stands in this space, and both sides keep the same one. */
  --opus-command-palette-inset: max(var(--opus-space-sm), var(--opus-scroll-gutter));
  --opus-command-palette-row-padding: var(--opus-command-palette-padding-inline, var(--opus-space-md));
  /* The icon of the search field, the labels of the groups, the rows and the hint start at one line. */
  --opus-command-palette-text-inset: calc(var(--opus-command-palette-inset) + var(--opus-command-palette-row-padding));

  --opus-preferred-width: var(--opus-command-palette-width, 40rem);

  grid-template-rows: auto minmax(0, auto) auto;
  box-sizing: border-box;
  padding: 0;
}

.opus-command-palette--dialog { min-block-size: 0; }

.opus-command-palette--inline {
  --opus-preferred-frame: calc(2 * var(--opus-frame-border-width));

  border: var(--opus-frame-border-width) solid var(--opus-color-divider);
  border-radius: var(--opus-radius-lg);
  background: var(--opus-color-raised);
  overflow: clip;
}

.opus-command-palette--inline:has(input:focus-visible) {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: calc(-1 * var(--opus-focus-ring-width));
}

/* The palette is the frame of its search field. In a dialog nothing else can have the focus of the text, which the caret shows. */
.opus-command-palette__input {
  --opus-control-size-padding-inline: var(--opus-command-palette-text-inset);
  --opus-own-frame-border-width: 0px;

  box-sizing: border-box;
  inline-size: auto;
  margin-block: var(--opus-space-sm);
  /* The clear button, which has a smaller distance to its field, ends where the rows do. */
  margin-inline-end: calc(var(--opus-command-palette-inset) - var(--opus-control-size-inset));
  border: 0;
  background: none;
  box-shadow: none;
  outline: none;
}

/* The icon and the text of the search stand above those of the rows. */
.opus-command-palette__input :deep(.opus-control-edge--start) {
  --opus-control-edge-track: max-content;
  --opus-control-edge-outside: var(--opus-control-size-padding-inline);
  --opus-control-edge-inside: var(--opus-space-sm);
}

.opus-command-palette__viewport {
  box-sizing: border-box;
  min-block-size: var(--opus-command-palette-min-height, min(6rem, 20dvh));
  max-block-size: var(--opus-command-palette-max-height, min(26rem, 52dvh));
  padding-block-end: var(--opus-space-sm);
  padding-inline: var(--opus-command-palette-inset) calc(var(--opus-command-palette-inset) - var(--opus-scroll-gutter));
  border-block-start: var(--opus-frame-border-width) solid var(--opus-color-divider);
  overflow: auto;
  overscroll-behavior: contain;
  /* The highlighted option stops below the group label that stays at the top. */
  scroll-padding-block-start: calc(var(--opus-command-palette-label-height) + var(--opus-space-2xs));
}

.opus-command-palette--dialog > .opus-command-palette__viewport { min-block-size: 0; }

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

.opus-command-palette__results { gap: var(--opus-space-xs); }

.opus-command-palette__label {
  position: sticky;
  z-index: 1;
  inset-block-start: 0;
  box-sizing: border-box;
  min-block-size: var(--opus-command-palette-label-height);
  align-content: end;
  padding: 0 var(--opus-command-palette-row-padding) var(--opus-space-2xs);
  color: var(--opus-color-text-muted);
  background: var(--opus-color-raised);
  font-size: var(--opus-font-size-caption);
  font-weight: var(--opus-font-weight-medium);
}

.opus-command-palette__option,
:slotted(.opus-command-palette__option) {
  display: flex;
  align-items: center;
  gap: var(--opus-space-sm);
  box-sizing: border-box;
  min-block-size: var(--opus-control-size-height);
  /* One line of text fits the height of the row at every size; more lines keep the padding. */
  padding: min(var(--opus-space-sm), var(--opus-control-size-padding-block)) var(--opus-command-palette-row-padding);
  border-radius: var(--opus-radius-sm);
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

  color: var(--opus-color-text-muted);
}

/* The description stands beside the label and moves below it where both do not fit. */
.opus-command-palette__item-text {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: var(--opus-space-sm);
  min-inline-size: 0;
}

.opus-command-palette__detail {
  flex: none;
  max-inline-size: 40%;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-caption);
  text-align: end;
}

.opus-command-palette__item-description,
.opus-command-palette__status {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body);
}

.opus-command-palette__item-description {
  font-size: max(var(--opus-font-size-caption), 0.875em);
}

.opus-command-palette__status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-xs);
  padding: var(--opus-space-sm) var(--opus-command-palette-row-padding);
}

.opus-command-palette__status--error {
  justify-content: space-between;
  margin-block-start: var(--opus-space-xs);
  border: var(--opus-frame-border-width) solid var(--opus-color-divider);
  border-radius: var(--opus-radius-sm);
}

.opus-command-palette__footer {
  box-sizing: border-box;
  padding: var(--opus-space-sm) var(--opus-command-palette-text-inset);
  border-block-start: var(--opus-frame-border-width) solid var(--opus-color-divider);
}

.opus-command-palette__footer--keys {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: var(--opus-space-2xs);
  /* A button without a frame reaches past the line of the text, so that its own text ends there. */
  padding-inline-end: calc(var(--opus-command-palette-text-inset) - var(--opus-space-sm));
}

.opus-command-palette__hint {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-xs);
  margin-inline-end: auto;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-caption);
}

/* A finger opens a row by touching it and has no keys, so only the way out is left of the footer. */
@media (width <= 36rem), (pointer: coarse) {
  .opus-command-palette__footer--keys :is(.opus-command-palette__hint, .opus-command-palette__open, .opus-command-palette__key) { display: none; }
}

/* The dialog fills the screen, and its way out stands at the end of the search row. */
@media (width <= 36rem), (height <= 36rem) and (pointer: coarse) {
  .opus-command-palette--dialog {
    flex: 1 1 auto;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-rows: auto minmax(0, 1fr) auto;
    inline-size: 100%;
  }

  .opus-command-palette--dialog > .opus-command-palette__viewport { max-block-size: var(--opus-command-palette-max-height, none); }
  .opus-command-palette--dialog > .opus-command-palette__footer--keys { display: contents; }
  .opus-command-palette--dialog:has(> .opus-command-palette__footer--keys) > .opus-command-palette__input { grid-area: 1 / 1; }

  .opus-command-palette__footer--keys > .opus-command-palette__close {
    --opus-control-size-font: var(--opus-font-size-body);
    --opus-control-size-height: var(--opus-control-height-md);
    --opus-control-size-padding-inline: var(--opus-space-md);
    --opus-control-size-radius: var(--opus-radius-md);

    grid-area: 1 / 2;
    align-self: center;
    margin-inline-end: var(--opus-command-palette-inset);
  }
}
</style>
