<script setup lang="ts">
import { onScopeDispose, ref, shallowRef, toValue, watch } from "vue";
import { createComponentEvents, type ComponentEventSource } from "../../component-events";
import { useActionBinding, type ActionBinding } from "./action-binding";
import type { CopyToClipboardStatusTransitionContext } from "./host-events";

const props = withDefaults(defineProps<{
  value: string | (() => string | null | undefined);
  copiedDuration?: number;
  /** Use a host-supplied writer in place of the browser clipboard. */
  writeText?: (text: string) => void | Promise<void>;
}>(), { copiedDuration: 1500 });

type Events = { "change:status": [context: CopyToClipboardStatusTransitionContext] };
defineEmits<Events>();
const events = createComponentEvents<Events>();
defineExpose<ComponentEventSource<Events>>(events.source);

type Status = CopyToClipboardStatusTransitionContext["current"];
const status = ref<Status>("idle");
const error = shallowRef<unknown>();
let revision = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

defineSlots<{
  default(state: { copy(): Promise<boolean>; status: Status; pending: boolean; copied: boolean; error: unknown; action: ActionBinding }): unknown;
}>();

function setStatus(current: Status, reason: CopyToClipboardStatusTransitionContext["reason"], cause?: unknown) {
  const previous = status.value;
  error.value = cause;
  status.value = current;
  if (current !== previous) {
    events.emit("change:status", { previous, current, reason, ...(current === "failed" && { detail: { error: cause } }) });
  }
}

function reset(reason: "expired" | "value-change") {
  revision++;
  clearTimeout(timer);
  setStatus("idle", reason);
}

async function copy() {
  if (status.value === "pending") return false;
  clearTimeout(timer);
  const attempt = ++revision;
  setStatus("pending", "copy");
  try {
    if (attempt !== revision) return false;
    const text = toValue(props.value);
    if (text == null) throw new Error("No text is available to copy.");
    if (props.writeText) {
      await props.writeText(text);
    } else {
      const clipboard = globalThis.navigator?.clipboard;
      if (!clipboard?.writeText) throw new Error("Clipboard writing is unavailable.");
      await clipboard.writeText(text);
    }
    if (attempt !== revision) return false;
    timer = setTimeout(() => reset("expired"), props.copiedDuration);
    setStatus("copied", "copied");
    return true;
  } catch (cause) {
    if (attempt === revision) setStatus("failed", "failed", cause);
    return false;
  }
}

watch(() => props.value, () => reset("value-change"), { flush: "sync" });
onScopeDispose(() => { revision++; clearTimeout(timer); });
const action = useActionBinding({
  pending: () => status.value === "pending",
  canInvoke: () => status.value !== "pending",
  invoke: copy,
});
</script>

<template>
  <slot :copy="copy" :status="status" :pending="status === 'pending'" :copied="status === 'copied'" :error="error" :action="action" />
</template>
