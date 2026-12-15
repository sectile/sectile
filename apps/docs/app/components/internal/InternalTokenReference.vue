<script setup lang="ts">
import { computed, ref } from 'vue'
import { referenceGroupOf, referenceGroups, tokenInfos } from '~/data/docs-tokens'

const props = defineProps<{
  light: Readonly<Record<string, string>>
  dark: Readonly<Record<string, string>>
}>()

const groupOptions = [{ value: 'all', label: '전체' }, ...referenceGroups.map(({ id, label }) => ({ value: id, label })), { value: 'other', label: '기타' }]
const group = ref('all')
const query = ref('')

const total = tokenInfos.length
const entries = computed(() => {
  const needle = query.value.trim().toLowerCase()
  return tokenInfos
    .filter(info => (group.value === 'all' || referenceGroupOf(info.name) === group.value)
      && (!needle || info.variable.includes(needle) || info.path?.toLowerCase().includes(needle)))
    .map(info => ({ ...info, light: props.light[info.variable], dark: props.dark[info.variable] }))
})

function onGroup(values: readonly string[]) {
  group.value = values[0] ?? 'all'
}
</script>

<template>
  <div class="token-reference">
    <div class="token-reference__filters">
      <div class="opus-field token-reference__search">
        <label for="token-search">토큰 검색</label>
        <UITextField id="token-search" v-model="query" size="sm" placeholder="accent, radius, --opus-space" />
      </div>
      <UIToggleGroup label="토큰 종류" size="sm" :options="groupOptions" :model-value="[group]" :multiple="false"
        :deselectable="false" @update:model-value="onGroup" />
    </div>
    <p class="token-reference__count" role="status">{{ total }}개 중 {{ entries.length }}개</p>
    <div class="token-reference__scroll opus-scrollbar" tabindex="0" role="region" aria-label="토큰 목록">
      <table>
        <thead>
          <tr>
            <th scope="col">토큰</th>
            <th scope="col"><code>defineTheme</code> 경로</th>
            <th scope="col">밝게</th>
            <th scope="col">어둡게</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="entry in entries" :key="entry.variable">
            <th scope="row"><code>{{ entry.variable }}</code></th>
            <td>
              <code v-if="entry.path">tokens.{{ entry.path }}</code>
              <span v-else class="token-reference__fixed">고정</span>
            </td>
            <td class="token-reference__value">
              <span v-if="entry.kind === 'color'" class="token-reference__swatch" aria-hidden="true" :style="{ backgroundColor: entry.light }"></span>
              <code>{{ entry.light }}</code>
            </td>
            <td class="token-reference__value">
              <template v-if="entry.dark !== entry.light">
                <span v-if="entry.kind === 'color'" class="token-reference__swatch" aria-hidden="true" :style="{ backgroundColor: entry.dark }"></span>
                <code>{{ entry.dark }}</code>
              </template>
              <span v-else class="token-reference__same">밝게와 같음</span>
            </td>
          </tr>
          <tr v-if="!entries.length">
            <td colspan="4" class="token-reference__empty">일치하는 토큰이 없습니다.</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.token-reference__filters {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: var(--opus-space-md) var(--opus-space-lg);
}

.token-reference__search {
  flex: 1 1 14rem;
  max-inline-size: 22rem;
}

.token-reference__count {
  margin: var(--opus-space-md) 0 var(--opus-space-sm);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}

.token-reference__scroll {
  max-block-size: 36rem;
  overflow: auto;
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-radius-md);
}

table {
  inline-size: 100%;
  border-collapse: collapse;
  font-size: var(--opus-font-size-metadata);
}

thead th {
  position: sticky;
  inset-block-start: 0;
  padding: var(--opus-space-sm) var(--opus-space-md);
  background: var(--opus-color-surface-muted);
  border-block-end: 1px solid var(--opus-color-border);
  font-weight: 650;
  text-align: start;
  white-space: nowrap;
}

tbody th {
  white-space: nowrap;
}

tbody td:nth-child(2) {
  white-space: nowrap;
}

tbody th,
tbody td {
  padding: var(--opus-space-xs) var(--opus-space-md);
  border-block-end: 1px solid var(--opus-color-divider);
  text-align: start;
  font-weight: 400;
  vertical-align: top;
}

tbody tr:last-child > * {
  border-block-end: 0;
}

code {
  font: inherit;
  font-family: var(--opus-font-mono);
  overflow-wrap: anywhere;
}

.token-reference__value {
  min-inline-size: 11rem;
}

.token-reference__value > * + * {
  margin-inline-start: var(--opus-space-sm);
}

.token-reference__swatch {
  display: inline-block;
  box-sizing: border-box;
  inline-size: 0.875rem;
  block-size: 0.875rem;
  vertical-align: -0.125rem;
  border: 1px solid var(--opus-color-border-strong);
  border-radius: var(--opus-radius-2xs);
}

.token-reference__fixed,
.token-reference__same,
.token-reference__empty {
  color: var(--opus-color-text-muted);
}
</style>
