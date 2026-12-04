import type { FormSubmitEvent, FormSubmitHandler } from "@sectile/vue/form";
import type { ValueEventContext } from "../../component-events";

/** 검증된 제출값은 `value`로, 제출 제어 객체는 `detail.event`로 전달합니다. */
export interface FormSubmitContext<Values extends object = Record<string, unknown>>
  extends ValueEventContext<FormSubmitEvent<Values>["values"]> {
  readonly detail: { readonly event: FormSubmitEvent<Values> };
}

/** 검증된 값을 받아 제출을 처리합니다. 성공 결과나 표시할 오류를 반환할 수 있습니다. */
export type FormSubmissionHandler<Values extends object> =
  (context: FormSubmitContext<Values>) => ReturnType<FormSubmitHandler<Values>>;
