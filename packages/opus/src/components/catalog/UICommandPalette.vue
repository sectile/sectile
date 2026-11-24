<script setup lang="ts" generic="Item extends CommandPaletteItem">
import { computed, ref, useId, watch } from "vue";
import UIButton from "../button/UIButton.vue";
import UIInput from "../text-input/UIInput.vue";
import { useCommandPalette, type CommandPaletteGroup, type CommandPaletteItem } from "./useCommandPalette";

const props = withDefaults(defineProps<{
  groups: readonly CommandPaletteGroup<Item>[];
  active?: boolean;
  label?: string;
  placeholder?: string;
}>(), { active: true, label: "명령 검색" });
const query = defineModel<string>({ default: "" });
const emit = defineEmits<{ select: [item: Item] }>();
defineSlots<{ item?(scope: { item: Item; highlighted: boolean }): unknown }>();

const results = useCommandPalette(() => props.groups, { query, active: () => props.active });
const prefix = useId();
const list = `${prefix}-results`;
const optionId = (group: string, item: Item) => `${prefix}-${encodeURIComponent(JSON.stringify([group, item.id]))}`;
const options = computed(() => results.value.flatMap(group => group.items.map(item => ({ id: optionId(group.id, item), item }))));
const position = ref(0);
const selected = computed(() => options.value[position.value] ?? options.value[0]);
const pending = computed(() => results.value.some(group => group.status === "pending"));
watch(query, () => { position.value = 0; }, { flush: "sync" });

function move(event: KeyboardEvent, direction: number) {
  if (event.isComposing || !options.value.length) return;
  event.preventDefault();
  position.value = ((position.value + direction) % options.value.length + options.value.length) % options.value.length;
  const input = event.currentTarget as HTMLElement;
  input.ownerDocument.getElementById(selected.value!.id)?.scrollIntoView({ block: "nearest" });
}

function choose(event: KeyboardEvent) {
  if (event.isComposing || !selected.value) return;
  event.preventDefault();
  emit("select", selected.value.item);
}
</script>

<template>
  <div class="ui-command-palette">
    <UIInput v-model="query" :label="label" :placeholder="placeholder" role="combobox"
      :aria-controls="list" :aria-expanded="active" :aria-activedescendant="selected?.id"
      autocomplete="off" @keydown.down="move($event, 1)" @keydown.up="move($event, -1)" @keydown.enter="choose" />
    <div :id="list" role="listbox" :aria-label="label" :aria-busy="pending" class="ui-command-palette__results ui-scrollbar">
      <div v-for="group in results" :key="group.id" v-show="group.items.length" role="group" :aria-label="group.label">
        <div class="ui-command-palette__label" aria-hidden="true">{{ group.label }}</div>
        <div v-for="item in group.items" :id="optionId(group.id, item)" :key="item.id"
          role="option" :aria-selected="optionId(group.id, item) === selected?.id"
          @pointermove="position = options.findIndex(option => option.id === optionId(group.id, item))"
          @mousedown.prevent @click="emit('select', item)">
          <slot name="item" :item="item" :highlighted="optionId(group.id, item) === selected?.id">
            {{ item.label }}
            <small v-if="item.description">{{ item.description }}</small>
          </slot>
        </div>
      </div>
    </div>
    <div v-if="pending" role="status">검색 중…</div>
    <div v-else-if="!options.length && !results.some(group => group.retry)" role="status">검색 결과가 없습니다.</div>
    <div v-for="group in results.filter(group => group.retry)" :key="group.id">
      <span role="status">{{ group.label }} 검색에 실패했습니다.</span>
      <UIButton size="sm" variant="ghost" @click="group.retry?.()">다시 시도</UIButton>
    </div>
  </div>
</template>

<style scoped>
.ui-command-palette { display: grid; gap: var(--ui-space-sm); }
.ui-command-palette__results { max-block-size: min(18rem, 45dvh); overflow: auto; }
.ui-command-palette__label { padding: var(--ui-space-xs) var(--ui-space-sm); color: var(--ui-color-text-muted); }
.ui-command-palette [role="option"] {
  display: flex;
  justify-content: space-between;
  gap: var(--ui-space-md);
  padding: var(--ui-space-xs) var(--ui-space-sm);
  border-radius: var(--ui-radius-sm);
  cursor: pointer;
}
.ui-command-palette [role="option"][aria-selected="true"] { background: var(--ui-color-surface-hover); }
</style>
