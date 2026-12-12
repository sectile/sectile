/**
 * Hands text to the browser as a downloaded file. It is a one-shot effect with no connection or state behind it,
 * so it lives with the Opus export menu that needs it rather than in a DOM connection. The object URL is
 * released after a pause because browsers read it after `click` returns, and the pause is at most one timer
 * per download that holds nothing but the Blob.
 */
export function downloadText(text: string, fileName: string, type: string): void {
  // The byte order mark lets spreadsheet applications read the file as UTF-8.
  const url = URL.createObjectURL(new Blob(['﻿', text], { type: `${type};charset=utf-8` }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  anchor.hidden = true
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
