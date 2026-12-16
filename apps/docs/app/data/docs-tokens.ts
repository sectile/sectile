import { styleTokens } from '@sectile/opus'

type TokenInfo = { readonly kind: string, readonly defaultValue: string, readonly darkValue?: string | undefined, readonly theme: boolean, readonly path?: string | undefined, readonly variable: string }

export const tokenInfos = Object.entries(styleTokens as Record<string, TokenInfo>).map(([name, info]) => ({ name, ...info }))
export const tokenInfoByVariable = new Map(tokenInfos.map(info => [info.variable, info]))

/** What each color is for, in the words a theme author looks for. */
export const colorRoles: Readonly<Record<string, string>> = {
  'color-accent': '주요 버튼, 선택, 링크',
  'color-accent-hover': '강조 요소에 올린 포인터',
  'color-accent-active': '강조 요소를 누르는 중',
  'color-accent-soft': '강조 색의 옅은 배경',
  'color-on-accent': '강조 배경 위의 글자',
  'color-focus': '키보드 포커스 링',
  'color-selected': '선택된 항목의 배경',
  'color-selected-hover': '선택된 항목에 올린 포인터',
  'color-selected-active': '선택된 항목을 누르는 중',
  'color-text': '본문',
  'color-text-muted': '보조 설명',
  'color-placeholder': '입력 안내 문구',
  'color-disabled': '비활성 요소',
  'color-surface': '화면 바탕',
  'color-surface-muted': '한 단계 구분되는 영역',
  'color-surface-hover': '표면에 올린 포인터',
  'color-surface-active': '표면을 누르는 중',
  'color-surface-floating': '떠 있는 패널의 반투명 바탕',
  'color-surface-readonly': '읽기 전용 입력',
  'color-border': '기본 테두리',
  'color-border-hover': '포인터를 올린 테두리',
  'color-border-strong': '강조한 테두리',
  'color-divider': '목록과 영역 사이 구분선',
  'color-success': '성공 상태',
  'color-success-hover': '성공 요소에 올린 포인터',
  'color-success-active': '성공 요소를 누르는 중',
  'color-success-soft': '성공 안내의 배경',
  'color-on-success': '성공 배경 위의 글자',
  'color-warning': '주의 상태',
  'color-warning-hover': '주의 요소에 올린 포인터',
  'color-warning-active': '주의 요소를 누르는 중',
  'color-warning-soft': '주의 안내의 배경',
  'color-on-warning': '주의 배경 위의 글자',
  'color-danger': '오류와 위험한 동작',
  'color-danger-hover': '오류 요소에 올린 포인터',
  'color-danger-active': '오류 요소를 누르는 중',
  'color-danger-soft': '오류 안내의 배경',
  'color-on-danger': '오류 배경 위의 글자',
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
    summary: '앱의 성격을 정하는 색입니다. 이 색 하나로 hover, 눌림, 선택, 포커스가 계산됩니다.',
    names: ['color-accent', 'color-accent-hover', 'color-accent-active', 'color-accent-soft', 'color-on-accent', 'color-focus', 'color-selected', 'color-selected-hover', 'color-selected-active'],
  },
  {
    id: 'text',
    label: '텍스트',
    summary: '본문색과 바탕색에서 보조 단계를 섞어 만듭니다.',
    names: ['color-text', 'color-text-muted', 'color-placeholder', 'color-disabled'],
  },
  {
    id: 'surface',
    label: '표면',
    summary: '바탕색 위에 텍스트색을 조금 섞어 영역을 구분합니다.',
    names: ['color-surface', 'color-surface-muted', 'color-surface-hover', 'color-surface-active', 'color-surface-floating', 'color-surface-readonly'],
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
    names: ['color-success', 'color-success-hover', 'color-success-active', 'color-success-soft', 'color-on-success'],
  },
  {
    id: 'warning',
    label: '주의',
    summary: '확인이 필요한 상태입니다.',
    names: ['color-warning', 'color-warning-hover', 'color-warning-active', 'color-warning-soft', 'color-on-warning'],
  },
  {
    id: 'danger',
    label: '오류',
    summary: '실패와 되돌릴 수 없는 동작입니다.',
    names: ['color-danger', 'color-danger-hover', 'color-danger-active', 'color-danger-soft', 'color-on-danger'],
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
  const mixed = /^color-mix\(in srgb, var\(--opus-color-([\w-]+)\) (\d+)%, (?:var\(--opus-color-([\w-]+)\)|transparent)\)$/.exec(value)
  if (mixed) return `${mixed[1]} ${mixed[2]}%${mixed[3] ? ` + ${mixed[3]}` : ''}`
  const alias = /^var\(--opus-color-([\w-]+)\)$/.exec(value)
  return alias ? `${alias[1]}과 같음` : undefined
}
