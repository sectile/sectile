import { defineComponent, h, mergeProps } from "vue";
import { useLinkRenderer } from "../shared/link-component";

export const CommandPaletteLink = defineComponent({
  inheritAttrs: false,
  props: { href: String },
  setup(props, { attrs, slots }) {
    const renderLink = useLinkRenderer();
    return () => renderLink(props, attrs,
      bindings => h("a", mergeProps(attrs, bindings), slots.default?.()));
  },
});
