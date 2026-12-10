function removeListener(bindings: Record<string, unknown>, key: string) {
  delete bindings[key]
  delete bindings[`${key}Once`]
}

export function omitComponentListeners(attrs: Record<string, unknown>, ...keys: `on${string}`[]) {
  const bindings = { ...attrs }
  for (const key of keys) removeListener(bindings, key)
  return bindings
}
