type DisclosurePart = Exclude<
  Extract<keyof typeof import("@connextable/ui"), `Disclosure${string}`>,
  "Disclosure"
>;

export const disclosureParts = {
  DisclosureTrigger: "버튼에 크기와 스타일을 지정합니다. 펼침 상태에 따라 화살표 방향이 바뀝니다.",
  DisclosureContent: "`lazy-mount`는 처음 펼칠 때 본문을 렌더링합니다. `unmount-on-exit`을 켜면 접힘 전환 뒤 본문을 제거합니다.",
} satisfies Record<DisclosurePart, string>;
