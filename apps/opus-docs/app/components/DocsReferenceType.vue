<script setup lang="ts">
import { computed } from "vue";
import { publicApiPath } from "~/data/public-api";
import { items } from "#build/docs-public-api.js";

const props = defineProps<{ type?: string }>();
const linkedType = computed(() => {
  const name = props.type?.match(/^([A-Z]\w*)(?: \| undefined)?$/)?.[1];
  return name ? items.find(item => item.kind === "type" && item.name === name) : undefined;
});
</script>

<template>
  <UIAnchor v-if="linkedType" class="docs-reference-type__link" :to="publicApiPath(linkedType.slug)">
    {{ linkedType.name }} 선언 보기
  </UIAnchor>
</template>

<style scoped>
.docs-reference-type__link {
  margin-block-start: var(--ui-space-xs);
  font-size: var(--ui-font-size-metadata);
}
</style>
