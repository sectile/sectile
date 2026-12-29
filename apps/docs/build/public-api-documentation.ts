import { apiDescriptions, apiSignatureNotes } from '../app/data/api-descriptions.ts'
import { apiComponentNote } from '../app/data/api-component-notes.ts'
import { apiSharedNote } from '../app/data/api-member-notes.ts'
import { catalogBySlug } from '../app/data/catalog.ts'
import { catalogGuides } from '../app/data/catalog-guides.ts'
import { guideApiRows, type ApiNote, type DeclaredApiMember, type ReferenceRow } from '../app/data/catalog-reference.ts'
import { publicApiSlug, resolveGuideMember, type DocumentedApiMember, type PublicApiDetail, type PublicApiItem } from '../app/data/public-api.ts'
import { standaloneApi } from '../app/data/standalone-references.ts'

interface GuideNote {
  guide: string
  row: ReferenceRow
  priority: number
}

type Reference = { item: PublicApiItem; detail: PublicApiDetail }

// A default has a place of its own beside the name, so a sentence that states one is a second copy of it.
const statesDefault = /(?<!테마 )기본값/

// Most comments of the source are English. They tell what is missing and never reach a page.
function koreanComment(comment?: string) {
  return comment && /[가-힣]/.test(comment) ? comment : undefined
}

function asNote(note?: string | ApiNote): ApiNote | undefined {
  return typeof note === 'string' ? { description: note } : note
}

export function documentPublicApi(references: ReadonlyMap<string, Reference>) {
  const issues: string[] = []
  const notes = new Map<DeclaredApiMember, GuideNote>()
  const overviews = new Map<string, string>()
  const guides = new Set([...Object.keys(catalogGuides), ...Object.keys(standaloneApi)])

  function missing(name: string, comment?: string) {
    issues.push(`${name} has no Korean description${comment ? ` for "${comment.replace(/\s+/g, ' ')}"` : ''}`)
  }

  function checkSentence(name: string, description: string) {
    if (statesDefault.test(description)) issues.push(`${name} states a default in its description: "${description}"`)
  }

  // Bind usage notes to the declarations once, while the public symbols are available.
  for (const guide of guides) {
    const guideName = catalogBySlug.get(guide)?.title ?? guide.split('-').map(part => part[0]!.toUpperCase() + part.slice(1)).join('')
    for (const row of guideApiRows(guide, { ...catalogGuides[guide]?.api, ...standaloneApi[guide] })) {
      if (row.topic) {
        checkSentence(`${guide}: "${row.name}"`, row.description)
        continue
      }
      const owner = row.owner ?? guideName
      const reference = references.get(publicApiSlug(owner))
      const member = resolveGuideMember(reference?.detail, row)
      if (!member) {
        const exportName = row.name.split('(', 1)[0]!
        const exported = !row.owner && references.get(publicApiSlug(exportName))?.item
        if (exported && exported.name === exportName) {
          if (guide === exported.guide) overviews.set(exported.slug, row.description)
        } else {
          issues.push(`${guide}: "${row.name}" does not resolve to a public export or member of ${owner}`)
        }
        continue
      }
      if (row.default !== undefined && member.default !== undefined && row.default !== member.default) {
        issues.push(`${guide}: "${row.name}" gives the default as ${row.default}, and the component declares ${member.default}`)
      }
      const priority = Number(guide === reference?.item.guide)
      if ((notes.get(member)?.priority ?? -1) < priority) notes.set(member, { guide, row, priority })
    }
  }

  const documented = new Map([...references].map(([key, { item, detail }]) => {
    const names = new Set(detail.members?.map(member => member.name))
    function documentMember(declared: DeclaredApiMember): DocumentedApiMember {
      const { inheritedDefault, ...member } = declared
      const guideNote = notes.get(declared)
      const comment = koreanComment(member.description)
      // What a note says of this component wins over the component behind it, and that one over what a note says of many.
      const own = guideNote?.row ?? asNote(comment ?? apiComponentNote(item.name, item.guide ?? item.slug, member.name))
      const note = own ?? asNote(apiSharedNote(item, member.name, names))
      const name = `${item.name}.${member.name}`
      const description = note?.description ?? ''
      if (!note) missing(name, member.description)
      checkSentence(name, description)
      return {
        ...member,
        description,
        default: member.default ?? own?.default ?? inheritedDefault ?? note?.default,
        guideNote: guideNote && {
          guide: guideNote.guide,
          name: guideNote.row.name,
          example: guideNote.row.example,
        },
      }
    }
    const description = apiDescriptions[item.name] ?? overviews.get(key) ?? koreanComment(detail.description)
    if (detail.description && !description) missing(item.name, detail.description)
    const { signature } = detail
    const signatureNotes = apiSignatureNotes[item.name] ?? signature?.notes?.flatMap(comment => {
      const note = koreanComment(comment)
      if (!note) missing(`A signature of ${item.name}`, comment)
      return note ?? []
    })
    const entry: PublicApiDetail<DocumentedApiMember> = {
      ...detail,
      description,
      signature: signature && { ...signature, notes: signatureNotes },
      members: detail.members?.map(documentMember),
      methods: detail.methods?.map(documentMember),
    }
    return [key, { item, detail: entry }] as const
  }))
  return { references: documented, issues }
}
