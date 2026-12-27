<script setup lang="ts">
import type { Component } from 'vue'
import FormSubmitExample from '~/components/form/FormSubmitExample.vue'
import { docsTopics } from '~/data/docs-navigation'
import type { ExamplePresentation } from '~/utils/example-source-file'

definePageMeta({
  title: 'Form',
  description: '입력과 동작을 묶어 유효성을 검사하고 값을 제출합니다.',
  rendersComponentReference: true,
  componentParts: [
    'FormField',
    'FormFieldGroup',
    'FormActions',
    'FormSubmit',
    'FormReset',
    'FormSummary',
    'FormSelector',
    'FormFieldSelector',
    'FormControl',
  ],
})

const componentParts = useRoute().meta.componentParts ?? []
const { data: reference } = await useAsyncData('standalone-reference:/components/form', () =>
  import('~/data/standalone-page').then(({ standalonePageReference }) =>
    standalonePageReference('form', 'form', componentParts) ?? null))

// The usage example loads with the page, so it stays out of the deferred example chunks.
const previews = import.meta.glob<Component>(['../../components/form/*.vue', '!../../components/form/FormSubmitExample*.vue'], { import: 'default' })
const sources = import.meta.glob<string>(['../../components/form/*.vue', '!../../components/form/FormSubmitExample*.vue'], {
  import: 'default', query: '?example-code&raw',
})

function detail(file: string, { framed, ...example }: Omit<ExamplePresentation, 'source'> & {
  framed?: boolean
}) {
  return {
    example: framed ? example : { ...example, source: sources[`../../components/form/${file}.vue`]! },
    load: previews[`../../components/form/${file}.vue`]!,
    framed,
  }
}

const settings = [
  detail('FormFieldExample', {
    id: 'FormField', title: '라벨과 도움말을 입력에 연결하기',
    description: 'FormField 안에 입력을 배치하면 필드의 라벨과 도움말이 입력에 연결됩니다.',
  }),
  detail('FormLayoutExample', {
    id: 'form-layout', title: '가로 폼 레이아웃',
    description: '`layout="horizontal"`은 라벨과 입력을 공통 열에 배치합니다. 폼 너비를 줄이면 라벨이 입력 위로 이동합니다.',
    framed: true,
  }),
  detail('FormFieldRowExample', {
    id: 'form-field-row', title: '설정 한 줄에 이름과 컨트롤 배치하기',
    description: '바꾸면 바로 적용되는 설정에는 `layout="row"`인 FormField를 Form 없이 씁니다. 이름과 설명은 앞에, 컨트롤은 뒤에 놓이고 좁아지면 컨트롤이 아래로 내려갑니다.',
  }),
  detail('RequiredFieldExample', {
    id: 'required-field', title: '필수 필드',
    description: 'required 필드를 비워 두고 제출하면 해당 필드에 오류를 표시합니다.', framed: true,
  }),
  detail('FormFieldGroupExample', {
    id: 'FormFieldGroup', title: '여러 입력을 객체 값으로 묶기',
    description: 'field를 그룹 객체의 키에 연결합니다. 제출값도 같은 그룹 아래에 묶입니다.', framed: true,
  }),
  detail('FormFieldGroupModelsExample', {
    id: 'field-group-models', title: '개별 입력의 v-model',
    description: '입력은 각각의 ref에 연결하고, 두 ref를 읽고 쓰는 computed를 그룹의 v-model에 연결합니다.', framed: true,
  }),
  detail('FormFieldGroupSelectExample', {
    id: 'field-group-select', title: '복합 입력을 폼에 연결하기',
    description: 'UISelect는 하위 UIFormField에 이름을 연결하고 bindModel로 같은 그룹 객체에 값을 반영합니다.', framed: true,
  }),
  detail('FormActionsExample', {
    id: 'FormActions', title: '제출과 초기화 버튼 배치하기',
    description: 'FormActions로 초기화와 제출 버튼을 필드 아래 한 줄에 함께 배치합니다.', framed: true,
  }),
  detail('FormSubmitStateExample', {
    id: 'FormSubmit', title: '제출 중 로딩을 표시하고 재제출 막기',
    description: 'FormSubmit은 제출이 완료될 때까지 로딩 상태를 표시하고 추가 제출을 막습니다.', framed: true,
  }),
  detail('FormResetExample', {
    id: 'FormReset', title: '폼 값을 초기 상태로 되돌리기',
    description: 'FormReset으로 초기화하고, 외부에서 제어하는 값은 reset 이벤트에서 되돌립니다.',
  }),
  detail('FormRevalidationExample', {
    id: 'form-revalidate', title: '검증 시점',
    description: '필드를 벗어날 때 검사하고 오류가 난 값을 수정하면 다시 검사합니다.',
  }),
]

