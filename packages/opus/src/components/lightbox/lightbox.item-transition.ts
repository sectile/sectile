import { nextTick, onBeforeUnmount } from "vue";
import { observeReducedMotion, prefersReducedMotion } from "../../utils/reduced.motion";

type LightboxTransition = "open" | "close" | "next" | "previous";
type LightboxSnapshots = Partial<Record<"media" | "panel" | "overlay", HTMLElement | null>>;
type TransitionScope = HTMLElement & {
  startViewTransition?: (update: () => Promise<void>) => ViewTransition;
};
type TransitionRun = {
  direction: LightboxTransition;
  transition: ViewTransition;
  commit: () => void;
  cleanup: () => void;
};

// Finish the previous lightbox transition before switching between scopes.
const activeLightboxes = new WeakMap<Document, () => void>();

function nameSnapshots(elements: LightboxSnapshots) {
  const restore: (() => void)[] = [];
  for (const [part, element] of Object.entries(elements)) {
    if (!element) continue;
    const previousName = element.style.viewTransitionName;
    element.style.viewTransitionName = `ui-lightbox-${part}`;
    restore.push(() => { element.style.viewTransitionName = previousName; });
  }
  return () => restore.forEach(restoreName => restoreName());
}

export function useLightboxTransition(enabled: () => boolean) {
  let active: TransitionRun | undefined;

  function canStart(owner: Document, scope?: TransitionScope) {
    return enabled() && typeof (scope ?? owner).startViewTransition === "function" && !owner.fullscreenElement
      && !prefersReducedMotion(owner);
  }

  function stop(commitPending = true) {
    const run = active;
    if (!run) return;
    active = undefined;
    run.transition.skipTransition();
    run.cleanup();
    if (commitPending) run.commit();
  }

  function start(
    direction: LightboxTransition,
    update: () => void,
    before: LightboxSnapshots,
    after: () => LightboxSnapshots | Promise<LightboxSnapshots>,
    scope?: TransitionScope,
  ) {
    const owner = before.media?.ownerDocument ?? before.panel?.ownerDocument ?? document;
    const host = scope ?? owner;
    if (typeof host.startViewTransition !== "function" || !canStart(owner, scope)) {
      update();
      return;
    }

    activeLightboxes.get(owner)?.();

    let committed = false;
    let restore: (() => void) | undefined = nameSnapshots(before);
    const root = scope ?? owner.documentElement;
    const cancel = () => stop();
    root.dataset.uiLightboxTransition = direction;
    const commit = () => {
      if (committed) return;
      committed = true;
      update();
    };
    const transition = host.startViewTransition(async () => {
      if (active?.transition !== transition) return;
      restore?.();
      restore = undefined;
      commit();
      await nextTick();
      if (active?.transition !== transition) return;
      const snapshots = await after();
      if (active?.transition === transition) restore = nameSnapshots(snapshots);
    });
    const stopObservingMotion = observeReducedMotion(owner, reduced => {
      if (reduced && active?.transition === transition) stop();
    });
    const cleanup = () => {
      stopObservingMotion?.();
      restore?.();
      delete root.dataset.uiLightboxTransition;
      activeLightboxes.delete(owner);
    };
    const run: TransitionRun = { direction, transition, commit, cleanup };
    active = run;
    activeLightboxes.set(owner, cancel);
    const finish = () => {
      if (active !== run) return;
      active = undefined;
      cleanup();
    };
    void transition.ready.catch(() => undefined);
    void transition.finished.then(finish, finish);
  }

  onBeforeUnmount(() => stop(false));
  return { start, stop, canStart, isRunning: () => Boolean(active), isClosing: () => active?.direction === "close" };
}
