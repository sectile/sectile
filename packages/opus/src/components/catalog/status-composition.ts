import { Pause, Play, RotateCcw } from "@lucide/vue";
import { MeterIndicator, MeterRoot, MeterTrack, MeterValueText, type MeterRootProps, type MeterRootSlotProps } from "@sectile/vue/meter";
import {
  MeterGroupIndicator, MeterGroupItem, MeterGroupItemIndicator, MeterGroupItemLabel, MeterGroupItemValue,
  MeterGroupList, MeterGroupRoot, MeterGroupSegment, MeterGroupTrack, MeterGroupValueText, type MeterGroupRootProps, type MeterGroupRootSlotProps,
} from "@sectile/vue/meter-group";
import { TimerActionTrigger, TimerArea, TimerControl, TimerItem, TimerRoot, TimerSeparator, type TimerRootProps, type TimerSlotProps } from "@sectile/vue/timer";
import { defineComponent, h, mergeProps, onMounted, shallowRef, type Component, type PropType, type PublicProps, type VNodeChild } from "vue";
import {
  createComponentEvents, omitComponentListeners, type ComponentEventListeners,
  type ValueEventContext,
} from "../../component-events";
import { createTransitionReporter, type StateTransitionContext, type TransitionHandler } from "../../component-transitions";

type StatusSlots<State, Name extends string> = Partial<Record<Name, (state: State) => VNodeChild>>;
type TimerSlots = StatusSlots<TimerSlotProps, "display" | "controls" | "footer">;
type TimerProps = TimerRootProps & ComponentEventListeners<TimerEvents> & { transition?: TransitionHandler<TimerTransitions> };

type StatusComponent<Props, Slots> = new () => {
  $props: Omit<Props, "asChild"> & PublicProps;
  $slots: Slots;
};

function withStatusContent<Props, State, Slots>(
  root: Component,
  render: (state: State, attrs: Record<string, unknown>, slots: Slots) => VNodeChild,
): StatusComponent<Props, Slots> {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      return () => h(root, { ...attrs, asChild: false }, {
        default: (state: State) => render(state, attrs, slots as Slots),
      });
    },
  }) as unknown as StatusComponent<Props, Slots>;
}

export const UIMeter = withStatusContent<MeterRootProps, MeterRootSlotProps, StatusSlots<MeterRootSlotProps, "footer">>(MeterRoot, (state, attrs, slots) => {
  const format = (attrs.formatValue ?? attrs["format-value"]) as ((value: string) => string) | undefined;
  return [
    h("div", { class: "ui-meter__heading" }, [attrs.label ? h("span", String(attrs.label)) : null, h(MeterValueText)]),
    h(MeterTrack, null, () => h(MeterIndicator)),
    h("div", { class: "ui-meter__scale", "aria-hidden": "true" }, [
      h("span", format?.(state.min) ?? state.min),
      h("span", format?.(state.max) ?? state.max),
    ]),
    slots.footer?.(state),
  ];
});

export const UIMeterGroup = withStatusContent<MeterGroupRootProps, MeterGroupRootSlotProps, StatusSlots<MeterGroupRootSlotProps, "legend" | "footer">>(MeterGroupRoot, (state, attrs, slots) => [
  h("div", { class: "ui-meter__heading" }, [attrs.label ? h("span", String(attrs.label)) : null, h(MeterGroupValueText)]),
  h(MeterGroupTrack, null, () => state.segments.map(({ id }) =>
    h(MeterGroupSegment, { key: id, id }, () => h(MeterGroupIndicator)))),
  h(MeterGroupList, null, () => slots.legend?.(state) ?? state.segments.map(({ id }) =>
    h(MeterGroupItem, { key: id, id }, () => [h(MeterGroupItemIndicator), h(MeterGroupItemLabel), h(MeterGroupItemValue)]))),
  slots.footer?.(state),
]);

