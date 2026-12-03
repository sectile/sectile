<script setup lang="ts">
import { defineComponentHandlers, useAsyncAction } from "@connextable/ui";
import { computed, ref } from "vue";
import { publicApiDeclaration, publicApiPath, resolveApiTypes, type PublicApiTypeReference } from "~/data/public-api";
import { preparePlaygroundCodeHighlight } from "~/utils/playground-code-highlight";
import { load, types } from "#build/docs-public-api.js";

const props = defineProps<{ item: PublicApiTypeReference; ancestors?: readonly string[] }>();
const open = ref(false);
const ancestors = computed(() => [...(props.ancestors ?? []), props.item.key]);
const { state, run: prepare } = useAsyncAction(async () => {
  const detail = await load[props.item.key]?.();
  const declaration = publicApiDeclaration(detail);
  if (!declaration) throw new Error(`Missing type declaration for ${props.item.name}`);
  return {
    description: detail?.description,
    related: resolveApiTypes(types, detail?.relatedTypes ?? [], ancestors.value),
    highlight: await preparePlaygroundCodeHighlight(declaration, "typescript"),
  };
});
const preview = computed(() => state.value.status === "succeeded" ? state.value.result : undefined);

const typeDisclosureHandlers = defineComponentHandlers("Disclosure", {
  async "onUpdate:modelValue"(value: boolean) {
    if (value && !preview.value && (await prepare(undefined)).status !== "succeeded") return;
    open.value = value;
  },
});
</script>

<template>
  <UIDisclosure as="li" class="docs-reference-type" :model-value="open" v-bind="typeDisclosureHandlers">
    <div class="docs-reference-type__header">
      <UIDisclosureTrigger class="docs-reference-type__trigger" size="sm" variant="ghost"
        :loading="state.status === 'pending'" :aria-label="`${item.name} 선언 ${open ? '접기' : '펼치기'}`">
        <code>{{ item.name }}</code>
      </UIDisclosureTrigger>
      <UIAnchor v-if="item.slug" :to="publicApiPath(item.slug)" :aria-label="`${item.name} 전체 선언 보기`" class="docs-reference-type__link">
        전체 선언
      </UIAnchor>
    </div>
    <p v-if="state.status === 'failed'" class="docs-reference-type__error" role="status">
      선언을 불러오지 못했습니다. 타입 이름을 눌러 다시 시도할 수 있습니다.
    </p>
    <UIDisclosureContent flush lazy-mount>
      <div v-if="preview" class="docs-reference-type__preview">
        <p v-if="preview.description"><DocsInlineText :text="preview.description" /></p>
        <PlaygroundCodeBlock class="docs-reference-frame" :prepared="preview.highlight" :label="`${item.name} 선언`" />
        <ul v-if="preview.related.length" class="docs-reference-types docs-reference-type__nested"
          role="list" :aria-label="`${item.name}에서 참조하는 타입`">
          <DocsReferenceType v-for="related in preview.related" :key="related.key" :item="related" :ancestors="ancestors" />
        </ul>
      </div>
    </UIDisclosureContent>
  </UIDisclosure>
</template>

<style scoped>
.docs-reference-type {
  min-inline-size: 0;
}

.docs-reference-type__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-sm);
  padding-block: var(--ui-space-2xs);
}

.docs-reference-type__trigger {
  min-inline-size: 0;
}

.docs-reference-type__trigger code { overflow-wrap: anywhere; }

.docs-reference-type__link {
  flex: none;
  font-size: var(--ui-font-size-metadata);
}

.docs-reference-type__preview {
  display: grid;
  gap: var(--ui-space-sm);
  padding-block: var(--ui-space-xs) var(--ui-space-md);
}

.docs-reference-type__preview p,
.docs-reference-type__error {
  margin: 0;
  color: var(--ui-color-text-muted);
  overflow-wrap: anywhere;
}

.docs-reference-type__error { padding-block: var(--ui-space-xs); }

.docs-reference-type__nested {
  padding-inline-start: var(--ui-space-md);
}
</style>
