import type { ThemeColorChange, ThemeContrast, ThemeStatusRole } from '@sectile/opus'

export type InternalPalette = 'light' | 'dark'

export const mainColorPresets = [
  { value: '#f5c518', label: '노랑' },
  { value: '#f97316', label: '주황' },
  { value: '#e11d48', label: '빨강' },
  { value: '#16a34a', label: '초록' },
  { value: '#3182f6', label: '파랑' },
  { value: '#7c3aed', label: '보라' },
  { value: '#111827', label: '먹색' },
] as const

export const changeReasons: Readonly<Record<ThemeColorChange, Readonly<Record<InternalPalette, string>>>> = {
  limit: { light: '본문보다 어두워서 본문 밝기에 맞췄습니다.', dark: '본문보다 밝아서 본문 밝기에 맞췄습니다.' },
  neutral: { light: '무채색이라 배경에 묻혀서 본문과 같은 색을 씁니다.', dark: '무채색이라 배경에 묻혀서 본문과 같은 색을 씁니다.' },
  surface: { light: '밝은 배경과 구분되도록 어둡게 했습니다.', dark: '어두운 배경에서 보이도록 밝게 했습니다.' },
  label: { light: '버튼의 밝은 글자가 읽히도록 조금 어둡게 했습니다.', dark: '버튼의 밝은 글자가 읽히도록 조금 어둡게 했습니다.' },
}

export const statusNames: Readonly<Record<ThemeStatusRole, string>> = { success: '성공', warning: '주의', danger: '오류' }

type Pair = Pick<ThemeContrast, 'foreground' | 'background'>

/** What a reader sees, with the color pairs of the theme that belong to it. */
export const contrastCriteria = [
  { id: 'label', title: '메인컬러 버튼의 글자', where: '기본, 포인터를 올릴 때, 누를 때', test: ({ foreground }: Pair) => foreground === 'color-on-accent' },
  { id: 'ink', title: '메인컬러로 쓴 글자', where: '링크, 선택한 탭', test: ({ foreground, background }: Pair) => foreground === 'color-accent-ink' && background.startsWith('color-surface') },
  { id: 'soft', title: '옅은 메인컬러 위의 글자', where: '연한 버튼, 선택한 항목', test: ({ foreground, background }: Pair) => foreground.startsWith('color-accent-ink') && !background.startsWith('color-surface') },
  { id: 'text', title: '본문과 안내 글자', where: '본문, 보조 설명, 입력 안내', test: ({ foreground }: Pair) => foreground.startsWith('color-text') || foreground === 'color-placeholder' },
  { id: 'status', title: '상태색의 글자', where: '성공, 주의, 오류', test: ({ foreground }: Pair) => /^color-(?:on-)?(?:success|warning|danger)(?!-line)/.test(foreground) },
  { id: 'line', title: '선과 표시', where: '라디오, 탭의 밑줄, 스위치 손잡이', test: ({ foreground }: Pair) => foreground.endsWith('-line') || foreground === 'color-border-strong' },
  { id: 'focus', title: '키보드 포커스 표시', where: '포커스 링', test: ({ foreground }: Pair) => foreground === 'color-focus' },
] as const
