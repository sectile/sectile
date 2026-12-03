<script setup lang="ts">
import { defineComponentHandlers, defineFormHandlers } from "@connextable/ui";
import { ref } from "vue";

const items = ref([{ id: 1, value: "" }]);
const submittedItems = ref<string[]>([]);
let nextId = 2;

const addItemHandlers = defineComponentHandlers("Button", {
  click() {
    items.value.push({ id: nextId++, value: "" });
  },
});

function removeItem(id: number) {
  items.value = items.value.filter((item) => item.id !== id);
}

const { bindings: form } = defineFormHandlers({
  submit({ value: values }) {
    submittedItems.value = Array.isArray(values.items) ? values.items.map(String) : [];
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="form">
      <div v-for="(item, index) in items" :key="item.id" class="dynamic-fields__row">
        <UIFormField :label="`항목 ${index + 1}`" :name="['items', index]" required>
          <UIInput v-model="item.value" />
        </UIFormField>
        <UIButton
          type="button"
          variant="outline"
          :label="`항목 ${index + 1} 삭제`"
          :disabled="items.length === 1"
          @click="removeItem(item.id)"
        >
          삭제
        </UIButton>
      </div>
      <div class="example-actions example-actions--column-gap-md">
        <UIButton type="button" size="sm" variant="outline" v-bind="addItemHandlers">항목 추가</UIButton>
        <UIButton type="submit" size="sm">제출</UIButton>
      </div>
    </UIForm>
    <template #footer><output><span v-if="submittedItems.length">제출한 항목 {{ submittedItems.join(", ") }}</span></output></template>
  </PlaygroundExample>
</template>

<style scoped>
.dynamic-fields__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: var(--ui-space-sm);
}
</style>

<style scoped src="../catalog/example-actions.css" />
