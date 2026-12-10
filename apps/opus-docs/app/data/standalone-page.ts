import { withExampleLinks } from "./guide-example-labels";
import { standaloneReference } from "./standalone-references";

// Pages load this module on demand, so a prerendered page receives only its own reference in the payload.
export function standalonePageReference(slug: string, guide: string, parts: readonly string[]) {
  const reference = standaloneReference(guide, parts);
  return reference && { parts: withExampleLinks(slug, reference.parts), api: withExampleLinks(slug, reference.api) };
}
