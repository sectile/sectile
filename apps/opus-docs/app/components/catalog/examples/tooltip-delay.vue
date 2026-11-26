<script setup lang="ts">
import { ref } from "vue";
import { createTooltipGroup } from "@connextable/ui";
import { Copy, Download, Link } from "@lucide/vue";

const group = createTooltipGroup({ skipDelay: 300 });
const tools = [
  { label: "복사", icon: Copy, description: "선택한 텍스트를 복사합니다." },
  { label: "다운로드", icon: Download, description: "문서를 PDF로 저장합니다." },
  { label: "링크", icon: Link, description: "이 문서를 열 수 있는 링크입니다." },
];
const grouped = ref(true);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="grouped" variant="outline" size="sm" label="도구 사이 대기 생략" />
    </template>
    <div class="tool-row">
      <UITooltip v-for="tool in tools" :key="tool.label" :group="grouped ? group : undefined" :open-delay="650" side="top">
        <UITooltipTrigger as-child>
          <UIButton variant="outline" :icon="tool.icon" :label="tool.label" />
        </UITooltipTrigger>
        <UITooltipContent>{{ tool.description }}</UITooltipContent>
      </UITooltip>
    </div>
  </PlaygroundExample>
</template>

<style scoped>
.tool-row {
  display: flex;
  gap: var(--ui-space-xs);
}
</style>
