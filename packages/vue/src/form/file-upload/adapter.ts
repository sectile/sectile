import type { FileUploadAdapter } from '@sectile/dom/form/file-upload'
import type { FileMetadata } from '@sectile/form/files'

/** An owner that writes its adapter in a template gives another function at every render, and means the same one. */
export function sameAdapter(left: unknown, right: unknown): boolean {
  return left === right || (typeof left === 'function' && typeof right === 'function')
}

/** The adapter a connection keeps: it asks the owner for the present one when a file starts. */
export function currentAdapter<T extends FileMetadata, Receipt>(
  first: FileUploadAdapter<T, Receipt>, read: () => FileUploadAdapter<T, Receipt> | undefined,
): FileUploadAdapter<T, Receipt> {
  // Anything else is left for the connection to refuse.
  return typeof first === 'function' ? request => (read() ?? first)(request) : first
}
