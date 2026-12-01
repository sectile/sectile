<script setup lang="ts">
import DialogEventsExample from "../../../examples/component-events/DialogEventsExample.vue"
import dialogSource from "../../../examples/component-events/DialogEventsExample.vue?example-code&raw"
import LocalEventsExample from "../../../examples/component-events/LocalEventsExample.vue"
import localSources from "../../../examples/component-events/LocalEventsExample.vue?example-files&raw"
import registrationSource from "../../../examples/component-events/register-project-choice.ts?example-source&raw"
import registeredSource from "../../../examples/component-events/RegisteredEventsExample.vue?example-source&raw"
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="built-in-events">
      <h2 id="built-in-events" data-playground-heading tabindex="-1">내장 컴포넌트에 이벤트 연결하기</h2>
      <p><UIAnchor to="/api/define-component-handlers"><code>defineComponentHandlers()</code></UIAnchor>에 공개 컴포넌트 이름과 핸들러를 전달하고 반환값을 <code>v-bind</code>로 연결합니다. 템플릿에서 <code>UIDialog</code>나 <code>AppDialog</code>를 쓰더라도 빌더에는 <code>"Dialog"</code>를 전달합니다.</p>
      <p>Nuxt와 Vue + Vite에서는 <UIAnchor to="/installation#auto-imports">자동 임포트</UIAnchor>로 호출할 수 있습니다. 아래 예제의 명시적 임포트는 Plain Vue에서도 동작합니다.</p>
      <p>객체의 키에는 <code>onSelect</code>, <code>onStateChange</code>, <code>"onUpdate:open"</code>처럼 Vue 리스너 이름을 씁니다. 컴포넌트의 선언에서 인자 타입을 추론합니다. 화면 상태를 그대로 연결할 때는 <code>v-model</code>을 사용하고, 상태 변경과 함께 다른 작업을 해야 할 때는 예제처럼 <code>:open</code>과 변경 핸들러를 연결합니다.</p>
      <PlaygroundExample id="dialog-events" title="열림 상태와 닫기 완료 함께 처리하기"
        description="대화상자를 열고 X로 닫으면 닫기 완료 횟수가 올라갑니다." :source="dialogSource">
        <DialogEventsExample />
      </PlaygroundExample>
    </section>

    <section aria-labelledby="local-events">
      <h2 id="local-events" data-playground-heading tabindex="-1">로컬 컴포넌트의 이벤트 타입 가져오기</h2>
      <p>이미 임포트한 컴포넌트를 첫 인자로 전달합니다. 자식의 <code>defineEmits</code>에서 <code>onSelect</code>의 인자를, <code>defineModel</code>에서 <code>"onUpdate:expanded"</code>의 인자를 추론합니다.</p>
      <PlaygroundExample id="local-component-events" title="선언한 이벤트와 모델 갱신 받기"
        description="프로젝트를 선택하면 부모가 선택값을 표시하고 목록을 닫습니다." :sources="localSources">
        <LocalEventsExample />
      </PlaygroundExample>
      <p>핸들러 객체를 다른 곳에서 선언하려면 <code>satisfies ComponentHandlers&lt;typeof ProjectChoice&gt;</code>처럼 <UIAnchor to="/api/component-handlers"><code>ComponentHandlers</code></UIAnchor>로 검사할 수 있습니다.</p>
    </section>

    <section aria-labelledby="global-events">
      <h2 id="global-events" data-playground-heading tabindex="-1">전역 이름으로 이벤트 연결하기</h2>
      <p>Vue의 <code>GlobalComponents</code>에 컴포넌트 이름과 타입이 등록되어 있으면 부모에서는 등록된 이름만 전달합니다. 프레임워크가 전역 선언을 생성하면 해당 이름을 그대로 씁니다. 라이브러리의 공개 이름과 겹치는 사용자 정의 컴포넌트는 임포트한 값을 전달합니다.</p>
      <p>앞 예제의 <code>ProjectChoice.vue</code>를 <code>app.component()</code>로 등록할 때는 등록 파일에 타입도 선언합니다. 앱 진입점에서 마운트하기 전에 <code>registerProjectChoice(app)</code>를 호출합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="register-project-choice.ts" :prepared="registrationSource" />
      <PlaygroundCodeBlock class="docs-guide__code" filename="App.vue" :prepared="registeredSource" />
    </section>

    <section aria-labelledby="form-events">
      <h2 id="form-events" data-playground-heading tabindex="-1">스키마에서 제출값의 타입 추론하기</h2>
      <p><code>"Form"</code> 핸들러에 <code>schema</code>를 함께 넘기면 <code>onSubmit</code>이 검증과 변환을 거친 값을 받습니다. 스키마 없이 제출한 필드는 <code>unknown</code>으로 읽고 값의 타입을 확인한 뒤 사용합니다.</p>
      <p><UIAnchor to="/components/form#form-submit">Form 제출과 초기화에 연결하기</UIAnchor></p>
    </section>
  </div>
</template>
