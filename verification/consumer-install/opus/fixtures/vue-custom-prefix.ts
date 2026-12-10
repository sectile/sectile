import { Button } from "@connextable/ui";
import type { GlobalComponents } from "vue";

export const button: GlobalComponents["AppButton"] = Button;

// @ts-expect-error The custom registration replaces the default name in templates.
export type DefaultButton = GlobalComponents["UIButton"];
