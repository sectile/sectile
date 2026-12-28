// Whether the texts of a control have the font, a size, the weights and a color of the theme, in a page that has its own.

/** The weights of the theme, each with a number that nothing else has. */
const WEIGHTS = { regular: '410', medium: '510', semibold: '610' }
const VALUE = 'input, textarea'
/** What a list, a tree or a menu offers. The entries of a menu bar are buttons. */
const ROW = '[role="option"], [role="treeitem"], [role^="menuitem"]:not([role="menubar"] > *)'
/** The color of the page, which no theme has. */
const PAGE = 'rgb(1, 250, 2)'

/** What is wrong with the texts in these elements. A value has the medium weight, and a row the regular one until it is chosen. */
export function foreignText(roots) {
  const theme = document.head.appendChild(document.createElement('style'))
  const weights = Object.entries(WEIGHTS).map(([name, weight]) => `--opus-font-weight-${name}: ${weight} !important`).join('; ')
  theme.textContent = `body { font-family: page !important; font-weight: 300 !important; color: ${PAGE} !important } :root, [data-opus-theme] { ${weights} }`
  // A native control that a form reads shows no text of its own.
  const texts = new Set(roots.flatMap(root => [root, ...root.querySelectorAll('*')]).filter(element => element.checkVisibility() && !element.matches('option')
    && (element.matches('input:not([type="file"], [type="range"], [type="checkbox"], [type="radio"], [type="hidden"]), textarea')
      || [...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.data.trim() !== ''))))
  // A size of the theme stays when the page has another one.
  const sizes = [...texts].map(element => getComputedStyle(element).fontSize)
  theme.textContent += ' body { font-size: 41px !important }'
  const problems = [...texts].flatMap((element, index) => {
    const { fontFamily, fontSize, fontWeight, color } = getComputedStyle(element), text = `${element.localName} ${element.textContent.trim() || element.placeholder}`
    const weight = Object.entries(WEIGHTS).find(([, value]) => value === fontWeight)?.[0]
    return [
      ...fontFamily === 'page' ? [`the font of the page in ${text}`] : [],
      ...fontSize !== sizes[index] ? [`the size of the page in ${text}`] : [],
      ...color === PAGE ?[`the color of the page in ${text}`] : [],
      ...weight === undefined ? [`the weight ${fontWeight} in ${text}`] : [],
      ...element.matches(VALUE) && weight !== undefined && weight !== 'medium' ? [`the ${weight} weight in the value ${text}`] : [],
      ...element.closest(ROW) !== null && weight === 'medium' ? [`the medium weight in the row ${text}`] : [],
    ]
  })
  theme.remove()
  return problems
}
