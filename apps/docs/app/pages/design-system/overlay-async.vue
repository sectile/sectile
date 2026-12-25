<script setup lang="ts">
import DialogAsyncExample from '~/components/catalog/examples/dialog-async.vue'
import DialogPrepareExample from '~/components/catalog/examples/dialog-prepare.vue'
import closeSource from '~/components/catalog/sources/dialog-async.vue?example-code&raw'
import openSource from '~/components/catalog/sources/dialog-prepare.vue?example-code&raw'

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

const ownedElsewhere = `<script setup lang="ts">
import { useControlledOverlay } from '@sectile/opus'
import { computed, shallowRef, watchEffect } from 'vue'
import { native, type ReleaseRequest } from './native'

// 배포 승인이 필요한지는 네이티브 프로세스가 정합니다.
const request = shallowRef<ReleaseRequest | null>(null)
native.onReleaseRequest(next => { request.value = next })

const release = useControlledOverlay({
  open: () => request.value !== null,
  requestChange: open => { if (!open) native.answer('later') },
})

// 닫는 동안에도 마지막 요청을 보여 줍니다.
const shown = shallowRef<ReleaseRequest | null>(null)
watchEffect(() => { if (request.value) shown.value = request.value })
const title = computed(() => \`\${shown.value?.version} 버전을 배포할까요?\`)
<\/script>

<template>
  <UIAlertDialog :controller="release" :title="title">
    <template #actions>
      <UIButton variant="outline" @click="native.answer('later')">나중에</UIButton>
      <UIButton @click="native.answer('release')">배포</UIButton>
    </template>
  </UIAlertDialog>
</template>`
</script>

<template>
  <div class="internal-guide">
    <section aria-labelledby="open-after-load">
      <h2 id="open-after-load" data-internal-heading tabindex="-1">데이터를 준비한 뒤 열기</h2>
      <p><code>load</code>가 성공하면 그 결과로 창을 엽니다. 본문은 <code>data</code>로 결과를 받습니다.</p>
      <InternalExample id="overlay-open-after-load" title="보고서를 불러온 뒤 열기"
        description="첫 요청은 일부러 한 번 실패합니다. 다시 시도하면 창이 열립니다." :source="openSource">
        <DialogPrepareExample />
      </InternalExample>
    </section>

    <section aria-labelledby="close-after-work">
      <h2 id="close-after-work" data-internal-heading tabindex="-1">작업을 마친 뒤 닫기</h2>
      <p><code>closeAfter(work, input)</code>는 작업하는 동안 사용자가 창을 닫지 못하게 하고, 성공하면 닫습니다. 실패하면 창을 연 채로 <code>error</code>에 원인을 남깁니다.</p>
      <DialogAsyncExample id="overlay-close-after-work" title="저장한 뒤 닫기"
        description="저장을 누르고 끝나기 전에 Escape를 눌러 보세요." :source="closeSource" />
    </section>

    <section aria-labelledby="open-from-route">
      <h2 id="open-from-route" data-internal-heading tabindex="-1">주소의 값으로 열기</h2>
      <p>값이 바뀔 때 <code>requestOpen()</code>과 <code>close()</code>를 호출합니다. 다른 데이터로 열려 있으면 먼저 닫습니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="Orders.vue" :code="routeQuery" />
    </section>

    <section aria-labelledby="owned-elsewhere">
      <h2 id="owned-elsewhere" data-internal-heading tabindex="-1">다른 곳에서 정하는 열림 상태 따르기</h2>
      <p>네이티브 프로세스나 여러 화면이 함께 바꾸는 스토어가 여닫는 시점을 정한다면 <code>useOverlay</code> 대신 <code>useControlledOverlay</code>의 컨트롤러를 연결합니다. 패널은 <code>open</code>을 그대로 따르고, 아직 열 수 없으면 트리거가 나타나는 즉시 엽니다.</p>
      <p>사용자가 Escape, 닫기 버튼, 트리거 등으로 바꾸려 하면 <code>requestChange</code>를 한 번 호출합니다. <code>open</code>을 바꾸지 않으면 패널은 그대로 있습니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="ReleaseRequest.vue" :code="ownedElsewhere" />
    </section>

    <section aria-labelledby="outcomes">
      <h2 id="outcomes" data-internal-heading tabindex="-1">결과와 취소</h2>
      <p><code>requestOpen()</code>과 <code>closeAfter()</code>는 결과를 <code>status</code>로 반환합니다.</p>
      <dl class="internal-guide-facts">
        <div><dt><code>accepted</code></dt><dd>창이 열렸거나, 작업을 마치고 닫혔습니다.</dd></div>
        <div><dt><code>failed</code></dt><dd><code>load</code>나 작업이 실패했습니다.</dd></div>
        <div><dt><code>canceled</code></dt><dd><code>close()</code>를 호출했거나 오버레이가 사라졌습니다. 요청에 넘긴 <code>signal</code>도 중단됩니다.</dd></div>
        <div><dt><code>busy</code></dt><dd>다른 데이터로 열려 있거나 다른 작업을 처리하고 있습니다.</dd></div>
        <div><dt><code>unavailable</code></dt><dd>열 수 있는 오버레이가 화면에 없거나, 닫을 창이 열려 있지 않습니다.</dd></div>
      </dl>
      <p><code>load</code>와 작업에는 제한 시간이 없습니다. 오래 걸릴 수 있는 요청은 앱에서 시간을 정해 실패로 처리하세요.</p>
    </section>

    <section aria-labelledby="panel-overlays">
      <h2 id="panel-overlays" data-internal-heading tabindex="-1">사용할 수 있는 컴포넌트</h2>
      <p>
        <UIAnchor to="/components/dialog">Dialog</UIAnchor>,
        <UIAnchor to="/components/alert-dialog#alert-dialog-pending">AlertDialog</UIAnchor>,
        <UIAnchor to="/components/drawer">Drawer</UIAnchor>,
        <UIAnchor to="/components/sheet">Sheet</UIAnchor>,
        <UIAnchor to="/components/popover#popover-prepare">Popover</UIAnchor>의 <code>controller</code>에 연결합니다.
      </p>
    </section>
  </div>
</template>
