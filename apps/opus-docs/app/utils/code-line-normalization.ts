export function trimTrailingCodeLines(code: string) {
  return code.replace(/[\r\n]\s*$/, "");
}
