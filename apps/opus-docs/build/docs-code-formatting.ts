import { format, type Options } from "prettier";

export function formatDocsCode(source: string, options: Options) {
  return format(source, { ...options, semi: false });
}
