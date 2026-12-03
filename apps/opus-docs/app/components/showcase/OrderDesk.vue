<script setup lang="ts">
import { ArrowUpRight, Check, CirclePause, Clock3, List, Package, Search, Truck } from "@lucide/vue";
import { createTableData, defineComponentHandlers, useAsyncAction, useOverlay, useToast } from "@connextable/ui";
import { computed, nextTick, reactive, ref, useId } from "vue";
import { sampleOrders, type OrderStatus, type SampleOrder } from "./order-desk-data";

const orderStatus = {
  waiting: { label: "출고 대기", tone: "warning", icon: Clock3 },
  shipped: { label: "배송 중", tone: "accent", icon: Truck },
  delivered: { label: "배송 완료", tone: "success", icon: Check },
  held: { label: "보류", tone: "neutral", icon: CirclePause },
} as const;
const statuses = Object.keys(orderStatus) as OrderStatus[];
const views = [{ value: "all", label: "전체 주문", icon: List }, ...statuses.map(value => ({ value, ...orderStatus[value] }))];
const statusOptions = statuses.map(value => ({ value, label: orderStatus[value].label }));
const sortOptions = [{ value: "date", label: "최근 주문순" }, { value: "amount", label: "금액 높은순" }];
const columns = [
  { id: "customer", label: "주문처" },
  { id: "product", label: "주문 품목" },
  { id: "date", label: "접수일" },
  { id: "status", label: "배송 상태" },
  { id: "total", label: "합계", align: "end" },
] as const;
const currency = new Intl.NumberFormat("ko-KR", { style: "currency", currency: "KRW" });
const orders = ref(sampleOrders.map(order => ({ ...order })));
const query = ref("");
const filter = ref<string | null>("all");
const sort = ref<string | null>("date");
const draftStatus = reactive<Partial<Record<string, OrderStatus>>>({});
const statusHistory = reactive<Partial<Record<string, { from: OrderStatus; to: OrderStatus; at: string }[]>>>({});
const failedOrder = ref<string>();
const dashboardTitle = useId();
const searchId = useId();
const statusId = useId();
const retryId = useId();
const toastPrefix = useId();
const { toast } = useToast();
let nextToast = 0;
let firstDispatch = true;
const historyTime = new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Seoul" });

const { state: saveState, run: save } = useAsyncAction(async (change: { id: string; to: OrderStatus }, { signal }) => {
  await new Promise<void>(resolve => setTimeout(resolve, 520));
  signal.throwIfAborted();
  // The first dispatch for this sample order demonstrates a recoverable carrier outage.
  if (change.id === "OR-1126" && change.to === "shipped" && firstDispatch) {
    firstDispatch = false;
    throw new Error("Carrier temporarily unavailable");
  }
  return change;
});
const saving = computed(() => saveState.value.status === "pending");

const summary = computed(() => (["waiting", "shipped", "delivered"] as const).map(status => ({
  ...orderStatus[status],
  status,
  count: orders.value.filter(order => order.status === status).length,
})));
const table = computed(() => {
  const needle = query.value.trim().toLowerCase();
  const matching = orders.value.filter(order => (filter.value === "all" || order.status === filter.value)
    && [order.id, order.customer, order.product].some(value => value.toLowerCase().includes(needle)));
  if (sort.value === "amount") matching.sort((a, b) => b.quantity * b.unitPrice - a.quantity * a.unitPrice);

  return createTableData({
    columns,
    rows: matching.map(({ id, customer, destination, product, date, status, quantity, unitPrice }) => ({
      id,
      cells: { customer, destination, product, date, status, total: quantity * unitPrice },
    })),
  });
});

const detail = useOverlay({
  key: (id: string) => id,
  async load(id: string, { signal }) {
    await new Promise<void>(resolve => setTimeout(resolve, 360));
    signal.throwIfAborted();
    const order = orders.value.find(item => item.id === id);
    if (!order) throw new Error("주문을 찾을 수 없습니다.");
    return order;
  },
  messages: { loading: "주문을 불러오는 중…", error: "주문을 불러올 수 없습니다. 다시 시도해 주세요." },
});
const detailActions = new Map(sampleOrders.map(({ id }) => [id, detail.bind(() => id)]));

function itemDetails(order: SampleOrder) {
  return [
    { id: "product", label: "주문 품목", value: order.product },
    { id: "quantity", label: "수량", value: `${order.quantity}개` },
    { id: "unit-price", label: "단가", value: currency.format(order.unitPrice) },
    { id: "amount", label: "결제 합계", value: currency.format(order.quantity * order.unitPrice) },
  ];
}

