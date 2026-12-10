export function readCssDuration(style: Pick<CSSStyleDeclaration, "getPropertyValue">, property: string) {
  const token = style.getPropertyValue(property).trim();
  return Number.parseFloat(token) * (token.endsWith("ms") ? 1 : 1000);
}
