import type { DateValue } from "@sectile/temporal/date-field";
import { computed, defineComponent, h, inject, provide, type Component, type InjectionKey, type PropType, type Ref } from "vue";
import { useTemporalDisplay } from "./temporal-display";

type DayLabel = (value: DateValue) => string;
const dayLabelKey: InjectionKey<DayLabel> = Symbol("CalendarDayLabel");

function dayLabel(locale: Readonly<Ref<string>>): DayLabel {
  const formatter = computed(() => new Intl.DateTimeFormat(locale.value, {
    calendar: "gregory", timeZone: "UTC", year: "numeric", month: "long", day: "numeric", weekday: "long",
  }));
  return ({ year, month, day }) => {
    const date = new Date(0);
    date.setUTCFullYear(year, month - 1, day);
    return formatter.value.format(date);
  };
}

export function provideCalendarDayLabel(locale: Readonly<Ref<string>>) {
  provide(dayLabelKey, dayLabel(locale));
}

export function withCalendarDayLabel<Cell extends Component>(cell: Cell): Cell {
  return defineComponent({
    inheritAttrs: false,
    props: { value: { type: Object as PropType<DateValue>, required: true } },
    setup(props, { attrs, slots }) {
      const label = inject(dayLabelKey, undefined) ?? dayLabel(useTemporalDisplay().locale);
      return () => h(cell, {
        ...attrs,
        "aria-label": attrs["aria-label"] ?? label(props.value),
        value: props.value,
      }, slots);
    },
  }) as unknown as Cell;
}
