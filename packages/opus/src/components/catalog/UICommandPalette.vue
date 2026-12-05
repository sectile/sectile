<script setup lang="ts" generic="Item extends CommandPaletteItem">
import { Search } from "@lucide/vue";
import { createSequence } from "@sectile/core/sequence";
import { computed, ref, useId, useTemplateRef, watch, type HTMLAttributes } from "vue";
import { isCompositionKey } from "../../utils/composition-key";
import UIItemIcon from "../UIItemIcon.vue";
import UIButton from "../button/UIButton.vue";
import type { ControlSize } from "../control-recipes";
import UISpinner from "../progress/UISpinner.vue";
import UIInput from "../text-input/UIInput.vue";
import type { InputExpose } from "../text-input/input-expose";
import { useCommandPalette, type CommandPaletteExpose, type CommandPaletteGroup, type CommandPaletteItem } from "./command-search";

const props = withDefaults(defineProps<{
  groups: readonly CommandPaletteGroup<Item>[];
  active?: boolean;
  label?: string;
  placeholder?: string;
  size?: ControlSize;
  clearable?: boolean;
  clearLabel?: string;
}>(), { active: true, label: "명령 검색" });
const query = defineModel<string>({ default: "" });
const emit = defineEmits<{ "select": [context: { readonly value: Item }] }>();
defineSlots<{
  item?(scope: { item: Item; highlighted: boolean }): unknown;
  option?(scope: { item: Item; bindings: HTMLAttributes; select(): void }): unknown;
  footer?(scope: { selected: Item | undefined; select(): void }): unknown;
}>();

const results = useCommandPalette({ groups: () => props.groups, query, active: () => props.active });
const prefix = useId();
const list = `${prefix}-results`;
const optionId = (group: string, item: Item) => `${prefix}-${encodeURIComponent(JSON.stringify([group, item.id]))}`;
const options = computed(() => results.value.flatMap(group => group.items.map(item => ({ id: optionId(group.id, item), item }))));
const navigation = computed(() => createSequence(Array.from(options.value.keys()), { maxItems: Math.max(1, options.value.length) }));
const activeOption = ref<string>();
const search = useTemplateRef<Pick<InputExpose, "element" | "focus">>("search");
const viewport = useTemplateRef<HTMLDivElement>("viewport");
const selected = computed(() => options.value.find(option => option.id === activeOption.value) ?? options.value[0]);
const failures = computed(() => results.value.filter(group => group.retry));
const pending = computed(() => results.value.some(group => group.status === "pending"));
defineExpose<CommandPaletteExpose>({
  get inputElement() {
    const element = search.value?.element;
    return element && element instanceof HTMLInputElement ? element : undefined;
  },
});
watch([query, () => props.active], () => {
  activeOption.value = undefined;
  viewport.value?.scrollTo({ top: 0 });
}, { flush: "sync" });

function move(event: KeyboardEvent, direction: -1 | 1) {
  if (isCompositionKey(event) || !selected.value) return;
  event.preventDefault();
  const current = options.value.indexOf(selected.value);
  const movement = navigation.value.move(current, direction, "wrap");
  const next = options.value[movement.kind === "found" ? movement.id : current]!;
  activeOption.value = next.id;
  if (event.currentTarget && event.currentTarget instanceof HTMLElement) {
    event.currentTarget.ownerDocument.getElementById(next.id)?.scrollIntoView({ block: "nearest" });
  }
}

function choose(event: KeyboardEvent) {
  if (isCompositionKey(event) || !selected.value) return;
  event.preventDefault();
  selectActive();
}

function selectActive() {
  if (selected.value) emit("select", { value: selected.value.item });
}

function optionBindings(group: string, item: Item): HTMLAttributes {
  const id = optionId(group, item);
  return {
    id,
    class: "ui-command-palette__option",
    role: "option",
    tabindex: -1,
    "aria-selected": id === selected.value?.id,
    onPointermove: () => { activeOption.value = id; },
    onMousedown(event) {
      if (event.button === 0) event.preventDefault();
    },
  };
}

function retrySearch(retry?: () => unknown) {
  search.value?.focus({ preventScroll: true });
  void retry?.();
}
</script>

