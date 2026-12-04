export const visualVariants = [
  { key: "default", label: "기본" },
  { key: "hover", label: "호버" },
  { key: "active", label: "누르는 중" },
  { key: "focus", label: "키보드 포커스" },
] as const;

export type VisualVariant = typeof visualVariants[number]["key"];

export interface VisualStateSnapshot {
  heading: string;
  keyboardScroll: boolean;
  hasComparison: boolean;
  roomy: boolean;
  fill: boolean;
  styleScopes: string[];
  samples: { key: VisualVariant; label: string; html: string }[];
}

export function visualStateKey(path: string) {
  return `guide-visual-states:${path}`;
}

export function visualStateStylesheet(baseURL: string) {
  return `${baseURL.replace(/\/$/, "")}/_docs-interactions/styles.css`;
}

const menuItem = '[role="menuitem"][data-scope="menu"][data-part="item"]';
// Menu items acquire their roving tabindex when Sectile connects in the browser.
const focusable = `button, input:not([type=hidden]), select, textarea, a[href], [tabindex], [contenteditable=true], ${menuItem}`;
const virtualScrollport = '[data-ui-virtual-scrollport], [data-scope="virtualizer"][data-part="root"]';
const pickerAnchor = ':is([data-part="anchor"]:is([data-scope^="date"], [data-scope$="-picker"]), [data-scope="time-picker"][data-part="root"])';
const calendarContent = ':is([data-scope="calendar"], [data-scope="range-calendar"])[data-part="content"]';
const inlineFileInput = ".ui-file-input[data-inline-file]";
const collection = '[role="listbox"], [role="tree"], [role="grid"], [role="treegrid"]';
const collectionItem = ':is([role="option"], [role="treeitem"], [role="gridcell"]):not([aria-selected="true"], [aria-disabled="true"], [hidden])';
const chartRoot = '[data-scope="chart"][data-part="root"]';
const groupedControl = [
  ".ui-number-control", ".ui-quantity-control", ".ui-input--with-slots",
  ".ui-choice", ".ui-checkbox", ".ui-file-input__picker", ".ui-file-row", ".ui-navigation-rail", "[role=tablist]",
  ".ui-clearable-control--trigger", ".ui-tree-select-field",
  pickerAnchor, calendarContent, '[data-scope="feed"][data-part="item"]',
  "[data-scope][data-part=root]", "[data-ui-tabular-scroll]",
].join(",");

export const measurement = ':is([data-scope="meter"], [data-scope="meter-group"])[data-part="root"]';
export const fillCard = ':is([data-scope="chart"], [data-scope="grid"], [data-scope="tree-grid"], [data-scope="tree-reorder"], [data-scope^="data-"], [data-scope="virtualizer"], [data-scope="window-splitter"])[data-part="root"]';
export const roomyControl = [
  fillCard, calendarContent, inlineFileInput, ".ui-file-row[data-pickable]", ".ui-navigation-rail", ".ui-switch:has(.ui-choice__description)",
  '[data-scope="toggle-group"][data-part="root"]',
  '[data-scope="multi-thumb-slider"][data-part="root"]',
  ':is([data-scope="checkbox-tree"], [data-scope="cascade-list"], [data-scope="stepper"])[data-part="root"]',
  '[data-part="anchor"]:is([data-scope="date-range"], [data-scope^="date-time"], [data-scope*="-range-picker"])',
  '[data-scope$="-range-field"][data-part="root"]',
  ':is([data-scope="transfer"], [data-scope="tree-view"], [data-scope="carousel"], [data-scope="navigation-menu"], [data-scope="tree-reorder"], [data-scope="color-picker"])[data-part="root"]',
].join(",");

export interface VisualStateSpecimen {
  root: Element;
  target?: Element;
  pointer?: Element;
  keyboardScroll?: boolean;
  states: readonly VisualVariant[];
}