const statusHandlers = new Map(sampleOrders.map(({ id }) => [id, defineComponentHandlers("Select", {
  "onUpdate:modelValue"(value) {
    draftStatus[id] = statuses.find(status => status === value);
    if (failedOrder.value === id) failedOrder.value = undefined;
  },
})]));

const drawerHandlers = defineComponentHandlers("Drawer", {
  "onComplete:close"() {
    return restoreFocus(searchId);
  },
});

function hasStatusChange(order: SampleOrder) {
  const status = draftStatus[order.id];
  return status !== undefined && status !== order.status;
}

async function applyStatus(order: SampleOrder) {
  const status = draftStatus[order.id];
  if (saving.value || !status || status === order.status) return;
  const outcome = await save({ id: order.id, to: status });
  if (outcome.status === "failed") {
    failedOrder.value = order.id;
    await restoreFocus(retryId);
    return;
  }
  if (outcome.status !== "succeeded") return;
  const previous = statusHistory[order.id] ?? [];
  statusHistory[order.id] = [{ from: order.status, to: status, at: new Date().toISOString() }, ...previous];
  order.status = status;
  delete draftStatus[order.id];
  if (failedOrder.value === order.id) failedOrder.value = undefined;
  toast({ id: `${toastPrefix}-${++nextToast}`, title: "배송 상태를 변경했습니다", description: `${order.id} ${orderStatus[status].label}` });
  await restoreFocus(statusId);
}

async function restoreFocus(id: string) {
  await nextTick();
  if (document.activeElement === document.body) document.getElementById(id)?.focus();
}

const resetSearchHandlers = defineComponentHandlers("Button", {
  onClick() {
    query.value = "";
    filter.value = "all";
  },
});
</script>

