<script setup lang="ts">
import { computed } from 'vue'
import { docsTopicPages } from '~/data/docs-navigation'
import { publicApiDeclaration, publicApiPath, publicApiSlug, resolveApiTypes } from '~/data/public-api'
import { items } from '#build/docs-public-api.js'
import { load } from '#build/docs-public-api-load.js'
import { types } from '#build/docs-public-api-types.js'

definePageMeta({
  key: route => route.path,
  validate: route => items.some(item => item.slug === route.params.name),
})

const route = useRoute()
const item = items.find(item => item.slug === route.params.name)!
const { data: detail } = await useAsyncData(`docs-api:${item.slug}`, async () => {
  const [detail, { withMemberExampleLinks }] = await Promise.all([load(item.slug, item.name), import('~/data/api-example-links')])
  return detail && withMemberExampleLinks(detail)
})
const declaration = computed(() => publicApiDeclaration(detail.value))
const signature = computed(() => detail.value?.signature)
const guideTopic = docsTopicPages.find(topic => 'relatedApi' in topic && topic.relatedApi.some(name => name === item.name))
const guidePath = guideTopic?.path ?? (item.guide ? `/components/${item.guide}` : undefined)
const guideTarget = guidePath ? { path: guidePath, hash: item.guidePart ? `#${item.guidePart}` : '' } : undefined
const importName = item.factory ?? item.name
const importCode = `import { ${item.kind === 'type' ? 'type ' : ''}${importName} } from "@sectile/opus"`
const returnedComponents = items.filter(component => component.factory === item.name)
const sections = computed(() => {
  const members = detail.value?.members ?? []
  function withLabel(member: typeof members[number], label: string) {
    return { member, label, example: member.exampleLink }
  }
  const models = new Set(members.filter(member => member.name.startsWith('@update:')).map(member => member.name.slice(8)))
  const groups = [
    { id: 'models', title: '모델', matches: (name: string) => models.has(name) },
    { id: 'props', title: '속성', matches: (name: string) => !name.startsWith('#') && !name.startsWith('@') && !models.has(name) },
    { id: 'slots', title: '슬롯', matches: (name: string) => name.startsWith('#') },
    { id: 'events', title: '이벤트', matches: (name: string) => name.startsWith('@') },
  ]
  const memberGroups = groups.map(group => ({
    ...group,
    rows: members.filter(member => group.matches(member.name)).map(member => withLabel(member,
      group.id === 'models' ? member.name === 'model-value' ? 'v-model' : `v-model:${member.name}` : member.name)),
  }))
  return [...memberGroups, {
    id: 'methods', title: '메서드', rows: (detail.value?.methods ?? []).map(member => withLabel(member, member.name)),
  }].filter(group => group.rows.length)
})

const typeAncestors = [item.slug]
const relatedTypes = computed(() => resolveApiTypes(types, [
  ...(detail.value?.relatedTypes ?? []),
  ...(detail.value?.members ?? []).flatMap(member => member.relatedTypes ?? []),
  ...(detail.value?.methods ?? []).flatMap(member => member.relatedTypes ?? []),
], typeAncestors))
</script>

<template>
  <div class="internal-api">
    <InternalExampleSection id="import" title="임포트">
      <InternalCodeBlock class="internal-api__code internal-reference-frame" :code="importCode" language="typescript" label="임포트 코드" />
      <p v-if="item.factory">{{ item.name }}은 <UIAnchor :to="publicApiPath(publicApiSlug(importName))"><code>{{ importName }}</code></UIAnchor> 반환값에 포함됩니다.</p>
      <p v-if="guideTarget"><UIAnchor :to="guideTarget" underline="hover">사용법과 예제</UIAnchor></p>
    </InternalExampleSection>
    <InternalExampleSection v-if="signature || declaration" id="signature"
      :title="signature ? '시그니처' : '타입 선언'">
      <p v-if="detail?.description"><InternalInlineText :text="detail.description" /></p>
      <template v-if="signature">
        <InternalCodeBlock class="internal-api__code internal-reference-frame" :code="signature.code"
          language="typescript" :label="`${item.name} 시그니처`" />
        <p v-for="note in signature.notes" :key="note"><InternalInlineText :text="note" /></p>
      </template>
      <InternalDeclaration v-else-if="declaration" class="internal-api__code"
        :code="declaration" :summary="detail?.typeSummary" :html="detail?.declarationHtml" :label="item.name" />
    </InternalExampleSection>
    <InternalExampleSection v-if="returnedComponents.length" id="returned-components" title="반환 컴포넌트">
      <ul class="internal-index__items" role="list">
        <li v-for="part in returnedComponents" :key="part.name">
          <UIAnchor :to="publicApiPath(part.slug)" underline="hover"><code>{{ part.name }}</code></UIAnchor>
        </li>
      </ul>
    </InternalExampleSection>
    <InternalExampleSection v-for="section in sections" :id="section.id" :key="section.id" :title="section.title">
      <dl class="internal-api__members internal-reference-frame" :data-api-component="item.name">
        <InternalReferenceRow v-for="({ member, label, example }, index) in section.rows"
          :id="`member-${member.name}`" :key="member.name"
          :data-api-name="member.name" tabindex="-1"
          :name="label" :declaration="member" :content-id="`api-${section.id}-type-${index}`">
          <template #term>
            <code>{{ label }}</code>
            <code v-if="member.eventName && label.slice(1) !== member.eventName">{{ member.eventName }}</code>
            <span v-if="member.required">필수</span>
          </template>
          <template #default>
            <div v-if="member.guideNote?.default !== undefined" class="internal-api__default">기본값 <code>{{ member.guideNote.default }}</code></div>
            <p v-if="member.description"><InternalInlineText :text="member.description" /></p>
            <UIAnchor v-if="example" data-guide-example-link :to="example.to" underline="hover">
              {{ example.label }}
            </UIAnchor>
          </template>
        </InternalReferenceRow>
      </dl>
    </InternalExampleSection>
    <InternalExampleSection v-if="relatedTypes.length" id="types" title="관련 타입">
      <ul class="internal-reference-types" role="list">
        <InternalReferenceType v-for="type in relatedTypes" :key="type.key" :item="type" :ancestors="typeAncestors" />
      </ul>
    </InternalExampleSection>
  </div>
</template>

<style scoped>
.internal-api :is(.internal-api__code, .internal-api__members) {
  margin: 0;
}

.internal-api__code {
  min-inline-size: 0;
}

.internal-api__members > div { padding: var(--opus-space-md); }
.internal-api__members > div + div { border-block-start: 1px solid var(--opus-color-divider); }
.internal-api__members :deep(.internal-reference-row > :is(dt, dd)) { overflow-wrap: anywhere; }
.internal-api__members :deep(.internal-reference-row > dt) { font-weight: 650; }
.internal-api__members dt > code { font-size: var(--opus-font-size-metadata); }
.internal-api__members dt > span,
.internal-api__default { color: var(--opus-color-text-muted); font-size: var(--opus-font-size-metadata); }
.internal-api__members dt > span { margin-inline-start: var(--opus-space-sm); }
.internal-api__members dd p { margin-block: var(--opus-space-xs); }
</style>
