<script setup lang="ts">
import { computed, type Component } from 'vue'
import { catalogExampleSets } from '#build/docs-catalog-examples.js'
import type { ArrangedCatalogSection } from '~/data/catalog-example-sections'

const { sections, wide } = defineProps<{
  sections: readonly ArrangedCatalogSection[]
  wide?: boolean
}>()

// Only the component guide page lists these examples, so its route names the guide whose loaders it needs.
const guide = String(useRoute().params.name)
const exampleSet = catalogExampleSets[guide]
if (!exampleSet && sections.length) throw new Error(`Missing catalog examples for ${guide}`)

// One pair per example keeps each loader the same function when the sections are arranged again.
const loaders = new Map<string, { preview: () => Promise<Component>; source: () => Promise<string | undefined> }>()
function exampleLoaders(id: string) {
  let entry = loaders.get(id)
  if (!entry) {
    const load = async () => {
      const set = await exampleSet!()
      if (!set.previews[id] || !set.sources[id]) throw new Error(`Missing catalog example: ${guide} / ${id}`)
      return set
    }
    entry = {
      preview: () => load().then(set => set.previews[id]!()),
      source: () => load().then(set => set.sources[id]!()),
    }
    loaders.set(id, entry)
  }
  return entry
}

const chapters = computed(() => sections.map(section => ({
  ...section,
  examples: section.examples.map(example => {
    const { preview, source } = exampleLoaders(example.id)
    return { ...example, load: preview, presentation: {
      id: example.id,
      title: example.title,
      description: example.description,
      source,
      wide,
      previewInlineSize: example.previewInlineSize,
      timeline: example.timeline,
    } }
  }),
})))
</script>

<template>
  <InternalExampleSection v-for="chapter in chapters" :id="chapter.id" :key="chapter.id" :title="chapter.title">
    <InternalDeferredExample
      v-for="example in chapter.examples"
      :key="example.id"
      :example="example.presentation"
      :framed="example.framed"
      :load="example.load"
      :restore="example.restore"
    />
  </InternalExampleSection>
</template>
