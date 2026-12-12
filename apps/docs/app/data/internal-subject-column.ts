export type InternalSubjectColumnKind = 'text' | 'number' | 'date' | 'datetime' | 'select' | 'boolean'

/** What a documentation example needs to know about one column of a subject: its label and how its values behave. */
export interface InternalSubjectColumn<Field extends string = string> {
  readonly id: Field
  /** The Korean column header. */
  readonly label: string
  readonly kind: InternalSubjectColumnKind
  /** The fixed choices of a `select` column, in display order. */
  readonly options?: readonly string[]
  /** The capabilities a table over this subject enables for the column. */
  readonly capabilities?: readonly ('sort' | 'filter' | 'group' | 'aggregate' | 'edit')[]
  /** Unit shown after the value, such as `원` or `bpm`. */
  readonly unit?: string
}
