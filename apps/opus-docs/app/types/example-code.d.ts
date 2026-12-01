declare module "*.vue?example-code&raw" {
  const html: string;
  export default html;
  export const readonlySource: string | undefined;
}
declare module "*.vue?example-files&raw" {
  const files: readonly import("../utils/example-source-file").ExampleSourceFile[];
  export default files;
}
declare module "*?example-source&raw" {
  const highlight: import("../utils/playground-code-highlight").PlaygroundCodeHighlight;
  export default highlight;
}
