<script setup lang="ts">
import CompositeFieldsExample from "~/components/form/CompositeFieldsExample.vue";
import compositeFieldsSource from "~/components/form/CompositeFieldsExample.vue?example-code&raw";
import FormServerErrorExample from "~/components/form/FormServerErrorExample.vue";
import FormServerErrorExampleSource from "~/components/form/FormServerErrorExample.vue?example-code&raw";
import FormRevalidationExample from "~/components/form/FormRevalidationExample.vue";
import FormRevalidationExampleSource from "~/components/form/FormRevalidationExample.vue?example-code&raw";
import FormFieldSelectorExample from "~/components/form/FormFieldSelectorExample.vue";
import FormFieldSelectorExampleSource from "~/components/form/FormFieldSelectorExample.vue?example-code&raw";
import FormSelectorExample from "~/components/form/FormSelectorExample.vue";
import FormSelectorExampleSource from "~/components/form/FormSelectorExample.vue?example-code&raw";
import FormSubmitExample from "~/components/form/FormSubmitExample.vue";
import FormSchemaExample from "~/components/form/FormSchemaExample.vue";
import schemaSource from "~/components/form/FormSchemaExample.vue?example-code&raw";
import DynamicFieldsExample from "~/components/form/DynamicFieldsExample.vue";
import dynamicFieldsSource from "~/components/form/DynamicFieldsExample.vue?example-code&raw";
import FormFieldExample from "~/components/form/FormFieldExample.vue";
import fieldSource from "~/components/form/FormFieldExample.vue?example-code&raw";
import FormLayoutExample from "~/components/form/FormLayoutExample.vue";
import formLayoutSource from "~/components/form/FormLayoutUsage.vue?example-code&raw";
import FormFieldGroupExample from "~/components/form/FormFieldGroupExample.vue";
import fieldGroupSource from "~/components/form/FormFieldGroupExample.vue?example-code&raw";
import FormFieldGroupModelsExample from "~/components/form/FormFieldGroupModelsExample.vue";
import fieldGroupModelsSource from "~/components/form/FormFieldGroupModelsExample.vue?example-code&raw";
import FormFieldGroupSelectExample from "~/components/form/FormFieldGroupSelectExample.vue";
import fieldGroupSelectSource from "~/components/form/FormFieldGroupSelectExample.vue?example-code&raw";
import RequiredFieldExample from "~/components/form/RequiredFieldExample.vue";
import requiredSource from "~/components/form/RequiredFieldExample.vue?example-code&raw";
import FormActionsExample from "~/components/form/FormActionsExample.vue";
import actionsSource from "~/components/form/FormActionsExample.vue?example-code&raw";
import FormSubmitStateExample from "~/components/form/FormSubmitStateExample.vue";
import submitStateSource from "~/components/form/FormSubmitStateExample.vue?example-code&raw";
import FormResetExample from "~/components/form/FormResetExample.vue";
import resetSource from "~/components/form/FormResetExample.vue?example-code&raw";
import FormSummaryExample from "~/components/form/FormSummaryExample.vue";
import summarySource from "~/components/form/FormSummaryExample.vue?example-code&raw";
import CustomFormControlExample from "~/components/form/CustomFormControlExample.vue";
import customControlSource from "~/components/form/CustomFormControlExample.vue?example-code&raw";
import { docsTopics } from "~/data/docs-navigation";

definePageMeta({
  title: "Form",
  description: "입력과 동작을 묶어 유효성을 검사하고 값을 제출합니다.",
  componentParts: [
    "FormField",
    "FormFieldGroup",
    "FormSubmit",
    "FormReset",
    "FormSummary",
    "FormSelector",
    "FormFieldSelector",
    "FormControl",
  ],
});
</script>

