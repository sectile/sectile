interface LightboxItemBase {
  id: string;
  label: string;
  description?: string;
  thumbnail?: string;
  /** Optional download URL for the original file or a server-provided attachment. */
  downloadSrc?: string
}

export interface LightboxImage extends LightboxItemBase {
  kind: "image";
  src: string;
  alt: string;
}

export interface LightboxVideo extends LightboxItemBase {
  kind: "video";
  sources: readonly { src: string; type?: string }[];
  poster?: string;
  tracks?: readonly {
    src: string;
    srclang: string;
    label: string;
    kind?: "captions" | "subtitles" | "descriptions";
    default?: boolean;
  }[];
  muted?: boolean;
  loop?: boolean;
  crossorigin?: "anonymous" | "use-credentials";
}

export type LightboxItem = LightboxImage | LightboxVideo;
