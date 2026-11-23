<script setup lang="ts">
import { UICascadeList } from "@connextable/ui";
import { ref } from "vue";

const nodes = [
  { id: "asia", parentID: null },
  { id: "kr", parentID: "asia" },
  { id: "jp", parentID: "asia" },
  { id: "seoul", parentID: "kr" },
  { id: "busan", parentID: "kr" },
  { id: "tokyo", parentID: "jp" },
  { id: "osaka", parentID: "jp" },
];
const labels: Record<string, string> = { asia: "아시아", kr: "한국", jp: "일본", seoul: "서울", busan: "부산", tokyo: "도쿄", osaka: "오사카" };
const levels = ["권역", "국가", "도시"];

const region = ref<string | null>("tokyo");
</script>
<template>
  <UICascadeList v-model="region" :nodes="nodes" :column-labels="levels" :text-value="id => labels[id] ?? id" label="배송 지역" />
</template>
