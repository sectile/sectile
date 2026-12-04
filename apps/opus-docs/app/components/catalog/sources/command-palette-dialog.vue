<script lang="ts">
import type { CommandPaletteGroup, CommandPaletteItem } from "@connextable/ui";

type ShipmentStatus = "출고 대기" | "배송 지연" | "배송 중" | "배송 완료";
type ViewCommand = CommandPaletteItem & { readonly status?: ShipmentStatus };

export const shipments = [
  { id: "24103", channel: "온라인 스토어", status: "출고 대기" },
  { id: "24102", channel: "기업 주문", status: "배송 지연" },
  { id: "24101", channel: "온라인 스토어", status: "배송 중" },
  { id: "24098", channel: "파트너 스토어", status: "배송 완료" },
] as const;
</script>

<script setup lang="ts">
import { useShortcuts } from "@connextable/ui";
import { Check, Clock, List, Package, Search, Truck } from "@lucide/vue";
import { computed, ref, useTemplateRef, watch } from "vue";

const filter = defineModel<ShipmentStatus>("filter");

const visibleShipments = computed(() => shipments.filter(shipment => !filter.value || shipment.status === filter.value));

const open = ref(false);

const query = ref("");

const launcher = useTemplateRef<HTMLElement>("launcher");

const field = useTemplateRef<HTMLElement>("field");

const groups: readonly CommandPaletteGroup<ViewCommand>[] = [
  {
    id: "overview", label: "배송 보기", items: [
      { id: "all", label: "전체 배송 보기", description: "배송 목록의 상태 필터 초기화", icon: List },
      { id: "delayed", label: "배송 지연만 보기", description: "예정일이 지난 주문 확인", icon: Clock, status: "배송 지연" },
    ],
  },
  {
    id: "progress", label: "배송 단계", items: [
      { id: "pending", label: "출고 대기만 보기", description: "아직 출고하지 않은 주문 확인", icon: Package, status: "출고 대기" },
      { id: "in-transit", label: "배송 중만 보기", description: "택배사에 인계한 주문 확인", icon: Truck, status: "배송 중" },
      { id: "delivered", label: "배송 완료만 보기", description: "수령이 확인된 주문 조회", icon: Check, status: "배송 완료" },
    ],
  },
];

useShortcuts({ "Mod+K": () => { open.value = true; } }, { target: launcher });

watch(open, visible => { if (visible) query.value = ""; });

function applyView({ value }: { value: ViewCommand }) {
  filter.value = value.status;
  open.value = false;
}
</script>

<template>
  <div ref="launcher" class="shipment-example">
    <UIDialog v-model:open="open" title="배송 보기 빠른 검색" panel-class="shipment-view-dialog"
      :initial-focus="field?.querySelector('input') ?? undefined">
      <template #trigger>
        <UIButton variant="outline" :icon="Search" aria-keyshortcuts="Control+K Meta+K">
          배송 보기 바꾸기 <kbd aria-hidden="true">⌘/Ctrl K</kbd>
        </UIButton>
      </template>
      <template #body>
        <div ref="field">
          <UICommandPalette v-model="query" :groups="groups" :active="open" label="배송 보기 검색"
            placeholder="출고 대기, 배송 지연 검색" @select="applyView" />
        </div>
      </template>
      <template #footer-leading>
        <div class="shipment-view-keys">
          <span><kbd>↑</kbd> <kbd>↓</kbd> 이동</span>
          <span><kbd>Enter</kbd> 적용</span>
          <span><kbd>Esc</kbd> 닫기</span>
        </div>
      </template>
    </UIDialog>
    <ul class="shipment-example__list" aria-label="배송 목록" role="list">
      <li v-for="shipment in visibleShipments" :key="shipment.id">
        <span><strong>주문 #{{ shipment.id }}</strong> <small>{{ shipment.channel }}</small></span>
        <UIBadge>{{ shipment.status }}</UIBadge>
      </li>
    </ul>
  </div>
</template>

<style scoped>
:global(.shipment-view-dialog) {
  inline-size: min(52rem, calc(100vi - 2 * var(--ui-space-md)));
  max-block-size: calc(100dvh - 2 * var(--ui-space-md));
}

.shipment-example {
  display: grid;
  justify-items: start;
  gap: var(--ui-space-md);
  inline-size: min(100%, 46rem);
}

.shipment-example__list {
  box-sizing: border-box;
  inline-size: 100%;
  margin: 0;
  padding: 0 var(--ui-space-md);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
  list-style: none;
}

.shipment-example__list li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-xs) var(--ui-space-md);
  padding-block: var(--ui-space-sm);
}

.shipment-example__list li + li { border-block-start: var(--ui-frame-border-width) solid var(--ui-color-divider); }
.shipment-example__list small { color: var(--ui-color-text-muted); }

.shipment-view-keys {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-space-xs) var(--ui-space-md);
  font-size: var(--ui-font-size-metadata);
}

.shipment-example kbd,
.shipment-view-keys kbd {
  padding: var(--ui-space-2xs) var(--ui-space-xs);
  border: var(--ui-frame-border-width) solid var(--ui-color-divider);
  border-radius: var(--ui-radius-xs);
  background: var(--ui-color-surface-muted);
  color: var(--ui-color-text-muted);
  font: inherit;
  font-size: var(--ui-font-size-metadata);
  white-space: nowrap;
}
</style>
