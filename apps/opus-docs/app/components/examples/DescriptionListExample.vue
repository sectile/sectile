<script setup lang="ts">
import { UIBadge, UIDescriptionList, UIInput } from "@connextable/ui";
import { ref, useId } from "vue";

const name = ref("입출고 확인 도장");
const nameId = useId();
const details = [
  { id: "name", label: "프로젝트 이름", controlId: nameId },
  { id: "status", label: "상태", value: "검토 중" },
  { id: "paper", label: "용지", value: "148 × 105 mm" },
  { id: "notes", label: "제작 메모", value: null },
];
</script>

<template>
  <UIDescriptionList class="description-demo" :items="details" empty-value="미지정">
    <template #value="{ item }">
      <UIInput v-if="item.id === 'name'" :id="nameId" v-model="name" size="sm" />
      <UIBadge v-else-if="item.id === 'status'" tone="accent" dot>{{ item.value }}</UIBadge>
    </template>
  </UIDescriptionList>
</template>

<style scoped>
.description-demo { inline-size: min(100%, 26rem); }
</style>
