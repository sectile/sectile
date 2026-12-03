import type { FormSubmitEvent, FormSubmitHandler } from "@sectile/vue/form";
import type { ValueEventContext } from "../../component-events";

export interface FormSubmitContext<Values extends object = Record<string, unknown>>
  extends ValueEventContext<FormSubmitEvent<Values>["values"]> {
  readonly detail: { readonly event: FormSubmitEvent<Values> };
}

export type FormSubmissionListener<Values extends object> =
  (context: FormSubmitContext<Values>) => ReturnType<FormSubmitHandler<Values>>;
