<script setup lang="ts">
import SharedInspectorExample from "../../../examples/shared-overlay/SharedInspectorExample.vue"
import source from "../../../examples/shared-overlay/SharedInspectorExample.vue?example-code&raw"
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="share-panel">
      <h2 id="share-panel" data-playground-heading tabindex="-1">여러 트리거에 패널 하나 연결하기</h2>
      <p><UIAnchor to="/api/use-shared-overlay"><code>useSharedOverlay&lt;Value&gt;()</code></UIAnchor>를 호출하고, 각 트리거에서 <code>activate(value, element)</code>를 실행합니다. 패널을 연 상태에서 다시 호출하면 열린 상태를 유지하면서 <code>active</code>와 <code>anchor</code>가 갱신됩니다.</p>
      <PlaygroundExample id="shared-inspector" title="활성 트리거에 맞춰 패널 전환하기"
        description="캔버스와 제목 레이어를 번갈아 선택하면 같은 속성 패널이 새 위치와 크기로 이동합니다." :source="source">
        <SharedInspectorExample />
      </PlaygroundExample>
    </section>

    <section aria-labelledby="panel-layout">
      <h2 id="panel-layout" data-playground-heading tabindex="-1">위치와 크기 전환 연결하기</h2>
      <p><UIAnchor to="/api/overlay-motion-surface"><code>OverlayMotionSurface</code></UIAnchor>를 한 번 배치합니다. 예제에서는 <code>v-show="open"</code>으로 표시를 제어하고, <code>:open="open"</code>과 <code>track-anchor</code>로 모션을 연결합니다.</p>
      <p>예제에서는 양쪽 가장자리를 CSS로 선택합니다. 별도 배치 엔진을 쓰는 경우에는 <code>anchor</code>를 기준 요소로 전달하고 위치를 바깥 요소에 적용합니다.</p>
      <p>활성 값에 따라 슬롯 내용을 갱신하고, 패널 자체는 같은 인스턴스를 유지합니다. 모션 컴포넌트가 이전 위치와 크기에서 새 배치로 이어 주며, 기기의 동작 줄이기 설정을 따릅니다.</p>
    </section>

    <section aria-labelledby="panel-lifecycle">
      <h2 id="panel-lifecycle" data-playground-heading tabindex="-1">닫기와 포커스 연결하기</h2>
      <p><code>close()</code>는 닫힘 전환 중에 사용할 값과 앵커를 남깁니다. 활성 트리거가 목록에서 제거될 때는 <code>reset()</code>으로 둘을 함께 비웁니다.</p>
      <p>기존 열림 상태와 연동하려면 <code>useSharedOverlay&lt;Value&gt;({ open })</code>에 쓰기 가능한 <code>ref</code>를 전달합니다.</p>
      <p>오버레이 역할에 맞춰 키보드와 닫기 동작을 연결합니다. 예제에서는 키보드로 열면 <code>focusPanel()</code>로 패널에 포커스를 두고, 닫으면 <code>anchor</code>로 돌려보냅니다.</p>
    </section>
  </div>
</template>
