<script lang="ts">
export const initialTitleWidth = 175
</script>

<script setup lang="ts">
import { createDataTableComponents, createTabularSource, useDataTable } from '@sectile/opus'
import { watch } from 'vue'

defineProps<{ dir?: 'ltr' | 'rtl' }>()

const books = [
  { kind: 'leaf', id: 'b1', cells: { title: '도시의 밤을 걷는 사람들을 위한 조용한 안내서', category: '문학', branch: '중앙도서관' } },
  { kind: 'leaf', id: 'b2', cells: { title: '처음 배우는 공공데이터 시각화와 지도 만들기', category: '기술과학', branch: '동백분관' } },
  { kind: 'leaf', id: 'b3', cells: { title: '조선 후기 시장 상인들의 장부와 일상 기록', category: '역사', branch: '솔숲어린이도서관' } },
] as const

const table = useDataTable({
  defaultColumnSizeState: { title: initialTitleWidth },
  source: createTabularSource({
    columns: [
      { id: 'title', minSize: 120, maxSize: 360, autoSize: true },
      { id: 'category', size: 96 },
      { id: 'branch', size: 132 },
    ],
    source: { read: () => ({ rows: books }) },
  }),
})

const titleWidth = defineModel<number>('titleWidth', { default: initialTitleWidth })

watch(() => table.columnSizes.value.title, width => { titleWidth.value = width ?? initialTitleWidth })

const Table = createDataTableComponents(table)
</script>

<template>
  <div :dir="dir" data-opus-tabular-scroll tabindex="0" role="region" aria-label="신착 도서 표 스크롤 영역">
    <Table.Provider>
      <Table.Root class="books" aria-label="신착 도서">
        <Table.Header>
          <Table.HeaderRow>
            <Table.ColumnHeader column="title">
              도서명
              <Table.ColumnResizeHandle column="title" :step="12" aria-label="도서명 열 너비 조절" />
            </Table.ColumnHeader>
            <Table.ColumnHeader column="category">분류</Table.ColumnHeader>
            <Table.ColumnHeader column="branch">소장 도서관</Table.ColumnHeader>
          </Table.HeaderRow>
        </Table.Header>
        <Table.Body v-slot="{ row }">
          <Table.Cell column="title">{{ row.cells.title }}</Table.Cell>
          <Table.Cell column="category">{{ row.cells.category }}</Table.Cell>
          <Table.Cell column="branch">{{ row.cells.branch }}</Table.Cell>
        </Table.Body>
      </Table.Root>
    </Table.Provider>
  </div>
</template>

<style scoped>
.books {
  word-break: keep-all;
}
</style>
