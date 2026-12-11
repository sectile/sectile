<script setup lang="ts">
import { catalogBySlug } from '~/data/catalog'
import { catalogExamplePreview, catalogPreviewFiles } from '~/data/guide-previews'

definePageMeta({
  key: (route) => String(route.params.name),
  validate: (route) => catalogBySlug.has(String(route.params.name)),
})

const sources = import.meta.glob<{ default?: string }>(
  ['../../components/catalog/*.vue', '../../components/catalog/sources/*.vue', '../../components/catalog/examples/*.vue'],
  { query: '?example-code&raw' },
)
const route = useRoute()
const entry = catalogBySlug.get(String(route.params.name))!
const sourcePath = `../../components/catalog/${catalogPreviewFiles(entry.slug).source}`
const [{ data: page, error }, { default: Preview }, { default: source }] = await Promise.all([
  useAsyncData(`catalog-page:${entry.slug}`, () => import('~/data/catalog-page').then(({ catalogPage }) => catalogPage(entry.slug))),
  catalogExamplePreview(entry.slug)(),
  sources[sourcePath]!(),
])
if (!page.value) throw createError({ statusCode: 500, message: `Missing component guide: ${entry.slug}`, cause: error.value })
const { title, description, framed, restore, chartGuides, exampleSections, parts, api } = page.value
if (chartGuides.length) {
  onMounted(() => watch(() => route.hash, async hash => {
    const id = hash.slice(1)
    const { chartArchiveDestination } = await import('~/data/chart-catalog')
    const moved = chartArchiveDestination(id)
    const destination = moved ? chartGuides.find(({ slug }) => slug === moved.slug) : id === 'chart-bar' ? chartGuides[1]
      : chartGuides.find(({ redirectTargets }) => redirectTargets.includes(id))
    if (destination) void navigateTo({
      path: destination.path,
      hash: moved ? `#${moved.id}` : id === 'chart-bar' ? '#basic-example' : hash,
      query: route.query,
    }, { replace: true })
  }, { immediate: true }))
}
</script>

<template>
  <div class="catalog-document">
    <InternalExampleSection id="usage" title="기본 사용법">
      <InternalGuideLinks v-if="chartGuides.length" :items="chartGuides" />
      <InternalCatalogExample
        :example="{
          id: 'basic-example',
          title,
          description,
          source,
          wide: entry.wide,
        }"
        :framed
        :restore
        :preview="Preview"
      />
    </InternalExampleSection>
    <InternalAdditionalSections>
      <InternalCatalogExamples
        v-if="exampleSections.length"
        :sections="exampleSections"
        :wide="entry.wide"
      />
      <InternalReference :component="entry.title" :api-name="entry.primaryApi" :parts="parts" :api="api" />
    </InternalAdditionalSections>
  </div>
</template>

<style scoped>
.catalog-document {
  container: catalog-document / inline-size;
  min-inline-size: 0;
}
</style>
