<script setup lang="ts">
import { defineAsyncComponent, h, provide } from "vue";
import type { GuidePreview } from "~/data/guide-previews";
import { guideThumbnailKey } from "~/utils/guide-thumbnail";
import LayoutExamplePreview from "../examples/LayoutExamplePreview.vue";

const { preview } = defineProps<{ preview: GuidePreview }>();
const Preview = defineAsyncComponent({
  loader: async () => (await preview.load()).default,
  errorComponent: { render: () => h("small", "미리 보기를 불러오지 못했습니다.") },
});

provide(guideThumbnailKey, true);
</script>

<template>
  <LayoutExamplePreview v-if="preview.framing === 'layout'" :panels="preview.panels">
    <Preview v-bind="preview.previewProps" />
  </LayoutExamplePreview>
  <Preview v-else v-bind="preview.previewProps" />
</template>
