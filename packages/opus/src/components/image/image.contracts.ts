import type { ImageErrorCode, ImageStatus } from "@sectile/vue/image";
import type { StateTransitionContext } from "../../component-transitions";

export interface ImageLoadStatusTransitionContext extends StateTransitionContext<
  ImageStatus, "source-cleared" | "loading" | "loaded" | "failed"
> {
  readonly detail: { readonly src?: string; readonly error?: ImageErrorCode };
}
