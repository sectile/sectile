export const colorSchemeStorageKey = 'opus-color-scheme'
export const colorSchemeAttribute = 'data-opus-color-scheme'

/**
 * Applies the saved color scheme to the document before the first paint. A page without a saved choice
 * keeps the default, which follows the operating system.
 */
export const colorSchemeScript = `(function(){try{var v=localStorage.getItem('${colorSchemeStorageKey}');`
  + `if(v==='light'||v==='dark'||v==='system')document.documentElement.setAttribute('${colorSchemeAttribute}',v)}catch(e){}})()`
