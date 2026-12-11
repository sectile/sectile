<script setup lang="ts">
import { Disclosure } from '@sectile/opus'
import { computed, ref } from 'vue'
import type { DeclaredApiMember } from '~/data/catalog-reference'
import { resolveApiTypes } from '~/data/public-api'
import { types } from '#build/docs-public-api-types.js'

const props = defineProps<{ name: string; declaration?: DeclaredApiMember; contentId: string }>()
const expandable = computed(() => Boolean(props.declaration))
const relatedTypes = computed(() => resolveApiTypes(types, props.declaration?.relatedTypes ?? []))
const open = ref(false)

function setOpen(value: boolean) {
  open.value = value
}

function toggleFromRow(event: MouseEvent) {
  if (!expandable.value || event.defaultPrevented || !(event.target instanceof Element)) return
  if (event.target.closest('a, button, .internal-reference-row__type')) return
  if (event.target.ownerDocument.getSelection()?.isCollapsed === false) return
  setOpen(!open.value)
}
</script>

<template>
  <component :is="expandable ? Disclosure : 'div'" class="internal-reference-row"
    :class="{ 'internal-reference-row--expandable': expandable }"
    v-bind="expandable ? { contentId, modelValue: open, 'onUpdate:modelValue': setOpen } : {}"
    @click="toggleFromRow">
    <dt>
      <slot name="term" />
      <UIDisclosureTrigger v-if="expandable" class="internal-reference-row__trigger" size="sm" variant="ghost"
        :aria-label="`${name} 타입 ${open ? '접기' : '보기'}`"
        :title="open ? '타입 접기' : '타입 보기'" />
    </dt>
    <dd><slot /></dd>
    <dd v-if="declaration" class="internal-reference-row__type">
      <UIDisclosureContent flush lazy-mount>
        <div class="internal-reference-row__code">
          <InternalDeclaration :code="declaration.type" :summary="declaration.typeSummary" :html="declaration.typeHtml"
            :label="declaration.name" />
        </div>
        <ul v-if="relatedTypes.length" class="internal-reference-types internal-reference-row__related" role="list" aria-label="관련 타입">
          <InternalReferenceType v-for="related in relatedTypes" :key="related.key" :item="related" />
        </ul>
      </UIDisclosureContent>
    </dd>
  </component>
</template>

<style scoped>
.internal-reference-row > :is(dt, dd) { margin: 0; }

.internal-reference-row:focus-visible {
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: calc(-1 * var(--opus-space-sm));
}

.internal-reference-row--expandable {
  position: relative;
  box-sizing: border-box;
  min-block-size: calc(var(--opus-control-height-small) + 2 * var(--opus-space-sm));
  cursor: pointer;
}

.internal-reference-row--expandable:hover:not(:target, :has(.internal-reference-row__type:hover)) {
  background: var(--opus-color-surface-hover);
}

.internal-reference-row--expandable > :is(dt, dd:not(.internal-reference-row__type)) {
  padding-inline-end: calc(var(--opus-control-height-small) + var(--opus-space-xs));
}

.internal-reference-row__trigger {
  position: absolute;
  inset-block-start: var(--opus-space-sm);
  inset-inline-end: var(--internal-reference-row-inset, var(--opus-space-md));
}

.internal-reference-row__type {
  grid-column: 1 / -1;
  min-inline-size: 0;
  cursor: auto;
}

.internal-reference-row__code {
  margin-block-start: var(--opus-space-sm);
}

.internal-reference-row__related { margin-block-start: var(--opus-space-sm); }
</style>
