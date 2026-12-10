import { createDateFieldFormat, formatDateFieldValue, parseDateFieldValue, type DateFieldFormat, type DateFieldGranularity } from "@sectile/temporal/date-field";
import { createTimeFieldFormat, formatTimeFieldValue, parseTimeFieldValue, type TimeFieldFormat, type TimeFieldPrecision } from "@sectile/temporal/time-field";
import { createDateTimeFieldFormat, formatDateTimeFieldValue, parseDateTimeFieldValue, type DateTimeFieldFormat } from "@sectile/temporal/date-time-field";
import { provideFormControlReset } from "@sectile/vue/form-boundary";
import { useTemporalEditingFormatter } from "@sectile/vue/temporal/temporal-provider";
import { computed, defineComponent, h, inject, mergeProps, provide, shallowRef, type Component, type ComputedRef, type InjectionKey, type PropType } from "vue";
import { isCompositionKey } from "../../utils/composition.key";
import { useFieldClear } from "../clear/clearable";
import { controlRecipe, controlSizeProp, type WithControlSize } from "../shared/control.recipes";
import { temporalEditorStyle } from "./temporal.field-recipe";

type TemporalInputKind = "date" | "date-time-date" | "time" | "date-time-time" | "date-time";
type Formatter = ReturnType<typeof useTemporalEditingFormatter>;
type EditingFormat = DateFieldFormat | TimeFieldFormat | DateTimeFieldFormat;
const editingFormatKey: InjectionKey<ComputedRef<EditingFormat | undefined>> = Symbol("UITemporalEditingFormat");
const editingPrecisionKey: InjectionKey<() => TimeFieldPrecision | undefined> = Symbol("UITemporalEditingPrecision");

export function provideTemporalEditingFormat(format: () => EditingFormat | undefined, precision?: () => TimeFieldPrecision | undefined) {
  provide(editingFormatKey, computed(format));
  if (precision) provideTemporalEditingPrecision(precision);
}

export function provideTemporalEditingPrecision(precision: () => TimeFieldPrecision | undefined) {
  provide(editingPrecisionKey, precision);
}

export function useTemporalEditingFormat() {
  return inject(editingFormatKey, undefined);
}

function editingFormats(explicit: EditingFormat | undefined) {
  if (!explicit) return {};
  if ("date" in explicit) return { date: explicit.date, time: explicit.time, dateTime: explicit };
  return "precision" in explicit ? { time: explicit } : { date: explicit };
}

function literalWidth(text: string) {
  return Array.from(text).reduce((width, character) => {
    if (/[\p{Mark}\p{Format}]/u.test(character)) return width;
    if (/[\s.,:/-]/u.test(character)) return width + 0.36;
    if (/[A-Z@%]/.test(character)) return width + 0.8;
    if (/[\x20-\x7e]/.test(character)) return width + 0.65;
    return width + 1;
  }, 0);
}

function dateTextWidth(format?: DateFieldFormat) {
  return `calc(max(8ch, 5.2em) + ${literalWidth(format?.literals.join("") ?? "--")}em)`;
}

function timeTextWidth(precision: TimeFieldPrecision, format: TimeFieldFormat | undefined) {
  const digits = { minute: 4, second: 6, millisecond: 9 }[(format?.precision ?? precision)];
  const separators = format?.literals.join("") ?? { minute: ":", second: "::", millisecond: "::." }[precision];
  const periods = format?.dayPeriods;
  const periodWidth = periods ? literalWidth(periods.join("/")) : 0;
  const digitWidth = `max(${digits}ch, ${1.12 + digits * 0.54}em)`;
  return `calc(${digitWidth} + ${literalWidth(separators) + periodWidth}em)`;
}

function editorTextWidth(kind: TemporalInputKind, precision: TimeFieldPrecision, formatter: Formatter, explicit?: EditingFormat) {
  const formats = editingFormats(explicit);
  if (kind === "date") return dateTextWidth(formats.date ?? formatter.dateFieldFormat());
  if (kind === "time") return timeTextWidth(precision, formats.time ?? formatter.timeFieldFormat(precision));

  const explicitDateTime = formats.dateTime ?? formatter.dateTimeFieldFormat(precision, false);
  const dateTime = explicitDateTime ?? formatter.dateTimeFieldFormat(precision);
  if (kind === "date-time-date") {
    return dateTextWidth(explicitDateTime?.date ?? formatter.dateFieldFormat(false) ?? dateTime?.date);
  }
  if (kind === "date-time-time") {
    return timeTextWidth(precision, explicitDateTime?.time ?? formatter.timeFieldFormat(precision, false) ?? dateTime?.time);
  }
  return `calc(${dateTextWidth(dateTime?.date)} + ${timeTextWidth(precision, dateTime?.time)} + ${literalWidth(dateTime?.separator ?? "T")}em)`;
}

