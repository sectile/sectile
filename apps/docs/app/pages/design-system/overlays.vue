<script setup lang="ts">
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
    <section aria-labelledby="refuse-closing">
      <h2 id="refuse-closing" data-internal-heading tabindex="-1">닫기를 막거나 확인한 뒤 닫기</h2>
      <p>
        사용자가 오버레이를 열거나 닫으려 하면 먼저 <code>openChangeRequest</code>가 발생합니다.
        <code>details.cancel()</code>을 호출하면 거절합니다. 확인을 받은 뒤 컨트롤러의 <code>close()</code>를 호출하면 요청이 다시 발생하지 않고 바로 닫힙니다.
      </p>
      <dl class="internal-guide-facts">
        <div><dt><code>open</code></dt><dd>열려는 요청이면 <code>true</code>, 닫으려는 요청이면 <code>false</code>입니다.</dd></div>
        <div><dt><code>reason</code></dt><dd>닫는 이유입니다. <code>escape</code>, <code>interact-outside</code>, <code>focus-leave</code>, <code>close-button</code>, <code>trigger</code>, <code>select</code>, <code>swipe</code>, <code>anchor-hidden</code>, <code>programmatic</code>, <code>ancestor-closed</code> 중 하나입니다.</dd></div>
        <div><dt><code>cancelable</code></dt><dd>앱이 요청했거나 바깥 오버레이가 닫힌 경우에는 <code>false</code>이며 거절할 수 없습니다.</dd></div>
        <div><dt><code>cancel()</code></dt><dd>이벤트를 처리하는 동안 호출해야 합니다. <code>await</code> 뒤에서는 효과가 없습니다.</dd></div>
      </dl>
      <p><UIAnchor to="/components/dialog#dialog-discard">대화상자 예제</UIAnchor>에서 저장하지 않은 변경을 확인하고 닫는 흐름을 볼 수 있습니다. 저장처럼 작업이 끝난 뒤 닫으려면 <UIAnchor to="/design-system/overlay-async"><code>closeAfter</code></UIAnchor>를 사용합니다.</p>
    </section>

    <section aria-labelledby="narrow-sheet">
      <h2 id="narrow-sheet" data-internal-heading tabindex="-1">좁은 화면에서 시트로 열기</h2>
      <p>
        <code>sheet</code>를 지정한 오버레이는 좁은 화면에서 아래쪽 시트로 열립니다.
        기준은 <UIAnchor to="/components/app-provider">AppProvider</UIAnchor>의 <code>screens.narrow</code>이며 기본값은 <code>36rem</code>입니다.
      </p>
      <ul class="internal-guide-list">
        <li>Dialog, Popover, Select, CascadeSelect, MenuButton, ContextMenu와 날짜, 시간 필드에서 사용할 수 있습니다. 포인터를 올려 여는 팝오버에는 지정할 수 없습니다.</li>
        <li>날짜 필드의 달력은 지정하지 않아도 시트로 열리며, 바깥을 누르면 닫힙니다. 손잡이와 닫기 버튼은 보이지 않습니다. 팝오버로 열려면 <code>sheet</code>를 <code>false</code>로 지정합니다.</li>
        <li>열려 있는 동안 화면 너비가 바뀌어도 포커스와 입력한 내용은 유지됩니다.</li>
        <li><code>show-close</code>를 <code>false</code>로 지정하면 시트에도 닫기 버튼이 없습니다. 본문에 다른 닫기 버튼을 넣으세요.</li>
        <li><code>portal</code>을 <code>false</code>로 지정하면 transform이나 잘림 영역이 있는 조상 안에 시트가 갇힐 수 있습니다.</li>
        <li>컴포넌트 CSS의 <code>@media</code>에 정해진 너비는 <code>screens</code>를 따르지 않습니다.</li>
      </ul>
      <p><UIAnchor to="/components/popover#popover-sheet">팝오버 예제</UIAnchor>에서 넓은 화면과 좁은 화면의 모양을 비교할 수 있습니다.</p>
    </section>

    <section aria-labelledby="panel-in-page">
      <h2 id="panel-in-page" data-internal-heading tabindex="-1">넓은 화면에서는 본문에, 좁은 화면에서는 드로어에 두기</h2>
      <p>항상 보이는 패널은 <code>aside</code>로 만들고, 상태를 부모에 두어 두 곳에서 같은 내용을 표시합니다. 전환할 때 내용은 다시 만들어집니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="FilterPanel.vue" :code="responsivePanel" />
    </section>

    <section aria-labelledby="anchor-hidden">
      <h2 id="anchor-hidden" data-internal-heading tabindex="-1">기준 요소가 가려질 때</h2>
      <p>스크롤 때문에 기준 요소가 보이지 않으면 <code>when-anchor-hidden</code>에 따라 동작합니다.</p>
      <dl class="internal-guide-facts">
        <div><dt><code>hide</code></dt><dd>팝업을 숨겼다가 기준 요소가 돌아오면 다시 표시합니다. 툴팁을 제외한 팝업의 기본값입니다.</dd></div>
        <div><dt><code>close</code></dt><dd><code>anchor-hidden</code>을 이유로 닫기를 요청합니다. 툴팁의 기본값입니다.</dd></div>
        <div><dt><code>keep</code></dt><dd>그대로 둡니다. 위치를 갱신할 때 기준 요소가 보이는지 확인하지 않습니다.</dd></div>
      </dl>
      <p>모달 팝오버와, 키보드나 입력 포커스가 안에 있는 팝업은 숨기지 않습니다. <UIAnchor to="/components/popover#popover-anchor-hidden">세 가지 동작 비교하기</UIAnchor></p>
    </section>

    <section aria-labelledby="portal-order">
      <h2 id="portal-order" data-internal-heading tabindex="-1">포털과 겹침 순서</h2>
      <ul class="internal-guide-list">
        <li>팝업은 포털에 렌더링되므로 트리거를 감싼 요소의 CSS를 상속하지 않습니다. <code>:portal="false"</code>로 제자리에 렌더링하면 조상 요소에 잘리거나 가려질 수 있습니다. 앱 전체의 포털 대상은 AppProvider의 <code>host.portalTarget</code>으로 바꿉니다.</li>
        <li>처음부터 열린 오버레이를 서버에서 렌더링한다면 teleport 결과를 페이지에 넣어야 합니다.</li>
        <li>나중에 연 오버레이가 위에 그려집니다. 순서는 <code>--sectile-layer-order</code>에 <code>0</code>부터 들어 있어, 앱의 레이어를 같은 순서에 맞출 때 쓸 수 있습니다.</li>
        <li><code>unmount-on-exit</code>는 닫는 애니메이션이 끝난 뒤 본문을 제거합니다. 시간 필드에서만 기본으로 켜져 있습니다.</li>
      </ul>
    </section>

    <section aria-labelledby="shared-defaults">
      <h2 id="shared-defaults" data-internal-heading tabindex="-1">공통 규칙과 예외</h2>
      <dl class="internal-guide-facts">
        <div><dt>닫기 버튼</dt><dd>Dialog, Drawer, Lightbox와 시트에는 표시합니다. 기준 요소 옆에 열리는 팝오버에는 모달일 때만 표시합니다. <code>show-close</code>를 지정하면 그 값을 따릅니다. AlertDialog에는 없습니다. CommandPalette는 하단에, 폰에서는 검색 입력 옆에 표시합니다.</dd></div>
        <div><dt>포커스가 나갈 때</dt><dd>선택 목록, 메뉴, 날짜와 시간 필드는 닫힙니다. Dialog, Drawer, Popover에서는 <code>close-on-focus-leave</code>를 켜야 닫힙니다.</dd></div>
        <div><dt>포커스</dt><dd>클릭이나 키보드로 열면 안으로 옮기고, 닫으면 트리거로 돌려줍니다. Combobox와 TreeSelect는 입력에 유지합니다. SharedPopover는 눌러서 열면 트리거에 둡니다.</dd></div>
        <div><dt><UIKbd>Tab</UIKbd></dt><dd>모달이 아닌 팝업에서는 트리거 다음 요소로 이동하고, 모달에서는 안에서만 이동합니다.</dd></div>
        <div><dt>이름</dt><dd><code>title</code>은 화면에 보이는 제목, <code>label</code>은 보이지 않는 이름입니다. CommandPalette는 제목을 표시하지 않고, <code>label</code>이 다이얼로그와 검색 입력의 이름입니다.</dd></div>
        <div><dt>포인터로 열기</dt><dd>툴팁은 500ms, 팝오버는 140ms 뒤에 열리고 둘 다 140ms 뒤에 닫힙니다. 포인터로 여는 툴팁은 한 번에 하나만 표시합니다.</dd></div>
        <div><dt>밀어서 닫기</dt><dd>드로어와 시트는 80px, 토스트는 50px 이상 밀거나 빠르게 튕기면 닫힙니다.</dd></div>
      </dl>
    </section>
  </div>
</template>
