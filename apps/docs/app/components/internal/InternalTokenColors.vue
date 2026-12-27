<script setup lang="ts">
import { colorGroups, colorRoles, derivation, tokenInfoByVariable } from '~/data/docs-tokens'

defineProps<{
  light: Readonly<Record<string, string>>
  dark: Readonly<Record<string, string>>
}>()

const rows = (names: readonly string[]) => names.map((name) => {
  const info = tokenInfoByVariable.get(`--opus-${name}`)
  return { variable: `--opus-${name}`, name, role: colorRoles[name], path: info?.path, how: info ? derivation(info.defaultValue) : undefined }
})
</script>

<template>
  <div class="token-colors">
    <section v-for="group in colorGroups" :key="group.id" :aria-labelledby="`token-color-${group.id}`" class="token-colors__group">
      <header>
        <h3 :id="`token-color-${group.id}`">{{ group.label }}</h3>
        <p>{{ group.summary }}</p>
      </header>
      <ul role="list" class="token-colors__rows">
        <li v-for="row in rows(group.names)" :key="row.variable">
          <div class="token-colors__chips" aria-hidden="true">
            <!-- A pinned color scheme resolves the token in the stylesheet, so the chips paint before the values are read. -->
            <span class="token-colors__chip token-colors__chip--light" data-opus-color-scheme="light" :style="{ backgroundColor: `var(${row.variable})` }"></span>
            <span class="token-colors__chip token-colors__chip--dark" data-opus-color-scheme="dark" :style="{ backgroundColor: `var(${row.variable})` }"></span>
          </div>
          <div class="token-colors__meta">
            <code class="token-colors__name">{{ row.path }}</code>
            <span class="token-colors__role">{{ row.role }}</span>
          </div>
          <div class="token-colors__values">
            <code><span class="token-colors__scheme">밝게</span> {{ light[row.variable] }}</code>
            <code><span class="token-colors__scheme">어둡게</span> {{ dark[row.variable] }}</code>
            <span v-if="row.how" class="token-colors__how">{{ row.how }}</span>
            <span v-else class="token-colors__how token-colors__how--base">기준색</span>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.token-colors {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));
  gap: var(--opus-space-3xl) var(--opus-space-3xl);
}

.token-colors__group h3 {
  margin: 0;
  font-size: var(--opus-font-size-lg);
}

.token-colors__group p {
  margin: var(--opus-space-xs) 0 var(--opus-space-md);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
}

.token-colors__rows {
  margin: 0;
  padding: 0;
  list-style: none;
  border-block-start: 1px solid var(--opus-color-divider);
}

.token-colors__rows > li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  grid-template-areas: 'chips meta' 'chips values';
  gap: var(--opus-space-2xs) var(--opus-space-md);
  padding-block: var(--opus-space-sm);
  border-block-end: 1px solid var(--opus-color-divider);
}

.token-colors__chips {
  grid-area: chips;
  display: grid;
  grid-template-columns: 1.5rem 1.5rem;
  overflow: hidden;
  align-self: start;
  block-size: 2.75rem;
  border-radius: var(--opus-radius-sm);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--opus-color-text) 12%, transparent);
}

.token-colors__chip {
  display: block;
}

.token-colors__meta {
  grid-area: meta;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 var(--opus-space-sm);
}

.token-colors__name {
  font: 650 var(--opus-font-size-body-sm)/var(--opus-line-height-body) var(--opus-font-mono);
}

.token-colors__role {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
}

.token-colors__values {
  grid-area: values;
  display: flex;
  flex-wrap: wrap;
  gap: 0 var(--opus-space-md);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}

.token-colors__values code {
  font: inherit;
  font-family: var(--opus-font-mono);
  text-transform: uppercase;
}

.token-colors__scheme {
  font-family: var(--opus-font-sans);
  text-transform: none;
  opacity: 0.8;
}

.token-colors__how {
  margin-inline-start: auto;
}

.token-colors__how--base {
  color: var(--opus-color-accent-ink);
  font-weight: 650;
}
</style>
