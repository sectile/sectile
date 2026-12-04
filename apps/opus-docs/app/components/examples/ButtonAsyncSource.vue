<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const { saveDraft } = defineProps<{ saveDraft: (title: string) => Promise<void> }>();
const draft = ref("다음 주 회의 안건");
const saved = ref("");
const pending = ref(false);
const failed = ref(false);

const saveHandlers = defineComponentHandlers("Button", {
  async click() {
    const title = draft.value.trim();
    if (!title || pending.value) return;
    pending.value = true;
    failed.value = false;
    try {
      await saveDraft(title);
      saved.value = title;
    } catch {
      failed.value = true;
    } finally {
      pending.value = false;
    }
  },
});
</script>

<template>
  <div class="draft-editor">
    <UIInput v-model="draft" label="초안 제목" :readonly="pending" />
    <UIButton :loading="pending" :disabled="!draft.trim()" v-bind="saveHandlers">
      {{ failed ? "다시 저장" : "초안 저장" }}
    </UIButton>
    <p v-if="failed" role="alert">초안을 저장하지 못했습니다.</p>
    <p v-if="saved"><strong>저장한 초안</strong> {{ saved }}</p>
  </div>
</template>

<style scoped>
.draft-editor { display: grid; justify-items: start; gap: var(--ui-space-sm); inline-size: min(100%, 22rem); }
.draft-editor p { margin: 0; }
</style>
