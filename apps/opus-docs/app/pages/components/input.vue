<script setup lang="ts">
import InputLongValueExample from "~/components/examples/InputLongValueExample.vue";
import InputLongValueExampleSource from "~/components/examples/InputLongValueExample.vue?example-code&raw";
import InputExample from "~/components/examples/InputExample.vue";
import InputLeadingExample from "~/components/examples/InputLeadingExample.vue";
import inputLeadingSource from "~/components/examples/InputLeadingExample.vue?example-code&raw";
import InputReadonlyExample from "~/components/examples/InputReadonlyExample.vue";
import inputReadonlyExampleSource from "~/components/examples/InputReadonlyExample.vue?example-code&raw";
import InputStatesExample from "~/components/examples/InputStatesExample.vue";
import inputStatesExampleSource from "~/components/examples/InputStatesExample.vue?example-code&raw";
import InputFormExample from "~/components/form/InputFormExample.vue";
import formSource from "~/components/form/InputFormExample.vue?example-code&raw";

definePageMeta({
  title: "Input",
  description: "텍스트를 입력하고 읽기 전용이나 오류 상태를 표시합니다.",
});
</script>

<template>
  <div class="input-document">
    <PlaygroundExampleSection id="usage" title="기본 사용법">
      <InputExample />
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="settings-and-behavior" title="설정과 동작">
      <InputExample multiline />
      <PlaygroundExample
        id="input-leading"
        title="입력 앞뒤에 고정 텍스트 붙이기"
        description="leading과 trailing 슬롯으로 고정 접두사와 접미사를 배치합니다. v-model에는 입력한 값만 들어갑니다."
        :source="inputLeadingSource"
      >
        <InputLeadingExample />
      </PlaygroundExample>
      <PlaygroundExample
        id="input-readonly"
        title="읽기 전용"
        description="readonly를 지정하면 값을 읽고 복사할 수 있지만 수정할 수 없습니다."
        :source="inputReadonlyExampleSource"
      >
        <InputReadonlyExample />
      </PlaygroundExample>
      <PlaygroundExample
        id="input-states"
        title="오류 상태"
        description="검증 결과에 따라 aria-invalid를 설정해 오류 상태를 표시합니다."
        :source="inputStatesExampleSource"
      >
        <InputStatesExample />
      </PlaygroundExample>
      <PlaygroundExample id="input-long" title="긴 입력에서 아이콘과 지우기 버튼 배치"
        description="icon으로 입력 앞에 아이콘을 표시합니다. 긴 값이 입력 안에서 스크롤되어도 아이콘과 지우기 버튼의 위치는 유지됩니다." :source="InputLongValueExampleSource">
        <InputLongValueExample />
      </PlaygroundExample>
      <InputFormExample
        id="input-form"
        title="입력값 제출"
        description="UIFormField에 name을 지정합니다. 제출 핸들러의 values에서 해당 이름으로 입력값을 읽습니다."
        :source="formSource"
      />
    </PlaygroundExampleSection>
  </div>
</template>

<style scoped>
.input-document :deep(.playground-example__preview > :is(.ui-input, .ui-field)) {
  inline-size: min(100%, 26rem);
}
</style>
