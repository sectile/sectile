import type { DateValue } from "@sectile/temporal/date-field";
import { computed, defineComponent, h, inject, provide, type Component, type InjectionKey, type PropType, type Ref } from "vue";
import { useTemporalDisplay } from "./temporal.display";

type DayLabel = (value: DateValue) => string;
const dayLabelKey: InjectionKey<DayLabel> = Symbol("CalendarDayLabel");

function dayLabel(locale: Readonly<Ref<string>>, displayDay: DayLabel): DayLabel {
  const formatter = computed(() => new Intl.DateTimeFormat(locale.value, {
    calendar: "gregory", timeZone: "UTC", year: "numeric", month: "long", day: "numeric", weekday: "long",
  }));
  return value => {
    const { year, month, day } = value;
    const date = new Date(0);
    date.setUTCFullYear(year, month - 1, day);
    const fullDate = formatter.value.format(date);
    const displayed = displayDay(value);
    return fullDate.split(/[^\p{L}\p{N}]+/u).includes(displayed) ? fullDate : `${displayed}, ${fullDate}`;
  };
}

export function provideCalendarDayLabel(locale: Readonly<Ref<string>>) {
  provide(dayLabelKey, dayLabel(locale, useTemporalDisplay().day));
}

export function withCalendarDayLabel<Cell extends Component>(cell: Cell): Cell {
  return defineComponent({
    inheritAttrs: false,
    props: { value: { type: Object as PropType<DateValue>, required: true } },
    setup(props, { attrs, slots }) {
      const display = useTemporalDisplay();
      const label = inject(dayLabelKey, undefined) ?? dayLabel(display.locale, display.day);
      return () => h(cell, {
        ...attrs,
        "aria-label": attrs["aria-label"] ?? label(props.value),
        value: props.value,
      }, slots);
    },
  }) as unknown as Cell;
}
