export const posterPalettes = [
  { value: "midnight", label: "미드나이트" },
  { value: "apricot", label: "애프리콧" },
  { value: "pine", label: "파인 그린" },
] as const;

export interface PosterContent {
  title: string;
  subtitle: string;
  palette: typeof posterPalettes[number]["value"];
}

export type PosterElement = "title" | "subtitle";

export const posterElementLabels = { title: "행사 제목", subtitle: "소개 문구" } satisfies Record<PosterElement, string>;
