export function catalogExampleSourcePath(preview: string, sourceFile?: string) {
  return sourceFile ? `sources/${sourceFile}.vue` : preview;
}
