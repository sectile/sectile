<script lang="ts">
export interface Report {
  readonly id: string
  readonly label: string
  readonly description: string
  readonly summary: string
}
</script>

<script setup lang="ts">
import { FileText, Settings, Truck, Wallet } from '@lucide/vue'
import { defineCommandPaletteGroup } from '@sectile/opus'
import { ref } from 'vue'

// `searchReports` is the app's search request; it stops when its signal aborts.
const { searchReports } = defineProps<{
  searchReports: (term: string, options: { signal: AbortSignal }) => Promise<readonly Report[]>
}>()

const query = ref('')

const summary = defineModel<string>('summary', { default: '' })

const shortcuts = {
  id: 'shortcuts',
  label: '화면 바로가기',
  items: [
    { id: 'settlements', label: '정산 현황', description: '판매 채널별 지급 일정', icon: Wallet, summary: '온라인 스토어 12월 5일에 2,480,000원 지급 예정' },
    { id: 'settlement-settings', label: '정산 계좌', description: '채널별 지급 계좌 확인', icon: Settings, summary: '온라인 스토어 지급 계좌 끝자리 4321' },
    { id: 'shipping', label: '배송 현황', description: '출고 대기 주문과 배송 상태', icon: Truck, summary: '출고 대기 18건, 배송 중 42건' },
  ],
}

const reports = defineCommandPaletteGroup({
  id: 'reports',
  label: '보고서',
  source: {
    async read(term, { signal }) {
      const found = await searchReports(term, { signal })
      return found.map(report => ({ ...report, icon: FileText }))
    },
  },
})

const groups = [shortcuts, reports]
</script>

<template>
  <UICommandPalette v-model="query" inline :groups="groups" label="바로가기 및 보고서 검색"
    placeholder="바로가기 또는 보고서 이름 검색" @invoke="summary = $event.summary" />
</template>
