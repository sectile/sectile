<script setup lang="ts">
import { computed, inject, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, shallowRef, watch, type VNode } from "vue";
import { useDelayedAction } from "../../utils/delayed-action";
import { createResizeTargets } from "../../utils/element-resize";
import { useLabelLanguage } from "../control-labels";
import { actionFeedback, useActionBinding, type ActionSource } from "../headless/action-binding";
import IntervalActionOutline from "./IntervalActionOutline.vue";
import UIButton, { type UIButtonProps } from "./UIButton.vue";

export type IntervalActionTrigger = "manual" | "interval";

interface Countdown {
  readonly id: number;
  readonly duration: number;
  readonly endsAt: number;
}

interface CountdownStatus {
  readonly nextIn: number | null;
  readonly cooldownIn: number;
}

defineOptions({ inheritAttrs: false });
const props = withDefaults(defineProps<UIButtonProps & {
  interval?: number;
  cooldown?: number;
  paused?: boolean;
  countdownOnly?: boolean;
  startAngle?: number;
  progressVariant?: "track" | "line";
  run?: (trigger: IntervalActionTrigger) => void | PromiseLike<unknown>;
}>(), {
  type: "button", prefetch: undefined, noPrefetch: undefined,
  interval: 0, cooldown: 0, startAngle: 0, progressVariant: "track",
});
const emit = defineEmits<{ click: [event: MouseEvent]; error: [error: unknown, trigger: IntervalActionTrigger] }>();
defineSlots<{
  default?(status: CountdownStatus): VNode[];
  leading?(): VNode[];
  trailing?(): VNode[];
  loading?(): VNode[];
}>();

const { schedule, cancel } = useDelayedAction();
const language = useLabelLanguage("en");
const parentFeedback = inject(actionFeedback, undefined);
const active = ref(false);
const running = ref(false);
const awaiting = ref(false);
const now = ref(0);
const automatic = shallowRef<Countdown>();
const cooldown = shallowRef<Countdown>();
let sequence = 0;
let disposed = false;

const buttonProps = computed(() => {
  const { interval: _interval, cooldown: _cooldown, paused: _paused, startAngle: _angle,
    countdownOnly: _countdownOnly, progressVariant: _variant, run: _run, ...button } = props;
  return props.countdownOnly ? { ...button, trailingIcon: undefined } : button;
});
const timedButton = computed(() => props.type === "button" && props.to == null && props.href == null);
const pending = computed(() => awaiting.value || props.loading || Boolean(props.action?.pending.value || parentFeedback?.value));
const blocked = computed(() => !active.value || props.disabled || running.value || pending.value || props.action?.canInvoke.value === false);
const interval = computed(() => milliseconds(props.interval));
const autoEnabled = computed(() => timedButton.value && !blocked.value && !props.paused && Boolean(props.action || props.run));

function milliseconds(seconds: number) {
  const duration = Math.round(seconds * 1000);
  return Number.isSafeInteger(duration) && duration > 0 ? duration : 0;
}

function countdown(duration: number): Countdown | undefined {
  if (duration > 0) return { id: ++sequence, duration, endsAt: performance.now() + duration };
}

function remaining(current: Countdown | undefined) {
  return current ? Math.max(0, current.endsAt - now.value) : 0;
}

const status = computed<CountdownStatus>(() => ({
  nextIn: automatic.value ? Math.ceil(remaining(automatic.value) / 1000) : null,
  cooldownIn: timedButton.value ? Math.ceil(remaining(cooldown.value) / 1000) : 0,
}));
const description = computed(() => {
  if (blocked.value || !timedButton.value) return undefined;
  const { cooldownIn, nextIn } = status.value;
  const korean = language.value === "ko";
  const untilManual = cooldownIn > 0 ? (korean ? `${cooldownIn}초 후 직접 실행 가능.` : `Manual action available in ${cooldownIn}s.`) : "";
  const untilAuto = nextIn !== null ? (korean ? `${nextIn}초 후 자동 실행.` : `Automatic action in ${nextIn}s.`) : "";
  return [untilManual, untilAuto].filter(Boolean).join(" ") || undefined;
});
const ring = computed(() => blocked.value || !timedButton.value ? undefined
  : automatic.value ?? (status.value.cooldownIn > 0 ? cooldown.value : undefined));
