<script setup lang="ts">
import { ref } from 'vue'
import DisclosureDisabledExample from '~/components/examples/DisclosureDisabledExample.vue'
import DisclosureDisabledExampleSource from '~/components/examples/DisclosureDisabledExample.vue?example-code&raw'
import DisclosureExample from '~/components/examples/DisclosureExample.vue'
import source from '~/components/examples/DisclosureExample.vue?example-code&raw'
import DisclosureTriggerExample from '~/components/examples/DisclosureTriggerExample.vue'
import triggerSource from '~/components/examples/DisclosureTriggerExample.vue?example-code&raw'
import DisclosureContentExample from '~/components/examples/DisclosureContentExample.vue'
import contentSource from '~/components/examples/DisclosureContentExample.vue?example-code&raw'
import { disclosureParts } from '~/data/disclosure-parts'

definePageMeta({
  title: 'Disclosure',
  description: '버튼으로 연결된 콘텐츠를 펼치고 접습니다.',
  componentParts: Object.keys(disclosureParts),
})

const unmountOnExit = ref(false)
const rendered = ref(false)
</script>

<template>
  <div>
    <InternalExampleSection id="usage" title="기본 사용법">
      <InternalExample id="disclosure-example" title="펼치기와 접기"
        description="DisclosureTrigger를 눌러 연결된 DisclosureContent를 펼치거나 접습니다." :source="source">
        <DisclosureExample />
      </InternalExample>
    </InternalExampleSection>
    <InternalExampleSection id="settings-and-behavior" title="설정과 동작">
      <InternalExample id="disclosure-disabled" title="비활성 트리거"
        description="비활성 상태에서는 버튼을 눌러도 콘텐츠가 펼쳐지지 않습니다." :source="DisclosureDisabledExampleSource">
        <DisclosureDisabledExample />
      </InternalExample>
      <InternalExample id="DisclosureContent" title="본문의 렌더링 시점 설정하기"
        :description="disclosureParts.DisclosureContent" :source="contentSource">
        <template #header>
          <UISwitch v-model="unmountOnExit" label="접힌 뒤 본문 제거" size="sm" variant="outline" />
        </template>
        <DisclosureContentExample v-model:rendered="rendered" :unmount-on-exit="unmountOnExit" />
        <template #footer><output>본문 {{ rendered ? "렌더링됨" : "렌더링되지 않음" }}</output></template>
      </InternalExample>
    </InternalExampleSection>
    <InternalExampleSection id="composition-and-extension" title="조합과 확장">
      <InternalExample id="DisclosureTrigger" title="트리거 모양과 아이콘 지정하기"
        :description="disclosureParts.DisclosureTrigger" :source="triggerSource">
        <DisclosureTriggerExample />
      </InternalExample>
    </InternalExampleSection>
  </div>
</template>
