<script setup lang="ts">
import { UIForm, UIFormSubmit } from "@connextable/ui";
import { ref } from "vue";

async function save() {
  await new Promise<void>((resolve) => setTimeout(resolve, 900));
}
const succeeded = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" copy-footer>
    <UIForm @state-change="({ submission }: { submission: { status: string } }) => { succeeded = submission.status === 'succeeded' }" @submit="save">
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
