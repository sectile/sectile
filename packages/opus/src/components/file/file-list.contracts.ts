export interface FileListItem {
  /** Stable identity within the list. */
  id: string;
  name: string;
  contentType?: string;
  /** File size in bytes. */
  size?: number;
  /** ISO 8601 date or timestamp. */
  modifiedAt?: string;
  thumbnailUrl?: string;
  /** Resource to open from the thumbnail. Text resources must be readable by browser fetch. */
  previewUrl?: string;
  /** A link to the original file or a server-provided attachment. */
  downloadUrl?: string;
}
