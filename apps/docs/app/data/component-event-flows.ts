export interface FlowEvent {
  /** The id an example traces for this event. */
  readonly id: string
  readonly name: string
  readonly hint?: string
}

export interface FlowEdge {
  readonly events: readonly FlowEvent[]
  readonly to: FlowState
}

export interface FlowState {
  readonly state: string
  readonly label: string
  /** The component leaves this state on its own, so the way into it stays marked. */
  readonly passing?: boolean
  readonly next?: readonly FlowEdge[]
}

export interface EventFlow {
  readonly start: FlowState
  /** Events an example traces that change no state. */
  readonly others?: readonly FlowEvent[]
}

const status = 'statusChange'

export const actionEventFlow: EventFlow = {
  start: {
    state: 'idle',
    label: '대기',
    next: [{
      events: [{ id: 'start', name: status, hint: '완료나 실패에서 다시 준비할 때도 발생' }],
      to: {
        state: 'pending',
        label: '준비 중',
        passing: true,
        next: [
          { events: [{ id: 'succeeded', name: status, hint: 'detail.result' }], to: { state: 'succeeded', label: '완료' } },
          { events: [{ id: 'failed', name: status, hint: 'detail.error' }], to: { state: 'failed', label: '실패' } },
          { events: [{ id: 'canceled', name: status, hint: '취소' }], to: { state: 'idle', label: '대기' } },
        ],
      },
    }],
  },
  others: [{ id: 'target', name: 'update:modelValue' }],
}

export const dialogEventFlow: EventFlow = {
  start: {
    state: 'closed',
    label: '닫힘',
    next: [{
      events: [{ id: 'open', name: 'update:open', hint: 'true' }],
      to: {
        state: 'open',
        label: '열림',
        next: [{
          events: [
            { id: 'outside', name: 'interactOutside', hint: '바깥을 누른 경우' },
            { id: 'request', name: 'closeRequest', hint: '닫으려는 이유' },
            { id: 'close', name: 'update:open', hint: 'false' },
          ],
          to: {
            state: 'closing',
            label: '닫히는 중',
            passing: true,
            next: [{ events: [{ id: 'complete', name: 'afterClose' }], to: { state: 'closed', label: '닫힘' } }],
          },
        }],
      },
    }],
  },
}

export const projectEventFlow: EventFlow = {
  start: {
    state: 'collapsed',
    label: '접힘',
    next: [{
      events: [{ id: 'expand', name: 'update:expanded', hint: 'true' }],
      to: {
        state: 'expanded',
        label: '펼침',
        next: [
          { events: [{ id: 'project', name: 'select', hint: '프로젝트 선택' }], to: { state: 'collapsed', label: '접힘' } },
          { events: [{ id: 'collapse', name: 'update:expanded', hint: 'false' }], to: { state: 'collapsed', label: '접힘' } },
        ],
      },
    }],
  },
}

const reset: FlowEvent = { id: 'reset', name: 'reset' }

export const formEventFlow: EventFlow = {
  start: {
    state: 'editing',
    label: '입력 중',
    next: [{
      events: [{ id: 'native', name: 'submit', hint: 'events.submit, 브라우저 submit' }],
      to: {
        state: 'validating',
        label: '검증 중',
        passing: true,
        next: [
          {
            events: [{ id: 'invalid', name: 'stateChange', hint: 'validation: invalid' }],
            to: { state: 'invalid', label: '검증 실패', next: [{ events: [reset], to: { state: 'editing', label: '입력 중' } }] },
          },
          {
            events: [{ id: 'send', name: 'stateChange', hint: 'submission: submitting' }],
            to: {
              state: 'submitting',
              label: '제출 중',
              passing: true,
              next: [{
                events: [{ id: 'submit', name: 'submit', hint: '콜백, 검증한 values' }, { id: 'done', name: 'stateChange', hint: 'submission: succeeded' }],
                to: { state: 'succeeded', label: '제출 완료', next: [{ events: [reset], to: { state: 'editing', label: '입력 중' } }] },
              }],
            },
          },
        ],
      },
    }],
  },
  others: [{ id: 'validate', name: 'stateChange' }, { id: 'edit', name: 'stateChange' }],
}
