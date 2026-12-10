<script setup lang="ts" generic="Item extends CommandPaletteItem">
import { Search } from '@lucide/vue'
import { createSequence } from '@sectile/core/sequence'
import { computed, ref, useId, useTemplateRef, watch, type HTMLAttributes } from 'vue'
import { isCompositionKey } from '../../utils/composition-key'
import UIItemIcon from '../shared/UIItemIcon.vue'
import UIButton from '../button/UIButton.vue'
import { useControlValue } from '../shared/control-model'
import type { ControlSize } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import { useShortcuts } from '../headless/keyboard-shortcuts'
import UISpinner from '../progress/UISpinner.vue'
import UIInput from '../text-input/UIInput.vue'
import type { InputExpose } from '../text-input/text-input.contracts'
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
  mode?: 'inline' | 'dialog'
  title?: string
  open?: boolean | undefined
  defaultOpen?: boolean
  shortcut?: string | false
  shortcutTarget?: HTMLElement | null
}>(), {
  active: true, size: 'lg', clearable: true,
  mode: 'inline', open: undefined, defaultOpen: false, shortcut: 'Mod+K',
})
const query = defineModel<string>({ default: '' })
const emit = defineEmits<{ select: [item: Item]; 'update:open': [open: boolean] }>()
const slots = defineSlots<{
  trigger?(scope: { open: boolean }): unknown
  item?(scope: { item: Item; highlighted: boolean }): unknown
  option?(scope: { item: Item; bindings: HTMLAttributes; select(): void }): unknown
  footer?(scope: { selected: Item | undefined; select(): void; close?: (() => void) | undefined }): unknown
}>()

const messages = useMessages('menu', menuMessages)
const searchLabel = computed(() => props.label ?? messages.value.search)
const dialog = computed(() => props.mode === 'dialog')
const { value: open, set: setOpen } = useControlValue(() => props.open, props.defaultOpen, value => emit('update:open', value))
const active = computed(() => props.active && (!dialog.value || open.value))
const results = useCommandPalette({ groups: () => props.groups, query, active })
const prefix = useId()
const list = `${prefix}-results`
const optionId = (group: string, item: Item) => `${prefix}-${encodeURIComponent(JSON.stringify([group, item.id]))}`
const options = computed(() => results.value.flatMap(group => group.items.map(item => ({ id: optionId(group.id, item), item }))))
const navigation = computed(() => createSequence(Array.from(options.value.keys()), { maxItems: Math.max(1, options.value.length) }))
const activeOption = ref<string>()
const palette = useTemplateRef<HTMLElement>('palette')
const search = useTemplateRef<Pick<InputExpose, 'element' | 'focus'>>('search')
const viewport = useTemplateRef<HTMLDivElement>('viewport')
const inputElement = computed(() => {
  if (typeof HTMLInputElement === 'undefined') return
  const element = search.value?.element
  return element && element instanceof HTMLInputElement ? element : undefined
})
const selected = computed(() => options.value.find(option => option.id === activeOption.value) ?? options.value[0])
const failures = computed(() => results.value.filter(group => group.retry))
const pending = computed(() => results.value.some(group => group.status === 'pending'))
defineExpose<CommandPaletteExpose>({ get inputElement() { return inputElement.value } })
watch([query, active], () => {
  activeOption.value = undefined
  viewport.value?.scrollTo({ top: 0 })
}, { flush: 'sync' })
watch(open, visible => {
  if (dialog.value && !visible) query.value = ''
})

useShortcuts(() => props.shortcut ? { [props.shortcut]: {
  allowInEditable: true,
  handler() {
    if (open.value) search.value?.focus({ preventScroll: true })
    else setOpen(true)
  },
} } : {}, {
  target: () => {
    if (!dialog.value || !props.shortcut) return null
    if (open.value && palette.value) return palette.value
    return props.shortcutTarget === undefined ? document : props.shortcutTarget
  },
})

function move(event: KeyboardEvent, direction: -1 | 1) {
  if (isCompositionKey(event) || !selected.value) return
  event.preventDefault()
  const current = options.value.indexOf(selected.value)
  const movement = navigation.value.move(current, direction, 'wrap')
  const next = options.value[movement.kind === 'found' ? movement.id : current]!
  activeOption.value = next.id
  if (event.currentTarget && event.currentTarget instanceof HTMLElement) {
    event.currentTarget.ownerDocument.getElementById(next.id)?.scrollIntoView({ block: 'nearest' })
  }
}

function choose(event: KeyboardEvent) {
  if (isCompositionKey(event) || !selected.value) return
  event.preventDefault()
  selectActive()
}

function selectActive() {
  const option = selected.value
  if (!option) return
  if (option.item.href && !slots.option) {
    const link = viewport.value?.ownerDocument.getElementById(option.id)
    if (link) {
      link.click()
      return
    }
  }
  selectItem(option.item)
}

function close() {
  setOpen(false)
}

function selectItem(item: Item) {
  emit('select', item)
  if (dialog.value) close()
}

