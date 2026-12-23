<script setup lang="ts">
import { computed, ref } from 'vue'
import { actionEventFlow, dialogEventFlow, formEventFlow, projectEventFlow } from '~/data/component-event-flows'
import { publicApiPath } from '~/data/public-api'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { componentEvents } from '#build/docs-public-api-events.js'
import DialogEventsExample from '../../../examples/component-events/DialogEventsExample.vue'
import dialogSource from '../../../examples/component-events/DialogEventsExample.vue?example-code&raw'
import FormEventsExample from '../../../examples/component-events/FormEventsExample.vue'
import formSource from '../../../examples/component-events/FormEventsExample.vue?example-code&raw'
import LocalEventsExample from '../../../examples/component-events/LocalEventsExample.vue'
import localSources from '../../../examples/component-events/LocalEventsExample.vue?example-files&raw'
import projectChoiceSource from '../../../examples/component-events/ProjectChoice.vue?example-source&raw'
import registrationSource from '../../../examples/component-events/register-project-choice.ts?example-source&raw'
// The registered example is shown as source only; these type imports keep it and its registration type checked.
import type RegisteredEventsExample from '../../../examples/component-events/RegisteredEventsExample.vue'
import type { registerProjectChoice } from '../../../examples/component-events/register-project-choice'
import registeredSource from '../../../examples/component-events/RegisteredEventsExample.vue?example-source&raw'
import WatchActionEventsExample from '../../../examples/component-events/WatchActionEventsExample.vue'
import watchActionSource from '../../../examples/component-events/WatchActionEventsExample.vue?example-code&raw'

const registeredSources = [
  { path: 'App.vue', ...registeredSource },
  { path: 'ProjectChoice.vue', ...projectChoiceSource },
  { path: 'register-project-choice.ts', ...registrationSource },
]
// The preview harness owns the latency and the failures; the example only receives the request function.
const harness = createInternalPreviewHarness<string, string>(title => `${title}.txt`, { settings: { delayMs: 2000 } })
const fileName = ref<string>()
const reportStatus = ref<'pending' | 'succeeded' | 'failed' | 'canceled'>()
const reportResult = computed(() => {
  switch (reportStatus.value) {
    case 'pending': return '보고서를 준비하는 중입니다.'
    case 'failed': return '보고서를 준비하지 못했습니다.'
    case 'canceled': return '준비를 취소했습니다.'
    default: return fileName.value ?? '준비된 보고서 없음'
  }
})
</script>

