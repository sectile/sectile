<script setup lang="ts">
import CheckboxIconExample from "~/components/examples/CheckboxIconExample.vue";
import iconSource from "~/components/examples/CheckboxIconExample.vue?example-code&raw";
import CheckboxIndicatorExample from "~/components/examples/CheckboxIndicatorExample.vue";
import CheckboxIndicatorExampleSource from "~/components/examples/CheckboxIndicatorExample.vue?example-code&raw";
import CheckboxExample from "~/components/examples/CheckboxExample.vue";
import CheckboxSelectAllExample from "~/components/examples/CheckboxSelectAllExample.vue";
import selectAllSource from "~/components/examples/CheckboxSelectAllExample.vue?example-code&raw";
import CheckboxIndeterminateExample from "~/components/examples/CheckboxIndeterminateExample.vue";
import CheckboxFormExample from "~/components/form/CheckboxFormExample.vue";
import formSource from "~/components/form/CheckboxFormExampleDemo.vue?example-code&raw";

definePageMeta({
  title: "Checkbox",
  description: "독립 항목을 선택하거나, 일부만 선택된 상태를 표시합니다.",
});
</script>

<template>
  <div>
    <PlaygroundExampleSection id="usage" title="기본 사용법">
      <CheckboxExample />
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="settings-and-behavior" title="설정과 동작">
      <CheckboxIndeterminateExample
        id="checkbox-indeterminate"
        title="혼합 상태"
        description="indeterminate 상태에서는 체크 표시 대신 가로선이 표시됩니다."
      />
      <PlaygroundExample
        id="checkbox-icon"
        title="체크박스 라벨 아이콘"
        description="icon을 지정하면 체크 표시와 라벨 사이에 아이콘이 나타납니다."
        :source="iconSource"
      >
        <CheckboxIconExample />
      </PlaygroundExample>
      <CheckboxFormExample
        id="checkbox-form"
        title="선택값 제출"
        description="폼 필드 이름과 체크 시 제출할 값을 지정합니다. 체크한 상태에서 해당 값이 제출됩니다."
        :source="formSource"
      />
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="practical-examples" title="실전 예제">
      <PlaygroundExample
        id="checkbox-select-all"
        title="전체 선택"
        description="개별 선택값을 전체 선택에 연결하고 일부만 선택되면 혼합 상태를 표시합니다."
        :source="selectAllSource"
      >
        <CheckboxSelectAllExample />
      </PlaygroundExample>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="composition-and-extension" title="조합과 확장">
      <PlaygroundExample id="checkbox-indicator" title="체크 표시 바꾸기"
        description="indicator 슬롯에서 선택된 체크박스의 기호를 바꿉니다." :source="CheckboxIndicatorExampleSource">
        <CheckboxIndicatorExample />
      </PlaygroundExample>
    </PlaygroundExampleSection>
  </div>
</template>
