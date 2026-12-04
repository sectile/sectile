<script setup lang="ts">
import SelectIconExample from "~/components/select/SelectIconExample.vue";
import iconSource from "~/components/select/SelectIconExample.vue?example-code&raw";
import SelectReadonlyExample from "~/components/examples/SelectReadonlyExample.vue";
import SelectReadonlyExampleSource from "~/components/examples/SelectReadonlyExample.vue?example-code&raw";
import SelectTypeaheadExample from "~/components/examples/SelectTypeaheadExample.vue";
import SelectTypeaheadExampleSource from "~/components/examples/SelectTypeaheadExample.vue?example-code&raw";
import SelectFormExample from "~/components/form/SelectFormExample.vue";
import formSource from "~/components/form/SelectFormExampleDemo.vue?example-code&raw";
import SelectBasicExample from "~/components/select/SelectBasicExample.vue";
import SelectDisabledOptionExample from "~/components/select/SelectDisabledOptionExample.vue";
import disabledOptionSource from "~/components/select/SelectDisabledOptionExample.vue?example-code&raw";
import SelectContentExample from "~/components/select/SelectContentExample.vue";
import contentSource from "~/components/select/SelectContentExampleDemo.vue?example-code&raw";
import SelectContentScrollExample from "~/components/select/SelectContentScrollExample.vue";
import scrollSource from "~/components/select/SelectContentScrollExample.vue?example-code&raw";
import SelectItemExample from "~/components/select/SelectItemExample.vue";
import itemSource from "~/components/select/SelectItemExample.vue?example-code&raw";
import SelectItemMarkerExample from "~/components/select/SelectItemMarkerExample.vue";
import markerSource from "~/components/select/SelectItemMarkerExample.vue?example-code&raw";
import SelectFieldExample from "~/components/select/SelectFieldExample.vue";
import fieldSource from "~/components/select/SelectFieldExample.vue?example-code&raw";
import SelectTriggerExample from "~/components/select/SelectTriggerExample.vue";
import triggerSource from "~/components/select/SelectTriggerExampleDemo.vue?example-code&raw";
import SelectValueExample from "~/components/select/SelectValueExample.vue";
import valueSource from "~/components/select/SelectValueExample.vue?example-code&raw";
import SelectPortalExample from "~/components/select/SelectPortalExample.vue";
import portalSource from "~/components/select/SelectPortalExampleDemo.vue?example-code&raw";

definePageMeta({
  title: "Select",
  description: "목록에서 항목 하나를 선택합니다. 옵션에 설명과 상태 표시를 조합할 수 있습니다.",
});

const appearanceExamples = [
  { id: "select-option-description", title: "옵션 보조 설명", description: "각 옵션의 description으로 이름 아래에 표시할 보조 설명을 지정합니다.", component: SelectItemExample, source: itemSource },
  { id: "select-value", title: "선택값 직접 표시", description: "#value 슬롯에 선택값과 빈 상태의 문구를 넣습니다.", component: SelectValueExample, source: valueSource },
];
</script>

<template>
  <div class="select-page">
    <PlaygroundExampleSection id="usage" title="기본 사용법">
      <SelectBasicExample />
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="settings-and-behavior" title="설정과 동작">
      <PlaygroundExample
        id="select-disabled-option"
        title="비활성 옵션"
        description="옵션의 disabled를 지정하면 목록에서 그 옵션을 선택할 수 없습니다."
        :source="disabledOptionSource"
      >
        <SelectDisabledOptionExample />
      </PlaygroundExample>
      <PlaygroundExample id="select-readonly" title="읽기 전용 선택값"
        description="현재 선택을 표시합니다. 트리거를 눌러도 값을 바꾸는 목록은 열리지 않습니다." :source="SelectReadonlyExampleSource">
        <SelectReadonlyExample />
      </PlaygroundExample>
      <PlaygroundExample id="select-typeahead" title="입력한 글자로 항목 탐색"
        description="목록을 열고 글자를 입력하면 해당 글자로 시작하는 항목으로 이동합니다." :source="SelectTypeaheadExampleSource">
        <SelectTypeaheadExample />
      </PlaygroundExample>
      <PlaygroundExample
        id="select-icons"
        title="선택지와 선택값의 아이콘"
        description="options의 icon으로 목록 항목과 현재 선택값 앞에 같은 아이콘을 표시합니다."
        :source="iconSource"
      >
        <SelectIconExample />
      </PlaygroundExample>
      <PlaygroundExample
        id="select-content-scroll"
        title="긴 옵션 목록"
        description="팝업 안에서 목록을 스크롤하고 <kbd>End</kbd>로 마지막 항목까지 이동합니다."
        :source="scrollSource"
      >
        <SelectContentScrollExample />
      </PlaygroundExample>
      <PlaygroundExample
        id="select-field"
        title="필드 라벨"
        description="UIFormField 안에 배치하면 라벨과 도움말이 연결됩니다. 라벨을 눌러 선택 목록을 열 수 있습니다."
        :source="fieldSource"
      >
        <SelectFieldExample />
      </PlaygroundExample>
      <SelectFormExample
        id="select-form"
        title="선택값 제출"
        description="폼을 제출하면 필드에 연결한 이름으로 선택값을 읽습니다."
        :source="formSource"
      />
    </PlaygroundExampleSection>
    <PlaygroundExampleSection id="composition-and-extension" title="조합과 확장">
      <SelectTriggerExample
        id="select-trigger-variant" title="선택 버튼 스타일"
        description="variant로 열기 버튼의 테두리나 배경 스타일을 바꿉니다. 현재 선택값은 유지됩니다."
        :source="triggerSource"
      />
      <SelectContentExample
        id="select-content-width" title="목록 너비"
        description="content-width로 목록 너비를 옵션 내용 또는 열기 버튼에 맞춥니다."
        :source="contentSource"
      />
      <PlaygroundExample
        v-for="entry in appearanceExamples"
        :id="entry.id"
        :key="entry.id"
        :title="entry.title"
        :description="entry.description"
        :source="entry.source"
      >
        <component :is="entry.component" />
      </PlaygroundExample>
      <SelectPortalExample
        id="select-portal" title="포털에 선택 목록 배치"
        description="선택 목록을 포털 대상에 렌더링하면 입력을 감싸는 요소의 잘림 영역을 벗어나 표시할 수 있습니다."
        :source="portalSource"
      />
      <PlaygroundExample
        id="select-item-marker"
        title="옵션 앞에 상태 표시하기"
        description="#option-leading 슬롯에 옵션별 상태 점을 넣습니다."
        :source="markerSource"
      >
        <SelectItemMarkerExample />
      </PlaygroundExample>
    </PlaygroundExampleSection>
  </div>
</template>
