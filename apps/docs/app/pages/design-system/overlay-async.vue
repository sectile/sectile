<script setup lang="ts">
const requiredData = `<!-- App.vue -->
<UIDialog :controller="detail" title="주문 상세">
  <template #body="{ data }">
    <OrderDetail :order="data" />
  </template>
</UIDialog>

<!-- OrderDetail.vue: id가 아니라 준비된 주문을 받습니다. -->
<script setup lang="ts">
defineProps<{ order: Order }>()
<\/script>`

const routeQuery = `<script setup lang="ts">
import { useOverlay } from '@sectile/opus'
import { computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()
const orderID = computed(() => route.query.order?.toString())
const clear = () => router.replace({ query: { ...route.query, order: undefined } })

const detail = useOverlay({
  key: (id: string) => id,
  load: (id: string, { signal }) => readOrder(id, { signal }),
})
let shownID: string | undefined

async function show(id: string | undefined) {
  // 다른 주문이 열려 있으면 먼저 닫습니다. 다음 열기는 닫는 애니메이션을 기다립니다.
  void detail.close()
  if (!id) return
  const { status } = await detail.requestOpen(id)
  if (status === 'accepted') shownID = id
  // 실패하거나 취소되면 주소도 비워야 같은 주문을 다시 선택할 수 있습니다.
  else if (orderID.value === id) void clear()
}

// 연결한 오버레이가 화면에 있어야 열 수 있으므로 첫 값은 onMounted에서 적용합니다.
onMounted(() => show(orderID.value))
watch(orderID, show)
watch(detail.open, open => {
  if (!open && orderID.value === shownID) void clear()
})
<\/script>`

const responsivePanel = `<script setup lang="ts">
import { ref } from 'vue'

const props = defineProps<{ wide: boolean }>()
const filters = ref({ status: 'open' })
<\/script>

<template>
  <aside v-if="props.wide" aria-label="필터">
    <OrderFilters v-model="filters" />
  </aside>
  <UIDrawer v-else trigger-label="필터" title="필터">
    <template #body>
      <OrderFilters v-model="filters" />
    </template>
  </UIDrawer>
</template>`
</script>

