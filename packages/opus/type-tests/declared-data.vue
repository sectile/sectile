<script setup lang="ts">
import { computed, ref } from 'vue'
import { AsyncContent, FileUpload, defineDataSource, defineFileUploadAdapter } from '@sectile/opus'
import { CommandPalette, defineCommandPaletteGroup } from '@sectile/opus/menu'

const icon = 'svg' as const
const query = ref('')

// The parameters of a filter and of a source are typed, and the own fields of an item stay known.
const documents = defineCommandPaletteGroup({
  id: 'documents', label: 'Documents',
  items: [{ id: 'returns', label: 'Returns', code: 21 }, { id: 'stock', label: 'Stock', description: 'Warehouse', code: 15 }],
  filter: (term, items) => items.filter(item => item.code === Number(term) || item.description?.includes(term)),
})
const reports = defineCommandPaletteGroup({
  id: 'reports', label: 'Reports',
  source: {
    async read(term, { signal }) {
      signal.throwIfAborted()
      return [{ id: term.trim(), label: term, code: term.length, detail: 'Remote' }]
    },
  },
})
// Local and remote groups stand together, and a group of plain items needs no function.
const groups = [documents, reports, { id: 'recent', label: 'Recent', items: [{ id: 'orders', label: 'Orders', code: 3 }] }]
const plain = [
  { id: 'view', label: 'View', items: [{ id: 'zoom', label: 'Zoom' }, { id: 'theme', label: 'Theme', description: 'Colors' }] },
  { id: 'help', label: 'Help', items: [{ id: 'keys', label: 'Shortcuts', href: '/shortcuts' }] },
]
const chosen = computed(() => groups.filter(group => group.id !== query.value))

// @ts-expect-error An item needs a label.
defineCommandPaletteGroup({ id: 'wrong', label: 'Wrong', items: [{ id: 'orders', lable: 'Orders' }] })
// @ts-expect-error A filter reads only what the items have.
defineCommandPaletteGroup({ id: 'wrong', label: 'Wrong', items: [{ id: 'orders', label: 'Orders' }], filter: (term, items) => items.filter(item => item.code === term) })
// @ts-expect-error A group has items or a source.
defineCommandPaletteGroup({ id: 'wrong', label: 'Wrong' })
// @ts-expect-error The items of a group are here or come from its source.
defineCommandPaletteGroup({ id: 'wrong', label: 'Wrong', items: [{ id: 'orders', label: 'Orders' }], source: { read: () => [] } })

const order = defineDataSource({
  async read(id: number, { signal }) {
    signal.throwIfAborted()
    return { id, total: id * 2 }
  },
})
// @ts-expect-error A source has a function that reads.
defineDataSource({ load: () => [] })

const adapter = defineFileUploadAdapter(({ file, signal, reportProgress }) => {
  reportProgress({ loaded: 0, total: file.size })
  return { result: file.arrayBuffer().then(() => ({ url: file.name, aborted: signal.aborted })) }
})
// @ts-expect-error An adapter answers with its task, not with a bare promise.
defineFileUploadAdapter(({ file }) => file.text())
</script>

<template>
  <CommandPalette v-model="query" inline :groups @invoke="item => item.code.toFixed()">
    <template #item="{ item }"><component :is="icon" /> {{ item.label.trim() }} {{ item.code.toFixed() }}</template>
  </CommandPalette>
  <CommandPalette :groups="chosen" />
  <CommandPalette :groups="plain" @invoke="item => item.label.trim()" />
  <!-- @vue-expect-error A field that no item has is not there. -->
  <CommandPalette :groups="plain" @invoke="item => item.code" />

  <AsyncContent :source="order" :query="1">
    <template #default="{ data }">{{ data.total.toFixed() }}</template>
  </AsyncContent>
  <!-- @vue-expect-error The source is asked for what it takes. -->
  <AsyncContent :source="order" query="1" />

  <FileUpload :adapter @status-change="change => change.current === 'succeeded' && change.detail.receipt.url.trim()" />
  <!-- @vue-expect-error A receipt has what the adapter answers. -->
  <FileUpload :adapter @status-change="change => change.current === 'succeeded' && change.detail.receipt.path" />
</template>
