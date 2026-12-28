/** The keys that move an item to another place, as `aria-keyshortcuts` names them, by the ways its place can change. */
export const REORDER_SHORTCUTS = {
  /** Along one list. */
  row: 'Alt+ArrowUp Alt+ArrowDown Alt+Home Alt+End',
  /** A column among the columns. */
  column: 'Alt+ArrowLeft Alt+ArrowRight Alt+Home Alt+End',
  /** A card in its column and to another one. */
  card: 'Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight Alt+Home Alt+End',
} as const
