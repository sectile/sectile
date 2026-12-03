<script setup lang="ts">
import SpinnerAsyncExample from "~/components/examples/SpinnerAsyncExample.vue";
import SpinnerAsyncExampleSource from "~/components/examples/SpinnerAsyncExample.vue?example-code&raw";
import SpinnerArcExample from "~/components/examples/SpinnerArcExample.vue";
import arcSource from "~/components/examples/SpinnerArcExample.vue?example-code&raw";
import SpinnerExample from "~/components/examples/SpinnerExample.vue";
import spinnerSource from "~/components/examples/SpinnerExample.vue?example-code&raw";
import SpinnerStatusExample from "~/components/examples/SpinnerStatusExample.vue";
import statusSource from "~/components/examples/SpinnerStatusExample.vue?example-code&raw";
import SpinnerWaveExample from "~/components/examples/SpinnerWaveExample.vue";
import waveSource from "~/components/examples/SpinnerWaveExample.vue?example-code&raw";

definePageMeta({
  title: "Spinner",
  description: "완료 시점을 알 수 없는 작업이 진행 중임을 표시합니다.",
});
</script>

<template>
  <div>
    <PlaygroundExampleSection id="usage" title="기본 사용법">
      <PlaygroundExample
        id="spinner-example"
        title="단독 표시"
        description="스피너를 단독으로 쓸 때는 label로 진행 상태의 이름을 지정합니다."
        :source="spinnerSource"
      >
        <SpinnerExample />
      </PlaygroundExample>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="settings-and-behavior" title="설정과 동작">
      <PlaygroundExample
        id="spinner-wave"
        title="웨이브"
        description="`variant`를 `wave`로 지정하면 버튼에 쓰이는 막대형 로딩 표시를 사용할 수 있습니다."
        :source="waveSource"
      >
        <SpinnerWaveExample />
      </PlaygroundExample>
      <PlaygroundExample
        id="spinner-arc"
        title="원호형"
        description="목록이나 표를 그대로 보여주면서 데이터를 다시 불러올 때 사용할 수 있습니다."
        :source="arcSource"
      >
        <SpinnerArcExample />
      </PlaygroundExample>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="examples" title="실전 예제">
      <PlaygroundExample
        id="spinner-status"
        title="상태 메시지와 함께 표시"
        description="텍스트가 상태를 알릴 때는 메시지에 status 역할을 지정합니다."
        :source="statusSource"
      >
        <SpinnerStatusExample />
      </PlaygroundExample>
      <PlaygroundExample id="spinner-async" title="영역의 로딩 상태"
        description="비동기 작업 중에만 스피너를 표시합니다. 작업 완료 후에는 같은 영역에 완료 상태를 안내할 수 있습니다." :source="SpinnerAsyncExampleSource">
        <SpinnerAsyncExample />
      </PlaygroundExample>
    </PlaygroundExampleSection>
  </div>
</template>
