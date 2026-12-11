<script setup lang="ts">
import { defineComponentHandlers, useAsyncAction } from '@sectile/opus'
import { computed, ref, watch } from 'vue'
import { prepareInternalCodeHighlight } from '~/utils/internal-code-highlight'

// `html` is the build-time highlight of `code`; without it the declaration is highlighted when it first opens.
const props = defineProps<{ code: string; label: string; summary?: string; html?: string }>()
const open = ref(false)
const { state, run: prepare, cancel } = useAsyncAction((code: string) => prepareInternalCodeHighlight(code, 'typescript'))
const highlight = computed(() => props.html !== undefined
  ? { code: props.code, language: 'typescript' as const, gutter: false, html: props.html }
  : state.value.status === 'succeeded' && state.value.result.code === props.code ? state.value.result : undefined)

const declarationHandlers = defineComponentHandlers('Disclosure', {
  async 'update:modelValue'(value) {
    if (!value) {
      open.value = false
      return
    }
    if (!highlight.value && (await prepare(props.code)).status !== 'succeeded') return
    open.value = Boolean(highlight.value)
  },
})

watch(() => props.code, () => {
  cancel()
  open.value = false
}, { flush: 'sync' })
</script>

<template>
  <div v-if="summary" class="internal-declaration">
    <p class="internal-declaration__summary"><code>{{ summary }}</code></p>
    <UIDisclosure :model-value="open" v-bind="declarationHandlers">
      <UIDisclosureTrigger variant="ghost" size="sm" :loading="state.status === 'pending'"
        :aria-label="`${label} 전체 타입 선언`">
        전체 타입 선언
      </UIDisclosureTrigger>
      <p v-if="state.status === 'failed'" class="internal-declaration__error" role="status">
        타입 선언을 불러오지 못했습니다. 다시 열면 재시도합니다.
      </p>
      <UIDisclosureContent flush lazy-mount>
        <InternalCodeBlock v-if="highlight" class="internal-reference-frame" :prepared="highlight" :label="label" />
      </UIDisclosureContent>
    </UIDisclosure>
  </div>
  <InternalCodeBlock v-else-if="html !== undefined" class="internal-reference-frame" :prepared="highlight" :label="label" />
  <InternalCodeBlock v-else class="internal-reference-frame" :code="code" language="typescript" :label="label" />
</template>

<style scoped>
.internal-declaration {
  min-inline-size: 0;
}

.internal-declaration__summary {
  margin: 0 0 var(--opus-space-xs);
  overflow-wrap: anywhere;
}

.internal-declaration__error {
  margin-block: var(--opus-space-xs);
  color: var(--opus-color-text-muted);
}
</style>
