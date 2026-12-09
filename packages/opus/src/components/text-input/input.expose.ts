import type { TextField } from "@sectile/vue/text";
import type { TemplateRef } from "vue";

export interface InputExpose {
  control: TemplateRef<InstanceType<typeof TextField>>;
  readonly element: HTMLInputElement | HTMLTextAreaElement | undefined;
  focus(options?: FocusOptions): void;
}
