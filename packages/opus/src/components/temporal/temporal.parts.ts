import { CalendarIcon, NextIcon, PreviousIcon, TimeIcon } from '../shared/icons'
import {
  DatePickerTrigger, DatePickerPreviousWeek, DatePickerNextWeek,
  DatePickerPreviousMonth, DatePickerNextMonth, DatePickerPreviousYear,
  DatePickerNextYear,
} from '@sectile/vue/temporal/date-picker'
import {
  DateRangePickerTrigger, DateRangePickerPreviousWeek, DateRangePickerNextWeek,
  DateRangePickerPreviousMonth, DateRangePickerNextMonth, DateRangePickerPreviousYear,
  DateRangePickerNextYear,
} from '@sectile/vue/temporal/date-range-picker'
import { defineComponent, h, mergeProps, type Component, type VNodeChild } from 'vue'
import UIFieldClear from '../clear/UIFieldClear.vue'
import { controlEdgeIconProp, type ControlEdgeProps, type ControlEdgeSlots } from '../shared/control-edge'
import { controlFlag, hasCustomControlContent } from '../shared/control.attributes'
import { controlSizeProp, fieldVariantProp } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import UIControlEdge from '../shared/UIControlEdge.vue'
import { temporalFrameStyle, temporalTriggerIconStyle, temporalTriggerStyle } from './temporal-field.style'
import { temporalMessages, type TemporalMessages } from './temporal.messages'

type LabelMessage = { [Key in keyof TemporalMessages]: TemporalMessages[Key] extends string ? Key : never }[keyof TemporalMessages]
type WithLabel<Part> = Part extends abstract new (...args: never[]) => infer Instance
  ? Instance extends { $props: infer Props }
    ? new () => Instance & { $props: Props & { label?: string } }
    : Part
  : Part

function temporalButton<Part extends Component>(part: Part, icon: Component, message: LabelMessage, pickerTrigger = false): WithLabel<Part> {
  return defineComponent({
    inheritAttrs: false,
    props: { label: String },
    setup(props, { attrs, slots }) {
      const messages = useMessages('temporal', temporalMessages)
      return () => {
        const custom = hasCustomControlContent(attrs, slots)
        const label = props.label ?? (custom ? undefined : messages.value[message])
        const style = pickerTrigger ? { ...temporalTriggerStyle, class: [temporalTriggerStyle.class, 'opus-temporal-trigger'] } : {}
        const glyph = () => h(icon, { 'aria-hidden': true, focusable: false })
        return h(part, mergeProps(style, label === undefined ? {} : { 'aria-label': label }, attrs),
          custom ? slots : () => pickerTrigger ? h('span', temporalTriggerIconStyle, glyph()) : glyph())
      }
    },
  }) as unknown as WithLabel<Part>
}

const moveLabels = {
  week: { previous: 'previousWeek', next: 'nextWeek' },
  month: { previous: 'previousMonth', next: 'nextMonth' },
  year: { previous: 'previousYear', next: 'nextYear' },
} as const

function moveButton<Part extends Component>(part: Part, direction: 'previous' | 'next', period: keyof typeof moveLabels) {
  return temporalButton(part, direction === 'previous' ? PreviousIcon : NextIcon, moveLabels[period][direction])
}

// Each part only wraps a part of Vue in a new component, so the calls are pure and an unused one is dropped.
export const UIDatePickerTrigger: WithLabel<typeof DatePickerTrigger> = /* @__PURE__ */ temporalButton(DatePickerTrigger, CalendarIcon, 'openDatePicker', true)
export const UIDatePickerPreviousWeek: WithLabel<typeof DatePickerPreviousWeek> = /* @__PURE__ */ moveButton(DatePickerPreviousWeek, 'previous', 'week')
export const UIDatePickerNextWeek: WithLabel<typeof DatePickerNextWeek> = /* @__PURE__ */ moveButton(DatePickerNextWeek, 'next', 'week')
export const UIDatePickerPreviousMonth: WithLabel<typeof DatePickerPreviousMonth> = /* @__PURE__ */ moveButton(DatePickerPreviousMonth, 'previous', 'month')
export const UIDatePickerNextMonth: WithLabel<typeof DatePickerNextMonth> = /* @__PURE__ */ moveButton(DatePickerNextMonth, 'next', 'month')
export const UIDatePickerPreviousYear: WithLabel<typeof DatePickerPreviousYear> = /* @__PURE__ */ moveButton(DatePickerPreviousYear, 'previous', 'year')
export const UIDatePickerNextYear: WithLabel<typeof DatePickerNextYear> = /* @__PURE__ */ moveButton(DatePickerNextYear, 'next', 'year')
export const UIDateRangePickerTrigger: WithLabel<typeof DateRangePickerTrigger> = /* @__PURE__ */ temporalButton(DateRangePickerTrigger, CalendarIcon, 'openDateRangePicker', true)
export const UIDateRangePickerPreviousWeek: WithLabel<typeof DateRangePickerPreviousWeek> = /* @__PURE__ */ moveButton(DateRangePickerPreviousWeek, 'previous', 'week')
export const UIDateRangePickerNextWeek: WithLabel<typeof DateRangePickerNextWeek> = /* @__PURE__ */ moveButton(DateRangePickerNextWeek, 'next', 'week')
export const UIDateRangePickerPreviousMonth: WithLabel<typeof DateRangePickerPreviousMonth> = /* @__PURE__ */ moveButton(DateRangePickerPreviousMonth, 'previous', 'month')
export const UIDateRangePickerNextMonth: WithLabel<typeof DateRangePickerNextMonth> = /* @__PURE__ */ moveButton(DateRangePickerNextMonth, 'next', 'month')
export const UIDateRangePickerPreviousYear: WithLabel<typeof DateRangePickerPreviousYear> = /* @__PURE__ */ moveButton(DateRangePickerPreviousYear, 'previous', 'year')
export const UIDateRangePickerNextYear: WithLabel<typeof DateRangePickerNextYear> = /* @__PURE__ */ moveButton(DateRangePickerNextYear, 'next', 'year')

export function withTimePickerTrigger<Part extends Component>(part: Part, range = false) {
  return temporalButton(part, TimeIcon, range ? 'openTimeRangePicker' : 'openTimePicker', true)
}

/** What stands in the frame of a temporal field: its inputs, what an application puts at the ends, and `action` as the last. */
export function temporalFrameParts(
  { icon, trailingIcon }: ControlEdgeProps,
  { leading, trailing, default: inputs, action }: ControlEdgeSlots & { default?(): VNodeChild; action?(): VNodeChild },
): VNodeChild[] {
  const edge = (side: 'start' | 'end', mark: Component | undefined, content: (() => unknown) | undefined) =>
    mark || content ? h(UIControlEdge, { side, icon: mark }, content && { default: content }) : null
  return [edge('start', icon, leading), inputs?.(), h(UIFieldClear), edge('end', trailingIcon, trailing), action?.()]
}

export function withTemporalPickerAnchor<Part extends Component>(part: Part): Part {
  return defineComponent({
    inheritAttrs: false,
    props: { size: controlSizeProp, variant: fieldVariantProp, icon: controlEdgeIconProp, trailingIcon: controlEdgeIconProp },
    setup(props, { attrs, slots }) {
      return () => h(part, mergeProps(temporalFrameStyle(props), attrs),
        controlFlag(attrs['asChild'] ?? attrs['as-child']) ? slots : () => temporalFrameParts(props, slots))
    },
  }) as unknown as Part
}
