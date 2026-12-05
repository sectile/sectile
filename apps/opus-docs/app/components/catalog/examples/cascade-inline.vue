<script setup lang="ts">
import { Earth, Flag, MapPin } from "@lucide/vue";
import { ref } from "vue";

const nodes = [
  { id: "asia", parentID: null, icon: Earth },
  { id: "kr", parentID: "asia", icon: Flag },
  { id: "jp", parentID: "asia", icon: Flag },
  { id: "seoul", parentID: "kr", icon: MapPin },
  { id: "busan", parentID: "kr", icon: MapPin },
  { id: "tokyo", parentID: "jp", icon: MapPin },
  { id: "osaka", parentID: "jp", icon: MapPin },
];
const labels: Record<string, string> = {
  asia: "아시아", kr: "한국", jp: "일본", seoul: "서울", busan: "부산", tokyo: "도쿄", osaka: "오사카",
};
const region = ref<string | null>("seoul");
</script>

<template>
  <UICascadeSelect
    inline
    v-model="region"
    :nodes="nodes"
    :column-labels="['권역', '국가', '도시']"
    :text-value="id => labels[id] ?? id"
    label="배송 지역"
  />
</template>
