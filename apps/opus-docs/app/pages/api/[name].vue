<script setup lang="ts">
import { computed } from "vue";
import { catalogBySlug } from "~/data/catalog";
import { catalogGuides } from "~/data/catalog-guides";
import { standaloneApi } from "~/data/standalone-references";
import { stateApiNotes, type ApiNote } from "~/data/catalog-reference";
import { guideExampleLabel } from "~/data/guide-example-labels";
import { publicApiPath, publicApiSlug } from "~/data/public-api";
import referenceExamples from "virtual:catalog-reference-examples";
import { items, load } from "#build/docs-public-api.js";

definePageMeta({
  key: route => route.path,
  validate: route => items.some(item => item.slug === route.params.name),
});

const route = useRoute();
const item = items.find(item => item.slug === route.params.name)!;
const { data: detail } = await useAsyncData(`docs-api:${item.slug}`, () => load[item.slug]!());
const guidePath = item.guide ? `/components/${item.guide}` : undefined;
const guideTarget = guidePath ? { path: guidePath, hash: item.guidePart ? `#${item.guidePart}` : "" } : undefined;
const importName = item.factory ?? item.name;
const importCode = `import { ${item.kind === "type" ? "type " : ""}${importName} } from "@connextable/ui"`;
const returnedComponents = items.filter(component => component.factory === item.name);
const notes = new Map<string, ApiNote>();
let overview: ApiNote | undefined;

if (item.guide) {
  const guide = item.guide;
  const guideName = catalogBySlug.get(guide)?.title ?? guide.split("-").map(part => part[0]!.toUpperCase() + part.slice(1)).join("");
  const guideNotes = { ...stateApiNotes(guide), ...catalogGuides[guide]?.api, ...standaloneApi[guide] };
  for (const [key, value] of Object.entries(guideNotes)) {
    const note = { example: referenceExamples[guide]?.[key], ...(typeof value === "string" ? { description: value } : value) };
    if (key === item.name || key.startsWith(`${item.name}(`)) overview = note;
    if (note.owner ? note.owner !== item.name : item.name !== guideName) continue;
    for (const field of (note.label ?? key).split(/\s+\/\s+/)) {
      const name = field === "v-model" ? "model-value" : field.replace(/^v-model:/, "");
      notes.set(name, note);
    }
  }
}

const sections = computed(() => {
  const members = detail.value?.members ?? [];
  const models = new Set(members.filter(member => member.name.startsWith("@update:")).map(member => member.name.slice(8)));
  const groups = [
    { id: "models", title: "모델", matches: (name: string) => models.has(name) },
    { id: "props", title: "속성", matches: (name: string) => !name.startsWith("#") && !name.startsWith("@") && !models.has(name) },
    { id: "slots", title: "슬롯", matches: (name: string) => name.startsWith("#") },
    { id: "events", title: "이벤트", matches: (name: string) => name.startsWith("@") },
  ];
  const memberGroups = groups.map(group => ({
    ...group,
    rows: members.filter(member => group.matches(member.name)).map(member => ({
      ...member,
      label: group.id === "models" ? member.name === "model-value" ? "v-model" : `v-model:${member.name}` : member.name,
      note: notes.get(member.name),
    })),
  }));
  return [...memberGroups, {
    id: "methods", title: "메서드", rows: (detail.value?.methods ?? []).map(member => ({
      ...member, label: member.name, note: notes.get(member.name),
    })),
  }].filter(group => group.rows.length);
});

const relatedTypes = computed(() => {
  const matches = new Set([
    ...(detail.value?.members ?? []).map(member => member.type),
    ...(detail.value?.methods ?? []).map(member => member.type),
    ...(detail.value?.signatures ?? []),
    detail.value?.declaration,
    detail.value?.type,
  ].flatMap(text => text?.match(/\b[A-Za-z][A-Za-z\d_]*/g) ?? []));
  return items.filter(type => type.kind === "type" && type.name !== item.name && matches.has(type.name));
});
</script>

<template>
  <div class="docs-api">
    <PlaygroundExampleSection id="import" title="임포트">
      <PlaygroundCodeBlock class="docs-api__code docs-reference-frame" :code="importCode" language="typescript" label="임포트 코드" />
      <p v-if="item.factory">{{ item.name }}은 <UIAnchor :to="publicApiPath(publicApiSlug(importName))"><code>{{ importName }}</code></UIAnchor> 반환값에 포함됩니다.</p>
      <p v-if="guideTarget"><UIAnchor :to="guideTarget">사용법과 예제</UIAnchor></p>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection v-if="detail?.signatures?.length || detail?.declaration || detail?.type" id="signature"
      :title="item.kind === 'type' ? '타입 선언' : '시그니처'">
      <p v-if="overview?.description || detail.description">{{ overview?.description ?? detail.description }}</p>
      <PlaygroundCodeBlock v-for="(signature, index) in detail.signatures" :key="signature"
        class="docs-api__code docs-reference-frame" :code="signature" language="typescript" :label="`${item.name} 시그니처 ${index + 1}`" />
      <PlaygroundCodeBlock v-if="detail.declaration || detail.type"
        class="docs-api__code docs-reference-frame" :code="detail.declaration ?? detail.type" language="typescript" :label="`${item.name} 선언`" />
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
        <DocsReferenceRow v-for="row in section.rows" :id="`member-${row.name}`" :key="row.name" :data-api-name="row.name" tabindex="-1"
          :type="row.type" :name="row.label">
          <template #term>
            <code>{{ row.label }}</code>
            <span v-if="row.required">필수</span>
          </template>
          <template #default>
            <div v-if="row.note?.default !== undefined" class="docs-api__default">기본값 <code>{{ row.note.default }}</code></div>
            <p v-if="row.note">{{ row.note.description }}</p>
            <UIAnchor v-if="item.guide && guidePath && row.note?.example" :to="{ path: guidePath, hash: `#${row.note.example}` }">
              {{ guideExampleLabel(item.guide, row.note.example) }}
            </UIAnchor>
          </template>
        </DocsReferenceRow>
      </dl>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection v-if="relatedTypes.length" id="types" title="관련 타입">
      <ul class="docs-index__items" role="list">
        <li v-for="type in relatedTypes" :key="type.name">
          <UIAnchor :to="publicApiPath(type.slug)"><code>{{ type.name }}</code></UIAnchor>
        </li>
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

.docs-api__code + .docs-api__code { margin-block-start: var(--ui-space-sm); }
.docs-api__members > div { padding: var(--ui-space-md); }
.docs-api__members > div + div { border-block-start: 1px solid var(--ui-color-divider); }
.docs-api__members :deep(.docs-reference-row > :is(dt, dd)) { overflow-wrap: anywhere; }
.docs-api__members :deep(.docs-reference-row > dt) { font-weight: 650; }
.docs-api__members dt > span,
.docs-api__default { color: var(--ui-color-text-muted); font-size: var(--ui-font-size-metadata); }
.docs-api__members dt > span { margin-inline-start: var(--ui-space-sm); }
.docs-api__members dd p { margin-block: var(--ui-space-xs); }
</style>
