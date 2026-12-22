<script setup lang="ts">
import { ref } from 'vue'
import SpinnerAsyncExample from '~/components/examples/SpinnerAsyncExample.vue'
import SpinnerAsyncExampleSource from '~/components/examples/SpinnerAsyncExampleDemo.vue?example-code&raw'
import SpinnerExample from '~/components/examples/SpinnerExample.vue'
import spinnerSource from '~/components/examples/SpinnerExample.vue?example-code&raw'
import SpinnerStatusExample from '~/components/examples/SpinnerStatusExample.vue'
import statusSource from '~/components/examples/SpinnerStatusExample.vue?example-code&raw'

definePageMeta({
  title: 'Spinner',
  description: '완료 시점을 알 수 없는 작업이 진행 중임을 표시합니다.',
})

const variants = [
  { value: 'spoke', label: '방사형' },
  { value: 'wave', label: '웨이브' },
  { value: 'arc', label: '원호형' },
] as const
const variant = ref<string | null>('spoke')
</script>

<template>
  <div>
    <InternalExampleSection id="usage" title="기본 사용법">
      <InternalExample
        id="spinner-example"
        title="진행 표시 모양 바꾸기"
        description="방사형, 웨이브, 원호형을 같은 위치에서 비교합니다. 단독으로 표시할 때는 label로 진행 상태의 이름을 지정합니다."
        :source="spinnerSource"
      >
        <template #header>
          <InternalExampleControl v-slot="{ labelID }" label="표시 모양">
            <UISelect v-model="variant" :options="variants" :aria-labelledby="labelID" :clearable="false" size="sm" />
          </InternalExampleControl>
        </template>
        <SpinnerExample :variant="variants.find(option => option.value === variant)?.value" />
      </InternalExample>
    </InternalExampleSection>
    <InternalExampleSection id="examples" title="실전 예제">
      <InternalExample
        id="spinner-status"
        title="상태 메시지와 함께 표시"
        description="텍스트가 상태를 알릴 때는 메시지에 status 역할을 지정합니다."
        :source="statusSource"
      >
        <SpinnerStatusExample />
      </InternalExample>
      <SpinnerAsyncExample id="spinner-async" title="목록을 새로 고칠 때 로딩 표시하기"
        description="새로 고침을 누르면 이전 목록을 유지하면서 스피너를 표시합니다. 모의 조회가 끝나면 목록을 새 항목으로 갱신합니다. 복사한 코드에는 `loadActivity`를 연결합니다."
        :source="SpinnerAsyncExampleSource" />
    </InternalExampleSection>
  </div>
</template>
