export const docsAppearanceOptions = {
  dashboard: [{ value: "inset", label: "인셋" }, { value: "flush", label: "전체 너비" }],
  sidebar: [{ value: "regular", label: "기본" }, { value: "narrow", label: "좁게" }],
  theme: [{ value: "light", label: "밝게" }, { value: "dark", label: "어둡게" }],
  accent: [{ value: "default", label: "기본" }, { value: "blue", label: "파랑" }, { value: "violet", label: "보라" }],
  corners: [{ value: "default", label: "기본" }, { value: "square", label: "각지게" }, { value: "rounded", label: "둥글게" }],
  density: [{ value: "default", label: "기본" }, { value: "compact", label: "조밀하게" }, { value: "roomy", label: "여유 있게" }],
} as const;

export type DocsAppearance = {
  [Key in keyof typeof docsAppearanceOptions]: (typeof docsAppearanceOptions)[Key][number]["value"];
};

export const defaultDocsAppearance: Readonly<DocsAppearance> = {
  dashboard: "inset",
  sidebar: "regular",
  theme: "light",
  accent: "default",
  corners: "default",
  density: "default",
};
