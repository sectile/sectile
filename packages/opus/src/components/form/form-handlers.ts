import type { FormSchema } from '@sectile/vue/form'
import { defineComponentHandlers, type CheckKeys, type ComponentHandlers, type ListenerBindings } from '../../component-handlers'
import type { FormSubmissionHandler } from './form.contracts'
import type UIForm from './UIForm.vue'

/** 네이티브 제출과 초기화 알림을 받는 Form의 Vue 이벤트 핸들러입니다. */
type FormEvents = ComponentHandlers<typeof UIForm>

/** 스키마가 제공되면 검증 후 반환하는 출력 타입을 사용합니다. 스키마가 생략될 수 있으면 필드값은 `unknown`입니다. */
type FormValues<Schema> = [Schema] extends [FormSchema<object, infer Output>] ? Output : Record<string, unknown>

/** 검증을 마친 값을 처리하는 `submit`과 Form의 Vue 이벤트를 받는 `events`를 담습니다. */
type FormHandlerOptions<Values extends object, Events extends object> = {
  submit: FormSubmissionHandler<Values>
  events?: FormEvents & Events
}
/** Form의 `:schema`와 `v-bind`에 각각 연결할 검증 스키마와 핸들러입니다. */
type FormHandlerBinding<Schema> = {
  schema: Schema
  bindings: ListenerBindings<FormEvents> & { submit: FormSubmissionHandler<FormValues<Schema>> }
}

/** 검증과 변환에 사용하는 schema 및 Form에 v-bind로 연결할 핸들러를 반환합니다. */
export function defineFormHandlers<const Schema extends FormSchema<object, object> | undefined, Events extends object = {}>(
  options: { schema: Schema } & FormHandlerOptions<FormValues<NoInfer<Schema>>, Events>,
  ...extra: CheckKeys<Events, FormEvents>
): FormHandlerBinding<Schema>
/** 스키마를 생략할 수 있는 Form에서는 필드별 제출값을 unknown으로 다룹니다. */
export function defineFormHandlers<const Schema extends FormSchema<object, object> | undefined = undefined, Events extends object = {}>(
  options: { schema?: Schema } & FormHandlerOptions<Record<string, unknown>, Events>,
  ...extra: CheckKeys<Events, FormEvents>
): FormHandlerBinding<Schema | undefined>
export function defineFormHandlers({ schema, submit, events }: {
  schema?: FormSchema<object, object> | undefined
  submit: (...args: never[]) => unknown
  events?: FormEvents
}): { schema: FormSchema<object, object> | undefined; bindings: object } {
  return { schema, bindings: { ...defineComponentHandlers('Form', events ?? {}), submit } }
}
