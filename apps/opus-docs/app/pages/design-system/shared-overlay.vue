<script setup lang="ts">
import SharedFormatExample from "../../../examples/shared-overlay/SharedFormatExample.vue"
import formatSource from "../../../examples/shared-overlay/SharedFormatExample.vue?example-code&raw"
import SharedInspectorExample from "../../../examples/shared-overlay/SharedInspectorExample.vue"
import inspectorSource from "../../../examples/shared-overlay/SharedInspectorExample.vue?example-code&raw"
import SharedOverlayLifecycleExample from "../../../examples/shared-overlay/SharedOverlayLifecycleExample.vue"
import lifecycleSource from "../../../examples/shared-overlay/SharedOverlayLifecycleExample.vue?example-code&raw"
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="share-panel">
      <h2 id="share-panel" data-playground-heading tabindex="-1">여러 트리거에 패널 하나 연결하기</h2>
      <PlaygroundExample id="shared-format" title="열린 패널의 내용 바꾸기"
        description="트리거를 바꿀 때 같은 패널에서 선택값과 내용을 전환합니다."
        :source="formatSource">
        <SharedFormatExample />
      </PlaygroundExample>
      <p><code>activate(value, element)</code>로 값과 앵커를 갱신합니다. <UIAnchor to="/api/use-shared-overlay">공유 오버레이 API</UIAnchor></p>
    </section>

    <section aria-labelledby="panel-layout">
      <h2 id="panel-layout" data-playground-heading tabindex="-1">위치와 크기 전환 연결하기</h2>
      <PlaygroundExample id="shared-inspector" title="열린 패널 이동과 크기 전환"
        description="track-anchor로 열린 패널의 위치와 크기 변화를 애니메이션합니다."
        :source="inspectorSource">
        <SharedInspectorExample />
      </PlaygroundExample>
      <p><code>v-show</code>로 패널을 열고 닫습니다. <UIAnchor to="/api/overlay-motion-surface"><code>OverlayMotionSurface</code> API</UIAnchor></p>
    </section>

    <section aria-labelledby="panel-lifecycle">
      <h2 id="panel-lifecycle" data-playground-heading tabindex="-1">닫기와 포커스 연결하기</h2>
      <PlaygroundExample id="shared-overlay-lifecycle" title="패널 닫기와 대상 초기화"
        description="<kbd>Esc</kbd>로 닫으면 열었던 버튼으로 포커스가 돌아갑니다."
        :source="lifecycleSource">
        <SharedOverlayLifecycleExample />
      </PlaygroundExample>
      <dl class="docs-guide-facts">
        <div><dt><code>close()</code></dt><dd>패널을 닫고 마지막 대상을 유지합니다.</dd></div>
        <div><dt><code>reset()</code></dt><dd>패널을 닫고 대상과 앵커를 비웁니다.</dd></div>
      </dl>
    </section>
  </div>
</template>
