<script setup lang="ts">
import { ref, useTemplateRef } from "vue"
import FileInputEventsExample from "~/components/catalog/examples/file-input-events.vue"
import fileInputSource from "~/components/catalog/sources/file-input-events.vue?example-code&raw"
import { actionEventPaths, dialogEventPaths, formEventPaths, projectEventPaths } from "~/data/component-event-flows"
import { publicApiPath } from "~/data/public-api"
import { componentEvents, componentTransitions } from "#build/docs-public-api.js"
import DialogEventsExample from "../../../examples/component-events/DialogEventsExample.vue"
import dialogSource from "../../../examples/component-events/DialogEventsExample.vue?example-code&raw"
import FormEventsExample from "../../../examples/component-events/FormEventsExample.vue"
import formSource from "../../../examples/component-events/FormEventsExample.vue?example-code&raw"
import LocalEventsExample from "../../../examples/component-events/LocalEventsExample.vue"
import localSources from "../../../examples/component-events/LocalEventsExample.vue?example-files&raw"
import projectChoiceSource from "../../../examples/component-events/ProjectChoice.vue?example-source&raw"
import registrationSource from "../../../examples/component-events/register-project-choice.ts?example-source&raw"
import RegisteredEventsExample from "../../../examples/component-events/RegisteredEventsExample.vue"
import registeredSource from "../../../examples/component-events/RegisteredEventsExample.vue?example-source&raw"
import WatchActionEventsExample from "../../../examples/component-events/WatchActionEventsExample.vue"
import watchActionSource from "../../../examples/component-events/WatchActionEventsExample.vue?example-code&raw"