<template>
  <UIDashboard class="order-desk">
    <template #sidebar>
      <UIDashboardSidebar label="주문 상태별 탐색">
        <template #header>
          <div class="order-brand"><Package aria-hidden="true" /><strong>페이퍼웍스</strong></div>
        </template>
        <UIDashboardNavGroup label="주문 관리">
          <UIDashboardNavItem v-for="view in views" :key="view.value" :label="view.label" :icon="view.icon"
            :current="filter === view.value ? 'location' : undefined" @click="filter = view.value" />
        </UIDashboardNavGroup>
      </UIDashboardSidebar>
    </template>

    <UIDashboardPanel as="main" class="order-panel" scroll-label="주문 운영 본문" :aria-labelledby="dashboardTitle">
      <div class="order-content">
        <header class="order-heading">
          <div>
            <h1 :id="dashboardTitle">주문 운영</h1>
            <p>결제된 주문의 출고와 배송 상태를 관리합니다.</p>
          </div>
          <span class="order-period">2026년 11월 23~26일</span>
        </header>

        <dl class="order-summary">
          <div v-for="item in summary" :key="item.status">
            <dt><component :is="item.icon" aria-hidden="true" />{{ item.label }}</dt>
            <dd>{{ item.count }}<span>건</span></dd>
          </div>
        </dl>

        <section class="order-list" aria-label="주문 목록">
          <div class="order-list__header">
            <h2>{{ views.find(view => view.value === filter)?.label ?? '주문' }}</h2>
            <output aria-live="polite">{{ table.rows.length }}건</output>
          </div>
          <div class="order-filters">
            <UIInput :id="searchId" v-model="query" label="주문 검색" placeholder="주문 번호, 주문처 또는 품목" clearable>
              <template #leading><Search aria-hidden="true" /></template>
            </UIInput>
            <div class="order-mobile-filter">
              <UISelect v-model="filter" :options="views" label="배송 상태 필터" />
            </div>
            <UISelect v-model="sort" :options="sortOptions" label="정렬" />
          </div>
          <div v-if="table.rows.length" data-ui-tabular-scroll tabindex="0" role="region" aria-label="주문 표 스크롤 영역">
            <UIDataTable :data="table" class="order-table" label="주문 목록">
              <template #cell="{ columnID, row, value }">
                <UIButton v-if="columnID === 'customer'" :action="detailActions.get(row.id)" class="order-customer-action"
                  size="sm" variant="ghost" :label="`${row.id} 주문 상세`" aria-haspopup="dialog">
                  <span class="order-customer">
                    <strong>{{ value }}</strong>
                    <small>{{ row.id }}<span>{{ row.cells.destination }}</span></small>
                  </span>
                  <template #trailing><ArrowUpRight aria-hidden="true" /></template>
                </UIButton>
                <UIBadge v-else-if="columnID === 'status'" :tone="orderStatus[value].tone" dot>{{ orderStatus[value].label }}</UIBadge>
                <span v-else-if="columnID === 'total'" data-ui-tabular-numeric>{{ currency.format(value) }}</span>
                <template v-else>{{ value }}</template>
              </template>
            </UIDataTable>
          </div>
          <div v-else class="order-empty">
            <strong>조건에 맞는 주문이 없습니다.</strong>
            <UIButton size="sm" variant="outline" v-bind="resetSearchHandlers">검색과 필터 초기화</UIButton>
          </div>
        </section>
      </div>
    </UIDashboardPanel>

    <UIDrawer :controller="detail" side="right" title="주문 상세" v-bind="drawerHandlers">
      <template #body="{ data: order }">
        <div class="order-detail">
          <div class="order-detail__top">
            <div><small>{{ order.id }}</small><strong>{{ order.customer }}</strong></div>
            <UIBadge :tone="orderStatus[order.status].tone" dot>{{ orderStatus[order.status].label }}</UIBadge>
          </div>
          <section class="order-detail__section">
            <h3>주문 내역</h3>
            <UIDescriptionList :items="itemDetails(order)" density="compact" />
          </section>
          <section class="order-detail__section">
            <h3>배송 정보</h3>
            <UIDescriptionList density="compact" :items="[{ id: 'destination', label: '배송 지역', value: order.destination }]" />
            <p class="order-note">{{ order.note }}</p>
            <UISelect :id="statusId" :model-value="draftStatus[order.id] ?? order.status" :options="statusOptions" label="배송 상태 변경"
              :disabled="saving" v-bind="statusHandlers.get(order.id) ?? {}" />
            <p v-if="failedOrder === order.id && !saving" class="order-save-error" role="alert">
              배송사에 상태를 전달하지 못했습니다. 선택한 상태로 다시 적용할 수 있습니다.
            </p>
          </section>
          <section class="order-detail__section" aria-label="배송 상태 이력">
            <h3>배송 상태 이력</h3>
            <ol v-if="statusHistory[order.id]?.length" class="order-history">
              <li v-for="(entry, index) in statusHistory[order.id]" :key="index">
                <span>{{ orderStatus[entry.from].label }} → <strong>{{ orderStatus[entry.to].label }}</strong></span>
                <time :datetime="entry.at">{{ historyTime.format(new Date(entry.at)) }}</time>
              </li>
            </ol>
            <p v-else class="order-history__empty">배송 상태를 변경하면 이곳에 기록됩니다.</p>
          </section>
        </div>
      </template>
      <template #actions="{ data: order }">
        <UIButton v-if="failedOrder === order.id" :id="retryId" :loading="saving" @click="applyStatus(order)">다시 적용</UIButton>
        <UIAlertDialog v-else :title="`${order.id} 배송 상태를 변경할까요?`" :disabled="saving || !hasStatusChange(order)"
          :description="`현재 상태는 ${orderStatus[order.status].label}입니다. 적용할 상태는 ${orderStatus[draftStatus[order.id] ?? order.status].label}입니다.`">
          <template #trigger>
            <UIButton :loading="saving">변경 내용 확인</UIButton>
          </template>
          <template #actions>
            <UIAlertDialogClose as-child><UIButton variant="outline">계속 편집</UIButton></UIAlertDialogClose>
            <UIAlertDialogClose as-child><UIButton @click="applyStatus(order)">변경 적용</UIButton></UIAlertDialogClose>
          </template>
        </UIAlertDialog>
      </template>
    </UIDrawer>
  </UIDashboard>
</template>

<style scoped>
.order-desk {
  --ui-dashboard-height: 100%;
  --ui-dashboard-sidebar-width: 13.5rem;
  --ui-dashboard-sidebar-background: var(--ui-color-surface);
  --ui-dashboard-panel-background: var(--ui-color-surface-muted);

  block-size: 100%;
}

.order-desk :deep(.ui-dashboard__layout),
.order-panel { block-size: 100%; }

.order-desk :deep(.ui-dashboard__content),
.order-desk :deep(.ui-dashboard__primary) { min-block-size: 0; }

