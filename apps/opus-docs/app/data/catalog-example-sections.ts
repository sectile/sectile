import { catalogGuides, type CatalogExample, type CatalogExampleSection } from "./catalog-guides.ts";

const phases = [
  { phase: "configuration", id: "settings-and-behavior", title: "설정과 동작" },
  { phase: "examples", id: "practical-examples", title: "실전 예제" },
  { phase: "composition", id: "composition-and-extension", title: "조합과 확장" },
] as const;

const defaultSections: readonly CatalogExampleSection[] = [
  { phase: "examples" },
  { section: "appearance" },
  { section: "form", phase: "examples" },
];

export interface ArrangedCatalogSection {
  id: string;
  title: string;
  examples: readonly CatalogExample[];
  indexDescription?: string;
  compactOutline?: boolean;
}

export function arrangeCatalogExamples(
  examples: readonly CatalogExample[],
  sections: readonly CatalogExampleSection[] = defaultSections,
): ArrangedCatalogSection[] {
  const grouped = new Map<string | undefined, CatalogExample[]>();
  for (const section of sections) {
    if (grouped.has(section.section)) throw new Error(`Duplicate example group ${section.section ?? "(default)"}`);
    grouped.set(section.section, []);
  }
  for (const example of examples) {
    const group = grouped.get(example.section);
    if (!group) throw new Error(`Missing example group for ${example.id}`);
    group.push(example);
  }

  const named = sections.flatMap(({ section, heading }) => {
    if (!heading) return [];
    if (!section) throw new Error("A named example section needs an anchor");
    const entries = grouped.get(section)!;
    const { inlineLinks = true, ...title } = heading;
    return entries.length ? [{ id: section, ...title, examples: entries, compactOutline: inlineLinks && entries.length > 1 }] : [];
  });
  const standard = phases.flatMap(phase => {
    const entries = sections
      .filter(section => !section.heading && (section.phase ?? "configuration") === phase.phase)
      .flatMap(section => grouped.get(section.section)!);
    return entries.length ? [{ ...phase, examples: entries }] : [];
  });
  return [...named, ...standard];
}

export function catalogExampleLinks(slug: string) {
  const guide = catalogGuides[slug];
  const examples = arrangeCatalogExamples(guide?.examples ?? [], guide?.sections).flatMap(phase => phase.examples);
  const parts = examples.flatMap(example => (example.parts ?? []).map(part => [part, example.id] as const));
  return { ...guide?.exampleLinks, ...Object.fromEntries(parts.reverse()) };
}
