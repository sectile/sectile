import { apiMemberDescription } from "../app/data/api-member-notes.ts";
import { catalogBySlug } from "../app/data/catalog.ts";
import { catalogGuides } from "../app/data/catalog-guides.ts";
import { guideApiRows, type DeclaredApiMember, type ReferenceRow } from "../app/data/catalog-reference.ts";
import { publicApiSlug, resolveGuideMembers, type DocumentedApiMember, type PublicApiDetail, type PublicApiItem } from "../app/data/public-api.ts";
import { standaloneApi } from "../app/data/standalone-references.ts";

interface GuideNote {
  guide: string;
  row: ReferenceRow;
  single: boolean;
  priority: number;
}

type Reference = { item: PublicApiItem; detail: PublicApiDetail };

export function documentPublicApi(references: ReadonlyMap<string, Reference>) {
  const issues: string[] = [];
  const notes = new Map<DeclaredApiMember, GuideNote>();
  const overviews = new Map<string, string>();
  const guides = new Set([...Object.keys(catalogGuides), ...Object.keys(standaloneApi)]);

  // Bind usage notes to the declarations once, while the public symbols are available.
  for (const guide of guides) {
    const guideName = catalogBySlug.get(guide)?.title ?? guide.split("-").map(part => part[0]!.toUpperCase() + part.slice(1)).join("");
    for (const row of guideApiRows(guide, { ...catalogGuides[guide]?.api, ...standaloneApi[guide] })) {
      if (row.topic) continue;
      const owner = row.owner ?? guideName;
      const reference = references.get(publicApiSlug(owner));
      const members = resolveGuideMembers(reference?.detail, row);
      if (!members.length) {
        const exportName = row.name.split("(", 1)[0]!;
        const exported = !row.owner && references.get(publicApiSlug(exportName))?.item;
        if (exported && exported.name === exportName) {
          if (guide === exported.guide) overviews.set(exported.slug, row.description);
        } else {
          issues.push(`${guide}: "${row.name}" does not resolve to a public export or member of ${owner}`);
        }
        continue;
      }
      const single = members.length === 1;
      const priority = (single ? 2 : 0) + Number(guide === reference?.item.guide);
      for (const member of members) {
        if ((notes.get(member)?.priority ?? -1) < priority) notes.set(member, { guide, row, single, priority });
      }
    }
  }

  const documented = new Map([...references].map(([key, { item, detail }]) => {
    const names = new Set(detail.members?.map(member => member.name));
    function documentMember(member: DeclaredApiMember): DocumentedApiMember {
      const note = notes.get(member);
      const description = (note?.single ? note.row.description : undefined)
        ?? member.description
        ?? note?.row.description
        ?? apiMemberDescription(item, member.name, names)
        ?? "";
      if (!description.trim()) issues.push(`${item.name}.${member.name} has no description`);
      return {
        ...member,
        description,
        guideNote: note && {
          guide: note.guide,
          name: note.row.name,
          example: note.row.example,
          default: note.single ? note.row.default : undefined,
        },
      };
    }
    const entry: PublicApiDetail<DocumentedApiMember> = {
      ...detail,
      description: overviews.get(key) ?? detail.description,
      members: detail.members?.map(documentMember),
      methods: detail.methods?.map(documentMember),
    };
    return [key, { item, detail: entry }] as const;
  }));
  return { references: documented, issues };
}