<template>
  <div class="internal-guide">
    <section aria-labelledby="instance-events">
      <h2 id="instance-events" data-internal-heading tabindex="-1">컴포넌트 이름으로 이벤트 구독하기</h2>
      <p id="file-input-events">
        <UIAnchor to="/components/file-input#file-input-events">FileInput 이벤트 예제</UIAnchor>에서 파일 선택, 거절, 드래그 상태 변경을 확인할 수 있습니다.
      </p>
      <dl class="internal-guide-facts">
        <div><dt><UIAnchor to="/api/use-component-event"><code>useComponentEvent(component, name)</code></UIAnchor></dt><dd><code>bindings</code>를 대상에 <code>v-bind</code>하고, 최신 이벤트는 읽기 전용 ref인 <code>latest</code>에서 읽습니다.</dd></div>
        <div><dt><code>useComponentEvent("FileInput", "dragChange")</code></dt><dd>드래그 상태가 바뀌면 <code>latest</code>에서 드래그 여부와 사유를 차례로 읽습니다.</dd></div>
        <div><dt><code>change</code>, <code>reject</code></dt><dd>파일 정책을 통과하면 파일 배열과 입력 출처를 차례로 받습니다. 거절되면 오류를 받습니다. <code>update:modelValue</code>는 Vue 모델에 새 파일 배열을 전달합니다.</dd></div>
      </dl>
    </section>

    <section aria-labelledby="switch-event-source">
      <h2 id="switch-event-source" data-internal-heading tabindex="-1">구독할 인스턴스 바꾸기</h2>
      <InternalStateFlow id="watch-action-events" title="선택한 보고서의 상태 변경과 파일명 읽기"
        description="보고서를 준비하면 실행과 결과가 전이도에 표시됩니다. 준비 요청은 2초 뒤 파일명을 돌려줍니다. 준비를 취소하거나 실패 설정으로 실패를 재현하고, 구독 대상도 바꿔 보세요."
        :source="watchActionSource" :flow="actionEventFlow">
        <template #header>
          <InternalPreviewControls :harness :empty="false" />
        </template>
        <template #default="{ record, clear }">
          <WatchActionEventsExample v-model:file-name="fileName" v-model:status="reportStatus" :prepare="harness.read"
            @trace="record" @trace-reset="clear" />
        </template>
        <template #footer>
          <output>{{ reportResult }}</output>
        </template>
      </InternalStateFlow>
      <p>두 작업의 <code>@status-change</code> 중 선택한 작업의 변경만 기록합니다. 작업을 바꾸면 다음 변경이 올 때까지 결과 표시를 비웁니다.</p>
    </section>

    <section aria-labelledby="built-in-events">
      <h2 id="built-in-events" data-internal-heading tabindex="-1">내장 컴포넌트에 이벤트 연결하기</h2>
      <InternalStateFlow id="dialog-events" title="열기와 닫기 요청, 닫기 완료 처리하기"
        description="대화상자를 열고 `Esc`를 누르거나 바깥을 누르면, 닫기 요청에서 전환 완료까지 발생한 이벤트를 볼 수 있습니다."
        :source="dialogSource" :flow="dialogEventFlow" v-slot="{ record }">
        <DialogEventsExample @trace="record" />
      </InternalStateFlow>
      <p><code>defineComponentHandlers()</code>에 공개 이름 <code>"Dialog"</code>와 <code>"openChangeRequest"</code> 같은 이벤트 이름을 전달하고, 반환 객체를 <code>v-bind</code>로 연결합니다. <UIAnchor to="/api/define-component-handlers">핸들러 API</UIAnchor></p>
    </section>

    <section aria-labelledby="local-events">
      <h2 id="local-events" data-internal-heading tabindex="-1">로컬 컴포넌트의 이벤트 타입 가져오기</h2>
      <InternalStateFlow id="local-component-events" title="로컬 이벤트와 모델 갱신 받기"
        description="목록을 열면 모델 갱신이, 항목을 고르면 로컬 컴포넌트의 선택 이벤트가 표시됩니다."
        :sources="localSources" :flow="projectEventFlow" v-slot="{ record }">
        <LocalEventsExample @trace="record" />
      </InternalStateFlow>
      <p>별도로 선언한 객체는 <code>satisfies ComponentHandlers&lt;typeof ProjectChoice&gt;</code>로 검사합니다. <UIAnchor to="/api/component-handlers">핸들러 타입</UIAnchor></p>
    </section>

    <section aria-labelledby="global-events">
      <h2 id="global-events" data-internal-heading tabindex="-1">전역 이름으로 이벤트 연결하기</h2>
      <p id="registered-component-events">
        <UIAnchor to="#local-component-events">프로젝트 선택 예제</UIAnchor>의 컴포넌트를 전역 등록하면 <code>defineComponentHandlers("ProjectChoice", …)</code>처럼 이름으로 연결할 수 있습니다.
      </p>
      <InternalSourceFiles :files="registeredSources" />
      <ul class="internal-guide-list">
        <li><code>GlobalComponents</code>에 등록된 이름으로 핸들러를 만듭니다.</li>
        <li>직접 등록할 때는 앱 마운트 전에 <code>registerProjectChoice(app)</code>를 호출합니다.</li>
        <li>공개 이름과 겹치면 임포트한 컴포넌트를 전달합니다.</li>
      </ul>
    </section>

    <section aria-labelledby="form-events">
      <h2 id="form-events" data-internal-heading tabindex="-1">스키마에서 제출값의 타입 추론하기</h2>
      <InternalStateFlow id="schema-form-events" title="검증한 값을 변환해서 제출하기"
        description="100과 12를 각각 제출해 보세요. 검증 결과에 따라 전이도가 바뀌고, 제출에 성공하면 문자열이 숫자로 변환되어 전달됩니다."
        :source="formSource" :flow="formEventFlow" v-slot="{ record }">
        <FormEventsExample @trace="record" />
      </InternalStateFlow>
      <p><UIAnchor to="/api/define-form-handlers"><code>defineFormHandlers</code></UIAnchor>를 호출해 스키마와 제출 처리를 정의합니다. <code>submit</code>은 스키마가 검증한 <code>values</code>를 받고, <code>events.submit</code>은 브라우저의 <code>SubmitEvent</code>를 받습니다. 반환된 <code>schema</code>와 <code>bindings</code>를 각각 <code>:schema</code>와 <code>v-bind</code>로 연결합니다. <UIAnchor to="/components/form#form-submit">Form 제출 예제</UIAnchor></p>
    </section>

    <section aria-labelledby="event-reference">
      <h2 id="event-reference" data-internal-heading tabindex="-1">컴포넌트별 이벤트와 인자 타입</h2>
      <dl class="internal-guide-facts">
        <div><dt><code>change</code>, <code>reject</code>, <code>error</code></dt><dd>컴포넌트가 내보내는 인자를 감싸지 않고 그대로 받습니다. 거절과 오류는 오류 객체를 받습니다.</dd></div>
        <div><dt><code>update:*</code>, <code>click</code></dt><dd>Vue 모델 갱신은 새 값을, 브라우저 클릭은 <code>MouseEvent</code>를 바로 전달합니다.</dd></div>
        <div><dt><code>*Change</code></dt><dd>Opus가 관리하는 상태가 바뀌면 <UIAnchor to="/api/state-change"><code>StateChange</code></UIAnchor>를 받습니다. <code>previous</code>, <code>current</code>, <code>reason</code>에서 바뀐 내용을 읽고, 상태별 데이터는 <code>detail</code>에서 읽습니다.</dd></div>
      </dl>
      <dl class="internal-guide-facts">
        <div v-for="{ name, slug, names } in componentEvents" :key="slug">
          <dt><UIAnchor :to="`${publicApiPath(slug)}#events`">{{ name }}</UIAnchor></dt>
          <dd><code>{{ names.join(", ") }}</code></dd>
        </div>
      </dl>
    </section>
  </div>
</template>