<template>
  <div>
    <PlaygroundExampleSection id="usage" title="기본 사용법">
      <FormSubmitExample />
      <p><UIAnchor :to="{ path: docsTopics.componentEvents.path, hash: '#schema-form-events' }">네이티브 제출 이벤트와 검증한 제출값을 함께 받는 예제</UIAnchor></p>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="settings-and-behavior" title="설정과 동작">
      <PlaygroundExample
        id="FormField"
        title="라벨과 도움말을 입력에 연결하기"
        description="FormField 안에 입력을 배치하면 필드의 라벨과 도움말이 입력에 연결됩니다."
        :source="fieldSource"
      >
        <FormFieldExample />
      </PlaygroundExample>
      <FormLayoutExample
        id="form-layout"
        title="가로 폼 레이아웃"
        description="`layout=&quot;horizontal&quot;`은 라벨과 입력을 공통 열에 배치합니다. 폼 너비를 줄이면 라벨이 입력 위로 이동합니다."
        :source="formLayoutSource"
      />
      <RequiredFieldExample
        id="required-field"
        title="필수 필드"
        description="required 필드를 비워 두고 제출하면 해당 필드에 오류를 표시합니다."
        :source="requiredSource"
      />
      <FormFieldGroupExample
        id="FormFieldGroup"
        title="여러 입력을 객체 값으로 묶기"
        description="field를 그룹 객체의 키에 연결합니다. 제출값도 같은 그룹 아래에 묶입니다."
        :source="fieldGroupSource"
      />
      <FormFieldGroupModelsExample
        id="field-group-models"
        title="개별 입력의 v-model"
        description="입력은 각각의 ref에 연결하고, 두 ref를 읽고 쓰는 computed를 그룹의 v-model에 연결합니다."
        :source="fieldGroupModelsSource"
      />
      <FormFieldGroupSelectExample
        id="field-group-select"
        title="복합 입력을 폼에 연결하기"
        description="UISelect는 하위 UIFormField에 이름을 연결하고 bindModel로 같은 그룹 객체에 값을 반영합니다."
        :source="fieldGroupSelectSource"
      />
      <FormActionsExample
        id="form-actions"
        title="제출과 초기화 버튼 배치하기"
        description="초기화와 제출 버튼을 폼의 동작 영역에 함께 배치합니다."
        :source="actionsSource"
      />
      <FormSubmitStateExample
        id="FormSubmit"
        title="제출 중 로딩을 표시하고 재제출 막기"
        description="FormSubmit은 제출이 완료될 때까지 로딩 상태를 표시하고 추가 제출을 막습니다."
        :source="submitStateSource"
      />
      <PlaygroundExample
        id="FormReset"
        title="폼 값을 초기 상태로 되돌리기"
        description="FormReset으로 초기화하고, 외부에서 제어하는 값은 reset 이벤트에서 되돌립니다."
        :source="resetSource"
      >
        <FormResetExample />
      </PlaygroundExample>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="examples" title="실전 예제">
      <CompositeFieldsExample
        id="composite-fields"
        title="복합 입력을 검증하고 제출하기"
        description="필수값을 검증해 필드 이름으로 제출하고, 초기화하면 기본값으로 돌아갑니다."
        :source="compositeFieldsSource"
      />
      <FormSchemaExample
        id="form-schema"
        title="스키마 검증"
        description="스키마가 변환한 숫자를 submit 처리 함수의 value.quantity에서 받습니다."
        :source="schemaSource"
      />
      <DynamicFieldsExample
        id="dynamic-fields"
        title="동적 필드"
        description="배열 키와 인덱스로 등록된 필드를 검증하고 제출값을 배열로 받습니다."
        :source="dynamicFieldsSource"
      />
      <PlaygroundExample
        id="FormSummary"
        title="폼 전체 오류 표시하기"
        description="FormSummary에 폼 전체의 검증 오류나 제출 실패 메시지를 표시합니다."
        :source="summarySource"
      >
        <FormSummaryExample />
      </PlaygroundExample>
      <FormServerErrorExample id="form-server-error" title="제출 실패를 알리고 다시 시도하기" description="FormSummary에 실패를 표시하고 입력값을 유지해 재시도할 수 있게 합니다." :source="FormServerErrorExampleSource"
      />
      <PlaygroundExample id="form-revalidate" title="검증 시점" description="필드를 벗어날 때 검사하고 오류가 난 값을 수정하면 다시 검사합니다." :source="FormRevalidationExampleSource">
        <FormRevalidationExample />
      </PlaygroundExample>
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="composition-and-extension" title="조합과 확장">
      <CustomFormControlExample id="FormControl" title="사용자 정의 입력을 폼에 연결하기"
        description="get-value로 현재 값을 읽고 reset으로 초기값을 복원합니다. 입력 상태는 부모 필드에서 받습니다."
        :source="customControlSource"
      />
      <p id="custom-component-handlers">
        <UIAnchor :to="{ path: docsTopics.componentEvents.path, hash: '#local-events' }">사용자 정의 컴포넌트의 이벤트 타입 가져오기</UIAnchor>
      </p>
      <FormFieldSelectorExample id="FormFieldSelector" title="개별 필드 상태 구독하기" description="FormFieldSelector로 필드에 포커스를 둔 적이 있는지 구독해 표시합니다." :source="FormFieldSelectorExampleSource"
      />
      <FormSelectorExample id="FormSelector" title="폼 전체 상태 구독하기" description="FormSelector로 폼에 수정된 필드가 있는지 구독해 표시합니다." :source="FormSelectorExampleSource"
      />
    </PlaygroundExampleSection>
  </div>
</template>
