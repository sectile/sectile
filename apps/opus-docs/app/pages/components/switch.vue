<script setup lang="ts">
import SwitchCardExample from "~/components/examples/SwitchCardExample.vue";
import cardSource from "~/components/examples/SwitchCardExample.vue?example-code&raw";
import SwitchIconExample from "~/components/examples/SwitchIconExample.vue";
import iconSource from "~/components/examples/SwitchIconExample.vue?example-code&raw";
import SwitchThumbExample from "~/components/examples/SwitchThumbExample.vue";
import thumbSource from "~/components/examples/SwitchThumbExample.vue?example-code&raw";
import SwitchDefaultExample from "~/components/examples/SwitchDefaultExample.vue";
import SwitchDefaultExampleSource from "~/components/examples/SwitchDefaultExample.vue?example-code&raw";
import SwitchExample from "~/components/examples/SwitchExample.vue";
import SwitchFormExample from "~/components/form/SwitchFormExample.vue";
import formSource from "~/components/form/SwitchFormExampleDemo.vue?example-code&raw";

definePageMeta({
  title: "Switch",
  description: "알림이나 자동 저장처럼 켜고 끄는 설정에 사용합니다.",
});
</script>

<template>
  <div>
    <PlaygroundExampleSection id="usage" title="기본 사용법">
      <SwitchExample />
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="settings-and-behavior" title="설정과 동작">
      <PlaygroundExample id="switch-card" title="넓은 카드형 스위치"
        description="카드 전체를 눌러 설정을 켜고 끌 수 있습니다. 여러 설정을 배치하면 손잡이가 오른쪽에 나란히 정렬됩니다." :source="cardSource">
        <SwitchCardExample />
      </PlaygroundExample>
      <PlaygroundExample id="switch-default" title="초기값"
        description="`default-value`를 지정하면 스위치 자체가 관리하는 상태를 켜진 채로 시작합니다." :source="SwitchDefaultExampleSource">
        <SwitchDefaultExample />
      </PlaygroundExample>
      <PlaygroundExample
        id="switch-icon"
        title="스위치 라벨 아이콘"
        description="icon으로 스위치 라벨 앞에 아이콘을 표시합니다."
        :source="iconSource"
      >
        <SwitchIconExample />
      </PlaygroundExample>
      <SwitchFormExample
        id="switch-form"
        title="켜짐 값 제출"
        description="스위치가 켜졌을 때 UIFormField에 연결한 이름으로 값을 제출합니다."
        :source="formSource"
      />
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="composition-and-extension" title="조합과 확장">
      <PlaygroundExample id="switch-thumb" title="손잡이에 상태 표시하기"
        description="thumb 슬롯에서 checked를 읽어 스위치가 켜져 있을 때 손잡이 가운데에 체크 아이콘을 표시합니다." :source="thumbSource">
        <SwitchThumbExample />
      </PlaygroundExample>
    </PlaygroundExampleSection>
  </div>
</template>
