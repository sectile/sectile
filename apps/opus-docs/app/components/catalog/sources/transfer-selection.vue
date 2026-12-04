<script setup lang="ts">
const nodes = [
  { id: "available", parentID: null },
  { id: "chosen", parentID: null },
  { id: "이메일", parentID: "available" },
  { id: "메시지", parentID: "available" },
  { id: "웹 푸시", parentID: "available" },
  { id: "모바일", parentID: "chosen" },
];

const sourceValue = defineModel<readonly string[]>("sourceValue", { default: () => [] });
</script>

<template>
  <div class="ui-field">
    <UITransfer
      v-model:source-value="sourceValue"
      :nodes="nodes"
      source-id="available"
      target-id="chosen"
      source-label="사용 가능한 채널"
      target-label="선택한 채널"
    />
  </div>
</template>
