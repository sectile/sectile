<script setup lang="ts">
import { defineFormHandlers, useAsyncAction } from "@connextable/ui";

const saveWork = useAsyncAction(async (_: void, { signal }) => {
  await new Promise(resolve => setTimeout(resolve, 900));
  signal.throwIfAborted();
});

const succeeded = defineModel<boolean>("succeeded", { default: false });

const { bindings: form } = defineFormHandlers({
  async submit() {
    const outcome = await saveWork.run();
    return outcome.status === "succeeded"
      ? { ok: true }
      : { ok: false, issues: [{ message: "저장하지 못했습니다. 다시 시도해 주세요." }] };
  },
});
</script>

<template>
  <UIForm v-bind="form" :transition="({ current }) => succeeded = current.submission.status === 'succeeded'">
    <div class="example-actions example-actions--column-gap-md">
      <UIFormSubmit v-slot="{ submitting }" size="sm">
        {{ submitting ? "저장 중" : "저장" }}
      </UIFormSubmit>
    </div>
  </UIForm>
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-sm);
}

.example-actions--column-gap-md {
  column-gap: var(--ui-space-md);
}
</style>