function renderTimer(state: TimerSlotProps, attrs: Record<string, unknown>, slots: TimerSlots) {
  const startMs = Number(attrs.startMs ?? attrs["start-ms"] ?? 0);
  const atStart = state.valueMs === startMs;
  const [action, label, icon] = state.running ? ["pause", "일시 정지", Pause] as const
    : state.completed ? ["restart", "다시 시작", Play] as const
      : atStart ? ["start", "시작", Play] as const : ["resume", "계속", Play] as const;
  return [
    h(TimerArea, null, () => slots.display?.(state) ?? [
      state.parts.hours > 0 && h(TimerItem, { type: "hours" }),
      state.parts.hours > 0 && h(TimerSeparator, null, () => ":"),
      h(TimerItem, { type: "minutes" }),
      h(TimerSeparator, null, () => ":"),
      h(TimerItem, { type: "seconds" }),
    ]),
    h(TimerControl, null, () => slots.controls?.(state) ?? [
      h(TimerActionTrigger, { action }, () => [h(icon, { "aria-hidden": "true" }), label]),
      h(TimerActionTrigger, { action: "reset", disabled: atStart && !state.running && !state.completed }, () => [
        h(RotateCcw, { "aria-hidden": "true" }), "초기화",
      ]),
    ]),
    slots.footer?.(state),
  ];
}

const timerActions = ["start", "pause", "resume", "reset", "restart", "toggle"] as const;
type TimerAction = typeof timerActions[number];

export interface TimerRunningTransitionContext extends StateTransitionContext<boolean, TimerAction | "auto-start" | "complete"> {
  readonly detail: { readonly valueMs: number; readonly completed: boolean };
}

type TimerTransitions = { running: TimerRunningTransitionContext };
interface TimerEvents {
  "tick:time": [context: ValueEventContext<number>];
  "complete:timer": [context: ValueEventContext<number>];
}

export const UITimer = defineComponent({
  inheritAttrs: false,
  props: { transition: Function as PropType<TransitionHandler<TimerTransitions>> },
  emits: ["tick:time", "complete:timer"],
  setup(props, { attrs, slots }) {
    const events = createComponentEvents<TimerEvents>();
    const report = createTransitionReporter<TimerTransitions>(() => props.transition);
    const timer = shallowRef<InstanceType<typeof TimerRoot> | null>(null);
    let running = false;
    let startMs: number | undefined;
    let valueMs = 0;

    function observe(reason: TimerRunningTransitionContext["reason"]) {
      // TimerRoot's DOM owner commits this state before notifying its callers.
      const phase = timer.value?.$el?.getAttribute?.("data-state");
      if (phase !== "running" && phase !== "idle" && phase !== "complete") return;
      if (reason === "reset" || reason === "restart") valueMs = startMs ?? valueMs;
      const current = phase === "running";
      if (current === running) return;
      const previous = running;
      running = current;
      report({ name: "running", previous, current, reason, detail: { valueMs, completed: phase === "complete" } });
    }

    function observeTrigger(event: MouseEvent) {
      const trigger = event.target instanceof Element ? event.target.closest("[data-timer-action]") : null;
      if (!trigger || trigger.closest('[data-scope="timer"][data-part="root"]') !== timer.value?.$el) return;
      const action = timerActions.find(candidate => candidate === trigger.getAttribute("data-timer-action"));
      if (!action) return;
      // Register at the button after the native action, including when its click stops bubbling.
      const finish = () => observe(action);
      trigger.addEventListener("click", finish, { once: true });
      queueMicrotask(() => { trigger.removeEventListener("click", finish); });
    }

    function run(state: TimerSlotProps, action: Exclude<TimerAction, "toggle">) {
      state[action]();
      observe(action);
    }

    onMounted(() => observe("auto-start"));
    return () => h(TimerRoot, mergeProps(omitComponentListeners(attrs, "onTick", "onComplete"), {
      ref: timer,
      asChild: false,
      onClickCapture: observeTrigger,
      onTick(next: number) {
        valueMs = next;
        if (timer.value?.$el?.getAttribute?.("data-state") === "complete") observe("complete");
        events.emit("tick:time", { value: next });
      },
      onComplete(next: number) { events.emit("complete:timer", { value: next }); },
    }), {
      default(state: TimerSlotProps) {
        startMs ??= state.valueMs;
        valueMs = state.valueMs;
        return renderTimer({
          ...state,
          start: () => run(state, "start"),
          pause: () => run(state, "pause"),
          resume: () => run(state, "resume"),
          reset: () => run(state, "reset"),
          restart: () => run(state, "restart"),
        }, attrs, slots);
      },
    });
  },
}) as unknown as StatusComponent<TimerProps, TimerSlots>;
