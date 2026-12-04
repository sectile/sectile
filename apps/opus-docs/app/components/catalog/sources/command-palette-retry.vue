<script setup lang="ts">
import { FileText, Settings, Truck, Wallet } from "@lucide/vue";
import type { CommandPaletteGroup, CommandPaletteItem, DataSource } from "@connextable/ui";
import { ref } from "vue";

type Result = CommandPaletteItem & { readonly summary: string };
const { reportsSource } = defineProps<{ reportsSource?: DataSource<string, readonly Result[]> }>();

const query = ref("");

const summary = defineModel<string>("summary", { default: "" });

const shortcuts: readonly Result[] = [
  { id: "settlements", label: "정산 현황", description: "판매 채널별 지급 일정", icon: Wallet, summary: "온라인 스토어 12월 5일에 2,480,000원 지급 예정" },
  { id: "settlement-settings", label: "정산 계좌", description: "채널별 지급 계좌 확인", icon: Settings, summary: "온라인 스토어 지급 계좌 끝자리 4321" },
  { id: "shipping", label: "배송 현황", description: "출고 대기 주문과 배송 상태", icon: Truck, summary: "출고 대기 18건, 배송 중 42건" },
];

const source: DataSource<string, readonly Result[]> = reportsSource ?? {
  async read(term, { signal }) {
    const params = new URLSearchParams({ q: term });
    const response = await fetch(`/api/reports/search?${params}`, { signal });
    if (!response.ok) throw new Error("보고서 검색 서비스에 연결하지 못했습니다.");
    const reports: readonly Result[] = await response.json();
    return reports.map(report => ({ ...report, icon: FileText }));
  },
};

const groups: readonly CommandPaletteGroup<Result>[] = [
  { id: "shortcuts", label: "화면 바로가기", items: shortcuts },
  { id: "reports", label: "보고서", source },
];

</script>

<template>
  <UICommandPalette v-model="query" class="report-palette" :groups="groups" label="바로가기 및 보고서 검색"
    placeholder="바로가기 또는 보고서 이름 검색" @select="summary = $event.value.summary" />
</template>

<style scoped>
.report-palette { inline-size: min(100%, 46rem); }
</style>
