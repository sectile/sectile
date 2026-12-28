import { styleTokens } from '@sectile/opus'

type TokenInfo = { readonly kind: string, readonly defaultValue: string, readonly darkValue?: string | undefined, readonly theme: boolean, readonly path?: string | undefined, readonly variable: string }

export const tokenInfos = Object.entries(styleTokens as Record<string, TokenInfo>).map(([name, info]) => ({ name, ...info }))
export const tokenInfoByVariable = new Map(tokenInfos.map(info => [info.variable, info]))

/** The steps that every role color has, in the order that a reader meets them. */
const roleNames = (role: string) => [
  `color-${role}`, `color-${role}-hover`, `color-${role}-active`, `color-on-${role}`,
  `color-${role}-soft`, `color-${role}-soft-hover`, `color-${role}-soft-active`,
  `color-${role}-ink`, `color-${role}-ink-hover`, `color-${role}-line`,
]
const roleUses = (role: string, name: string, use: string) => Object.fromEntries(roleNames(role).map((token, index) => [token, [
  use, `${name} 배경에 올린 포인터`, `${name} 배경을 누르는 중`, `${name} 배경 위의 글자`,
  `${name} 색의 옅은 배경`, '옅은 배경에 올린 포인터', '옅은 배경을 누르는 중',
  `${name} 색으로 쓴 글자`, '글자에 올린 포인터', `${name} 색의 선과 표시`,
][index]!]))

/** What each color is for, in the words a theme author looks for. */
export const colorRoles: Readonly<Record<string, string>> = {
  ...roleUses('accent', '강조', '주요 버튼과 체크한 값의 배경'),
  ...roleUses('success', '성공', '성공을 알리는 배경'),
  ...roleUses('warning', '주의', '확인이 필요함을 알리는 배경'),
  ...roleUses('danger', '오류', '오류와 위험한 동작의 배경'),
  'color-focus': '키보드 포커스 링',
  'color-selected': '선택된 항목의 배경',
  'color-selected-hover': '선택된 항목에 올린 포인터',
  'color-selected-active': '선택된 항목을 누르는 중',
  'color-text': '본문',
  'color-text-muted': '보조 설명',
  'color-placeholder': '입력 안내 문구',
  'color-disabled': '비활성 요소',
  'color-canvas': '가장 아래에 깔리는 페이지 바탕',
  'color-surface': '페이지 위의 본문 구역, 창, 표',
  'color-raised': '구역 위에 올린 카드, 입력, 메뉴',
  'color-raised-hover': '올린 면에 올린 포인터',
  'color-raised-active': '올린 면을 누르는 중',
  'color-surface-muted': '묶은 버튼과 슬라이더의 바탕처럼 주변보다 파인 영역',
  'color-surface-hover': '어느 층에서든 올린 포인터',
  'color-surface-active': '어느 층에서든 누르는 중',
  'color-surface-floating': '떠 있는 패널의 반투명 바탕',
  'color-surface-readonly': '읽기 전용 입력',
  'color-fill': '배지, 태그, 연한 입력란의 채움',
  'color-rail': '진행 막대와 테두리를 두른 슬라이더의 빈 구간',
  'color-rail-off': '꺼진 스위치',
  'color-thumb': '스위치와 슬라이더의 손잡이',
  'color-border': '입력과 버튼의 테두리',
  'color-border-hover': '포인터를 올린 테두리',
  'color-border-strong': '강조한 테두리',
  'color-divider': '카드와 구역의 테두리, 구분선',
  'color-chart-series-1': '차트 계열 1',
  'color-chart-series-2': '차트 계열 2',
  'color-chart-series-3': '차트 계열 3',
  'color-chart-series-4': '차트 계열 4',
  'color-chart-series-5': '차트 계열 5',
  'color-chart-series-6': '차트 계열 6',
  'color-chart-rise': '상승을 나타내는 색',
  'color-meter-secondary': '게이지의 두 번째 구간',
  'color-meter-tertiary': '게이지의 세 번째 구간',
}