export function findVisualStateSpecimen(source: HTMLElement, browser: boolean): VisualStateSpecimen | undefined {
  const first = [...source.children].find(element => !element.hasAttribute("hidden") && (!browser || element.getClientRects().length > 0));
  if (!first) return;
  const progress = source.querySelector('[role="progressbar"]');
  if (progress) return { root: progress, states: ["default"] };
  const meter = source.querySelector(measurement);
  if (meter) return { root: meter, states: ["default"] };

  const targets = Array.from(source.querySelectorAll<HTMLElement | SVGElement>(focusable)).filter(element =>
    !element.closest("[hidden], [inert], [aria-hidden=true], [aria-disabled=true]")
      && !element.matches(":disabled")
      && !element.matches(virtualScrollport)
      && (!browser || element.getBoundingClientRect().width > 1),
  );
  const uploader = source.querySelector(".ui-file-row");
  const canTab = (element: HTMLElement | SVGElement) => browser
    ? element.tabIndex >= 0
    : Number(element.getAttribute("tabindex") ?? "0") >= 0;
  const target = (uploader && targets.find(element => uploader.contains(element)))
    || targets.find(element => canTab(element) && element.matches('[data-part="cell"]') && element.closest(calendarContent))
    || targets.find(element => element.matches('[data-part="trigger"]') && element.closest(pickerAnchor))
    || targets.find(element => element.matches(".ui-navigation-rail button[aria-controls]"))
    || targets.find(element => element.matches('[data-scope="window-splitter"][data-part="handle"]'))
    || targets.find(canTab) || targets[0]
    // Sectile adds the chart's focusability when the live renderer connects.
    || (!browser ? source.querySelector(`${collection}, ${chartRoot}`) : undefined);
  if (target) {
    const frame = target.closest(inlineFileInput) ?? target.closest(groupedControl) ?? target.closest("svg");
    const root = frame && source.contains(frame) ? frame : target;
    if (target.matches(`${chartRoot}, [data-scope="feed"][data-part="item"]`)) {
      return { root, target, states: ["default", "focus"] };
    }
    const pointer = target.matches(collection) ? target.querySelector(collectionItem) ?? target : target;
    return { root, target, pointer, states: ["default", "hover", "active", "focus"] };
  }

  const table = source.querySelector('[data-scope="data-table"][data-part="root"]');
  const row = table?.querySelector('[data-part="row"]');
  if (table && row) return { root: table, target: row, states: ["default", "hover"] };

  const scrollport = source.querySelector(virtualScrollport);
  if (scrollport && (!browser || scrollport.scrollHeight > scrollport.clientHeight || scrollport.scrollWidth > scrollport.clientWidth)) {
    return { root: scrollport, keyboardScroll: true, states: [] };
  }

  return { root: first, states: ["default"] };
}

export function markVisualInteraction(target: Element, root: Element, state: VisualVariant) {
  if (state === "focus") {
    target.classList.add("pg-focus", "pg-focus-visible");
    if (target.matches(menuItem)) target.setAttribute("data-highlighted", "");
  }
  for (let element: Element | null = target; element; element = element.parentElement) {
    if (state === "hover" || state === "active") element.classList.add("pg-hover");
    if (state === "active") element.classList.add("pg-active");
    if (state === "focus") {
      element.classList.add("pg-focus-within");
      element.removeAttribute("data-pointer-focus");
    }
    if (element === root) break;
  }
}

export function visualStyleScopes(root: Element) {
  return new Set([root, ...root.querySelectorAll("*")].flatMap(element => element.getAttributeNames())
    .filter(name => /^data-v-[\da-f]{8}$/.test(name)));
}

export function visualExampleStyles(document: Document, scopes: ReadonlySet<string>) {
  if (!scopes.size) return "";
  const css: string[] = [];
  for (const sheet of document.styleSheets) {
    if (sheet.href && new URL(sheet.href).origin !== location.origin) continue;
    for (const rule of sheet.cssRules) {
      if (rule instanceof CSSStyleRule && rule.selectorText.match(/data-v-[\da-f]{8}/g)?.some(scope => scopes.has(scope))) {
        css.push(rule.cssText);
      }
    }
  }
  return css.join("\n");
}
