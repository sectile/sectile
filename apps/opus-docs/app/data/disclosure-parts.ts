type DisclosurePart = Exclude<
  Extract<keyof typeof import("@connextable/ui"), `Disclosure${string}`>,
  "Disclosure"
>;

export const disclosureParts = {
  DisclosureTrigger: "버튼에 크기와 스타일을 지정합니다. 펼침 상태에 따라 화살표 방향이 바뀝니다.",
  DisclosureContent: "처음 펼칠 때 `lazy-mount`로 본문을 렌더링합니다. 다시 접어도 렌더링 상태가 유지됩니다.",
} satisfies Record<DisclosurePart, string>;
