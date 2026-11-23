<script setup lang="ts">
import { UICombobox, UIInput } from "@connextable/ui";
import { computed, ref, useId } from "vue";

const inputId = useId();
const query = ref("");
const open = ref(false);
const environments = [
  { id: "production", label: "운영" },
  { id: "stage", label: "검증" },
  { id: "development", label: "개발" },
];
const policies = {
  matches: (label: string, query: string) => label.toLowerCase().includes(query.trim().toLowerCase()),
};

const editorValue = computed({
  get: () => query.value,
  set(value: string) {
    query.value = value;
    open.value = true;
  },
});
</script>

<template>
  <div class="ui-field">
    <label :for="inputId">실행 환경</label>
    <UICombobox
      v-model:input-value="query"
      v-model:open="open"
      :items="environments"
      :policies="policies"
      label="실행 환경"
      empty-label="일치하는 환경이 없습니다"
    >
      <template #editor>
        <UIInput :id="inputId" v-model="editorValue" placeholder="이름으로 검색" />
      </template>
    </UICombobox>
  </div>
</template>
