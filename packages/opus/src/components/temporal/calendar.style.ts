import { attributeVariants, defineRecipe } from '../shared/recipe-variants'

const calendarRecipe = defineRecipe({
  slots: {
    surface: { class: 'opus-calendar-surface' },
    grid: { class: 'opus-calendar-grid' },
    weekday: { class: 'opus-calendar-weekday' },
    footer: { class: 'opus-calendar-footer' },
  },
  variants: {
    interaction: {
      editable: {},
      readonly: { grid: { 'data-readonly': '' } },
      disabled: { grid: { 'data-disabled': '' } },
    },
    layout: {
      date: {},
      inlineTime: { surface: { class: 'opus-calendar-with-time' } },
      pickerTime: { surface: { class: 'opus-temporal-picker__with-time', 'data-time-layout': 'single' } },
      pickerRangeTime: { surface: { class: 'opus-temporal-picker__with-time', 'data-time-layout': 'range' } },
    },
    view: attributeVariants('grid', ['data-view'], ['week', 'month', 'year']),
    // Only a sheet reads this, to give the list the height that is left.
    paging: attributeVariants('surface', ['data-paging'], ['scroll']),
  },
  defaults: { interaction: 'editable', layout: 'date' },
})

type CalendarVariants = Parameters<typeof calendarRecipe>[0]

export function calendarStyles(state: { disabled: boolean; readonly: boolean }, variants: Pick<NonNullable<CalendarVariants>, 'layout' | 'view' | 'paging'> = {}) {
  return calendarRecipe({ ...variants, interaction: state.disabled ? 'disabled' : state.readonly ? 'readonly' : 'editable' })
}

export const calendarPeriodRecipe = defineRecipe({
  slots: { root: { class: 'opus-calendar-period' } },
  variants: {
    navigation: { yearFirst: { root: { 'data-year-first': 'true' } } },
    // The days of a range touch, so a row of days is higher than one with gaps between them.
    days: { joined: { root: { 'data-days': 'joined' } } },
    yearList: { open: { root: { 'data-year-open': 'true' } } },
    view: attributeVariants('root', ['data-view'], ['week']),
  },
})

/** A list of periods that scrolls, by what its rows hold. */
export const calendarListRecipe = defineRecipe({
  slots: { root: { class: 'opus-calendar-list' } },
  variants: { cells: attributeVariants('root', ['data-cells'], ['day', 'month', 'year']) },
})

export const timeColumnRecipe = defineRecipe({
  slots: { root: { class: 'opus-time-picker-column opus-inset-frame' } },
  variants: { part: attributeVariants('root', ['data-time-part'], ['hour', 'minute', 'second', 'millisecond', 'dayPeriod']) },
})

export const calendarTimeRecipe = defineRecipe({
  slots: { root: { class: 'opus-temporal-picker__time' } },
  variants: { endpoint: attributeVariants('root', ['data-endpoint'], ['start', 'end']) },
})