const countdownText = computed(() => {
  if (!props.countdownOnly || !ring.value) return "–";
  const seconds = Math.ceil(remaining(ring.value) / 1000);
  if (seconds < 60) return String(seconds);
  if (seconds < 3600) return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  if (seconds < 86400) return `${Math.ceil(seconds / 3600)}h`;
  const days = Math.ceil(seconds / 86400);
  return days <= 999 ? `${days}d` : "999d+";
});
const countdownLabel = computed(() => props.countdownOnly ? (language.value === "ko" ? "실행" : "Run action") : undefined);
const countFrame = shallowRef<HTMLElement>();
const countValue = shallowRef<HTMLElement>();
const countScale = ref(1);
const countResize = createResizeTargets(fitCount);

function fitCount() {
  const contentWidth = countValue.value?.offsetWidth;
  countScale.value = countFrame.value && contentWidth ? Math.min(1, countFrame.value.clientWidth / contentWidth) : 1;
}

watch([countFrame, countValue], targets => {
  countResize.setTargets(targets);
  fitCount();
}, { flush: "post" });

const ringTiming = computed(() => {
  const current = ring.value;
  if (!current) return undefined;
  return {
    "--ui-interval-duration": `${current.duration}ms`,
    "--ui-interval-delay": `${Math.min(0, current.endsAt - current.duration - performance.now())}ms`,
    "--ui-interval-steps": Math.ceil(current.duration / 1000),
  };
});

async function execute(trigger: IntervalActionTrigger, source?: ActionSource) {
  if (blocked.value || (trigger === "interval" ? !autoEnabled.value : status.value.cooldownIn > 0)) return;
  running.value = true;
  try {
    const work = props.action ? props.action.invoke(source) : props.run?.(trigger);
    if (work && typeof work.then === "function") {
      awaiting.value = true;
      await work;
    }
  } catch (error) {
    if (!disposed) emit("error", error, trigger);
  } finally {
    if (!disposed) {
      cooldown.value = countdown(milliseconds(props.cooldown));
      awaiting.value = false;
      running.value = false;
    }
  }
}

const action = useActionBinding({
  pending,
  canInvoke: () => !blocked.value && status.value.cooldownIn === 0,
  invoke: source => execute("manual", source),
});

function tick() {
  cancel();
  if (!active.value) return;
  now.value = performance.now();
  if (automatic.value && remaining(automatic.value) === 0) {
    void execute("interval");
    return;
  }
  // Update labels at whole-second boundaries without using those ticks to measure elapsed time.
  const waits = [remaining(automatic.value), remaining(cooldown.value)]
    .filter(value => value > 0).map(value => value % 1000 || 1000);
  if (waits.length) schedule(tick, Math.ceil(Math.min(...waits)));
}

watch([autoEnabled, interval], ([enabled, duration]) => {
  automatic.value = enabled ? countdown(duration) : undefined;
}, { flush: "sync" });
watch([active, automatic, cooldown], tick);

onMounted(() => { active.value = true; });
onActivated(() => { active.value = true; });
onDeactivated(() => { active.value = false; });
onBeforeUnmount(() => {
  disposed = true;
  active.value = false;
  cancel();
  countResize.disconnect();
});
</script>

<template>
  <UIButton
    v-bind="{ 'aria-label': countdownLabel, 'aria-description': description, ...$attrs, ...buttonProps }"
    class="ui-interval-action-button"
    :action="timedButton ? action : props.action"
    :data-interval-cooling="status.cooldownIn > 0 || undefined"
    @click="emit('click', $event)"
  >
    <template v-if="!countdownOnly && $slots.default" #default><slot v-bind="status" /></template>
    <template v-if="countdownOnly || $slots.leading" #leading>
      <span v-if="countdownOnly" ref="countFrame" class="ui-interval-count" aria-hidden="true">
        <span ref="countValue" :style="{ transform: `scale(${countScale})` }">{{ countdownText }}</span>
      </span>
      <slot v-else name="leading" />
    </template>
    <template v-if="!countdownOnly && $slots.trailing" #trailing><slot name="trailing" /></template>
    <template v-if="$slots.loading" #loading><slot name="loading" /></template>
    <template v-if="ring" #decoration>
      <IntervalActionOutline :cycle="ring.id" :start-angle="startAngle" :track="progressVariant === 'track'" :style="ringTiming" />
    </template>
  </UIButton>
</template>

<style scoped>
.ui-interval-action-button[data-variant="solid"]:not([data-interval-cooling]) {
  --ui-interval-ink: var(--ui-color-on-accent);
}

.ui-interval-count {
  position: absolute;
  inset-block: 0;
  inset-inline: var(--ui-space-xs);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  place-items: center;
  font-size: var(--ui-control-size-font);
  font-variant-numeric: tabular-nums;
  line-height: 1;
  white-space: nowrap;
  direction: ltr;
}

.ui-interval-count > span {
  inline-size: max-content;
}
</style>
