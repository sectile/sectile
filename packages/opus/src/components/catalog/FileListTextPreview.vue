<script setup lang="ts">
import { Download } from "@lucide/vue";
import { watch } from "vue";
import UIButton from "../button/UIButton.vue";
import { useAsyncAction } from "../headless/async-action-controller";
import { fileListTextPreviewBytes, readFileListText } from "./file-list-text";
import { UIDialog } from "./panel-composition";

const { fileId, name, url, downloadUrl, opener } = defineProps<{
  fileId: string;
  name: string;
  url: string;
  downloadUrl?: string;
  opener?: HTMLElement;
}>();

const open = defineModel<boolean>("open", { required: true });
const { state, run, cancel } = useAsyncAction(readFileListText);
watch([open, () => fileId, () => url], ([visible]) => {
  cancel();
  if (visible) void run(url);
}, { immediate: true });
</script>

<template>
  <UIDialog v-model:open="open" :title="name" :restore-focus-target="opener" panel-class="ui-file-list-text-preview">
    <template #body>
      <p v-if="state.status === 'pending'" class="ui-file-list-text-preview__status" role="status">텍스트를 불러오는 중입니다.</p>
      <div v-else-if="state.status === 'failed'">
        <p class="ui-file-list-text-preview__status" role="alert">텍스트를 불러오지 못했습니다.</p>
        <UIButton variant="outline" size="sm" @click="run(url)">다시 시도</UIButton>
      </div>
      <template v-else-if="state.status === 'succeeded'">
        <p v-if="state.result.truncated" class="ui-file-list-text-preview__status" role="status">
          파일의 처음 {{ fileListTextPreviewBytes / 1024 }} KiB를 표시합니다.
        </p>
        <pre v-if="state.result.text" class="ui-file-list-text-preview__text">{{ state.result.text }}</pre>
        <p v-else class="ui-file-list-text-preview__status">파일이 비어 있습니다.</p>
      </template>
    </template>
    <template v-if="downloadUrl" #actions>
      <UIButton variant="outline" size="sm" :icon="Download" :href="downloadUrl" :download="name" external>다운로드</UIButton>
    </template>
  </UIDialog>
</template>

<style scoped>
:global(.ui-file-list-text-preview[data-part="content"]) {
  inline-size: min(48rem, calc(100dvw - 2 * var(--ui-space-md)));
}

.ui-file-list-text-preview__text {
  margin: 0;
  padding: var(--ui-space-md);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-surface-muted);
  font-family: var(--ui-font-mono);
  font-size: var(--ui-font-size-body-sm);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.ui-file-list-text-preview__status {
  margin-block: 0 var(--ui-space-sm);
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
}
</style>
