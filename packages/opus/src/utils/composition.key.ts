export function isCompositionKey(event: Pick<KeyboardEvent, "isComposing" | "key" | "keyCode">) {
  return event.isComposing || event.keyCode === 229 || event.key === "Process";
}