<template>
  <div class="internal-guide">
    <section aria-labelledby="open-after-load">
      <h2 id="open-after-load" data-internal-heading tabindex="-1">데이터를 준비한 뒤 오버레이 열기</h2>
      <p>
        <UIAnchor to="/api/use-overlay"><code>useOverlay({ load })</code></UIAnchor>가 반환한 컨트롤러를 오버레이의 <code>controller</code>에 연결하면,
        창을 먼저 열고 데이터를 불러오는 대신 <code>load</code>가 성공한 뒤에 준비한 데이터로 창을 엽니다.
        본문 슬롯은 <code>data</code>로 준비한 값을 받습니다.
        기본 슬롯으로 직접 조립할 때는 본문을 <code>v-if="ready"</code>로 감싸야 열 때마다 새 데이터로 다시 만들어집니다.
      </p>
      <p>
        창을 열었을 때 바로 보여야 하는 데이터는 <code>load</code>에서 가져옵니다.
        본문 컴포넌트는 조회할 ID 대신 준비된 데이터를 필수 속성으로 받게 하세요. 데이터 없이는 본문을 만들 수 없으므로, 빈 창을 먼저 여는 순서가 생기지 않습니다.
      </p>
      <InternalCodeBlock class="internal-guide__code" filename="App.vue" :code="requiredData" />
      <dl class="internal-guide-facts">
        <div><dt><code>bind(readInput)</code></dt><dd>버튼의 <code>action</code>에 연결할 실행 정보를 만듭니다. 누르면 <code>readInput()</code>의 값으로 엽니다. <code>load</code>가 있으면 먼저 실행하고, 준비하는 동안 그 버튼에 로딩을 표시합니다.</dd></div>
        <div><dt><code>requestOpen(input)</code></dt><dd>스크립트에서 같은 준비 절차를 시작합니다. 결과로 <code>accepted</code>(열림), <code>failed</code>, <code>canceled</code>, <code>busy</code>(다른 데이터로 열려 있음), <code>unavailable</code>(연결한 오버레이를 표시할 수 없음) 중 하나를 받습니다.</dd></div>
        <div><dt><code>key</code></dt><dd>같은 키의 요청은 진행 중인 준비 하나로 합칩니다. 다른 키로 요청하면 이전 준비를 취소합니다.</dd></div>
        <div><dt><code>triggerInput</code></dt><dd><code>trigger-label</code>이나 <code>#trigger</code> 슬롯의 기본 트리거로 열 때 <code>load</code>에 전달할 값을 읽습니다. 입력 없이 여는 <code>useOverlay()</code>에서는 생략합니다.</dd></div>
        <div><dt><code>pending</code>, <code>error</code></dt><dd>준비하거나 <code>closeAfter</code> 작업을 처리하는 중인지와, 마지막 실패 원인을 읽습니다.</dd></div>
      </dl>
      <ul class="internal-guide-list">
        <li>연결한 버튼이 화면에 보이지 않으면 화면 아래쪽 끝에 진행 안내와 취소 버튼을 표시합니다. <code>messages</code>로 안내 문구를 바꿀 수 있습니다.</li>
        <li>준비에 실패하면 창을 열지 않고 실패 안내와 다시 시도 버튼을 표시합니다.</li>
        <li>닫는 애니메이션 중에 열기를 요청하면 바로 준비를 시작하고, 닫힌 뒤에 새 데이터로 엽니다. 그 사이에 <code>close()</code>를 호출하면 기다리던 열기를 취소합니다.</li>
        <li>준비 중에 취소하거나 오버레이가 사라지면 <code>load</code>가 받은 <code>signal</code>이 중단됩니다.</li>
      </ul>
      <p>
        <UIAnchor to="/components/dialog#dialog-prepare">대화상자 예제</UIAnchor>와
        <UIAnchor to="/components/popover#popover-prepare">팝오버 예제</UIAnchor>에서 준비 실패와 다시 시도를 확인할 수 있습니다.
      </p>
    </section>

    <section aria-labelledby="request-while-open">
      <h2 id="request-while-open" data-internal-heading tabindex="-1">열린 뒤에 요청해도 되는 작업</h2>
      <ul class="internal-guide-list">
        <li>사용자의 입력에 따라 달라지는 검색, 페이지 이동, 자동 완성</li>
        <li><code>closeAfter</code>로 처리하는 저장이나 삭제</li>
        <li>느린 보조 영역. 그 영역에만 로딩 상태를 표시하고, 나머지 내용은 먼저 보여 줍니다.</li>
      </ul>
      <p>
        Opus는 본문의 <code>onMounted</code>나 컨트롤러의 <code>open</code>을 감시하는 코드에서 보내는 요청을 막거나 경고하지 않습니다. 필요한 조회와 구분할 수 없기 때문입니다.
        <code>load</code>와 <code>closeAfter</code>에는 제한 시간이 없습니다. 오래 걸리는 요청은 앱에서 시간을 정해 실패로 처리하세요.
      </p>
    </section>

    <section aria-labelledby="close-after-work">
      <h2 id="close-after-work" data-internal-heading tabindex="-1">작업을 마친 뒤 오버레이 닫기</h2>
      <p>
        저장처럼 끝난 뒤에 창을 닫아야 하는 작업은 <code>closeAfter(work, input)</code>로 실행합니다.
        작업하는 동안 닫기를 막거나 닫는 중인지 따로 기록할 필요가 없습니다.
      </p>
      <p>
        미리 불러올 데이터가 없으면 <code>load</code> 없이 <code>useOverlay()</code>를 연결합니다.
        이때는 준비 단계 없이 열리며, <code>triggerInput</code>이나 <code>requestOpen(input)</code>에 전달한 값이 그대로 본문의 <code>data</code>가 됩니다.
        입력이 없는 창은 옵션 없이 <code>useOverlay()</code>로 만들고, 입력을 받는 창은 <code>triggerInput</code>이나 <code>key</code>로 입력의 형태를 정합니다.
        스크립트에서는 <code>requestOpen()</code>과 <code>close()</code>로 열고 닫습니다.
      </p>
      <dl class="internal-guide-facts">
        <div><dt>작업하는 동안</dt><dd><code>pending</code>이 <code>true</code>입니다. <kbd>Escape</kbd>, 바깥 클릭, 밀어서 닫기, 기본 닫기 버튼으로는 닫히지 않으며 기본 닫기 버튼은 비활성화됩니다.</dd></div>
        <div><dt>성공하면</dt><dd>닫는 애니메이션까지 마친 뒤 <code>accepted</code>와 작업 결과 <code>data</code>를 반환합니다. 닫는 동안에는 <code>pending</code>이 유지되고, <code>closeAfter</code>를 다시 호출하면 <code>busy</code>를 받습니다. 동작 줄이기 설정에서는 애니메이션 없이 바로 닫습니다.</dd></div>
        <div><dt>실패하면</dt><dd>창을 연 채로 <code>failed</code>를 반환하고 <code>error</code>에 원인을 남깁니다. 안내는 자동으로 표시하지 않으므로 <code>error</code>를 읽어 본문에 표시하세요. 다음 <code>closeAfter</code>를 호출하면 <code>error</code>를 비웁니다.</dd></div>
        <div><dt>취소하면</dt><dd>작업 중에 <code>close()</code>나 슬롯의 <code>close</code>를 호출하거나, 바깥 오버레이가 닫히거나, 오버레이가 사라지면 작업의 <code>signal</code>을 중단하고 <code>canceled</code>를 반환합니다.</dd></div>
      </dl>
      <p>다른 작업을 실행하거나, 열 데이터를 준비하거나, 닫는 중이면 <code>busy</code>를 받습니다. 그 밖에 창이 열려 있지 않으면 <code>unavailable</code>을 받습니다. 입력이 필요 없는 작업은 <code>closeAfter(work)</code>처럼 입력을 생략할 수 있습니다. <UIAnchor to="/components/dialog#dialog-async">대화상자 예제</UIAnchor>와 <UIAnchor to="/components/alert-dialog#alert-dialog-pending">확인 창 예제</UIAnchor>에서 작업이 끝난 뒤 닫히는 흐름을 확인할 수 있습니다.</p>
    </section>

    <section aria-labelledby="open-from-route">
      <h2 id="open-from-route" data-internal-heading tabindex="-1">주소의 값으로 오버레이 열기</h2>
      <p>
        조회 매개변수처럼 앱이 관리하는 값이 바뀔 때 <code>requestOpen()</code>과 <code>close()</code>를 호출합니다.
        다른 키로 이미 열려 있으면 <code>requestOpen()</code>은 <code>busy</code>를 반환하므로 먼저 닫습니다.
      </p>
      <InternalCodeBlock class="internal-guide__code" filename="Orders.vue" :code="routeQuery" />
    </section>

    <section aria-labelledby="panel-in-page">
      <h2 id="panel-in-page" data-internal-heading tabindex="-1">넓은 화면에서는 본문에, 좁은 화면에서는 드로어에 두기</h2>
      <p>
        항상 보이는 패널은 오버레이가 아니라 <code>aside</code>입니다. 화면 너비에 따라 바꾸려면 상태를 부모에 두고 같은 내용 컴포넌트를 두 곳에서 사용합니다.
        전환할 때 내용 컴포넌트는 다시 만들어집니다. 스크롤 위치나 포커스까지 유지해야 하면 <code>@sectile/vue</code>의 드로어를 <code>inline</code>과 함께 사용하세요.
      </p>
      <InternalCodeBlock class="internal-guide__code" filename="FilterPanel.vue" :code="responsivePanel" />
    </section>

    <section aria-labelledby="panel-overlays">
      <h2 id="panel-overlays" data-internal-heading tabindex="-1">controller를 받는 오버레이</h2>
      <p>다음 오버레이는 같은 <code>controller</code> 속성으로 열고 닫는 절차를 공유합니다.</p>
      <ul class="internal-guide-list">
        <li><UIAnchor to="/components/dialog">Dialog</UIAnchor></li>
        <li><UIAnchor to="/components/alert-dialog">AlertDialog</UIAnchor></li>
        <li><UIAnchor to="/components/drawer">Drawer</UIAnchor></li>
        <li><UIAnchor to="/components/sheet">Sheet</UIAnchor></li>
        <li><UIAnchor to="/components/popover">Popover</UIAnchor>: 트리거나 <code>anchor</code>로 지정한 기준 요소가 화면에 보일 때만 엽니다.</li>
      </ul>
      <p>
        이 오버레이는 자신의 트리거나 컨트롤러로만 열립니다. 열림 상태는 컨트롤러의 <code>open</code>으로 읽습니다.
        <code>controller</code>를 연결하면 <code>default-open</code>을 함께 쓸 수 없습니다.
      </p>
    </section>

    <section aria-labelledby="async-work">
      <h2 id="async-work" data-internal-heading tabindex="-1">AsyncAction과 같은 작업 함수</h2>
      <p>
        <code>load</code>와 <code>closeAfter</code>의 <code>work</code>는 <UIAnchor to="/components/async-action">AsyncAction</UIAnchor>의 <code>work</code>와 같은 <code>AsyncWork</code> 함수입니다.
        입력과 <code>{ signal }</code>을 받고 값이나 Promise를 반환하므로, 같은 요청 함수를 화면의 작업 버튼과 오버레이 준비에 함께 사용할 수 있습니다.
        <code>signal</code>을 요청에 전달하면 취소할 때 진행 중인 요청도 중단됩니다.
      </p>
    </section>
  </div>
</template>
