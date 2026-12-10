<script setup lang="ts">
import type { FormCompositionDiagnostic } from "@connextable/ui";
import { ref, shallowRef } from "vue";

const connected = ref(true);
const diagnostics = shallowRef<readonly FormCompositionDiagnostic[]>([]);
</script>

<template>
  <div>
    <UISwitch v-model="connected" label="제목 입력 연결" />
    <UIForm @diagnostics-change="diagnostics = $event">
      <UIFormField name="title" label="제목">
        <UIInput v-if="connected" default-value="출시 일정" />
      </UIFormField>
      <UIFormSubmit>제출</UIFormSubmit>
    </UIForm>
    <output>
      {{ diagnostics.length ? diagnostics.map(({ fieldId, code }) => `${fieldId}: ${code}`).join(', ') : '구성 오류 없음' }}
    </output>
  </div>
</template>
