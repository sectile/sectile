import type { StateTransitionContext } from "../../component-transitions";

export interface CopyToClipboardStatusTransitionContext extends StateTransitionContext<
  "idle" | "pending" | "copied" | "failed", "copy" | "copied" | "failed" | "expired" | "value-change"
> {
  readonly detail?: { readonly error: unknown };
}

export interface FullscreenActiveTransitionContext extends StateTransitionContext<boolean, "browser"> {}
