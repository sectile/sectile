const queries = new WeakMap<Document, MediaQueryList>();

function reducedMotionQuery(document: Document | null | undefined) {
  if (!document) return;
  const existing = queries.get(document);
  if (existing) return existing;
  const query = document.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)");
  if (query) queries.set(document, query);
  return query;
}

export function prefersReducedMotion(document: Document | null | undefined) {
  return reducedMotionQuery(document)?.matches ?? false;
}

export function observeReducedMotion(document: Document, onChange: (reduced: boolean) => void) {
  const query = reducedMotionQuery(document);
  if (typeof query?.addEventListener !== "function") return;
  const notify = () => onChange(query.matches);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}
