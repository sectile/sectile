<script setup lang="ts">
import type { IntervalActionTrigger } from '@sectile/opus'
import { ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import AppearanceDemo from '~/components/examples/IntervalActionAppearanceDemo.vue'
import appearanceSource from '~/components/examples/IntervalActionAppearanceDemo.vue?example-code&raw'
import IntervalActionButtonDemo from '~/components/examples/IntervalActionButtonDemo.vue'
import refreshSource from '~/components/examples/IntervalActionButtonDemo.vue?example-code&raw'
import CountdownDemo from '~/components/examples/IntervalActionCountdownDemo.vue'
import countdownSource from '~/components/examples/IntervalActionCountdownDemo.vue?example-code&raw'
import ScheduleDemo from '~/components/examples/IntervalActionScheduleDemo.vue'
import scheduleSource from '~/components/examples/IntervalActionScheduleDemo.vue?example-code&raw'
import ResendDemo from '~/components/examples/IntervalActionResendDemo.vue'
import resendSource from '~/components/examples/IntervalActionResendDemo.vue?example-code&raw'
import RetryDemo from '~/components/examples/IntervalActionRetryDemo.vue'
import retrySource from '~/components/examples/IntervalActionRetryDemo.vue?example-code&raw'
import SharedDemo from '~/components/examples/IntervalActionSharedDemo.vue'
import sharedSource from '~/components/examples/IntervalActionSharedDemo.vue?example-code&raw'

definePageMeta({
  title: 'IntervalActionButton',
  description: '같은 동작을 정해진 주기마다 실행하거나 버튼을 눌러 바로 실행합니다.',
  visualStates: false,
})

const lastRefresh = ref<IntervalActionTrigger>()
const pendingOrders = ref(7)
const availableStock = ref(24)
const lastChecked = ref<IntervalActionTrigger>()
const probes = ref(0)
const lastLookup = ref<IntervalActionTrigger>()
const shipmentStatus = ref('집화 대기')
const recoveredBy = ref<IntervalActionTrigger>()
const connectionError = ref('')
const resent = ref(0)
const unreadNotifications = ref(3)
// The preview harness owns the latency and the first failed connection; the examples only call it.
const connection = createInternalPreviewHarness(() => undefined, {
  settings: { delayMs: 1100 },
  messages: { retryable: '서버에 연결할 수 없습니다.' },
})
connection.failNext()
const connectServer = () => connection.read(undefined)
const notifications = createInternalPreviewHarness(() => unreadNotifications.value + 1, { settings: { delayMs: 1200 } })
const countUnread = () => notifications.read(undefined)
const paused = ref(false)
const disabled = ref(false)
const lineOnly = ref(false)
const iconOnly = ref(false)
const start = ref<string | null>('0')
const countdownInterval = ref<string | null>('15')
const countdownSize = ref<string | null>('sm')
const countdownIntervals = [
  { value: '15', label: '15초' },
  { value: '75', label: '1분 15초' },
  { value: '3599', label: '59분 59초' },
  { value: '7200', label: '2시간' },
  { value: '259200', label: '3일' },
]
const countdownSizes = ['sm', 'md', 'lg'] as const
const countdownSizeOptions = countdownSizes.map(value => ({ value, label: value }))
const startOptions = [
  { value: '0', label: '12시' },
  { value: '45', label: '1시 30분' },
  { value: '90', label: '3시' },
  { value: '180', label: '6시' },
  { value: '270', label: '9시' },
]
const variants = ['solid', 'soft', 'outline', 'ghost'] as const
const variantOptions = variants.map(value => ({ value, label: value }))
const variant = ref<string | null>('soft')
</script>

<template>
  <div>
    <InternalExampleSection id="usage" title="기본 사용법">
      <p class="interval-guide-copy">
        <code>interval</code>은 자동 실행 사이의 시간을 초 단위로 지정합니다.
        <code>run</code>에는 수동과 자동에서 실행할 함수를 전달합니다. 직접 실행해도 작업이 끝난 시점부터 다음 주기를 셉니다.
      </p>
      <InternalExample id="interval-action-refresh" title="주기 실행과 즉시 실행"
        description="6초가 지나거나 버튼을 누르면 같은 동작이 실행됩니다. 실행 후에는 다음 주기를 처음부터 표시합니다."
        :source="refreshSource">
        <IntervalActionButtonDemo v-model="lastRefresh" v-model:pending-orders="pendingOrders" />
        <template #footer>
          <output aria-live="off">
            처리 대기 주문 {{ pendingOrders }}건
            <template v-if="lastRefresh">({{ lastRefresh === 'interval' ? "자동 갱신" : "직접 갱신" }})</template>
          </output>
        </template>
      </InternalExample>
    </InternalExampleSection>

    <InternalExampleSection id="settings-and-behavior" title="설정과 동작">
      <InternalExample id="interval-action-appearance" title="진행선 모양과 시작 위치 바꾸기"
        description="텍스트가 있는 버튼과 원형 아이콘 버튼에서 진행선을 비교합니다. 시작 위치를 바꾸면 진행선이 그 지점부터 시계 방향으로 채워집니다."
        :source="appearanceSource">
        <template #header>
          <UISwitch v-model="iconOnly" variant="outline" size="sm" label="아이콘만 표시" />
          <UISwitch v-model="lineOnly" variant="outline" size="sm" label="진행선만 표시" />
          <InternalExampleControl v-slot="{ labelID }" label="시작 위치">
            <UISelect v-model="start" :options="startOptions" size="sm" :aria-labelledby="labelID" />
          </InternalExampleControl>
          <InternalExampleControl v-slot="{ labelID }" label="버튼 모양">
            <UISelect v-model="variant" :options="variantOptions" size="sm" :aria-labelledby="labelID" />
          </InternalExampleControl>
        </template>
        <AppearanceDemo
          v-model="availableStock"
          :icon-only
          :start-angle="Number(start)"
          :progress-variant="lineOnly ? 'line' : 'track'"
          :variant="variants.find(value => value === variant)"
        />
        <template #footer><output aria-live="off">판매 가능 재고 {{ availableStock }}개</output></template>
      </InternalExample>
      <InternalExample id="interval-action-countdown" title="원형 버튼에 남은 시간 표시하기"
        description="확인 주기와 버튼 크기를 바꿔 보세요. 남은 시간은 초, 분:초, 시간, 일 단위로 바뀌며 원 안에 맞춰 표시됩니다. 버튼을 누르면 연결 상태를 바로 확인합니다."
        :source="countdownSource">
        <template #header>
          <InternalExampleControl v-slot="{ labelID }" label="확인 주기">
            <UISelect v-model="countdownInterval" :options="countdownIntervals" size="sm" :aria-labelledby="labelID" />
          </InternalExampleControl>
          <InternalExampleControl v-slot="{ labelID }" label="버튼 크기">
            <UISelect v-model="countdownSize" :options="countdownSizeOptions" size="sm" :aria-labelledby="labelID" />
          </InternalExampleControl>
        </template>
        <CountdownDemo
          v-model="lastChecked"
          v-model:probes="probes"
          :interval="Number(countdownInterval ?? 15)"
          :size="countdownSizes.find(value => value === countdownSize)"
        />
        <template #footer>
          <output aria-live="off">
            연결 상태 확인 {{ probes }}회
            <template v-if="lastChecked">({{ lastChecked === 'interval' ? "자동 확인" : "직접 확인" }})</template>
          </output>
        </template>
      </InternalExample>
      <p class="interval-guide-copy">
        자동 실행과 수동 실행 대기는 독립적으로 흐릅니다. 자동 실행을 켜면 외곽선은 다음 자동 실행까지의 진행을 보여 줍니다.
        자동 실행이 꺼진 동안에는 외곽선으로 수동 실행 대기를 확인할 수 있습니다.
      </p>
      <InternalExample id="interval-action-schedule" title="자동 실행 주기와 수동 실행 대기 비교하기"
        description="버튼을 누르면 수동 실행이 4초 동안 잠기고, 자동 실행은 8초 뒤에 동작합니다. 자동 실행을 중지하거나 버튼을 비활성화해 두 시간이 어떻게 바뀌는지 확인합니다."
        :source="scheduleSource">
        <template #header>
          <UISwitch v-model="paused" variant="outline" size="sm" label="자동 조회 중지" />
          <UISwitch v-model="disabled" variant="outline" size="sm" label="조회 버튼 비활성" />
        </template>
        <ScheduleDemo v-model="lastLookup" v-model:shipment-status="shipmentStatus" :paused :disabled />
        <template #footer>
          <output aria-live="off">
            배송 상태 {{ shipmentStatus }}
            <template v-if="lastLookup">({{ lastLookup === 'interval' ? "자동 조회" : "직접 조회" }})</template>
          </output>
        </template>
      </InternalExample>
    </InternalExampleSection>

    <InternalExampleSection id="examples" title="실전 예제">
      <InternalExample id="interval-action-resend" title="실행 이후 다시 누를 수 있는 간격 두기"
        description="버튼을 누르면 모의 동작을 실행하고 8초간 잠깁니다. 진행선이 한 바퀴를 채우면 다시 실행할 수 있습니다."
        :source="resendSource">
        <ResendDemo v-model="resent" />
        <template #footer>
          <output>{{ resent ? `새 인증 메일을 보냈습니다. 재전송 ${resent}회.` : "재전송 기록 없음" }}</output>
        </template>
      </InternalExample>
      <InternalExample id="interval-action-retry" title="연결 실패 후 자동으로 재시도하기"
        description="첫 연결 요청은 실패하도록 설정되어 있습니다. 오류가 표시되면 5초 후 자동 재시도를 기다리거나 버튼을 다시 누르세요. 연결되면 재시도가 끝납니다."
        :source="retrySource">
        <RetryDemo v-model="recoveredBy" v-model:error="connectionError" :connect-server />
        <template #footer>
          <output v-if="connectionError" role="alert">{{ connectionError }}</output>
          <output v-else>
            {{ recoveredBy === 'interval' ? "자동 재시도로 연결했습니다." : recoveredBy === 'manual' ? "직접 재시도해 연결했습니다." : "연결 대기 중" }}
          </output>
        </template>
      </InternalExample>
    </InternalExampleSection>

    <InternalExampleSection id="composition-and-extension" title="조합과 확장">
      <InternalExample id="interval-action-shared" title="두 버튼에서 실행과 로딩 상태 공유하기"
        description="두 버튼에 같은 액션을 연결합니다. 어느 쪽에서 실행해도 두 버튼에 로딩이 표시되고 요청을 한 번만 처리합니다. 복사한 코드에는 `countUnread`를 연결합니다."
        :source="sharedSource">
        <SharedDemo v-model="unreadNotifications" :count-unread />
        <template #footer><output aria-live="off">읽지 않은 알림 {{ unreadNotifications }}개</output></template>
      </InternalExample>
    </InternalExampleSection>
  </div>
</template>

<style scoped>
.interval-guide-copy {
  color: var(--opus-color-text-muted);
  word-break: keep-all;
}
</style>