export const colorGroups = [
  {
    id: 'accent',
    label: '강조',
    summary: '앱의 성격을 정하는 색입니다. 이 색 하나로 hover, 눌림, 포커스가 계산됩니다.',
    names: [...roleNames('accent'), 'color-focus'],
  },
  {
    id: 'text',
    label: '텍스트',
    summary: '본문색과 바탕색에서 보조 단계를 섞어 만듭니다.',
    names: ['color-text', 'color-text-muted', 'color-placeholder', 'color-disabled'],
  },
  {
    id: 'surface',
    label: '층',
    summary: '페이지, 구역, 올린 면의 세 층입니다. 밝은 화면과 어두운 화면 모두 위로 갈수록 밝아집니다.',
    names: ['color-canvas', 'color-surface', 'color-raised', 'color-raised-hover', 'color-raised-active', 'color-surface-floating', 'color-surface-readonly', 'color-surface-muted'],
  },
  {
    id: 'state',
    label: '상태',
    summary: '텍스트색을 투명하게 깔아 만들기 때문에 어느 층 위에서도 같은 차이로 보입니다.',
    names: ['color-surface-hover', 'color-surface-active', 'color-selected', 'color-selected-hover', 'color-selected-active', 'color-fill', 'color-rail', 'color-rail-off', 'color-thumb'],
  },
  {
    id: 'border',
    label: '테두리',
    summary: '표면 위에서 텍스트색을 섞은 비율로 세기를 나눕니다.',
    names: ['color-border', 'color-border-hover', 'color-border-strong', 'color-divider'],
  },
  {
    id: 'success',
    label: '성공',
    summary: '기준색 하나에서 단계가 계산됩니다. 경고와 오류도 같은 구성입니다.',
    names: roleNames('success'),
  },
  {
    id: 'warning',
    label: '주의',
    summary: '확인이 필요한 상태입니다.',
    names: roleNames('warning'),
  },
  {
    id: 'danger',
    label: '오류',
    summary: '실패와 되돌릴 수 없는 동작입니다.',
    names: roleNames('danger'),
  },
  {
    id: 'data',
    label: '차트와 게이지',
    summary: '이웃한 계열이 색상, 밝기, 색각 차이에서 서로 구분되도록 고른 순서입니다.',
    names: ['color-chart-series-1', 'color-chart-series-2', 'color-chart-series-3', 'color-chart-series-4', 'color-chart-series-5', 'color-chart-series-6', 'color-chart-rise', 'color-meter-secondary', 'color-meter-tertiary'],
  },
] as const

/** Groups of the full reference, in the order a reader looks for them. */
export const referenceGroups = [
  { id: 'color', label: '색상', test: (name: string) => name.startsWith('color-') },
  { id: 'font', label: '글꼴', test: (name: string) => name.startsWith('font-') || name.startsWith('line-height') },
  { id: 'space', label: '간격', test: (name: string) => name.startsWith('space-') || name.startsWith('frame-') },
  { id: 'shape', label: '모서리와 크기', test: (name: string) => name.startsWith('radius-') || name.startsWith('panel-radius') || name.startsWith('control-') },
  { id: 'depth', label: '그림자와 레이어', test: (name: string) => name.startsWith('shadow-') || name.startsWith('layer-') || name.startsWith('focus-') || name.startsWith('floating-') },
  { id: 'motion', label: '모션', test: (name: string) => name.startsWith('motion-') || name.startsWith('ease-') },
] as const

export function referenceGroupOf(name: string) {
  return referenceGroups.find(group => group.test(name))?.id ?? 'other'
}

/** `color-mix(in srgb, var(--opus-color-accent) 86%, var(--opus-color-text))` read as "accent 86% + text". */
export function derivation(value: string) {
  const mixed = /^color-mix\(in srgb, var\(--opus-color-([\w-]+)\) (\d+)%, (?:var\(--opus-color-([\w-]+)\)|(#[\da-f]{6})|transparent)\)$/i.exec(value)
  if (mixed) return `${mixed[1]} ${mixed[2]}%${mixed[3] || mixed[4] ? ` + ${mixed[3] ?? mixed[4]}` : ''}`
  const alias = /^var\(--opus-color-([\w-]+)\)$/.exec(value)
  return alias ? `${alias[1]}과 같음` : undefined
}
