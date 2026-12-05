<script setup lang="ts">
import { PanelRight } from "@lucide/vue";
import { ref } from "vue";

const selected = ref(false);
</script>

<template>
  <UIDrawer
    trigger-label="오른쪽 드로어 열기"
    :trigger-icon="PanelRight"
    side="right"
    :swipe-to-dismiss="false"
    title="오른쪽 드로어"
    description="본문과 하단 동작을 함께 배치할 수 있습니다."
  >
    <template #body><UICheckbox v-model="selected" label="항목 선택" /></template>
    <template #footer-leading>{{ selected ? "1개 선택됨" : "선택 없음" }}</template>
    <template #actions="{ close }"><UIButton variant="outline" @click="close()">닫기</UIButton></template>
  </UIDrawer>
</template>
