import { watch, type Ref } from "vue";

export function useGuideThumbnailFit(root: Readonly<Ref<HTMLElement | null>>) {
  watch(root, (container, _, onCleanup) => {
    if (!container) return;

    const previews = new Map<Element, { frame: HTMLElement; scene: HTMLElement; framed: boolean }>();
    const resize = new ResizeObserver(entries => {
      const changed = new Set(entries.map(({ target }) => previews.get(target)));
      const fits = [...changed].flatMap(preview => {
        if (!preview) return [];
        const { frame, scene, framed } = preview;
        const width = framed ? scene.clientWidth : scene.scrollWidth;
        const height = framed ? scene.clientHeight : scene.scrollHeight;
        if (!width || !height || !frame.clientWidth || !frame.clientHeight) return [];
        return [{ scene, scale: Math.min(0.9, frame.clientWidth / width, frame.clientHeight / height) }];
      });
      for (const { scene, scale } of fits) scene.style.setProperty("--scene-scale", String(scale));
    });

    const observeScenes = () => {
      for (const scene of container.querySelectorAll<HTMLElement>(".docs-guide-thumbnail__scene")) {
        const frame = scene.parentElement;
        if (!frame || previews.has(scene)) continue;
        const framing = frame.parentElement?.dataset.framing;
        const preview = { frame, scene, framed: framing === "layout" || framing === "showcase" };
        previews.set(frame, preview);
        previews.set(scene, preview);
        resize.observe(frame);
        resize.observe(scene);
      }
      if (previews.size) markup.disconnect();
    };

    // The server component's HTML can arrive after the wrapper on client navigation.
    const markup = new MutationObserver(observeScenes);
    markup.observe(container, { childList: true, subtree: true });
    observeScenes();
    onCleanup(() => {
      markup.disconnect();
      resize.disconnect();
    });
  }, { flush: "post" });
}
