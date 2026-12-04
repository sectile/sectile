<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { shallowRef } from "vue";

const nodes = shallowRef<readonly { id: string; parentID: string | null }[]>([
  { id: "available", parentID: null },
  { id: "chosen", parentID: null },
  { id: "이메일", parentID: "available" },
  { id: "메시지", parentID: "available" },
  { id: "모바일", parentID: "chosen" },
]);
const proposal = shallowRef<typeof nodes.value>();
const transferHandlers = defineComponentHandlers("Transfer", {
  "update:nodes"(next) {
    proposal.value = next;
  },
});

const approveHandlers = defineComponentHandlers("Button", {
  click() {
    if (proposal.value) nodes.value = proposal.value;
    proposal.value = undefined;
  },
});
</script>

<template>
  <div class="ui-field">
    <UITransfer
      controlled
      :nodes="nodes"
      source-id="available"
      target-id="chosen"
      source-label="사용 가능한 채널"
      target-label="선택한 채널"
      v-bind="transferHandlers"
    />
    <div class="example-actions example-actions--footer">
      <UIButton size="sm" :disabled="!proposal" v-bind="approveHandlers">이동 승인</UIButton>
    </div>
  </div>
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-sm);
}

.example-actions--footer {
  min-block-size: var(--ui-control-height-small);
  padding-block-start: var(--ui-space-sm);
  border-block-start: 1px solid var(--ui-color-divider);
}

:where(table, [role="table"], [role="grid"], [role="treegrid"], [data-ui-tabular-scroll]) + .example-actions--footer {
  margin-block-start: var(--ui-space-sm);
}

.example-actions--footer > output {
  flex: 1 1 12rem;
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  font-variant-numeric: tabular-nums;
}
</style>
