<script setup lang="ts">
import { shallowRef } from "vue";

const tags = shallowRef<readonly string[]>(["디자인"]);

const sample = "디자인, 접근성, 성능";
</script>

<template>
  <div class="example-actions">
    <code>{{ sample }}</code>
    <UICopyToClipboard :value="sample" v-slot="{ action, copied }">
      <UIButton size="sm" variant="outline" :action="action">{{ copied ? "복사됨" : "태그 복사" }}</UIButton>
    </UICopyToClipboard>
  </div>
  <UITagsInput v-model="tags" label="태그 붙여넣기" split-paste placeholder="복사한 태그 붙여넣기" />
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-sm);
}
</style>
