/**
 * Moves the focus to what a pointer took. A browser shows the ring of the keyboard for a focus that a script moves while
 * nothing on the page has it, so the script says that a pointer did it.
 */
export const POINTER_FOCUS: Readonly<FocusOptions> = { preventScroll: true, focusVisible: false }
