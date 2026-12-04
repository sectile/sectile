<script setup lang="ts">
import RadioGroupIconExample from "~/components/examples/RadioGroupIconExample.vue";
import iconSource from "~/components/examples/RadioGroupIconExample.vue?example-code&raw";
import RadioGroupHorizontalExample from "~/components/examples/RadioGroupHorizontalExample.vue";
import RadioGroupHorizontalExampleSource from "~/components/examples/RadioGroupHorizontalExample.vue?example-code&raw";
import RadioGroupDescriptionExample from "~/components/examples/RadioGroupDescriptionExample.vue";
import RadioGroupDescriptionExampleSource from "~/components/examples/RadioGroupDescriptionExample.vue?example-code&raw";
import RadioGroupReadonlyExample from "~/components/examples/RadioGroupReadonlyExample.vue";
import RadioGroupReadonlyExampleSource from "~/components/examples/RadioGroupReadonlyExample.vue?example-code&raw";
import RadioGroupExample from "~/components/examples/RadioGroupExample.vue";
import RadioGroupDisabledExample from "~/components/examples/RadioGroupDisabledExample.vue";
import radioGroupDisabledExampleSource from "~/components/examples/RadioGroupDisabledExample.vue?example-code&raw";
import RadioGroupFormExample from "~/components/form/RadioGroupFormExample.vue";
import formSource from "~/components/form/RadioGroupFormExampleDemo.vue?example-code&raw";

definePageMeta({
  title: "RadioGroup",
  description: "여러 선택지 중 하나를 선택합니다. 목록과 카드에서 같은 선택 상태를 비교할 수 있습니다.",
});
</script>

<template>
  <div>
    <PlaygroundExampleSection id="usage" title="기본 사용법">
      <RadioGroupExample />
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="settings-and-behavior" title="설정과 동작">
      <PlaygroundExample
        id="radio-disabled"
        title="비활성 옵션"
        description="<kbd>방향키</kbd>로 이동하면 `disabled` 옵션을 건너뜁니다."
        :source="radioGroupDisabledExampleSource"
      >
        <RadioGroupDisabledExample />
      </PlaygroundExample>
      <PlaygroundExample id="radio-horizontal" title="가로 배치"
        description="`orientation`을 `horizontal`로 지정하면 <kbd>←</kbd> 또는 <kbd>→</kbd>로 탐색할 수 있습니다." :source="RadioGroupHorizontalExampleSource">
        <RadioGroupHorizontalExample />
      </PlaygroundExample>
      <PlaygroundExample id="radio-description" title="옵션 설명"
        description="항목 아래 설명을 넣어 선택에 필요한 정보를 표시합니다." :source="RadioGroupDescriptionExampleSource">
        <RadioGroupDescriptionExample />
      </PlaygroundExample>
      <PlaygroundExample id="radio-readonly" title="읽기 전용 선택"
        description="현재 값을 계속 읽을 수 있으며 다른 값으로 바뀌지 않습니다." :source="RadioGroupReadonlyExampleSource">
        <RadioGroupReadonlyExample />
      </PlaygroundExample>
      <PlaygroundExample
        id="radio-icons"
        title="라디오 옵션 아이콘"
        description="options의 icon으로 각 옵션 이름 앞에 표시할 아이콘을 지정합니다."
        :source="iconSource"
      >
        <RadioGroupIconExample />
      </PlaygroundExample>
      <RadioGroupFormExample
        id="radio-form"
        title="선택값 제출"
        description="그룹의 선택값을 폼 필드 이름으로 제출합니다."
        :source="formSource"
      />
    </PlaygroundExampleSection>
  </div>
</template>
