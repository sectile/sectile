<script setup lang="ts">
import { Disclosure } from "@connextable/ui";
import { computed, ref } from "vue";
import type { DeclaredApiMember } from "~/data/catalog-reference";
import { resolveApiTypes } from "~/data/public-api";
import { types } from "#build/docs-public-api.js";

const props = defineProps<{ name: string; declarations?: readonly DeclaredApiMember[] }>();
const expandable = computed(() => Boolean(props.declarations?.length));
const relatedTypes = computed(() => resolveApiTypes(types, props.declarations?.flatMap(member => member.relatedTypes ?? []) ?? []));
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
        <div v-for="member in declarations" :key="member.name" class="docs-reference-row__code">
          <code v-if="declarations && declarations.length > 1" class="docs-reference-row__member">{{ member.name }}</code>
          <PlaygroundCodeBlock class="docs-reference-frame" language="typescript" :code="member.type" :label="`${member.name} 타입`" />
        </div>
        <ul v-if="relatedTypes.length" class="docs-reference-types docs-reference-row__related" role="list" aria-label="관련 타입">
          <DocsReferenceType v-for="related in relatedTypes" :key="related.key" :item="related" />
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

.docs-reference-row__member {
  display: block;
  margin-block-end: var(--ui-space-2xs);
}

.docs-reference-row__related { margin-block-start: var(--ui-space-sm); }
</style>
