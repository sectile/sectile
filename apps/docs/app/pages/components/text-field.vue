<script setup lang="ts">
import TextFieldButtonExample from '~/components/examples/TextFieldButtonExample.vue'
import textFieldButtonSource from '~/components/examples/TextFieldButtonExample.vue?example-code&raw'
import TextFieldLongValueExample from '~/components/examples/TextFieldLongValueExample.vue'
import TextFieldLongValueExampleSource from '~/components/examples/TextFieldLongValueExample.vue?example-code&raw'
import TextFieldExample from '~/components/examples/TextFieldExample.vue'
import TextFieldGrowingExample from '~/components/examples/TextFieldGrowingExample.vue'
import textFieldGrowingSource from '~/components/examples/TextFieldGrowingExample.vue?example-code&raw'
import TextFieldLateAnswerExample from '~/components/examples/TextFieldLateAnswerExample.vue'
import TextFieldLeadingExample from '~/components/examples/TextFieldLeadingExample.vue'
import textFieldLeadingSource from '~/components/examples/TextFieldLeadingExample.vue?example-code&raw'
import TextFieldStatesExample from '~/components/examples/TextFieldStatesExample.vue'
import textFieldStatesExampleSource from '~/components/examples/TextFieldStatesExample.vue?example-code&raw'

definePageMeta({
  title: 'TextField',
  description: '텍스트를 입력하고 읽기 전용이나 오류 상태를 표시합니다.',
})
</script>

<template>
  <div>
    <InternalExampleSection id="usage" title="기본 사용법">
      <TextFieldExample />
    </InternalExampleSection>
    <InternalExampleSection id="settings-and-behavior" title="설정과 동작">
      <TextFieldExample multiline />
      <InternalExample
        id="text-field-growing"
        title="내용에 맞춰 늘어나는 입력칸"
        description="줄을 추가하면 두 줄에서 여섯 줄까지 늘어나고, 그다음부터는 안에서 스크롤합니다."
        :source="textFieldGrowingSource"
        preview-inline-size="26rem"
      >
        <TextFieldGrowingExample />
      </InternalExample>
      <InternalExample
        id="text-field-leading"
        title="입력 앞뒤에 고정 텍스트 붙이기"
        description="leading과 trailing에 고정 텍스트를 두고, v-model에는 입력값만 담습니다."
        :source="textFieldLeadingSource"
        preview-inline-size="26rem"
      >
        <TextFieldLeadingExample />
      </InternalExample>
      <InternalExample
        id="text-field-button"
        title="입력칸 안에 버튼 넣기"
        description="trailing에 IconButton을 넣어 초대 링크를 복사합니다. 버튼은 아이콘과 같은 자리에 놓입니다."
        :source="textFieldButtonSource"
        preview-inline-size="26rem"
      >
        <TextFieldButtonExample />
      </InternalExample>
      <InternalExample
        id="text-field-states"
        title="오류 상태"
        description="검증 결과에 따라 aria-invalid를 설정해 오류 상태를 표시합니다."
        :source="textFieldStatesExampleSource"
        preview-inline-size="26rem"
      >
        <TextFieldStatesExample />
      </InternalExample>
      <TextFieldLateAnswerExample />
      <InternalExample id="text-field-long" title="긴 입력에서 아이콘과 지우기 버튼 배치"
        description="입력값이 가로로 스크롤되어도 아이콘과 지우기 버튼은 제자리에 남습니다." :source="TextFieldLongValueExampleSource"
        preview-inline-size="15rem">
        <TextFieldLongValueExample />
      </InternalExample>
    </InternalExampleSection>
    <InternalExampleSection id="composition-and-extension" title="조합과 확장">
      <p>
        TextField에는 입력 유형을 고르는 속성이 없습니다. 비밀번호, 이메일, 웹 주소, 전화번호, 검색어는 보이는 방식과 검증이 달라서 목적마다 전용 필드를 씁니다.
        비밀번호는 <UIAnchor to="/components/password-field">PasswordField</UIAnchor>,
        이메일은 <UIAnchor to="/components/email-field">EmailField</UIAnchor>,
        웹 주소는 <UIAnchor to="/components/url-field">URLField</UIAnchor>,
        전화번호는 <UIAnchor to="/components/tel-field">TelField</UIAnchor>,
        검색어는 <UIAnchor to="/components/search-field">SearchField</UIAnchor>입니다.
        숫자는 <UIAnchor to="/components/number-field">NumberField</UIAnchor>가 맡습니다.
      </p>
    </InternalExampleSection>
  </div>
</template>
