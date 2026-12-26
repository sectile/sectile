---
title: 사용자 정의 컨트롤
description: 하나 또는 여러 요소로 만든 앱 컨트롤을 Vue FormField와 연결합니다.
---

# 사용자 정의 컨트롤

Sectile 입력 컴포넌트는 이미 `FormField`에 참여합니다. 이 페이지의 composable은 자체 DOM을 소유한 애플리케이션 컴포넌트에만 사용하세요.

## 네이티브 input 또는 textarea 하나

필드를 네이티브 입력 하나가 나타내면 `useNativeInputFormControl()`을 사용합니다. 반환된 props를 같은 요소에 적용합니다.

```vue
<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useNativeInputFormControl } from '@sectile/vue/form'

const input = useTemplateRef<HTMLInputElement>('input')
const participation = useNativeInputFormControl(input)
</script>

<template>
  <input ref="input" v-bind="participation.controlProps.value" />
</template>
```

고정된 네이티브 template ref에는 Vue 3.5의 `useTemplateRef()`를 사용하세요. 얕은 DOM 참조를 만들고 요소 타입을 템플릿 가까이에 유지합니다.

## Callback, 동적, 외부 ref

Callback ref로 요소를 받거나, 요소 타입이 바뀌거나, collection에 속하거나, 다른 컴포넌트가 DOM을 전달한다면 `shallowRef()`를 사용합니다.

```ts
import { shallowRef } from 'vue'
import { useNativeInputFormControl } from '@sectile/vue/form'

const input = shallowRef<HTMLInputElement | null>(null)
const participation = useNativeInputFormControl(input)

function setInput(element: Element | null) {
  input.value = element instanceof HTMLInputElement ? element : null
}
```

DOM 요소를 깊은 반응형 `ref()`에 저장하지 마세요.

## 복합 컨트롤

여러 요소가 답 하나를 나타내면 `useCompositeFormControl()`을 사용합니다. 의미 root, 포커스를 받을 요소, 값을 제출하는 네이티브 요소를 지정합니다.

```vue
<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import {
  provideFormControlOwner,
  useCompositeFormControl,
} from '@sectile/vue/form'

const value = ref(3)
const root = useTemplateRef<HTMLElement>('root')
const firstButton = useTemplateRef<HTMLButtonElement>('firstButton')
const submission = useTemplateRef<HTMLInputElement>('submission')

const participation = useCompositeFormControl({
  root,
  focusTarget: firstButton,
  submissions: () => [{ element: submission }],
  reset: () => { value.value = 3 },
  getValue: () => value.value,
})

provideFormControlOwner()
</script>

<template>
  <div ref="root" v-bind="participation.controlProps.value">
    <button ref="firstButton" type="button" @click="value = 1">1</button>
    <button type="button" @click="value = 2">2</button>
    <button type="button" @click="value = 3">3</button>
    <input ref="submission" type="hidden" :value="value" />
  </div>
</template>
```

`provideFormControlOwner()`는 하위 버튼이나 Sectile 컨트롤이 같은 `FormField`의 별도 답으로 등록되지 않게 합니다.

`getValue()`는 `dirty`를 계산할 때 비교할 값을 제공합니다. Form은 컨트롤에서 이벤트가 일어난 뒤, 그리고 composable을 호출한 컴포넌트가 업데이트된 뒤에 이 값을 읽습니다. 애플리케이션이 바꾼 값도 이때 반영됩니다. 컨트롤의 답 전체를 나타내는 원시값이나 변경 불가능한 값을 반환하세요. 호출할 때마다 새 객체를 만들면 매번 값이 바뀐 것으로 봅니다. 별도의 비교 규칙이 필요하다면 `isValueEqual()`도 전달합니다.

```ts
const participation = useCompositeFormControl({
  root,
  getValue: () => query.value,
  isValueEqual: (current, baseline) => (
    typeof current === 'string'
    && typeof baseline === 'string'
    && current.trim() === baseline.trim()
  ),
})
```

