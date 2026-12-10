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
  /** Announcement after a paste splits into tags; `skipped` counts the tags the input rejected. */
  readonly pasted: (added: number, skipped: number) => string
}

const tagCount = (count: number) => `${count} ${count === 1 ? 'tag' : 'tags'}`

export const tagsInputMessages: TagsInputMessages = {
  placeholder: 'Add tag',
  remove: tag => `Remove ${tag}`,
  move: tag => `Move ${tag}`,
  order: 'Tag order',
  required: 'Add at least one tag.',
  pasted: (added, skipped) => skipped ? `Added ${tagCount(added)} and skipped ${skipped}.` : `Added ${tagCount(added)}.`,
}

export const tagsInputMessagesKo: TagsInputMessages = {
  placeholder: '태그 추가',
  remove: tag => `${tag} 삭제`,
  move: tag => `${tag} 이동`,
  order: '태그 순서',
  required: '태그를 하나 이상 추가하세요.',
  pasted: (added, skipped) => skipped ? `${added}개를 추가하고 ${skipped}개를 제외했습니다.` : `${added}개 추가`,
}
