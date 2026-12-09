import { parse, type Plugin } from "postcss"
import { interactionStateSelectors } from "./src/styles/interaction.state.ts";
import { styleTokenCss } from "./src/styles/style.metadata.ts";

export function styleTokenPlugin(): Plugin {
  return {
    postcssPlugin: "connextable-style-tokens",
    Rule(rule) {
      rule.selector = rule.selector.replace(/:--ui-[\w-]+/g, selector => {
        if (!Object.hasOwn(interactionStateSelectors, selector)) {
          throw rule.error(`Unknown UI state selector ${selector}`);
        }
        return interactionStateSelectors[selector as keyof typeof interactionStateSelectors];
      });
    },
    AtRule: {
      "connextable-style-tokens"(rule) {
        const generated = parse(styleTokenCss(), { from: rule.source?.input.file })
        rule.replaceWith(...generated.nodes)
      },
    },
  };
}
