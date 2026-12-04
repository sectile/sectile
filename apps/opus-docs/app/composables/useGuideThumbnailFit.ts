import { watch, type Ref } from "vue";

export function useGuideThumbnailFit(
  root: Readonly<Ref<HTMLElement | null>>,
  onVisibility?: (thumbnail: HTMLElement, visible: boolean) => void,
) {
  watch(root, (container, _, onCleanup) => {
    if (!container) return;

    type Preview = { thumbnail: HTMLElement; frame: HTMLElement; scene: HTMLElement; framed: boolean };
    const previews = new Map<Element, Preview>();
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

    function setVisibility({ thumbnail, frame, scene }: Preview, visible: boolean) {
      if (visible) {
        resize.observe(frame);
        resize.observe(scene);
      } else {
        resize.unobserve(frame);
        resize.unobserve(scene);
      }
      onVisibility?.(thumbnail, visible);
    }

    const visibility = typeof IntersectionObserver === "undefined" ? undefined : new IntersectionObserver(entries => {
      for (const entry of entries) {
        const preview = previews.get(entry.target);
        if (preview) setVisibility(preview, entry.isIntersecting);
      }
    }, { rootMargin: "600px 0px" });

    for (const scene of container.querySelectorAll<HTMLElement>(".docs-guide-thumbnail__scene")) {
      const frame = scene.parentElement;
      const thumbnail = frame?.parentElement;
      if (!thumbnail || !frame) continue;
      const { framing } = thumbnail.dataset;
      const preview = { thumbnail, frame, scene, framed: framing === "layout" || framing === "showcase" };
      previews.set(thumbnail, preview);
      previews.set(frame, preview);
      previews.set(scene, preview);
      if (visibility) visibility.observe(thumbnail);
      else setVisibility(preview, true);
    }
    onCleanup(() => {
      visibility?.disconnect();
      resize.disconnect();
    });
  }, { flush: "post" });
}
