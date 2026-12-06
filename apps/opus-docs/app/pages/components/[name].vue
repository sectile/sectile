<script setup lang="ts">
import { catalogBySlug } from "~/data/catalog";
import { catalogExamplePreview } from "~/data/guide-previews";
import { catalogExampleSourcePath, catalogGuides, catalogPrimaryPreview } from "~/data/catalog-guides";
import { chartArchiveDestination, chartGuideSlugs } from "~/data/chart-catalog";
import { describeCatalogPart } from "~/data/catalog-parts";
import { guideApiRows, helperGroup, type ReferenceRow } from "~/data/catalog-reference";
import { arrangeCatalogExamples, catalogExampleLinks } from "~/data/catalog-example-sections";

definePageMeta({
  key: (route) => String(route.params.name),
  validate: (route) => catalogBySlug.has(String(route.params.name)),
});

const sources = import.meta.glob<{ default?: string }>(
  ["../../components/catalog/*.vue", "../../components/catalog/sources/*.vue", "../../components/catalog/examples/*.vue"],
  { query: "?example-code&raw" },
);
const route = useRoute();
const entry = catalogBySlug.get(String(route.params.name))!;
const guide = catalogGuides[entry.slug];
const chartGuides = entry.slug === "chart" ? chartGuideSlugs.map(slug => {
  const { title, description } = catalogBySlug.get(slug)!;
  return { slug, path: `/components/${slug}`, title, description };
}) : [];
if (chartGuides.length) {
  onMounted(() => watch(() => route.hash, hash => {
    const id = hash.slice(1);
    const moved = chartArchiveDestination(id);
    const destination = moved ? chartGuides.find(({ slug }) => slug === moved.slug) : id === "chart-bar" ? chartGuides[1] : chartGuides.find(({ slug }) =>
      catalogGuides[slug]?.examples?.some(example => example.id === id)
      || (id !== "composition" && catalogGuides[slug]?.sections?.some(section => section.section === id)),
    );
    if (destination) void navigateTo({
      path: destination.path,
      hash: moved ? `#${moved.id}` : id === "chart-bar" ? "#basic-example" : hash,
      query: route.query,
    }, { replace: true });
  }, { immediate: true }));
}
const exampleSections = arrangeCatalogExamples(guide?.examples ?? [], guide?.sections);
const exampleIndex = exampleSections.flatMap(({ id, title, indexDescription }) => indexDescription
  ? [{ path: "#" + id, title, description: indexDescription }]
  : []);
const sourcePath = `../../components/catalog/${catalogExampleSourcePath(catalogPrimaryPreview(entry.slug), guide?.sourceFile)}`;
const [{ default: Preview }, sourceModule] = await Promise.all([catalogExamplePreview(entry.slug)(), sources[sourcePath]!()]);
const { default: source } = sourceModule;
const links = catalogExampleLinks(entry.slug);
const api: ReferenceRow[] = guideApiRows(entry.slug, guide?.api).map(row => ({ ...row, example: row.example ?? links[row.name] }));
const parts: ReferenceRow[] = [];
for (const name of entry.parts ?? []) {
  const description = describeCatalogPart(name);
  if (!description) throw new Error(`Missing reference description for ${entry.slug} / ${name}`);
  const row = { name, description, anchor: name, example: links[name] };
  const group = helperGroup(name);
  if (!group) {
    const duplicate = api.findIndex(item => item.name === name);
    if (duplicate === -1) parts.push(row);
    else {
      const [note] = api.splice(duplicate, 1);
      parts.push({ ...row, ...note, example: note?.example ?? row.example });
    }
    continue;
  }
  const existing = api.find(item => item.name === name || item.name.startsWith(`${name}(`));
  if (existing) Object.assign(existing, { anchor: name, group, example: existing.example ?? row.example });
  else api.push({ ...row, group });
}
</script>

<template>
  <div class="catalog-document">
    <PlaygroundExampleSection id="usage" title="기본 사용법">
      <DocsGuideLinks v-if="chartGuides.length" :items="chartGuides" class="catalog-example-index" />
      <nav v-if="guide?.exampleIndexTitle && exampleIndex.length" class="catalog-example-index" aria-labelledby="example-index">
        <PlaygroundExampleHeading id="example-index" :title="guide.exampleIndexTitle" />
        <DocsGuideLinks :items="exampleIndex" />
      </nav>
      <PlaygroundCatalogExample
        :example="{
          id: 'basic-example',
          title: guide?.title ?? entry.title,
          description: guide?.description,
          source,
          wide: entry.wide,
        }"
        :framed="guide?.framed"
        :restore="guide?.restore"
        :preview="Preview"
      />
    </PlaygroundExampleSection>
    <PlaygroundAdditionalSections>
      <PlaygroundCatalogExamples
        v-if="exampleSections.length"
        :sections="exampleSections"
        :wide="entry.wide"
      />
      <PlaygroundReference :component="entry.title" :api-name="entry.primaryApi" :parts="parts" :api="api" />
    </PlaygroundAdditionalSections>
  </div>
</template>

<style scoped>
.catalog-document {
  container: catalog-document / inline-size;
  min-inline-size: 0;
}

.catalog-example-index {
  margin-block-end: calc(var(--ui-space-lg) * 2);
}

</style>
