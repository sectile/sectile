<script setup lang="ts">
import SharedFormatExample from '../../../examples/shared-overlay/SharedFormatExample.vue'
import formatSource from '../../../examples/shared-overlay/SharedFormatExample.vue?example-code&raw'
import SharedInspectorExample from '../../../examples/shared-overlay/SharedInspectorExample.vue'
import inspectorSource from '../../../examples/shared-overlay/SharedInspectorExample.vue?example-code&raw'
</script>

<template>
  <div class="internal-guide">
    <section aria-labelledby="share-panel">
      <h2 id="share-panel" data-internal-heading tabindex="-1">여러 트리거에 패널 하나 연결하기</h2>
      <InternalExample id="shared-format" title="열린 패널의 내용 바꾸기"
        description="형식 버튼을 누르면 정보가 열립니다. 열린 채로 다른 버튼을 누르면 같은 패널이 그 버튼으로 옮겨가며 내용이 바뀝니다."
        :source="formatSource">
        <SharedFormatExample />
      </InternalExample>
      <p><code>trigger(value)</code>를 버튼에 연결하면 <code>#content</code> 슬롯이 누른 버튼의 값을 받습니다. <UIAnchor to="/api/shared-popover"><code>SharedPopover</code> API</UIAnchor></p>
      <p>포인터를 올리거나 포커스할 때 보여 줄 짧은 설명에는 <UIAnchor to="/api/shared-tooltip"><code>SharedTooltip</code></UIAnchor>을 사용합니다.</p>
    </section>

    <section aria-labelledby="panel-layout">
      <h2 id="panel-layout" data-internal-heading tabindex="-1">직접 배치한 패널에 전환 연결하기</h2>
      <InternalExample id="shared-inspector" title="열린 패널 이동과 크기 전환"
        description="track-anchor로 열린 패널의 위치와 크기 변화를 애니메이션합니다."
        :source="inspectorSource">
        <SharedInspectorExample />
      </InternalExample>
      <p>패널의 열림 상태와 대상은 앱에서 관리하고, <code>v-show</code>로 패널을 열고 닫습니다. <UIAnchor to="/api/overlay-motion-surface"><code>OverlayMotionSurface</code> API</UIAnchor></p>
    </section>
  </div>
</template>
