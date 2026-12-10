<script setup lang="ts">
import {
  Popover, PopoverAnchor, PopoverContent, PopoverPortal, actionFeature, createDOMActionSource, dataFeature, defineComponentContract,
  defineStyleRecipe, styleFeature, useDataSource, useOverlay,
} from "@connextable/ui";
import { computed, useId, useTemplateRef } from "vue";

type Customer = { readonly id: string; readonly label: string };
const props = defineProps<{ customers: readonly Customer[] }>();
const value = defineModel<string | null>({ default: null });
const sources = useDataSource({
  read: (_query: string) => props.customers,
}, { initial: { query: "", result: props.customers } });
const overlay = useOverlay({
  triggerInput: () => "",
  async load(query: string, { signal }) {
    const result = await sources.request(query);
    signal.throwIfAborted();
    if (result.status === "failed") throw result.error;
    return result.status === "succeeded" ? result.result : [];
  },
});

const recipe = defineStyleRecipe({
  slots: {
    trigger: { role: "field", slot: "root" },
    panel: { role: "selection-panel", slot: "root" },
    viewport: { role: "selection-panel", slot: "viewport" },
    option: { role: "choice-row", slot: "root" },
  },
});
const definition = defineComponentContract({
  name: "CustomerPicker", kind: "component",
  slots: ["trigger", "panel", "viewport", "option"],
  features: { style: styleFeature, action: actionFeature, data: dataFeature<string, readonly Customer[]>() },
});
const { bindings } = definition.bind({ style: { recipe }, data: sources, action: overlay.bind(() => "") });
const view = bindings.style.recipe();
const trigger = useTemplateRef<HTMLButtonElement>("trigger");
const origin = createDOMActionSource({ focusTarget: () => trigger.value, feedbackTarget: () => trigger.value });
const list = useId();
const selected = computed(() => bindings.data.snapshot.value.data?.result.find(customer => customer.id === value.value));

function choose(id: string) {
  value.value = id;
  return overlay.close();
}
</script>

<template>
  <Popover :controller="overlay">
    <template #default="{ ready, data }">
      <PopoverAnchor as-child>
        <button ref="trigger" v-bind="view.trigger" type="button" aria-label="고객 선택"
          :aria-expanded="overlay.open.value" :aria-busy="bindings.action.pending.value" :aria-controls="list"
          @click="overlay.open.value ? overlay.close() : bindings.action.invoke(origin)">
          {{ bindings.action.pending.value ? "불러오는 중…" : selected?.label ?? "고객을 선택해 주세요" }}
        </button>
      </PopoverAnchor>
      <PopoverPortal v-if="ready">
        <PopoverContent v-bind="view.panel">
          <div :id="list" v-bind="view.viewport" role="group" aria-label="고객">
            <button v-for="customer in data" :key="customer.id" v-bind="view.option" type="button"
              :aria-pressed="customer.id === value" @click="choose(customer.id)">
              {{ customer.label }}
            </button>
          </div>
        </PopoverContent>
      </PopoverPortal>
    </template>
  </Popover>
</template>
