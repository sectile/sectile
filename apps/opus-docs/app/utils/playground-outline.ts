import { defineComponent, h, type PropType } from "vue";

export interface PlaygroundOutlineHeading {
  id: string;
  text: string;
  level: number;
}

export function usePlaygroundOutline() {
  return useState<{ path: string; headings: PlaygroundOutlineHeading[] }>("playground-outline");
}

export const PlaygroundOutlineLinks = defineComponent({
  props: {
    headings: { type: Array as PropType<readonly PlaygroundOutlineHeading[]>, required: true },
    activeId: String,
  },
  emits: { select: (_event: MouseEvent, _id: string) => true },
  setup(props, { emit }) {
    return () => h("ul", { "data-playground-outline-links": "" }, props.headings.map(heading =>
      h("li", { key: heading.id, style: { "--outline-depth": heading.level - 2 } }, [
        h("a", {
          href: `#${heading.id}`,
          "aria-current": props.activeId === heading.id ? "location" : undefined,
          onClick: (event: MouseEvent) => emit("select", event, heading.id),
        }, heading.text),
      ]),
    ));
  },
});