export function withTemporalInputAppearance<T extends Component>(part: T, placeholder?: string): T {
  const metadata = part as T & { __sectileSubmissionPart?: number };
  return defineComponent({
    inheritAttrs: false,
    __sectileSubmissionPart: metadata.__sectileSubmissionPart,
    setup(_, { attrs, slots }) {
      return () => h(part, mergeProps(temporalEditorStyle, { placeholder }, attrs), slots);
    },
  }) as unknown as T;
}

function datePrefix(text: string) {
  const separated = /^(\d{4})(?:[./-]\s*|년\s*|\s+)(\d{1,2})(?:[./-]\s*|월\s*|\s+)(\d{1,2})일?/.exec(text);
  const compact = separated ?? /^(\d{4})(\d{2})(\d{2})/.exec(text);
  if (!compact) return;
  const [, year = "", month = "", day = ""] = compact;
  const result = parseDateFieldValue(`${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`);
  if (!result.ok) return;
  return { date: result.value, tail: text.slice(compact[0].length) };
}

function flexibleTime(text: string) {
  const parts = /^(\d{1,2}):(\d{1,2})(?::(\d{1,2})(?:\.(\d{1,3}))?)?$/.exec(text)
    ?? /^(\d{1,2})(\d{2})$/.exec(text)
    ?? /^(\d{1,2})(\d{2})(\d{2})$/.exec(text);
  if (!parts) return;
  const [, hour = "", minute = "", second = "0", fraction = "0"] = parts;
  const result = parseTimeFieldValue(`${hour.padStart(2, "0")}:${minute.padStart(2, "0")}:${second.padStart(2, "0")}.${fraction.padEnd(3, "0")}`);
  return result.ok ? result.value : undefined;
}

function normalize(text: string, kind: TemporalInputKind, precision: TimeFieldPrecision, formatter: Formatter, explicit: EditingFormat | undefined) {
  const input = text.normalize("NFKC").trim();
  const date = datePrefix(input);
  const formats = editingFormats(explicit);
  if (kind === "date" || kind === "date-time-date") {
    const format = formats.date ?? (kind === "date-time-date"
      ? formatter.dateTimeFieldFormat(precision, false)?.date
        ?? formatter.dateFieldFormat(false) ?? formatter.dateTimeFieldFormat(precision)?.date
      : formatter.dateFieldFormat());
    if (parseDateFieldValue(text, format).ok) return text;
    if (input !== text && parseDateFieldValue(input, format).ok) return input;
    return date && /^[.\s]*$/.test(date.tail) ? formatDateFieldValue(date.date, format) : undefined;
  }

  const onlyTime = kind === "time" || kind === "date-time-time";
  const timeFormat = formats.time ?? (kind === "date-time-time"
    ? formatter.dateTimeFieldFormat(precision)?.time
    : formatter.timeFieldFormat(precision)) ?? createTimeFieldFormat({ precision });
  const timeText = onlyTime ? input : date?.tail.replace(/^(?:T|\.\s*|\s+)/, "");
  const time = timeText && flexibleTime(timeText);
  const fitsPrecision = time &&
    (timeFormat.precision === "millisecond" || time.millisecond === 0) &&
    (timeFormat.precision !== "minute" || time.second === 0);
  if (onlyTime) {
    if (parseTimeFieldValue(text, timeFormat).ok) return text;
    if (input !== text && parseTimeFieldValue(input, timeFormat).ok) return input;
    return fitsPrecision ? formatTimeFieldValue(time, timeFormat) : undefined;
  }

  const dateTimeFormat = formats.dateTime ?? formatter.dateTimeFieldFormat(precision) ?? createDateTimeFieldFormat({
    date: createDateFieldFormat({ order: ["year", "month", "day"] }),
    time: timeFormat,
    separator: "T",
  });
  if (parseDateTimeFieldValue(text, dateTimeFormat).ok) return text;
  if (input !== text && parseDateTimeFieldValue(input, dateTimeFormat).ok) return input;
  return date && fitsPrecision && time ? formatDateTimeFieldValue({ date: date.date, time }, dateTimeFormat) : undefined;
}

export function withTemporalEditingFormat<T extends Component>(part: T): WithControlSize<T> {
  const metadata = part as T & { __sectileFormLabelMode?: "for" | "labelledby" };
  return defineComponent({
    inheritAttrs: false,
    __sectileFormLabelMode: metadata.__sectileFormLabelMode,
    props: { format: Object as PropType<EditingFormat>, size: controlSizeProp },
    setup(props, { attrs, slots }) {
      provideTemporalEditingFormat(() => props.format, () => attrs.precision as TimeFieldPrecision | undefined);
      return () => h(part, { ...attrs, ...(props.size && controlRecipe({ size: props.size }).root), format: props.format }, slots);
    },
  }) as unknown as WithControlSize<T>;
}

