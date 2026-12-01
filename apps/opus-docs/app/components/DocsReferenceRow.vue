<script setup lang="ts">
import { Disclosure } from "@connextable/ui";
import { computed, ref } from "vue";
import { referencedPublicTypes } from "~/data/public-api";
import { items } from "#build/docs-public-api.js";

const props = defineProps<{ name: string; type?: string }>();
const expandable = computed(() => Boolean(props.type?.trim()));
const relatedTypes = computed(() => referencedPublicTypes(items, [props.type]));
const open = ref(false);

function setOpen(value: boolean) {
  open.value = value;
}

function toggleFromRow(event: MouseEvent) {
  if (!expandable.value || event.defaultPrevented || !(event.target instanceof Element)) return;
  if (event.target.closest("a, button, .docs-reference-row__type")) return;
  if (event.target.ownerDocument.getSelection()?.isCollapsed === false) return;
  setOpen(!open.value);
}
</script>

<template>
  <component :is="expandable ? Disclosure : 'div'" class="docs-reference-row"
    :class="{ 'docs-reference-row--expandable': expandable }"
    v-bind="expandable ? { modelValue: open, 'onUpdate:modelValue': setOpen } : {}"
    @click="toggleFromRow">
    <dt>
      <slot name="term" />
      <UIDisclosureTrigger v-if="expandable" class="docs-reference-row__trigger" size="sm" variant="ghost"
        :aria-label="`${name} 타입 ${open ? '접기' : '보기'}`"
        :title="open ? '타입 접기' : '타입 보기'" />
    </dt>
    <dd><slot /></dd>
    <dd v-if="expandable" class="docs-reference-row__type">
      <UIDisclosureContent flush lazy-mount>
        <PlaygroundCodeBlock class="docs-reference-row__code docs-reference-frame" language="typescript" :code="type" :label="`${name} 타입`" />
        <ul v-if="relatedTypes.length" class="docs-reference-types docs-reference-row__related" role="list" aria-label="관련 타입">
          <DocsReferenceType v-for="related in relatedTypes" :key="related.slug" :item="related" />
        </ul>
      </UIDisclosureContent>
    </dd>
  </component>
</template>

<style scoped>
.docs-reference-row > :is(dt, dd) { margin: 0; }

.docs-reference-row:focus-visible {
  outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
  outline-offset: calc(-1 * var(--ui-space-sm));
}

.docs-reference-row--expandable {
  position: relative;
  box-sizing: border-box;
  min-block-size: calc(var(--ui-control-height-small) + 2 * var(--ui-space-sm));
  cursor: pointer;
}

.docs-reference-row--expandable:hover:not(:target, :has(.docs-reference-row__type:hover)) {
  background: var(--ui-color-surface-hover);
}

.docs-reference-row--expandable > :is(dt, dd:not(.docs-reference-row__type)) {
  padding-inline-end: calc(var(--ui-control-height-small) + var(--ui-space-xs));
}

.docs-reference-row__trigger {
  position: absolute;
  inset-block-start: var(--ui-space-sm);
  inset-inline-end: var(--docs-reference-row-inset, var(--ui-space-md));
}

.docs-reference-row__type {
  grid-column: 1 / -1;
  min-inline-size: 0;
  cursor: auto;
}

.docs-reference-row__code {
  margin-block-start: var(--ui-space-sm);
}

.docs-reference-row__related { margin-block-start: var(--ui-space-sm); }
</style>
