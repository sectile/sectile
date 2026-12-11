<script setup lang="ts">
import { defineComponentHandlers, useAsyncAction } from '@sectile/opus'
import { computed, ref } from 'vue'
import { publicApiDeclaration, publicApiPath, resolveApiTypes, type PublicApiTypeReference } from '~/data/public-api'
import { prepareInternalCodeHighlight } from '~/utils/internal-code-highlight'
import { load } from '#build/docs-public-api-load.js'
import { types } from '#build/docs-public-api-types.js'

const props = defineProps<{ item: PublicApiTypeReference; ancestors?: readonly string[] }>()
const open = ref(false)
const ancestors = computed(() => [...(props.ancestors ?? []), props.item.key])
const { state, run: prepare } = useAsyncAction(async () => {
  const detail = await load(props.item.key, props.item.name)
  const declaration = publicApiDeclaration(detail)
  if (!declaration) throw new Error(`Missing type declaration for ${props.item.name}`)
  return {
    description: detail?.description,
    related: resolveApiTypes(types, detail?.relatedTypes ?? [], ancestors.value),
    highlight: detail?.declarationHtml === undefined
      ? await prepareInternalCodeHighlight(declaration, 'typescript')
      : { code: declaration, language: 'typescript' as const, gutter: false, html: detail.declarationHtml },
  }
})
// Pointing at or focusing the trigger starts loading the declaration chunk before the click.
function preload() {
  if (!preview.value) load(props.item.key, props.item.name).catch(() => {})
}
const preview = computed(() => state.value.status === 'succeeded' ? state.value.result : undefined)

const typeDisclosureHandlers = defineComponentHandlers('Disclosure', {
  async 'update:modelValue'(value: boolean) {
    if (value && !preview.value && (await prepare(undefined)).status !== 'succeeded') return
    open.value = value
  },
})
</script>

<template>
  <UIDisclosure as="li" class="internal-reference-type" variant="outline"
    :model-value="open" v-bind="typeDisclosureHandlers">
    <div class="internal-reference-type__header" @pointerenter="preload" @focusin="preload">
      <UIDisclosureTrigger class="internal-reference-type__trigger" size="sm" variant="ghost"
        :loading="state.status === 'pending'" :aria-label="`${item.name} 선언 ${open ? '접기' : '펼치기'}`">
        <code>{{ item.name }}</code>
      </UIDisclosureTrigger>
      <UIAnchor v-if="item.slug" :to="publicApiPath(item.slug)" :aria-label="`${item.name} 전체 선언 보기`" class="internal-reference-type__link">
        전체 선언
      </UIAnchor>
    </div>
    <p v-if="state.status === 'failed'" class="internal-reference-type__error" role="status">
      선언을 불러오지 못했습니다. 해당 행을 눌러 다시 시도하세요.
    </p>
    <UIDisclosureContent divided flush lazy-mount>
      <div v-if="preview" class="internal-reference-type__preview">
        <p v-if="preview.description"><InternalInlineText :text="preview.description" /></p>
        <InternalCodeBlock class="internal-reference-frame" :prepared="preview.highlight" :label="`${item.name} 선언`" compact />
        <UIDisclosure v-if="preview.related.length">
          <UIDisclosureTrigger class="internal-reference-type__trigger internal-reference-type__related-trigger" size="sm" variant="ghost"
            :aria-label="`${item.name} 참조 타입 ${preview.related.length}개`">
            참조 타입 {{ preview.related.length }}개
          </UIDisclosureTrigger>
          <UIDisclosureContent flush lazy-mount>
            <ul class="internal-reference-types internal-reference-type__nested"
              role="list" :aria-label="`${item.name}에서 참조하는 타입`">
              <InternalReferenceType v-for="related in preview.related" :key="related.key" :item="related" :ancestors="ancestors" />
            </ul>
          </UIDisclosureContent>
        </UIDisclosure>
      </div>
    </UIDisclosureContent>
  </UIDisclosure>
</template>

<style scoped>
.internal-reference-type {
  --internal-reference-type-content-padding: var(--opus-space-md);

  min-inline-size: 0;
}

.internal-reference-type__header {
  display: flex;
}

.internal-reference-type[data-state="open"] > .internal-reference-type__header {
  border-start-start-radius: inherit;
  border-start-end-radius: inherit;
  background: var(--opus-color-surface-muted);
}

.internal-reference-type__trigger {
  flex: 1;
  min-inline-size: 0;
}

.internal-reference-type__trigger code { overflow-wrap: anywhere; }

.internal-reference-type__link {
  display: flex;
  flex: none;
  align-items: center;
  padding-inline: var(--opus-space-sm) var(--opus-space-md);
  font-size: var(--opus-font-size-metadata);
}

.internal-reference-type__preview {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--opus-space-sm);
  padding: var(--internal-reference-type-content-padding);
}

.internal-reference-type__preview p,
.internal-reference-type__error {
  margin: 0;
  color: var(--opus-color-text-muted);
  overflow-wrap: anywhere;
}

.internal-reference-type__error { padding: var(--internal-reference-type-content-padding); }

.internal-reference-type__related-trigger {
  inline-size: 100%;
}

.internal-reference-type__nested {
  gap: var(--opus-space-xs);
  padding-block-start: var(--opus-space-2xs);
}

.internal-reference-type__nested > .internal-reference-type {
  --internal-reference-type-content-padding: var(--opus-space-xs);
}
</style>