export function withTemporalEditing<T extends Component>(
  part: T,
  kind: TemporalInputKind,
  { reconnectFormReset, formatFromParent, fitPrecision = "minute", ...defaults }: {
    precision?: TimeFieldPrecision; reconnectFormReset?: boolean; formatFromParent?: boolean; fitPrecision?: TimeFieldPrecision;
  } = {},
): T {
  const metadata = part as T & { __sectileFormLabelMode?: "labelledby"; __sectileSubmissionPart?: number };
  return defineComponent({
    inheritAttrs: false,
    __sectileFormLabelMode: metadata.__sectileFormLabelMode,
    __sectileSubmissionPart: metadata.__sectileSubmissionPart,
    setup(_, { attrs, slots, expose }) {
      if (reconnectFormReset) {
        const reset = useFieldClear()?.reset;
        if (reset) provideFormControlReset(reset);
      }
      const formatter = useTemporalEditingFormatter();
      const parentFormat = formatFromParent ? inject(editingFormatKey, undefined) : undefined;
      const parentPrecision = formatFromParent ? inject(editingPrecisionKey, undefined) : undefined;
      const fit = computed(() => {
        const hidden = attrs.hidden === "" || attrs.hidden === true || attrs.type === "hidden";
        const asChild = attrs.asChild ?? attrs["as-child"];
        if (attrs.native || hidden || attrs.as || asChild === true || asChild === "") return;
        const precision = (attrs.precision as TimeFieldPrecision | undefined) ?? parentPrecision?.() ?? fitPrecision;
        const format = (attrs.format as EditingFormat | undefined) ?? parentFormat?.value;
        // Keep the width tied to the format while the user edits or clears the value.
        const width = editorTextWidth(kind, precision, formatter, format);
        const hint = typeof attrs.placeholder === "string" ? attrs.placeholder : undefined;
        return {
          class: "ui-temporal-input--fit",
          style: { "--ui-temporal-text-width": hint ? `max(${width}, ${literalWidth(hint)}em)` : width },
        };
      });
      const control = shallowRef<{ element?: HTMLInputElement; $el?: unknown }>();
      const element = () => control.value?.element ?? (control.value?.$el instanceof HTMLInputElement ? control.value.$el : null);
      expose({
        get element() { return element(); },
        focus: (options?: FocusOptions) => element()?.focus(options),
        select: () => element()?.select(),
      });

      function normalizeText(input: HTMLInputElement, text: string) {
        const granularity = attrs.granularity as DateFieldGranularity | undefined;
        if (granularity === "month" || granularity === "year") return;
        const configured = attrs.precision;
        const precision = configured === "minute" || configured === "second" || configured === "millisecond" ? configured
          : input.placeholder.includes("SSS") ? "millisecond"
          : input.placeholder.includes("ss") ? "second" : "minute";
        return normalize(text, kind, precision, formatter, (attrs.format as EditingFormat | undefined) ?? parentFormat?.value);
      }

      function editableInput(event: Event) {
        const input = event.currentTarget;
        if (input instanceof HTMLInputElement && input.type === "text" &&
            !input.disabled && !input.readOnly && input.getAttribute("aria-readonly") !== "true") return input;
      }

      function replaceText(input: HTMLInputElement, text: string) {
        if (input.value === text) return;
        input.value = text;
        input.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertReplacementText" }));
      }

      function normalizeDraft(event: Event) {
        const input = editableInput(event);
        if (!input || composing) return;
        const text = normalizeText(input, input.value);
        if (text !== undefined) replaceText(input, text);
      }

      function normalizePaste(event: ClipboardEvent) {
        const input = editableInput(event);
        if (!input || composing || event.defaultPrevented ||
            input.selectionStart !== 0 || input.selectionEnd !== input.value.length) return;
        const text = normalizeText(input, event.clipboardData?.getData("text/plain") ?? "");
        if (text === undefined) return;
        event.preventDefault();
        replaceText(input, text);
      }

      let composing = false;
      return () => h(part, mergeProps(temporalEditorStyle, defaults, fit.value ?? {}, attrs, {
        ref: control,
        onCompositionstart: () => { composing = true; },
        onCompositionend: () => { composing = false; },
        onKeydownCapture: (event: KeyboardEvent) => {
          if (event.key === "Enter" && !isCompositionKey(event) && !event.defaultPrevented) normalizeDraft(event);
        },
        onBlurCapture: normalizeDraft,
        onPaste: normalizePaste,
      }), slots);
    },
  }) as unknown as T;
}
