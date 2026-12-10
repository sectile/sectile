import { Pause, Play, RotateCcw } from '@lucide/vue'
import { MeterIndicator, MeterRoot, MeterTrack, MeterValueText, type MeterRootProps, type MeterRootSlotProps } from '@sectile/vue/meter'
import {
  MeterGroupIndicator, MeterGroupItem, MeterGroupItemIndicator, MeterGroupItemLabel, MeterGroupItemValue,
  MeterGroupList, MeterGroupRoot, MeterGroupSegment, MeterGroupTrack, MeterGroupValueText, type MeterGroupRootProps, type MeterGroupRootSlotProps,
} from '@sectile/vue/meter-group'
import {
  TimerActionTrigger, TimerArea, TimerControl, TimerItem, TimerRoot, TimerSeparator,
  type TimerCompleteHandler, type TimerRootProps, type TimerRunningChangeHandler, type TimerSlotProps, type TimerTickHandler,
} from '@sectile/vue/timer'
import { defineComponent, h, type Component, type PublicProps, type VNodeChild } from 'vue'

type StatusSlots<State, Name extends string> = Partial<Record<Name, (state: State) => VNodeChild>>
type TimerSlots = StatusSlots<TimerSlotProps, 'display' | 'controls' | 'footer'>
// The timer root's tick, complete and runningChange events reach the author unchanged.
type TimerProps = TimerRootProps & {
  onTick?: TimerTickHandler
  onComplete?: TimerCompleteHandler
  onRunningChange?: TimerRunningChangeHandler
}

type StatusComponent<Props, Slots> = new () => {
  $props: Omit<Props, 'asChild'> & PublicProps
  $slots: Slots
}

function withStatusContent<Props, State, Slots>(
  root: Component,
  render: (state: State, attrs: Record<string, unknown>, slots: Slots) => VNodeChild,
): StatusComponent<Props, Slots> {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      return () => h(root, { ...attrs, asChild: false }, {
        default: (state: State) => render(state, attrs, slots as Slots),
      })
    },
  }) as unknown as StatusComponent<Props, Slots>
}

export const UIMeter = withStatusContent<MeterRootProps, MeterRootSlotProps, StatusSlots<MeterRootSlotProps, 'footer'>>(MeterRoot, (state, attrs, slots) => {
  const format = (attrs['formatValue'] ?? attrs['format-value']) as ((value: string) => string) | undefined
  return [
    h('div', { class: 'ui-meter__heading' }, [attrs['label'] ? h('span', String(attrs['label'])) : null, h(MeterValueText)]),
    h(MeterTrack, null, () => h(MeterIndicator)),
    h('div', { class: 'ui-meter__scale', 'aria-hidden': 'true' }, [
      h('span', format?.(state.min) ?? state.min),
      h('span', format?.(state.max) ?? state.max),
    ]),
    slots.footer?.(state),
  ]
})

export const UIMeterGroup = withStatusContent<MeterGroupRootProps, MeterGroupRootSlotProps, StatusSlots<MeterGroupRootSlotProps, 'legend' | 'footer'>>(MeterGroupRoot, (state, attrs, slots) => [
  h('div', { class: 'ui-meter__heading' }, [attrs['label'] ? h('span', String(attrs['label'])) : null, h(MeterGroupValueText)]),
  h(MeterGroupTrack, null, () => state.segments.map(({ id }) =>
    h(MeterGroupSegment, { key: id, id }, () => h(MeterGroupIndicator)))),
  h(MeterGroupList, null, () => slots.legend?.(state) ?? state.segments.map(({ id }) =>
    h(MeterGroupItem, { key: id, id }, () => [h(MeterGroupItemIndicator), h(MeterGroupItemLabel), h(MeterGroupItemValue)]))),
  slots.footer?.(state),
])

function renderTimer(state: TimerSlotProps, attrs: Record<string, unknown>, slots: TimerSlots) {
  const startMs = Number(attrs['startMs'] ?? attrs['start-ms'] ?? 0)
  const atStart = state.valueMs === startMs
  const [action, label, icon] = state.running ? ['pause', '일시 정지', Pause] as const
    : state.completed ? ['restart', '다시 시작', Play] as const
      : atStart ? ['start', '시작', Play] as const : ['resume', '계속', Play] as const
  return [
    h(TimerArea, null, () => slots.display?.(state) ?? [
      state.parts.hours > 0 && h(TimerItem, { type: 'hours' }),
      state.parts.hours > 0 && h(TimerSeparator, null, () => ':'),
      h(TimerItem, { type: 'minutes' }),
      h(TimerSeparator, null, () => ':'),
      h(TimerItem, { type: 'seconds' }),
    ]),
    h(TimerControl, null, () => slots.controls?.(state) ?? [
      h(TimerActionTrigger, { action }, () => [h(icon, { 'aria-hidden': 'true' }), label]),
      h(TimerActionTrigger, { action: 'reset', disabled: atStart && !state.running && !state.completed }, () => [
        h(RotateCcw, { 'aria-hidden': 'true' }), '초기화',
      ]),
    ]),
    slots.footer?.(state),
  ]
}

export const UITimer = withStatusContent<TimerProps, TimerSlotProps, TimerSlots>(TimerRoot, renderTimer)
