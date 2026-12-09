import { catalogExampleLinks } from "./catalog-example-sections";
import type { ExampleLink } from "./catalog-reference";
import { guideExampleLink } from "./guide-example-labels";
import type { DocumentedApiMember, PublicApiDetail } from "./public-api";

function memberExampleLink({ guideNote: note }: DocumentedApiMember): ExampleLink | undefined {
  const example = note?.example ?? (note && catalogExampleLinks(note.guide)[note.name]);
  return note && example ? guideExampleLink(note.guide, example) : undefined;
}

// The API page loads this module on demand because example titles come from every component guide.
export function withMemberExampleLinks(detail: PublicApiDetail<DocumentedApiMember>) {
  const link = (member: DocumentedApiMember) => ({ ...member, exampleLink: memberExampleLink(member) });
  return {
    ...detail,
    members: detail.members?.map(link),
    transitions: detail.transitions?.map(link),
    methods: detail.methods?.map(link),
  };
}
