<script setup lang="ts">
import { ref } from 'vue'
import { AsyncContent } from '@sectile/vue/async-content'
import { usePagedSource, type DataSource, type PagedSource } from '@sectile/vue/data-source'
import { PaginationRoot } from '@sectile/vue/pagination'

interface Order { readonly number: string }
const one: DataSource<string, Order | null> = { read: async number => ({ number }) }
const many: PagedSource<{ readonly open: boolean }, Order> = {
  read: ({ page, itemsPerPage, cursor, query }, { signal }) => {
    void [page.toFixed(), itemsPerPage.toFixed(), cursor?.length, query.open satisfies boolean, signal.aborted]
    return { items: [{ number: '1' }], nextCursor: null }
  },
}
const orders = usePagedSource(many, { query: { open: true }, itemsPerPage: 10 })
// A source that is written in place takes its types from the query and gives those of the items.
const named = usePagedSource({ read: ({ query }) => ({ items: [query.length], total: 1 }) }, { query: ref('open') })
named.items.value[0]?.toFixed()
</script>

<template>
  <!-- The content gets the data without `null`, and an error what it is about. -->
  <AsyncContent :source="one" query="42" :empty="order => order === null">
    <template #default="{ data, busy }">{{ data.number.length }} {{ busy satisfies boolean }}</template>
    <template #error="{ retry, hasContent }"><button @click="retry()">{{ hasContent satisfies boolean }}</button></template>
  </AsyncContent>
  <AsyncContent :state="orders.content.value">
    <template #default="{ data }">{{ data.map(order => order.number) }}</template>
  </AsyncContent>
  <PaginationRoot v-bind="orders.pagination.value" />
  <PaginationRoot :total="null" :page-count="3" :ended="true" />
  <!-- @vue-expect-error The source is asked for what it takes. -->
  <AsyncContent :source="one" :query="42" />
</template>
