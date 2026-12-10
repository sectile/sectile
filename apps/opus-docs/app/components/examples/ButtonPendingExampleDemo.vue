<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { onScopeDispose, ref } from "vue";

const pending = ref(false);

const completed = defineModel<number>("completed", { default: 0 });

const draft = ref("다음 주 회의 안건");

const saved = defineModel<string>("saved", { default: "" });

let timer: ReturnType<typeof setTimeout> | undefined;

const saveHandlers = defineComponentHandlers("Button", {
  click() {
    const title = draft.value.trim();
    if (!title || pending.value) return;
    pending.value = true;
    timer = setTimeout(() => {
      saved.value = title;
      completed.value++;
      pending.value = false;
    }, 1200);
  },
});

onScopeDispose(() => clearTimeout(timer));
</script>

<template>
  <div class="draft-editor">
    <UIInput v-model="draft" label="초안 제목" :readonly="pending" />
    <UIButton :loading="pending" :disabled="!draft.trim()" v-bind="saveHandlers">저장</UIButton>
  </div>
</template>

<style scoped>
.draft-editor { display: grid; justify-items: start; gap: var(--ui-space-sm); inline-size: min(100%, 22rem); }
</style>
