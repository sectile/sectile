import type { TextField } from "@sectile/vue/text";
import type { TemplateRef } from "vue";

export interface InputExpose {
  control: TemplateRef<InstanceType<typeof TextField>>;
  focus(options?: FocusOptions): void;
}