function onOptionClick(event: MouseEvent, item: Item) {
  if (item.href && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return
  selectItem(item)
}

function optionBindings(group: string, item: Item): HTMLAttributes {
  const id = optionId(group, item)
  return {
    id,
    class: 'ui-command-palette__option',
    role: 'option',
    tabindex: -1,
    'aria-selected': id === selected.value?.id,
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
  <CommandPaletteFrame :dialog :open :title="title ?? searchLabel" :input-element="dialog ? inputElement : undefined" @update:open="setOpen">
    <template v-if="$slots['trigger']" #trigger><slot name="trigger" :open /></template>
    <div ref="palette" v-bind="$attrs" class="ui-command-palette" :class="{ 'ui-command-palette--dialog': dialog }" :data-size="size">
      <UIInput :id="`${prefix}-input`" ref="search" v-model="query" class="ui-command-palette__input" :label="searchLabel" :placeholder="placeholder"
        :icon="Search" variant="soft" :size="size" :clearable="clearable" :clear-label="clearLabel"
        role="combobox" aria-autocomplete="list"
        :aria-controls="list" :aria-expanded="active" :aria-activedescendant="selected?.id"
        autocomplete="off" @keydown.down="move($event, 1)" @keydown.up="move($event, -1)" @keydown.enter="choose" />
      <div ref="viewport" class="ui-command-palette__viewport ui-scrollbar">
        <div class="ui-command-palette__viewport-content" :data-empty="!options.length || undefined">
          <div :id="list" role="listbox" :aria-label="searchLabel" :aria-busy="pending" class="ui-command-palette__results">
            <div v-for="group in results" :key="group.id" v-show="group.items.length" class="ui-command-palette__group"
              role="group" :aria-label="group.label">
              <div class="ui-command-palette__label" aria-hidden="true">{{ group.label }}</div>
              <template v-for="item in group.items" :key="item.id">
                <slot name="option" :item :bindings="optionBindings(group.id, item)" :select="() => selectItem(item)">
                  <component :is="item.href ? CommandPaletteLink : 'div'" v-bind="optionBindings(group.id, item)" :href="item.href || undefined"
                    @click="onOptionClick($event, item)">
                    <slot name="item" :item :highlighted="optionId(group.id, item) === selected?.id">
                      <UIItemIcon v-if="item.icon" :icon="item.icon" class="ui-command-palette__icon" />
                      <span class="ui-command-palette__item-text">
                        <span>{{ item.label }}</span>
                        <small v-if="item.description" class="ui-command-palette__item-description">{{ item.description }}</small>
                      </span>
                      <small v-if="item.detail" class="ui-command-palette__detail">{{ item.detail }}</small>
                    </slot>
                  </component>
                </slot>
              </template>
            </div>
          </div>
          <div v-if="pending" class="ui-command-palette__status" role="status"><UISpinner /> {{ messages.searching }}</div>
          <div v-else-if="!options.length && !failures.length" class="ui-command-palette__status" role="status">{{ messages.noResults }}</div>
          <div v-for="group in failures" :key="group.id" class="ui-command-palette__status ui-command-palette__status--error">
            <span role="status">{{ messages.searchFailed(group.label) }}</span>
            <UIButton size="sm" variant="outline" @click="retrySearch(group.retry)">{{ messages.retry }}</UIButton>
          </div>
        </div>
      </div>
      <slot name="footer" :selected="selected?.item" :select="selectActive" :close="dialog ? close : undefined">
        <div v-if="dialog" class="ui-command-palette__footer">
          <span class="ui-command-palette__hint" aria-hidden="true"><kbd data-symbol>↑</kbd><kbd data-symbol>↓</kbd> {{ messages.navigate }}</span>
          <UIButton class="ui-command-palette__action" size="sm" variant="ghost" :disabled="!selected" @click="selectActive">
            {{ messages.open }} <kbd data-symbol aria-hidden="true">↵</kbd>
          </UIButton>
          <UIButton class="ui-command-palette__action" size="sm" variant="ghost" @click="close">
            {{ messages.close }} <kbd aria-hidden="true">Esc</kbd>
          </UIButton>
        </div>
      </slot>
    </div>
  </CommandPaletteFrame>
</template>

<style scoped>
.ui-command-palette {
  --ui-command-palette-icon-size: 1.25rem;
  --ui-command-palette-row-height: var(--ui-control-height);

  display: grid;
  gap: var(--ui-command-palette-gap, var(--ui-space-md));
  inline-size: min(100%, var(--ui-command-palette-width, 44rem));
  min-inline-size: 0;
}

.ui-command-palette--dialog {
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(0, auto);
  gap: var(--ui-command-palette-gap, var(--ui-command-palette-dialog-gap, var(--ui-space-md)));
  min-block-size: 0;
}

.ui-command-palette[data-size="sm"] {
  --ui-command-palette-icon-size: 1rem;
  --ui-command-palette-row-height: var(--ui-control-height-small);
}

.ui-command-palette__input {
  --ui-control-size-padding-inline: var(--ui-command-palette-padding-inline, var(--ui-space-md));
  --ui-control-size-icon: var(--ui-command-palette-icon-size);

  box-sizing: border-box;
  inline-size: 100%;
}

.ui-command-palette__viewport {
  min-block-size: var(--ui-command-palette-min-height, min(6rem, 20dvh));
  max-block-size: var(--ui-command-palette-max-height, min(26rem, 52dvh));
  overflow: auto;
  overscroll-behavior: contain;
}

.ui-command-palette--dialog > .ui-command-palette__viewport { min-block-size: 0; }

.ui-command-palette__viewport-content {
  min-block-size: var(--ui-command-palette-min-height, min(6rem, 20dvh));
}

.ui-command-palette__viewport-content[data-empty] { display: grid; align-content: safe center; }
.ui-command-palette__viewport-content[data-empty] > .ui-command-palette__status:not(.ui-command-palette__status--error) {
  justify-content: center;
  text-align: center;
}

.ui-command-palette__results,
.ui-command-palette__group {
  display: grid;
  gap: var(--ui-space-2xs);
}

.ui-command-palette__results { gap: var(--ui-space-md); }

.ui-command-palette__label {
  padding: var(--ui-space-xs) var(--ui-command-palette-padding-inline, var(--ui-space-md));
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  font-weight: 650;
}

.ui-command-palette__option,
:slotted(.ui-command-palette__option) {
  display: flex;
  align-items: center;
  gap: var(--ui-space-sm);
  box-sizing: border-box;
  min-block-size: var(--ui-command-palette-row-height);
  padding: var(--ui-space-sm) var(--ui-command-palette-padding-inline, var(--ui-space-md));
  border: var(--ui-frame-border-width) solid transparent;
  border-radius: var(--ui-control-radius);
  color: var(--ui-color-text);
  cursor: pointer;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.ui-command-palette__option[aria-selected="true"],
:slotted(.ui-command-palette__option[aria-selected="true"]) { background: var(--ui-color-selected); }

.ui-command-palette__icon {
  --ui-icon-size: var(--ui-command-palette-icon-size);

  color: var(--ui-color-accent);
}

.ui-command-palette__item-text {
  display: grid;
  flex: 1 1 auto;
  min-inline-size: 0;
}

.ui-command-palette__detail {
  max-inline-size: min(13ch, 40%);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
  text-align: end;
}

.ui-command-palette__item-description,
.ui-command-palette__status {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}

.ui-command-palette__status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-xs);
  padding: var(--ui-space-sm);
}

.ui-command-palette__status--error {
  justify-content: space-between;
  margin-block-start: var(--ui-space-xs);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-sm);
}

.ui-command-palette__footer {
  --ui-command-palette-key-size: calc(var(--ui-space-lg) + var(--ui-space-xs));

  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  justify-self: end;
  gap: var(--ui-space-2xs);
  box-sizing: border-box;
  max-inline-size: 100%;
  padding: var(--ui-space-2xs) var(--ui-space-xs);
  border: var(--ui-frame-border-width) solid var(--ui-color-border);
  border-radius: var(--ui-radius-full);
  background: var(--ui-color-surface-floating);
  backdrop-filter: var(--ui-floating-surface-filter);
  box-shadow: var(--ui-shadow-elevated);
}

.ui-command-palette__action {
  --ui-control-size-height: calc(var(--ui-control-height-small) - 3 * var(--ui-space-2xs));
  --ui-control-size-radius: var(--ui-radius-full);
  --ui-control-size-padding-block: 0;
  --ui-control-size-padding-inline: var(--ui-space-sm);

  font-weight: 500;
}

.ui-command-palette__hint {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-xs);
  padding-inline: var(--ui-space-sm);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
}

@media (width <= 36rem), (height <= 36rem) and (pointer: coarse) {
  .ui-command-palette--dialog {
    flex: 1 1 auto;
    grid-template-rows: auto minmax(0, 1fr);
    inline-size: min(100%, var(--ui-command-palette-width, 100%));
  }

  .ui-command-palette--dialog > .ui-command-palette__viewport {
    max-block-size: var(--ui-command-palette-max-height, none);
  }

  .ui-command-palette__hint { display: none; }
}

.ui-command-palette__footer kbd {
  display: inline-grid;
  flex: none;
  place-items: center;
  box-sizing: border-box;
  min-inline-size: calc(var(--ui-command-palette-key-size) + var(--ui-space-sm));
  block-size: var(--ui-command-palette-key-size);
  padding-inline: var(--ui-space-2xs);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-xs);
  color: var(--ui-color-text-muted);
  font: var(--ui-font-size-caption) / 1 var(--ui-font-mono);
}

.ui-command-palette__footer kbd[data-symbol] {
  min-inline-size: 0;
  inline-size: var(--ui-command-palette-key-size);
  padding-inline: 0;
  font: 400 var(--ui-font-size-body) / 1 var(--ui-font-sans);
}
</style>
