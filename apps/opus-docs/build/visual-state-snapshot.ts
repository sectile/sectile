import { parseHTML } from "linkedom";
import {
  fillCard, findVisualStateSpecimen, markVisualInteraction, measurement, roomyControl,
  visualStyleScopes, visualVariants, type VisualStateSnapshot,
} from "../app/utils/playground-visual-states";

export function snapshotVisualStates(html: string): VisualStateSnapshot | undefined {
  const { document } = parseHTML(html);
  const source = document.querySelector<HTMLElement>("[data-visual-state-source]");
  const specimen = source && findVisualStateSpecimen(source, false);
  if (!specimen) return;

  const { root, target, pointer, keyboardScroll, states } = specimen;
  const isMeasurement = root.matches(measurement);
  const originals = [root, ...root.querySelectorAll("*")];
  const samples = visualVariants.filter(variant => states.includes(variant.key)).map(({ key, label }) => {
    const clone = root.cloneNode(true) as Element;
    const nodes = [clone, ...clone.querySelectorAll("*")];
    const original = key === "hover" || key === "active" ? pointer ?? target : target;
    const marker = original && nodes[originals.indexOf(original)];
    if (marker) markVisualInteraction(marker, clone, key);
    for (const element of nodes) {
      if (element.matches("script, iframe, object, embed, link")) {
        element.remove();
      } else {
        for (const name of element.getAttributeNames()) {
          if (/^on/i.test(name) || name === "autofocus" || name === "autoplay") element.removeAttribute(name);
        }
      }
    }
    clone.setAttribute("data-interaction-specimen", "");
    return { key, label, html: clone.outerHTML };
  });

  return {
    heading: keyboardScroll ? "키보드 스크롤" : isMeasurement ? "표시 스타일" : "인터랙션 스타일",
    keyboardScroll: Boolean(keyboardScroll),
    hasComparison: Boolean(target || isMeasurement),
    roomy: root.matches(roomyControl),
    fill: root.matches(fillCard),
    styleScopes: [...visualStyleScopes(root)],
    samples,
  };
}
