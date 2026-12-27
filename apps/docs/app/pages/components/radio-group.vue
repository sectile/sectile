<script setup lang="ts">
import RadioGroupIconExample from '~/components/examples/RadioGroupIconExample.vue'
import iconSource from '~/components/examples/RadioGroupIconExample.vue?example-code&raw'
import RadioGroupDescriptionExample from '~/components/examples/RadioGroupDescriptionExample.vue'
import RadioGroupDescriptionExampleSource from '~/components/examples/RadioGroupDescriptionExample.vue?example-code&raw'
import RadioGroupExample from '~/components/examples/RadioGroupExample.vue'
import RadioGroupDisabledExample from '~/components/examples/RadioGroupDisabledExample.vue'
import radioGroupDisabledExampleSource from '~/components/examples/RadioGroupDisabledExample.vue?example-code&raw'
import RadioGroupSegmentedExample from '~/components/examples/RadioGroupSegmentedExample.vue'
import segmentedSource from '~/components/examples/RadioGroupSegmentedExample.vue?example-code&raw'
import RadioGroupCardExample from '~/components/examples/RadioGroupCardExample.vue'
import cardSource from '~/components/examples/RadioGroupCardExample.vue?example-code&raw'
import RadioGroupFormExample from '~/components/form/RadioGroupFormExample.vue'
import formSource from '~/components/form/RadioGroupFormExampleDemo.vue?example-code&raw'

definePageMeta({
  title: 'RadioGroup',
  description: '여러 선택지 중 하나를 선택합니다. 목록과 카드에서 같은 선택 상태를 비교할 수 있습니다.',
})
</script>

<template>
  <div>
    <InternalExampleSection id="usage" title="기본 사용법">
      <RadioGroupExample />
    </InternalExampleSection>
    <InternalExampleSection id="settings-and-behavior" title="설정과 동작">
      <InternalExample
        id="radio-disabled"
        title="비활성 옵션"
        description="<kbd>방향키</kbd>로 이동하면 `disabled` 옵션을 건너뜁니다."
        :source="radioGroupDisabledExampleSource"
      >
        <RadioGroupDisabledExample />
      </InternalExample>
      <InternalExample id="radio-description" title="옵션 설명"
        description="항목 아래 설명을 넣어 선택에 필요한 정보를 표시합니다." :source="RadioGroupDescriptionExampleSource">
        <RadioGroupDescriptionExample />
      </InternalExample>
      <InternalExample
        id="radio-icons"
        title="라디오 옵션 아이콘"
        description="options의 icon으로 각 옵션 이름 앞에 표시할 아이콘을 지정합니다."
        :source="iconSource"
      >
        <RadioGroupIconExample />
      </InternalExample>
      <InternalExample id="radio-segmented" title="한 줄로 이어 붙이기"
        description='선택지가 두세 개이고 이름이 짧으면 `variant="segmented"`로 이어 붙입니다. 높이는 같은 크기의 버튼과 같습니다.'
        :source="segmentedSource">
        <RadioGroupSegmentedExample />
      </InternalExample>
      <InternalExample id="radio-card" title="선택지를 카드로 표시하기"
        description='`variant="card"`는 선택지마다 테두리를 그리고 카드 전체를 눌러 고르게 합니다. 고른 카드는 강조색 테두리로 표시합니다.'
        :source="cardSource">
        <RadioGroupCardExample />
      </InternalExample>
      <RadioGroupFormExample
        id="radio-form"
        title="선택값 제출"
        description="그룹의 선택값을 폼 필드 이름으로 제출합니다."
        :source="formSource"
      />
    </InternalExampleSection>
  </div>
</template>
