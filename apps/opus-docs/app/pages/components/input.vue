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
import formSource from "~/components/form/InputFormExampleDemo.vue?example-code&raw";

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
        description="leading과 trailing에 고정 텍스트를 두고, v-model에는 입력값만 담습니다."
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
        description="입력값이 가로로 스크롤되어도 아이콘과 지우기 버튼은 제자리에 남습니다." :source="InputLongValueExampleSource">
        <InputLongValueExample />
      </PlaygroundExample>
      <InputFormExample
        id="input-form"
        title="입력값 제출"
        description="FormField의 name으로 제출값을 읽습니다."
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
