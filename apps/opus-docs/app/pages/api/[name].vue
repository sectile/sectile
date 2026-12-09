<script setup lang="ts">
import { computed } from "vue";
import { docsTopicPages } from "~/data/docs-navigation";
import { guideExampleLink } from "~/data/guide-example-labels";
import { publicApiDeclaration, publicApiPath, publicApiSlug, resolveApiTypes } from "~/data/public-api";
import { catalogExampleLinks } from "~/data/catalog-example-sections";
import { items } from "#build/docs-public-api.js";
import { load } from "#build/docs-public-api-load.js";
import { types } from "#build/docs-public-api-types.js";

definePageMeta({
  key: route => route.path,
  validate: route => items.some(item => item.slug === route.params.name),
});

const route = useRoute();
const item = items.find(item => item.slug === route.params.name)!;
const { data: detail } = await useAsyncData(`docs-api:${item.slug}`, () => load(item.slug, item.name));
const declaration = computed(() => publicApiDeclaration(detail.value));
const signature = computed(() => detail.value?.signature)
const guideTopic = docsTopicPages.find(topic => "relatedApi" in topic && topic.relatedApi.some(name => name === item.name));
const guidePath = guideTopic?.path ?? (item.guide ? `/components/${item.guide}` : undefined);
const guideTarget = guidePath ? { path: guidePath, hash: item.guidePart ? `#${item.guidePart}` : "" } : undefined;
const importName = item.factory ?? item.name;
const importCode = `import { ${item.kind === "type" ? "type " : ""}${importName} } from "@connextable/ui"`;
const returnedComponents = items.filter(component => component.factory === item.name);
const sections = computed(() => {
  const members = detail.value?.members ?? [];
  function withLabel(member: typeof members[number], label: string) {
    const note = member.guideNote;
    const example = note?.example ?? (note && catalogExampleLinks(note.guide)[note.name]);
    return { member, label, example: note && example ? guideExampleLink(note.guide, example) : undefined };
  }
  const models = new Set(members.filter(member => member.name.startsWith("@update:")).map(member => member.name.slice(8)));
  const groups = [
    { id: "models", title: "모델", matches: (name: string) => models.has(name) },
    { id: "props", title: "속성", matches: (name: string) => !name.startsWith("#") && !name.startsWith("@") && !models.has(name) },
    { id: "slots", title: "슬롯", matches: (name: string) => name.startsWith("#") },
    { id: "events", title: "이벤트", matches: (name: string) => name.startsWith("@") },
  ];
  const memberGroups = groups.map(group => ({
    ...group,
    rows: members.filter(member => group.matches(member.name)).map(member => withLabel(member,
      group.id === "models" ? member.name === "model-value" ? "v-model" : `v-model:${member.name}` : member.name)),
  }));
  return [...memberGroups, {
    id: "transitions", title: "상태 전이", rows: (detail.value?.transitions ?? []).map(member => withLabel(member, member.name)),
  }, {
    id: "methods", title: "메서드", rows: (detail.value?.methods ?? []).map(member => withLabel(member, member.name)),
  }].filter(group => group.rows.length);
});

const typeAncestors = [item.slug];
const relatedTypes = computed(() => resolveApiTypes(types, [
  ...(detail.value?.relatedTypes ?? []),
  ...(detail.value?.members ?? []).flatMap(member => member.relatedTypes ?? []),
  ...(detail.value?.transitions ?? []).flatMap(member => member.relatedTypes ?? []),
  ...(detail.value?.methods ?? []).flatMap(member => member.relatedTypes ?? []),
], typeAncestors));
</script>

<template>
  <div class="docs-api">
    <PlaygroundExampleSection id="import" title="임포트">
      <PlaygroundCodeBlock class="docs-api__code docs-reference-frame" :code="importCode" language="typescript" label="임포트 코드" />
      <p v-if="item.factory">{{ item.name }}은 <UIAnchor :to="publicApiPath(publicApiSlug(importName))"><code>{{ importName }}</code></UIAnchor> 반환값에 포함됩니다.</p>
      <p v-if="guideTarget"><UIAnchor :to="guideTarget">사용법과 예제</UIAnchor></p>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection v-if="signature || declaration" id="signature"
      :title="signature ? '시그니처' : '타입 선언'">
      <p v-if="detail?.description"><DocsInlineText :text="detail.description" /></p>
      <template v-if="signature">
        <PlaygroundCodeBlock class="docs-api__code docs-reference-frame" :code="signature.code"
          language="typescript" :label="`${item.name} 시그니처`" />
        <p v-for="note in signature.notes" :key="note"><DocsInlineText :text="note" /></p>
      </template>
      <DocsDeclaration v-else-if="declaration" class="docs-api__code"
        :code="declaration" :summary="detail?.typeSummary" :label="item.name" />
    </PlaygroundExampleSection>
    <PlaygroundExampleSection v-if="returnedComponents.length" id="returned-components" title="반환 컴포넌트">
      <ul class="docs-index__items" role="list">
        <li v-for="part in returnedComponents" :key="part.name">
          <UIAnchor :to="publicApiPath(part.slug)"><code>{{ part.name }}</code></UIAnchor>
        </li>
      </ul>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection v-for="section in sections" :id="section.id" :key="section.id" :title="section.title">
      <dl class="docs-api__members docs-reference-frame" :data-api-component="item.name">
        <DocsReferenceRow v-for="({ member, label, example }, index) in section.rows"
          :id="`${section.id === 'transitions' ? 'transition' : 'member'}-${member.name}`" :key="member.name"
          :data-api-name="section.id === 'transitions' ? undefined : member.name"
          :data-transition-name="section.id === 'transitions' ? member.name : undefined" tabindex="-1"
          :name="label" :declaration="member" :content-id="`api-${section.id}-type-${index}`">
          <template #term>
            <code>{{ label }}</code>
            <code v-if="member.eventName && label.slice(1) !== member.eventName">{{ member.eventName }}</code>
            <span v-if="member.required">필수</span>
          </template>
          <template #default>
            <div v-if="member.guideNote?.default !== undefined" class="docs-api__default">기본값 <code>{{ member.guideNote.default }}</code></div>
            <p v-if="member.description"><DocsInlineText :text="member.description" /></p>
            <UIAnchor v-if="example" data-guide-example-link :to="example.to">
              {{ example.label }}
            </UIAnchor>
          </template>
        </DocsReferenceRow>
      </dl>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection v-if="relatedTypes.length" id="types" title="관련 타입">
      <ul class="docs-reference-types" role="list">
        <DocsReferenceType v-for="type in relatedTypes" :key="type.key" :item="type" :ancestors="typeAncestors" />
      </ul>
    </PlaygroundExampleSection>
  </div>
</template>

<style scoped>
.docs-api :is(.docs-api__code, .docs-api__members) {
  margin: 0;
}

.docs-api__code {
  min-inline-size: 0;
}

.docs-api__members > div { padding: var(--ui-space-md); }
.docs-api__members > div + div { border-block-start: 1px solid var(--ui-color-divider); }
.docs-api__members :deep(.docs-reference-row > :is(dt, dd)) { overflow-wrap: anywhere; }
.docs-api__members :deep(.docs-reference-row > dt) { font-weight: 650; }
.docs-api__members dt > span,
.docs-api__default { color: var(--ui-color-text-muted); font-size: var(--ui-font-size-metadata); }
.docs-api__members dt > span { margin-inline-start: var(--ui-space-sm); }
.docs-api__members dd p { margin-block: var(--ui-space-xs); }
</style>
