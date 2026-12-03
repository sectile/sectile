<script setup lang="ts">
import FileInputEventsExample from "~/components/catalog/examples/file-input-events.vue"
import fileInputSource from "~/components/catalog/examples/file-input-events.vue?example-code&raw"
import { publicApiPath } from "~/data/public-api"
import { componentEvents } from "#build/docs-public-api.js"
import DialogEventsExample from "../../../examples/component-events/DialogEventsExample.vue"
import dialogSource from "../../../examples/component-events/DialogEventsExample.vue?example-code&raw"
import LocalEventsExample from "../../../examples/component-events/LocalEventsExample.vue"
import localSources from "../../../examples/component-events/LocalEventsExample.vue?example-files&raw"
import registrationSource from "../../../examples/component-events/register-project-choice.ts?example-source&raw"
import registeredSource from "../../../examples/component-events/RegisteredEventsExample.vue?example-source&raw"
import WatchActionEventsExample from "../../../examples/component-events/WatchActionEventsExample.vue"
import watchActionSource from "../../../examples/component-events/WatchActionEventsExample.vue?example-code&raw"
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="instance-events">
      <h2 id="instance-events" data-playground-heading tabindex="-1">컴포넌트 ref로 이벤트 구독하기</h2>
      <PlaygroundExample id="file-input-transition" title="파일 선택과 드래그 이벤트 받기"
        description="샘플 파일과 용량 초과 파일을 선택해 두 경로를 확인하세요. 샘플 드래그를 시작하면 현재 상태와 이벤트 발생 순서를 전이도에서 볼 수 있습니다."
        :source="fileInputSource">
        <FileInputEventsExample />
      </PlaygroundExample>
      <dl class="docs-guide-facts">
        <div><dt><UIAnchor to="/api/use-component-event"><code>useComponentEvent(ref, name)</code></UIAnchor></dt><dd>최신 이벤트를 읽기 전용 ref로 받습니다. 인자가 하나면 그 값이 들어갑니다.</dd></div>
        <div><dt><code>change:dragState</code></dt><dd>JS 구독에는 선언한 이름을 넘기고 템플릿에서는 <code>@change:drag-state</code>를 사용합니다. 상태가 바뀌면 이전 값, 현재 값, 변경 사유를 받습니다. <UIAnchor to="/api/state-transition-context">전이 타입</UIAnchor></dd></div>
        <div><dt><code>accept:selection</code>, <code>reject:selection</code></dt><dd>파일 정책을 통과하면 <code>value</code>에 파일 배열을, <code>detail.source</code>에 입력 출처를 받습니다. 붙여넣기의 출처는 <code>paste</code>입니다. 거절되면 <code>error</code>가 전달됩니다. <code>update:modelValue</code>는 Vue 모델에 새 파일 배열을 전달합니다.</dd></div>
      </dl>
    </section>

    <section aria-labelledby="switch-event-source">
      <h2 id="switch-event-source" data-playground-heading tabindex="-1">구독할 인스턴스 바꾸기</h2>
      <PlaygroundExample id="watch-action-events" title="선택한 보고서의 전이와 파일명 읽기"
        description="요약 준비를 눌러 전이와 파일명을 확인하세요. 상세 보고서를 선택하면 값이 비워지고, 상세 준비를 누르면 새 파일명이 표시됩니다."
        :source="watchActionSource">
        <WatchActionEventsExample />
      </PlaygroundExample>
      <p><code>{ select }</code>에 성공한 전이의 <code>detail.result</code>만 반환하도록 지정했습니다. 인스턴스가 바뀌면 이전 구독을 해제하고, 새 이벤트가 올 때까지 두 ref의 값은 <code>undefined</code>입니다.</p>
    </section>

    <section aria-labelledby="built-in-events">
      <h2 id="built-in-events" data-playground-heading tabindex="-1">내장 컴포넌트에 이벤트 연결하기</h2>
      <PlaygroundExample id="dialog-events" title="열림 갱신과 닫기 완료 처리하기"
        description="onUpdate:open과 onComplete:close를 하나의 핸들러 객체에 연결합니다." :source="dialogSource">
        <DialogEventsExample />
      </PlaygroundExample>
      <p><code>defineComponentHandlers()</code>에는 공개 이름 <code>"Dialog"</code>를 전달합니다. <UIAnchor to="/api/define-component-handlers">핸들러 API</UIAnchor></p>
    </section>

    <section aria-labelledby="local-events">
      <h2 id="local-events" data-playground-heading tabindex="-1">로컬 컴포넌트의 이벤트 타입 가져오기</h2>
      <PlaygroundExample id="local-component-events" title="로컬 이벤트와 모델 갱신 받기"
        description="임포트한 컴포넌트에서 defineEmits와 defineModel의 인자 타입을 추론합니다." :sources="localSources">
        <LocalEventsExample />
      </PlaygroundExample>
      <p>별도로 선언한 객체는 <code>satisfies ComponentHandlers&lt;typeof ProjectChoice&gt;</code>로 검사합니다. <UIAnchor to="/api/component-handlers">핸들러 타입</UIAnchor></p>
    </section>

    <section aria-labelledby="global-events">
      <h2 id="global-events" data-playground-heading tabindex="-1">전역 이름으로 이벤트 연결하기</h2>
      <p><code>GlobalComponents</code>에 등록된 이름으로 핸들러를 만듭니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="register-project-choice.ts" :prepared="registrationSource" />
      <PlaygroundCodeBlock class="docs-guide__code" filename="App.vue" :prepared="registeredSource" />
      <ul class="docs-guide-list">
        <li>직접 등록할 때는 앱 마운트 전에 <code>registerProjectChoice(app)</code>를 호출합니다.</li>
        <li>공개 이름과 겹치면 임포트한 컴포넌트를 전달합니다.</li>
      </ul>
    </section>

    <section aria-labelledby="form-events">
      <h2 id="form-events" data-playground-heading tabindex="-1">스키마에서 제출값의 타입 추론하기</h2>
      <p><code>schema</code>를 넘기면 <code>onSubmit:form</code>의 <code>value</code>가 검증과 변환을 거친 값을 받습니다. 스키마를 생략한 필드 값의 타입은 <code>unknown</code>입니다. <UIAnchor to="/components/form#form-submit">Form 제출 예제</UIAnchor></p>
    </section>

    <section aria-labelledby="event-reference">
      <h2 id="event-reference" data-playground-heading tabindex="-1">컴포넌트별 이벤트와 인자 타입</h2>
      <p>커스텀 이벤트의 이름은 <code>동작:대상</code>이고 인자는 컨텍스트 객체 한 개입니다. JS에서 <code>change:dragState</code>는 <code>onChange:dragState</code>에 연결하고, Vue 템플릿에서는 <code>@change:drag-state</code>로 구독합니다.</p>
      <dl class="docs-guide-facts">
        <div><dt><code>change:*</code></dt><dd>이전 값, 현재 값, 전이 사유를 <code>previous</code>, <code>current</code>, <code>reason</code>으로 전달합니다. <UIAnchor to="/api/state-transition-context">StateTransitionContext</UIAnchor></dd></div>
        <div><dt><code>accept:*</code>, <code>reject:*</code>, <code>report:*</code></dt><dd>수락 결과는 <code>value</code>, 거절과 오류는 <code>error</code>에 들어갑니다. 입력 출처나 재시도 횟수처럼 이벤트에 딸린 정보는 <code>detail</code>에서 읽습니다. <UIAnchor to="/api/value-event-context">ValueEventContext</UIAnchor>, <UIAnchor to="/api/error-event-context">ErrorEventContext</UIAnchor></dd></div>
        <div><dt><code>update:*</code>, <code>click</code></dt><dd>Vue 모델 갱신은 새 값을, 브라우저 클릭은 <code>MouseEvent</code>를 바로 전달합니다.</dd></div>
      </dl>
      <dl class="docs-guide-facts">
        <div v-for="{ name, slug, names } in componentEvents" :key="slug">
          <dt><UIAnchor :to="`${publicApiPath(slug)}#events`">{{ name }}</UIAnchor></dt>
          <dd><code>{{ names.join(", ") }}</code></dd>
        </div>
      </dl>
    </section>
  </div>
</template>
