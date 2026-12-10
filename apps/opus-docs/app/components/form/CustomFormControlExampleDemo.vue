<script setup lang="ts">
import { defineFormHandlers, defineStyleRecipe } from "@connextable/ui";
import { ref } from "vue";

const initial = "OPS-2026";

const reference = ref(initial);

const readonly = defineModel<boolean>("readonly", { default: false });

const disabled = defineModel<boolean>("disabled", { default: false });

const message = defineModel<string>("message", { default: "" });

const referenceInput = defineStyleRecipe({
  slots: { root: { role: "field", slot: "root" } },
  variants: { layout: { input: { root: { layout: "input" } } } },
  defaults: { layout: "input" },
})().root;

function updateReference(event: Event) {
  if (event instanceof InputEvent && event.isComposing) return;
  if (event.currentTarget instanceof HTMLInputElement) reference.value = event.currentTarget.value;
}

function resetReference() {
  reference.value = initial;
}

const { bindings: form } = defineFormHandlers({
  submit({ value: values }) {
    message.value = typeof values.reference === "string" ? `참조 번호 ${values.reference} 제출 완료` : "제출된 참조 번호 없음";
  },
  events: {
    reset() {
      message.value = "";
    },
  },
});
</script>

<template>
  <div>
    <UIForm v-bind="form">
      <UIFormField name="reference" label="정산 참조 번호" description="예시 OPS-2026" required :readonly="readonly" :disabled="disabled">
        <UIFormControl :get-value="() => reference" :reset="resetReference">
          <UIPrimitive as="input" v-bind="referenceInput" :value="reference" placeholder="OPS-2026"
            @input="updateReference" @compositionend="updateReference" />
        </UIFormControl>
      </UIFormField>
      <div class="example-actions example-actions--column-gap-md">
        <UIFormReset size="sm">초기화</UIFormReset>
        <UIFormSubmit size="sm">참조 번호 제출</UIFormSubmit>
      </div>
    </UIForm>
  </div>
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-sm);
}

.example-actions--column-gap-md {
  column-gap: var(--ui-space-md);
}
</style>