const examples = [
  detail('CompositeFieldsExample', {
    id: 'composite-fields', title: '복합 입력을 검증하고 제출하기',
    description: '필수값을 검증해 필드 이름으로 제출하고, 초기화하면 기본값으로 돌아갑니다.', framed: true,
  }),
  detail('FormSchemaExample', {
    id: 'form-schema', title: '스키마 검증',
    description: '스키마가 변환한 숫자를 submit 처리 함수의 values.quantity에서 받습니다.', framed: true,
  }),
  detail('DynamicFieldsExample', {
    id: 'dynamic-fields', title: '동적 필드',
    description: '배열 키와 인덱스로 등록된 필드를 검증하고 제출값을 배열로 받습니다.', framed: true,
  }),
  detail('FormSummaryExample', {
    id: 'FormSummary', title: '폼 전체 오류 표시하기',
    description: '수신 방법을 고르지 않고 저장하면 폼에 오류가 표시됩니다. 이메일이나 앱 중 하나를 선택해 다시 저장해 보세요.', framed: true,
  }),
  detail('FormServerErrorExample', {
    id: 'form-server-error', title: '제출 실패를 알리고 다시 시도하기',
    description: '예제에서는 첫 저장이 실패합니다. 입력값을 유지한 채 다시 저장하면 문서 제목이 예제 아래에 표시됩니다. 복사한 코드에는 `saveTitle`을 연결합니다.', framed: true,
  }),
]

const customControl = detail('CustomFormControlExample', {
  id: 'FormControl', title: '사용자 정의 입력을 폼에 연결하기',
  description: 'get-value로 현재 값을 읽고 reset으로 초기값을 복원합니다. 입력 상태는 부모 필드에서 받습니다.', framed: true,
})

const diagnostics = detail('FormDiagnosticsExample', {
  id: 'form-composition-diagnostics', title: '연결되지 않은 필드 찾기',
  description: '제목 입력 연결을 끄면 diagnostics-change로 해당 필드의 진단 코드가 전달됩니다. 연결을 켜면 진단이 사라집니다.', framed: true,
})

const selectors = [
  detail('FormFieldSelectorExample', {
    id: 'FormFieldSelector', title: '개별 필드 상태 구독하기',
    description: 'FormFieldSelector로 필드에 포커스를 둔 적이 있는지 구독해 표시합니다.', framed: true,
  }),
  detail('FormSelectorExample', {
    id: 'FormSelector', title: '폼 전체 상태 구독하기',
    description: 'FormSelector로 폼에 수정된 필드가 있는지 구독해 표시합니다.', framed: true,
  }),
]
</script>

<template>
  <div>
    <InternalExampleSection id="usage" title="기본 사용법">
      <FormSubmitExample />
      <p><UIAnchor :to="{ path: docsTopics.componentEvents.path, hash: '#schema-form-events' }" underline="hover">네이티브 제출 이벤트와 검증한 제출값을 함께 받는 예제</UIAnchor></p>
    </InternalExampleSection>
    <InternalAdditionalSections>
      <InternalExampleSection id="settings-and-behavior" title="설정과 동작">
        <InternalDeferredExample v-for="item in settings" :key="item.example.id" v-bind="item" />
      </InternalExampleSection>
      <InternalExampleSection id="examples" title="실전 예제">
        <InternalDeferredExample v-for="item in examples" :key="item.example.id" v-bind="item" />
      </InternalExampleSection>
      <InternalExampleSection id="composition-and-extension" title="조합과 확장">
        <InternalDeferredExample v-bind="customControl" />
        <InternalDeferredExample v-bind="diagnostics" />
        <p id="custom-component-handlers">
          <UIAnchor :to="{ path: docsTopics.componentEvents.path, hash: '#local-events' }" underline="hover">사용자 정의 컴포넌트의 이벤트 타입 가져오기</UIAnchor>
        </p>
        <InternalDeferredExample v-for="item in selectors" :key="item.example.id" v-bind="item" />
      </InternalExampleSection>
      <InternalReference v-if="reference" component="Form" v-bind="reference" />
    </InternalAdditionalSections>
  </div>
</template>
