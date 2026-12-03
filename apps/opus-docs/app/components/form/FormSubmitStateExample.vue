<script setup lang="ts">
import { defineComponentHandlers, useAsyncAction } from "@connextable/ui";
import { ref } from "vue";

const saveWork = useAsyncAction(async (_: void, { signal }) => {
  await new Promise(resolve => setTimeout(resolve, 900));
  signal.throwIfAborted();
});

const succeeded = ref(false);
const form = defineComponentHandlers("Form", {
  async "submit:form"() {
    const outcome = await saveWork.run();
    return outcome.status === "succeeded"
      ? { ok: true }
      : { ok: false, issues: [{ message: "저장하지 못했습니다. 다시 시도해 주세요." }] };
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm v-bind="form" :transition="({ current }) => succeeded = current.submission.status === 'succeeded'">
      <div class="example-actions example-actions--column-gap-md">
        <UIFormSubmit v-slot="{ submitting }" size="sm">
          {{ submitting ? "저장 중" : "저장" }}
        </UIFormSubmit>
      </div>
    </UIForm>
    <template #footer><output>{{ succeeded ? "저장했습니다." : "" }}</output></template>
  </PlaygroundExample>
</template>

<style scoped src="../catalog/example-actions.css" />