<template>
  <div class="ui-command-palette">
    <UIInput ref="search" v-model="query" :label="label" :placeholder="placeholder" :icon="Search" variant="soft"
      :size="size" :clearable="clearable" :clear-label="clearLabel"
      role="combobox" aria-autocomplete="list"
      :aria-controls="list" :aria-expanded="active" :aria-activedescendant="selected?.id"
      autocomplete="off" @keydown.down="move($event, 1)" @keydown.up="move($event, -1)" @keydown.enter="choose" />
    <div ref="viewport" class="ui-command-palette__viewport ui-scrollbar">
      <div :id="list" role="listbox" :aria-label="label" :aria-busy="pending" class="ui-command-palette__results">
        <div v-for="group in results" :key="group.id" v-show="group.items.length" class="ui-command-palette__group"
          role="group" :aria-label="group.label">
          <div class="ui-command-palette__label" aria-hidden="true">{{ group.label }}</div>
          <template v-for="item in group.items" :key="item.id">
            <slot name="option" :item="item" :bindings="optionBindings(group.id, item)" :select="() => emit('select', { value: item })">
              <div v-bind="optionBindings(group.id, item)" @click="emit('select', { value: item })">
                <slot name="item" :item="item" :highlighted="optionId(group.id, item) === selected?.id">
                  <span v-if="item.icon" class="ui-command-palette__icon"><UIItemIcon :icon="item.icon" /></span>
                  <span class="ui-command-palette__item-text">
                    <span class="ui-command-palette__item-name">{{ item.label }}</span>
                    <small v-if="item.description" class="ui-command-palette__item-description">{{ item.description }}</small>
                  </span>
                </slot>
              </div>
            </slot>
          </template>
        </div>
      </div>
      <div v-if="pending" class="ui-command-palette__status" role="status"><UISpinner /> 검색 중…</div>
      <div v-else-if="!options.length && !failures.length" class="ui-command-palette__status" role="status">검색 결과가 없습니다.</div>
      <div v-for="group in failures" :key="group.id" class="ui-command-palette__status ui-command-palette__status--error">
        <span role="status">{{ group.label }} 검색에 실패했습니다.</span>
        <UIButton size="sm" variant="outline" @click="retrySearch(group.retry)">다시 시도</UIButton>
      </div>
    </div>
    <slot name="footer" :selected="selected?.item" :select="selectActive" />
  </div>
</template>

<style scoped>
.ui-command-palette {
  display: grid;
  gap: var(--ui-command-palette-gap, var(--ui-space-sm));
  min-inline-size: 0;
}

.ui-command-palette__viewport {
  min-block-size: var(--ui-command-palette-min-height, min(12rem, 32dvh));
  max-block-size: var(--ui-command-palette-max-height, min(21rem, 48dvh));
  overflow: auto;
  overscroll-behavior: contain;
}

.ui-command-palette__results,
.ui-command-palette__group {
  display: grid;
  gap: var(--ui-space-2xs);
}

.ui-command-palette__results { gap: var(--ui-space-sm); }

.ui-command-palette__label {
  padding: var(--ui-space-xs) var(--ui-command-palette-padding-inline, var(--ui-space-sm));
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
  font-weight: 650;
}

.ui-command-palette__option,
:slotted(.ui-command-palette__option) {
  display: flex;
  align-items: center;
  gap: var(--ui-space-sm);
  box-sizing: border-box;
  min-block-size: var(--ui-control-height);
  padding: var(--ui-space-xs) var(--ui-space-sm);
  border-radius: var(--ui-radius-sm);
  cursor: pointer;
}

.ui-command-palette__option[aria-selected="true"],
:slotted(.ui-command-palette__option[aria-selected="true"]) { background: var(--ui-color-selected); }

.ui-command-palette__icon {
  display: grid;
  flex: none;
  place-items: center;
  inline-size: var(--ui-control-height-small);
  aspect-ratio: 1;
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-surface);
  color: var(--ui-color-accent);
}

.ui-command-palette__item-text {
  display: grid;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

.ui-command-palette__item-name { font-weight: 600; }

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
</style>
