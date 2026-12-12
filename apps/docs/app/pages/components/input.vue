<script setup lang="ts">
import InputLongValueExample from '~/components/examples/InputLongValueExample.vue'
import InputLongValueExampleSource from '~/components/examples/InputLongValueExample.vue?example-code&raw'
import InputExample from '~/components/examples/InputExample.vue'
import InputLeadingExample from '~/components/examples/InputLeadingExample.vue'
import inputLeadingSource from '~/components/examples/InputLeadingExample.vue?example-code&raw'
import InputStatesExample from '~/components/examples/InputStatesExample.vue'
import inputStatesExampleSource from '~/components/examples/InputStatesExample.vue?example-code&raw'

definePageMeta({
  title: 'Input',
  description: '텍스트를 입력하고 읽기 전용이나 오류 상태를 표시합니다.',
})
</script>

<template>
  <div>
    <InternalExampleSection id="usage" title="기본 사용법">
      <InputExample />
    </InternalExampleSection>
    <InternalExampleSection id="settings-and-behavior" title="설정과 동작">
      <InputExample multiline />
      <InternalExample
        id="input-leading"
        title="입력 앞뒤에 고정 텍스트 붙이기"
        description="leading과 trailing에 고정 텍스트를 두고, v-model에는 입력값만 담습니다."
        :source="inputLeadingSource"
        preview-inline-size="26rem"
      >
        <InputLeadingExample />
      </InternalExample>
      <InternalExample
        id="input-states"
        title="오류 상태"
        description="검증 결과에 따라 aria-invalid를 설정해 오류 상태를 표시합니다."
        :source="inputStatesExampleSource"
        preview-inline-size="26rem"
      >
        <InputStatesExample />
      </InternalExample>
      <InternalExample id="input-long" title="긴 입력에서 아이콘과 지우기 버튼 배치"
        description="입력값이 가로로 스크롤되어도 아이콘과 지우기 버튼은 제자리에 남습니다." :source="InputLongValueExampleSource">
        <InputLongValueExample />
      </InternalExample>
    </InternalExampleSection>
    <InternalExampleSection id="composition-and-extension" title="조합과 확장">
      <p>
        Input에는 입력 유형을 고르는 속성이 없습니다. 비밀번호, 이메일, 웹 주소, 전화번호, 검색어는 보이는 방식과 검증이 달라서 목적마다 전용 필드를 씁니다.
        비밀번호는 <UIAnchor to="/components/password-field">PasswordField</UIAnchor>,
        이메일은 <UIAnchor to="/components/email-field">EmailField</UIAnchor>,
        웹 주소는 <UIAnchor to="/components/url-field">UrlField</UIAnchor>,
        전화번호는 <UIAnchor to="/components/tel-field">TelField</UIAnchor>,
        검색어는 <UIAnchor to="/components/search-field">SearchField</UIAnchor>입니다.
        숫자는 <UIAnchor to="/components/number-field">NumberField</UIAnchor>가 맡습니다.
      </p>
    </InternalExampleSection>
  </div>
</template>
