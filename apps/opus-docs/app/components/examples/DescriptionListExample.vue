<script setup lang="ts">
import { ref, useId } from "vue";

const name = ref("프로젝트 A");
const nameId = useId();
const details = [
  { id: "name", label: "프로젝트 이름", controlId: nameId },
  { id: "status", label: "상태", value: "검토 중" },
  { id: "version", label: "버전", value: "1.0" },
  { id: "notes", label: "메모", value: null },
];
</script>

<template>
  <UIDescriptionList :items="details" empty-value="미지정">
    <template #label="{ item }">
      <template v-if="item.id === 'name'">{{ item.label }} <span aria-hidden="true">(필수)</span></template>
    </template>
    <template #value="{ item }">
      <UIInput v-if="item.id === 'name'" :id="nameId" v-model="name" required size="sm" />
      <UIBadge v-else-if="item.id === 'status'" tone="accent" dot>{{ item.value }}</UIBadge>
    </template>
  </UIDescriptionList>
</template>
