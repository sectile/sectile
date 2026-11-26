type DisclosurePart = Exclude<
  Extract<keyof typeof import("@connextable/ui"), `Disclosure${string}`>,
  "Disclosure"
>;

export const disclosureParts = {
  DisclosureTrigger: "버튼에 크기와 스타일을 지정합니다. 펼침 상태에 따라 화살표 방향이 바뀝니다.",
  DisclosureContent: "lazy-mount는 처음 펼칠 때 본문을 렌더링하고, divided는 본문 위에 구분선을 표시합니다.",
} satisfies Record<DisclosurePart, string>;
