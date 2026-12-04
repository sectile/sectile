import { apiMemberDescription } from "../app/data/api-member-notes.ts";
import { catalogBySlug } from "../app/data/catalog.ts";
import { catalogGuides } from "../app/data/catalog-guides.ts";
import { guideApiRows, type DeclaredApiMember, type ReferenceRow } from "../app/data/catalog-reference.ts";
import { publicApiSlug, resolveGuideMembers, type DocumentedApiMember, type PublicApiDetail, type PublicApiItem } from "../app/data/public-api.ts";
import { standaloneApi } from "../app/data/standalone-references.ts";

interface GuideNote {
  guide: string;
  row: ReferenceRow;
  single: boolean;
  priority: number;
}

type Reference = { item: PublicApiItem; detail: PublicApiDetail };

const apiDescriptions: Readonly<Partial<Record<string, string>>> = {
  ComponentHandlers: "Vue 컴포넌트 또는 등록된 컴포넌트 이름에서 이벤트 핸들러 타입을 가져옵니다.",
  FormSubmitEvent: "검증된 값과 브라우저 제출 이벤트를 전달하고, 제출을 제어할 수 있는 메서드를 제공합니다.",
  MediaGestureInput: "드래그나 핀치에서 포인터의 이전 위치와 현재 위치를 뷰포트 좌표로 전달합니다.",
  TreeGridGroup: "TreeGrid의 펼침 상태에 맞춰 하위 행 그룹을 표시합니다.",
  TreeGridHeader: "트리 그리드에 열 제목 행을 배치합니다. 전체 행 수와 데이터 행 번호는 TreeGrid에서 관리합니다.",
  createInitialTabularView: "이미 준비한 행과 열로 테이블 컨트롤러의 첫 요청에 대한 응답을 만듭니다.",
  createTooltipGroup: "여러 도움말이 열기 지연과 활성 상태를 공유하는 그룹을 만듭니다.",
  createUniformExtentIndex: "항목의 공통 크기 또는 추정 크기로 위치 인덱스를 만듭니다. 크기가 다른 항목만 따로 기록합니다.",
  providePreferences: "앱 전체 또는 하위 범위에 환경설정과 저장 방식을 제공합니다.",
  svgToDataUrl: "SVG 마크업을 이미지의 src에 사용할 수 있는 데이터 URL로 변환합니다.",
  useFullscreen: "지정한 요소의 브라우저 전체 화면 상태를 읽고 진입과 종료를 요청합니다.",
  useMediaGesture: "드래그와 핀치에서 포인터의 이전 위치와 현재 위치를 받습니다. 콘텐츠의 위치와 배율은 호출부에서 계산합니다.",
  usePreference: "가장 가까운 환경설정 범위에서 값을 읽고 변경합니다.",
  useSharedOverlay: "여러 트리거에서 한 패널을 공유합니다. 닫히는 동안 마지막 값과 기준 요소를 유지합니다.",
  useShortcuts: "`Mod+K`는 <kbd>Ctrl+K</kbd> 또는 <kbd>⌘+K</kbd>에 반응합니다. `Primary+Code:KeyZ`는 플랫폼 기본 보조키와 물리 키 위치를 사용합니다. 안쪽 `target`이 우선합니다. 모달 뒤의 단축키 묶음은 `enabled: () => !dialog.value?.open`으로 일시 중지할 수 있습니다. Vue 스코프가 끝나거나 반환 함수를 호출하면 등록을 해제합니다.",
};

export function documentPublicApi(references: ReadonlyMap<string, Reference>) {
  const issues: string[] = [];
  const notes = new Map<DeclaredApiMember, GuideNote>();
  const overviews = new Map<string, string>();
  const guides = new Set([...Object.keys(catalogGuides), ...Object.keys(standaloneApi)]);

  // Bind usage notes to the declarations once, while the public symbols are available.
  for (const guide of guides) {
    const guideName = catalogBySlug.get(guide)?.title ?? guide.split("-").map(part => part[0]!.toUpperCase() + part.slice(1)).join("");
    for (const row of guideApiRows(guide, { ...catalogGuides[guide]?.api, ...standaloneApi[guide] })) {
      if (row.topic) continue;
      const owner = row.owner ?? guideName;
      const reference = references.get(publicApiSlug(owner));
      const members = resolveGuideMembers(reference?.detail, row);
      if (!members.length) {
        const exportName = row.name.split("(", 1)[0]!;
        const exported = !row.owner && references.get(publicApiSlug(exportName))?.item;
        if (exported && exported.name === exportName) {
          if (guide === exported.guide) overviews.set(exported.slug, row.description);
        } else {
          issues.push(`${guide}: "${row.name}" does not resolve to a public export or member of ${owner}`);
        }
        continue;
      }
      const single = members.length === 1;
      const priority = (single ? 2 : 0) + Number(guide === reference?.item.guide);
      for (const member of members) {
        if ((notes.get(member)?.priority ?? -1) < priority) notes.set(member, { guide, row, single, priority });
      }
    }
  }

  const documented = new Map([...references].map(([key, { item, detail }]) => {
    const names = new Set(detail.members?.map(member => member.name));
    function documentMember(member: DeclaredApiMember): DocumentedApiMember {
      const note = notes.get(member);
      const description = (note?.single ? note.row.description : undefined)
        ?? member.description
        ?? note?.row.description
        ?? apiMemberDescription(item, member.name, names)
        ?? "";
      if (!description.trim()) issues.push(`${item.name}.${member.name} has no description`);
      return {
        ...member,
        description,
        guideNote: note && {
          guide: note.guide,
          name: note.row.name,
          example: note.row.example,
          default: note.single ? note.row.default : undefined,
        },
      };
    }
    const entry: PublicApiDetail<DocumentedApiMember> = {
      ...detail,
      description: apiDescriptions[item.name] ?? overviews.get(key) ?? detail.description,
      members: detail.members?.map(documentMember),
      transitions: detail.transitions?.map(member => ({ ...member, description: member.description ?? "" })),
      methods: detail.methods?.map(documentMember),
    };
    return [key, { item, detail: entry }] as const;
  }));
  return { references: documented, issues };
}