일반 네이티브 입력에는 이 옵션이 필요하지 않습니다. Form이 값, checked 상태, 선택한 option, 선택한 파일을 알아서 기록합니다. Sectile 입력 컴포넌트도 기존 Form 연결을 통해 비교할 값을 제공합니다.

한 이름으로 여러 값을 제출하는 컨트롤은 `multiple: () => true`를 전달합니다. 그러면 구조화된 `values`에는 값이 하나이거나 없어도 목록이 들어갑니다. 컨트롤이 비활성화되어 아무것도 제출하지 않을 때는 `false`를 반환하세요.

`reinitialize()`를 호출하면 그 시점의 `getValue()` 반환값이 새 기준이 됩니다. 사용자 정의 `reset()` 함수는 컨트롤 값을 바꾸고, Form은 모든 reset 함수가 끝난 뒤 결과값을 기준으로 기록합니다.

## 제출 전에 입력 마무리하기

입력 중인 글자처럼 아직 값으로 바꾸지 않은 내용이 있는 컨트롤은 `prepareSubmission()`에서 이를 확정합니다. Form은 제출할 값을 읽기 전에 이 함수를 호출합니다.

```ts
const participation = useCompositeFormControl({
  root,
  getValue: () => value.value,
  prepareSubmission: () => commitText() ? true : 'invalid-format',
})
```

`false`나 오류 이름을 반환하면 제출을 멈춥니다. 컨트롤이 포커스를 받고, [제공된 문구](#검증-문구-제공하기)로 오류를 안내합니다. `false`는 `incomplete` 오류로 처리합니다. 앱이 관리하는 값이 렌더링될 때까지 기다려야 한다면 Promise를 반환하세요. 사용자가 입력하거나 컨트롤을 벗어날 때 실행되는 검증은 `prepareSubmission()`을 호출하지 않습니다.

## 검증 문구 제공하기

Sectile 입력을 감싼 컴포넌트는 `provideFormControlMessages()`로 네이티브 제약 조건과 [입력이 받을 수 없는 글자](./validation.md#입력-중인-값-제출하기)에 대한 문구를 정할 수 있습니다. 문구는 `FormField` 안에서는 `FormMessage`에, 밖에서는 브라우저의 말풍선에 표시됩니다.

```vue
<script setup lang="ts">
import { TextField } from '@sectile/vue/text'
import { provideFormControlMessages } from '@sectile/vue/form-boundary'

provideFormControlMessages((issue) => issue === 'missing' ? '주문번호를 입력하세요.' : '')
</script>

<template>
  <TextField />
</template>
```

감싼 컴포넌트의 문구는 `FormField`의 `messages`보다 우선합니다. 빈 문자열을 반환하면 `FormField`의 문구를, 그것도 없으면 브라우저의 메시지를 표시합니다. 문구는 바로 아래의 컨트롤에만 적용되며, 그 컨트롤 안에 표시된 다른 컨트롤에는 전달되지 않습니다. 직접 만든 컨트롤에서 `useFormControl()` 계열 composable을 호출한다면 그 컴포넌트를 감싼 상위 컴포넌트에서 제공해야 합니다.

## 사용 경계

`FormField` 밖에서 이 composable은 컨트롤을 감싼 네이티브 `<form>`이 초기화될 때 `reset()`을 호출하고, 제공된 검증 문구를 브라우저의 말풍선에 표시하는 일만 합니다. 그 밖에는 아무것도 바꾸지 않으므로 사용자 정의 컨트롤을 폼 안팎에서 같은 방식으로 재사용할 수 있습니다.

의미 요소, 포커스 대상, 검증 대상, 여러 이름 있는 제출 요소를 따로 지정해야 하는 저수준 컨트롤에는 `useFormControl()`을 사용하세요. `getValue`, `isValueEqual`을 포함한 전체 등록 옵션은 `@sectile/vue/form`의 타입 선언에서 확인할 수 있습니다.
