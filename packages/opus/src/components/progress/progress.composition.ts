import { PauseIcon, PlayIcon, ResetIcon } from '../shared/icons'
import { MeterIndicator, MeterRoot, MeterTrack, MeterValueText, type MeterRootProps, type MeterRootSlotProps } from '@sectile/vue/meter'
import {
  MeterGroupIndicator, MeterGroupItem, MeterGroupItemIndicator, MeterGroupItemLabel, MeterGroupItemValue,
  MeterGroupList, MeterGroupRoot, MeterGroupSegment, MeterGroupTrack, MeterGroupValueText, type MeterGroupRootProps, type MeterGroupRootSlotProps,
} from '@sectile/vue/meter-group'
import {
  TimerActionTrigger, TimerArea, TimerControl, TimerItem, TimerRoot, TimerSeparator,
  type TimerCompleteHandler, type TimerRootProps, type TimerRunningChangeHandler, type TimerSlotProps, type TimerTickHandler,
} from '@sectile/vue/timer'
import { computed, defineComponent, h, type Component, type PublicProps, type Ref, type VNodeChild } from 'vue'
import { useLocale, useMessages } from '../shared/opus.messages'
import { progressMessages, type ProgressMessages } from './progress.messages'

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

function withStatusContent<Props, State, Slots, Context = undefined>(
  root: Component,
  render: (state: State, attrs: Record<string, unknown>, slots: Slots, context: Context) => VNodeChild,
  /** Reads setup-time context, such as messages, for `render`. */
  useContext?: () => Context,
): StatusComponent<Props, Slots> {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const context = useContext?.() as Context
      return () => h(root, { ...attrs, asChild: false }, {
        default: (state: State) => render(state, attrs, slots as Slots, context),
      })
    },
  }) as unknown as StatusComponent<Props, Slots>
}

export const UIMeter = withStatusContent<MeterRootProps, MeterRootSlotProps, StatusSlots<MeterRootSlotProps, 'footer'>>(MeterRoot, (state, attrs, slots) => {
  const format = (attrs['formatValue'] ?? attrs['format-value']) as ((value: string) => string) | undefined
  return [
    h('div', { class: 'opus-meter__heading' }, [attrs['label'] ? h('span', String(attrs['label'])) : null, h(MeterValueText)]),
    h(MeterTrack, null, () => h(MeterIndicator)),
    h('div', { class: 'opus-meter__scale', 'aria-hidden': 'true' }, [
      h('span', format?.(state.min) ?? state.min),
      h('span', format?.(state.max) ?? state.max),
    ]),
    slots.footer?.(state),
  ]
})

export const UIMeterGroup = withStatusContent<MeterGroupRootProps, MeterGroupRootSlotProps, StatusSlots<MeterGroupRootSlotProps, 'legend' | 'footer'>>(MeterGroupRoot, (state, attrs, slots) => [
  h('div', { class: 'opus-meter__heading' }, [attrs['label'] ? h('span', String(attrs['label'])) : null, h(MeterGroupValueText)]),
  h(MeterGroupTrack, null, () => state.segments.map(({ id }) =>
    h(MeterGroupSegment, { key: id, id }, () => h(MeterGroupIndicator)))),
  h(MeterGroupList, null, () => slots.legend?.(state) ?? state.segments.map(({ id }) =>
    h(MeterGroupItem, { key: id, id }, () => [h(MeterGroupItemIndicator), h(MeterGroupItemLabel), h(MeterGroupItemValue)]))),
  slots.footer?.(state),
])

interface TimerText {
  readonly messages: Readonly<Ref<ProgressMessages>>
  readonly days: Readonly<Ref<Intl.NumberFormat>>
}

function useTimerText(): TimerText {
  const locale = useLocale()
  return {
    messages: useMessages('progress', progressMessages),
    days: computed(() => new Intl.NumberFormat(locale.value, { style: 'unit', unit: 'day', unitDisplay: 'long' })),
  }
}

function renderTimer(state: TimerSlotProps, attrs: Record<string, unknown>, slots: TimerSlots, { messages, days }: TimerText) {
  const startMs = Number(attrs['startMs'] ?? attrs['start-ms'] ?? 0)
  const atStart = state.valueMs === startMs
  const text = messages.value, { parts } = state
  const [action, label, icon] = state.running ? ['pause', text.pause, PauseIcon] as const
    : state.completed ? ['restart', text.restart, PlayIcon] as const
      : atStart ? ['start', text.start, PlayIcon] as const : ['resume', text.resume, PlayIcon] as const
  return [
    h(TimerArea, null, () => slots.display?.(state) ?? [
      parts.days > 0 && [h(TimerItem, { type: 'days' }, () => days.value.format(parts.days)), h(TimerSeparator, null, () => ' ')],
      (parts.days > 0 || parts.hours > 0) && [h(TimerItem, { type: 'hours' }), h(TimerSeparator, null, () => ':')],
      h(TimerItem, { type: 'minutes' }),
      h(TimerSeparator, null, () => ':'),
      h(TimerItem, { type: 'seconds' }),
    ]),
    h(TimerControl, null, () => slots.controls?.(state) ?? [
      h(TimerActionTrigger, { action }, () => [h(icon, { 'aria-hidden': 'true' }), label]),
      h(TimerActionTrigger, { action: 'reset', disabled: atStart && !state.running && !state.completed }, () => [
        h(ResetIcon, { 'aria-hidden': 'true' }), text.reset,
      ]),
    ]),
    slots.footer?.(state),
  ]
}

export const UITimer = withStatusContent<TimerProps, TimerSlotProps, TimerSlots, TimerText>(TimerRoot, renderTimer, useTimerText)
