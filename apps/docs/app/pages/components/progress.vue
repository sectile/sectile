<script setup lang="ts">
import ProgressCountExample from '~/components/examples/ProgressCountExample.vue'
import ProgressCountExampleSource from '~/components/examples/ProgressCountExample.vue?example-code&raw'
import ProgressValueExample from '~/components/examples/ProgressValueExample.vue'
import ProgressValueExampleSource from '~/components/examples/ProgressValueExample.vue?example-code&raw'
import ProgressExample from '~/components/examples/ProgressExample.vue'
import ProgressIndeterminateExample from '~/components/examples/ProgressIndeterminateExample.vue'
import indeterminateSource from '~/components/examples/ProgressIndeterminateExample.vue?example-code&raw'

definePageMeta({
  title: 'Progress',
  description: '전체 항목 중 완료된 비율을 진행 바로 표시합니다.',
  visualStates: false,
})
</script>

<template>
  <div>
    <InternalExampleSection id="usage" title="기본 사용법">
      <ProgressExample />
    </InternalExampleSection>
    <InternalExampleSection id="settings-and-behavior" title="설정과 동작">
      <InternalExample
        id="progress-indeterminate"
        title="진행률을 알 수 없는 상태"
        description="`value`가 `null`이면 완료 비율이 정해지지 않은 작업으로 표시합니다."
        :source="indeterminateSource"
        preview-inline-size="26rem"
      >
        <ProgressIndeterminateExample />
      </InternalExample>
      <InternalExample id="progress-max" title="전체 항목 수 지정하기"
        description="전체 항목 수를 `max`로 넘기면 완료 수에 맞춰 채움이 바뀝니다." :source="ProgressCountExampleSource"
        preview-inline-size="26rem">
        <ProgressCountExample />
      </InternalExample>
    </InternalExampleSection>
    <InternalExampleSection id="composition-and-extension" title="조합과 확장">
      <InternalExample id="progress-value" title="진행값을 텍스트로 표시하기"
        description="value 슬롯으로 진행 바 위에 단위와 문맥을 함께 표시합니다." :source="ProgressValueExampleSource"
        preview-inline-size="26rem">
        <ProgressValueExample />
      </InternalExample>
    </InternalExampleSection>
  </div>
</template>
