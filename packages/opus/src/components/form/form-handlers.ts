import type { FormSchema } from "@sectile/vue/form";
import { defineComponentHandlers, type CheckKeys, type ComponentHandlers, type ListenerBindings } from "../../component-handlers";
import type { FormSubmissionHandler } from "./form-events";

type FormEvents = ComponentHandlers<"Form">;
type FormValues<Schema> = [Schema] extends [FormSchema<object, infer Output>] ? Output : Record<string, unknown>;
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
/** 스키마를 생략할 수 있는 Form에서는 필드별 제출값을 unknown으로 다룹니다. */
export function defineFormHandlers<const Schema extends FormSchema<object, object> | undefined = undefined, Events extends object = {}>(
  options: { schema?: Schema } & FormHandlerOptions<Record<string, unknown>, Events>,
  ...extra: CheckKeys<Events, FormEvents>
): FormHandlerBinding<Schema | undefined>;
export function defineFormHandlers({ schema, submit, events }: {
  schema?: FormSchema<object, object> | undefined;
  submit: (...args: never[]) => unknown;
  events?: FormEvents;
}): { schema: FormSchema<object, object> | undefined; bindings: object } {
  return { schema, bindings: { ...defineComponentHandlers("Form", events ?? {}), submit } };
}
