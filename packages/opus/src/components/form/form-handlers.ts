import type { FormSchema, FormSchemaOutput } from "@sectile/vue/form";
import { defineComponentHandlers, type CheckKeys, type ComponentHandlers, type ListenerBindings } from "../../component-handlers";
import type { FormSubmissionHandler } from "./form-events";

type FormEvents = ComponentHandlers<"Form">;
type FormValues<Schema> = Schema extends FormSchema<object, object> ? FormSchemaOutput<Schema> : Record<string, unknown>;
type FormHandlerOptions<Values extends object, Events extends object> = {
  submit: FormSubmissionHandler<Values>;
  events?: FormEvents & Events;
};
type FormHandlerBinding<Schema> = {
  schema: Schema;
  bindings: ListenerBindings<FormEvents> & { submit: FormSubmissionHandler<FormValues<Schema>> };
};

/** 검증과 변환에 사용하는 schema 및 Form에 v-bind로 연결할 핸들러를 반환합니다. */
export function defineFormHandlers<const Schema extends FormSchema<object, object> | undefined, Events extends object = {}>(
  options: { schema: Schema } & FormHandlerOptions<FormValues<NoInfer<Schema>>, Events>,
  ...extra: CheckKeys<Events, FormEvents>
): FormHandlerBinding<Schema>;
/** 스키마 없이 Form의 검증된 필드와 Vue 이벤트를 처리합니다. 필드별 값은 unknown입니다. */
export function defineFormHandlers<Events extends object = {}>(
  options: { schema?: undefined } & FormHandlerOptions<Record<string, unknown>, Events>,
  ...extra: CheckKeys<Events, FormEvents>
): FormHandlerBinding<undefined>;
export function defineFormHandlers({ schema, submit, events }: {
  schema?: FormSchema<object, object>;
  submit: (...args: never[]) => unknown;
  events?: FormEvents;
}): { schema: FormSchema<object, object> | undefined; bindings: object } {
  return { schema, bindings: { ...defineComponentHandlers("Form", events ?? {}), submit } };
}
