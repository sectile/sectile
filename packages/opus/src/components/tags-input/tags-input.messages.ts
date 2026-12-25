import type { TagsInputChange } from '@sectile/vue/tags-input'

export interface TagsInputMessages {
  /** Placeholder of the tag input without a `placeholder`. */
  readonly placeholder: string
  /** Delete button of one tag without a `removeLabel`. */
  readonly remove: (tag: string) => string
  /** Reorder handle of one tag. */
  readonly move: (tag: string) => string
  /** Name of the reorderable tag list. */
  readonly order: string
  /** Validation message of a required tags input without tags. */
  readonly required: string
  /** Announcement of tags that a person added or removed. `skipped` holds the pasted texts that were not taken. */
  readonly changed: (change: TagsInputChange) => string
}

const tagCount = (count: number) => `${count} ${count === 1 ? 'tag' : 'tags'}`
const tagNames = (tags: readonly string[]) => tags.length === 1 ? tags[0] : tagCount(tags.length)
const tagNamesKo = (tags: readonly string[]) => tags.length === 1 ? tags[0] : `${tags.length}개`

export const tagsInputMessages: TagsInputMessages = {
  placeholder: 'Add tag',
  remove: tag => `Remove ${tag}`,
  move: tag => `Move ${tag}`,
  order: 'Tag order',
  required: 'Add at least one tag.',
  changed: ({ added, removed, skipped }) => [
    added.length > 0 && `Added ${tagNames(added)}.`,
    removed.length > 0 && `Removed ${tagNames(removed)}.`,
    skipped.length > 0 && `Skipped ${tagCount(skipped.length)}.`,
  ].filter(Boolean).join(' '),
}

export const tagsInputMessagesKo: TagsInputMessages = {
  placeholder: '태그 추가',
  remove: tag => `${tag} 삭제`,
  move: tag => `${tag} 이동`,
  order: '태그 순서',
  required: '태그를 하나 이상 추가하세요.',
  changed: ({ added, removed, skipped }) => [
    added.length > 0 && `${tagNamesKo(added)} 추가`,
    removed.length > 0 && `${tagNamesKo(removed)} 삭제`,
    skipped.length > 0 && `${skipped.length}개 제외`,
  ].filter(Boolean).join(', '),
}