const registeredSources = [
  { path: "App.vue", ...registeredSource },
  { path: "ProjectChoice.vue", ...projectChoiceSource },
  { path: "register-project-choice.ts", ...registrationSource },
]
const actionExample = useTemplateRef("actionExample")
const failPreparation = ref(false)
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="instance-events">
      <h2 id="instance-events" data-playground-heading tabindex="-1">컴포넌트 이름으로 이벤트 구독하기</h2>
      <FileInputEventsExample id="file-input-transition" title="파일 선택과 드래그 이벤트 받기"
        description="샘플 파일과 용량 초과 파일을 선택해 두 경로를 확인하세요. 샘플 드래그를 시작하면 현재 상태와 이벤트 발생 순서를 전이도에서 볼 수 있습니다."
        :source="fileInputSource"
      />
      <dl class="docs-guide-facts">
        <div><dt><UIAnchor to="/api/use-component-event"><code>useComponentEvent(component, name)</code></UIAnchor></dt><dd><code>bindings</code>를 대상에 <code>v-bind</code>하고, 최신 이벤트는 읽기 전용 ref인 <code>latest</code>에서 읽습니다.</dd></div>
        <div><dt><UIAnchor to="/api/use-component-transition"><code>useComponentTransition("FileInput", "dragState")</code></UIAnchor></dt><dd>반환된 콜백을 <code>:transition</code>으로 연결합니다. 상태가 바뀌면 <code>latest</code>에서 이전 값, 현재 값, 사유를 읽습니다.</dd></div>
        <div><dt><code>select</code>, <code>reject</code></dt><dd>파일 정책을 통과하면 <code>value</code>에 파일 배열을, <code>detail.source</code>에 입력 출처를 받습니다. 붙여넣기의 출처는 <code>paste</code>입니다. 거절되면 <code>error</code>가 전달됩니다. <code>update:modelValue</code>는 Vue 모델에 새 파일 배열을 전달합니다.</dd></div>
      </dl>
    </section>

    <section aria-labelledby="switch-event-source">
      <h2 id="switch-event-source" data-playground-heading tabindex="-1">구독할 인스턴스 바꾸기</h2>
      <ComponentEventFlow id="watch-action-events" title="선택한 보고서의 전이와 파일명 읽기"
        description="보고서를 준비하면 실행과 결과가 전이도에 표시됩니다. 준비를 취소하거나 실패를 재현하고, 구독 대상도 바꿔 보세요."
        :source="watchActionSource" :paths="actionEventPaths">
        <template #header>
          <UISwitch v-model="failPreparation" variant="outline" size="sm" label="준비 실패 재현" />
        </template>
        <template #default="{ record, clear }">
          <WatchActionEventsExample ref="actionExample" :fail-preparation="failPreparation" @trace="record" @trace-reset="clear" />
        </template>
        <template #summary>
          <output aria-label="구독한 작업의 결과">{{ actionExample?.report ?? "준비된 보고서 없음" }}</output>
        </template>
      </ComponentEventFlow>
      <p>선택한 작업에만 <code>transition</code>을 연결합니다. 작업을 바꾸면 다음 전이가 올 때까지 결과 표시를 비웁니다.</p>
    </section>

    <section aria-labelledby="built-in-events">
      <h2 id="built-in-events" data-playground-heading tabindex="-1">내장 컴포넌트에 이벤트 연결하기</h2>
      <ComponentEventFlow id="dialog-events" title="열림 갱신과 닫기 완료 처리하기"
        description="대화상자를 열고 `Esc`를 누르거나 바깥을 누르면, 닫기 요청에서 전환 완료까지 발생한 이벤트를 볼 수 있습니다."
        :source="dialogSource" :paths="dialogEventPaths" v-slot="{ record }">
        <DialogEventsExample @trace="record" />
      </ComponentEventFlow>
      <p><code>defineComponentHandlers()</code>에 공개 이름 <code>"Dialog"</code>와 <code>"update:open"</code> 같은 이벤트 이름을 전달하고, 반환 객체를 <code>v-bind</code>로 연결합니다. <UIAnchor to="/api/define-component-handlers">핸들러 API</UIAnchor></p>
    </section>

    <section aria-labelledby="local-events">
      <h2 id="local-events" data-playground-heading tabindex="-1">로컬 컴포넌트의 이벤트 타입 가져오기</h2>
      <ComponentEventFlow id="local-component-events" title="로컬 이벤트와 모델 갱신 받기"
        description="목록을 열면 모델 갱신이, 항목을 고르면 로컬 컴포넌트의 선택 이벤트가 표시됩니다."
        :sources="localSources" :paths="projectEventPaths" v-slot="{ record }">
        <LocalEventsExample @trace="record" />
      </ComponentEventFlow>
      <p>별도로 선언한 객체는 <code>satisfies ComponentHandlers&lt;typeof ProjectChoice&gt;</code>로 검사합니다. <UIAnchor to="/api/component-handlers">핸들러 타입</UIAnchor></p>
    </section>

    <section aria-labelledby="global-events">
      <h2 id="global-events" data-playground-heading tabindex="-1">전역 이름으로 이벤트 연결하기</h2>
      <ComponentEventFlow id="registered-component-events" title="등록한 이름으로 이벤트 받기"
        description="전역 등록한 컴포넌트에서 목록을 열고 항목을 골라, 이름으로 연결한 핸들러가 받는 값을 확인하세요."
        :sources="registeredSources" :paths="projectEventPaths" v-slot="{ record }">
        <RegisteredEventsExample @trace="record" />
      </ComponentEventFlow>
      <ul class="docs-guide-list">
        <li><code>GlobalComponents</code>에 등록된 이름으로 핸들러를 만듭니다.</li>
        <li>직접 등록할 때는 앱 마운트 전에 <code>registerProjectChoice(app)</code>를 호출합니다.</li>
        <li>공개 이름과 겹치면 임포트한 컴포넌트를 전달합니다.</li>
      </ul>
    </section>

    <section aria-labelledby="form-events">
      <h2 id="form-events" data-playground-heading tabindex="-1">스키마에서 제출값의 타입 추론하기</h2>
      <ComponentEventFlow id="schema-form-events" title="검증한 값을 변환해서 제출하기"
        description="100과 12를 각각 제출해 보세요. 검증 결과에 따라 전이도가 바뀌고, 제출에 성공하면 문자열이 숫자로 변환되어 전달됩니다."
        :source="formSource" :paths="formEventPaths" v-slot="{ record }">
        <FormEventsExample @trace="record" />
      </ComponentEventFlow>
      <p><UIAnchor to="/api/define-form-handlers"><code>defineFormHandlers</code></UIAnchor>를 호출해 스키마와 제출 처리를 정의합니다. <code>submit</code>은 스키마가 검증한 <code>value</code>를 받고, <code>events.submit</code>은 브라우저의 <code>SubmitEvent</code>를 받습니다. 반환된 <code>schema</code>와 <code>bindings</code>를 각각 <code>:schema</code>와 <code>v-bind</code>로 연결합니다. <UIAnchor to="/components/form#form-submit">Form 제출 예제</UIAnchor></p>
    </section>

    <section aria-labelledby="event-reference">
      <h2 id="event-reference" data-playground-heading tabindex="-1">컴포넌트별 이벤트와 인자 타입</h2>
      <dl class="docs-guide-facts">
        <div><dt><code>select</code>, <code>reject</code>, <code>error</code></dt><dd>선택 결과는 <code>value</code>, 거절과 오류는 <code>error</code>에 들어갑니다. 입력 출처 같은 추가 정보는 <code>detail</code>에서 읽습니다.</dd></div>
        <div><dt><code>update:*</code>, <code>click</code></dt><dd>Vue 모델 갱신은 새 값을, 브라우저 클릭은 <code>MouseEvent</code>를 바로 전달합니다.</dd></div>
      </dl>
      <dl class="docs-guide-facts">
        <div v-for="{ name, slug, names } in componentEvents" :key="slug">
          <dt><UIAnchor :to="`${publicApiPath(slug)}#events`">{{ name }}</UIAnchor></dt>
          <dd><code>{{ names.join(", ") }}</code></dd>
        </div>
      </dl>
    </section>

    <section aria-labelledby="transition-reference">
      <h2 id="transition-reference" data-playground-heading tabindex="-1">컴포넌트별 상태 전이</h2>
      <p>하나의 <code>transition</code> 콜백에 상태별 전이가 전달됩니다. <code>name</code>으로 상태와 데이터 타입을 구분하고, <code>previous</code>, <code>current</code>, <code>reason</code>에서 바뀐 내용을 읽습니다.</p>
      <dl class="docs-guide-facts">
        <div v-for="{ name, slug, names } in componentTransitions" :key="slug">
          <dt><UIAnchor :to="`${publicApiPath(slug)}#transitions`">{{ name }}</UIAnchor></dt>
          <dd><code>{{ names.join(", ") }}</code></dd>
        </div>
      </dl>
    </section>
  </div>
</template>