.order-brand {
  display: flex;
  align-items: center;
  gap: var(--ui-space-sm);
  font-size: var(--ui-font-size-body);
  white-space: nowrap;
}

.order-brand svg {
  inline-size: 1.25rem;
  block-size: 1.25rem;
  color: var(--ui-color-accent);
}

.order-content {
  display: grid;
  gap: var(--ui-space-lg);
  max-inline-size: 80rem;
  margin-inline: auto;
  padding: clamp(var(--ui-space-md), 3cqi, var(--ui-space-2xl));
}

.order-heading, .order-filters, .order-list__header, .order-detail__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-sm) var(--ui-space-md);
}

.order-heading, .order-detail__top { justify-content: space-between; }
.order-heading h1 { margin: 0; font-size: clamp(1.6rem, 4cqi, 2.2rem); line-height: 1.2; }
.order-heading p { margin: var(--ui-space-xs) 0 0; color: var(--ui-color-text-muted); }
.order-period { color: var(--ui-color-text-muted); font-size: var(--ui-font-size-body-sm); }

.order-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--ui-space-sm);
  margin: 0;
}

.order-summary > div, .order-list {
  min-inline-size: 0;
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-md);
  background: var(--ui-color-surface);
}

.order-summary > div { padding: var(--ui-space-md); }
.order-summary dt { display: flex; gap: var(--ui-space-xs); align-items: center; font-size: var(--ui-font-size-body-sm); }
.order-summary dt svg { flex: none; inline-size: 0.9rem; block-size: 0.9rem; color: var(--ui-color-text-muted); }
.order-summary dd { margin: var(--ui-space-xs) 0 0; font-size: 1.75rem; font-weight: 650; line-height: 1.2; }
.order-summary dd span { margin-inline-start: var(--ui-space-2xs); color: var(--ui-color-text-muted); font-size: var(--ui-font-size-body-sm); font-weight: 400; }

.order-list { overflow: hidden; }
.order-list__header { padding: var(--ui-space-md) var(--ui-space-lg) 0; }
.order-list__header h2 { margin: 0; font-size: var(--ui-font-size-lg); }
.order-list__header output { color: var(--ui-color-text-muted); font-size: var(--ui-font-size-body-sm); }
.order-filters { justify-content: space-between; align-items: end; padding: var(--ui-space-sm) var(--ui-space-lg) var(--ui-space-md); }
.order-filters :deep(.ui-input) { flex: 1 1 14rem; max-inline-size: 23rem; }
.order-filters .order-mobile-filter { display: none; }
.order-table { min-inline-size: 40rem; }
.order-customer-action { text-align: start; }
.order-customer { display: grid; gap: var(--ui-space-2xs); white-space: nowrap; }
.order-customer small { display: flex; gap: var(--ui-space-sm); color: var(--ui-color-text-muted); }
.order-empty { display: grid; justify-items: center; gap: var(--ui-space-md); padding: var(--ui-space-xl); border-block-start: 1px solid var(--ui-color-divider); }

.order-detail { display: grid; gap: var(--ui-space-md); }
.order-detail__top strong, .order-detail__top small { display: block; }
.order-detail__top small { color: var(--ui-color-text-muted); }
.order-detail__section { display: grid; gap: var(--ui-space-sm); }
.order-detail__section h3 { margin: 0; font-size: var(--ui-font-size-body); }
.order-note { margin: 0; padding: var(--ui-space-sm); border-radius: var(--ui-radius-sm); background: var(--ui-color-surface-muted); }
.order-note, .order-history__empty { color: var(--ui-color-text-muted); font-size: var(--ui-font-size-body-sm); }
.order-save-error { margin: 0; color: var(--ui-color-danger); font-size: var(--ui-font-size-body-sm); }
.order-history__empty { margin: 0; }
.order-history { display: grid; gap: var(--ui-space-sm); margin: 0; padding-inline-start: var(--ui-space-lg); }
.order-history time { display: block; color: var(--ui-color-text-muted); font-size: var(--ui-font-size-body-sm); }

@container ui-dashboard (inline-size <= 42rem) {
  .order-desk :deep(.ui-dashboard__sidebar) { display: none; }
  .order-filters .order-mobile-filter { display: inline-grid; }
  .order-content { gap: var(--ui-space-md); }
  .order-summary > div { padding: var(--ui-space-sm); }
}
</style>
