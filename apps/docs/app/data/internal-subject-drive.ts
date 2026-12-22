import { createInternalRandom, internalDay, internalPersonName } from '../utils/internal-seeded-random.ts'
import type { InternalSubjectColumn } from './internal-subject-column.ts'

/**
 * TreeGrid subject: a personal cloud drive. Folders contain folders and files, so rows have depth, a folder's
 * size and modified time summarize its contents, and files differ by kind, size and owner.
 */
export type InternalDriveKind = '폴더' | 'PDF 문서' | '문서' | '스프레드시트' | '이미지' | '동영상' | '오디오'

export interface InternalDriveNode {
  readonly id: string
  readonly name: string
  readonly kind: InternalDriveKind
  /** Bytes; a folder holds the sum of everything below it. */
  readonly sizeBytes: number
  /** An ISO 8601 time with the `+09:00` offset; a folder holds its newest descendant's time. */
  readonly modifiedAt: string
  readonly owner: string
  readonly shared: boolean
  readonly children: readonly InternalDriveNode[]
}

export interface InternalDriveRow extends Omit<InternalDriveNode, 'children'> {
  readonly parentID: string | null
  readonly depth: number
}

export const internalDriveColumns: readonly InternalSubjectColumn<keyof InternalDriveRow & string>[] = [
  { id: 'name', label: '이름', kind: 'text', capabilities: ['sort', 'filter'] },
  { id: 'kind', label: '종류', kind: 'select', options: ['폴더', 'PDF 문서', '문서', '스프레드시트', '이미지', '동영상', '오디오'], capabilities: ['sort', 'filter'] },
  { id: 'sizeBytes', label: '크기', kind: 'number', unit: '바이트', capabilities: ['sort'] },
  { id: 'modifiedAt', label: '수정한 시각', kind: 'datetime', capabilities: ['sort'] },
  { id: 'owner', label: '소유자', kind: 'text', capabilities: ['sort', 'filter'] },
  { id: 'shared', label: '공유', kind: 'boolean', capabilities: ['filter'] },
]

type Entry = string | readonly [name: string, children: readonly Entry[]]

const layout: readonly Entry[] = [
  ['가족', [
    ['2026 제주 여행', [
      '제주 일정표.xlsx', '항공권 예약 확인.pdf', '숙소 영수증.pdf',
      ['사진', ['IMG_2041.jpg', 'IMG_2042.jpg', 'IMG_2057.jpg', '협재 해변 영상.mp4']],
    ]],
    ['가족 행사', ['부모님 결혼기념일 영상.mp4', '초대장 시안.png', '식당 예약 안내.pdf']],
  ]],
  ['일', [
    ['포트폴리오', ['포트폴리오 최종.pdf', '프로젝트 소개.docx', ['이미지 소스', ['메인 화면.png', '상세 화면.png']]]],
    ['견적서', ['11월 견적서.xlsx', '계약서 초안.docx']],
  ]],
  ['공부', [
    ['토익', ['단어장.docx', '모의고사 3회.pdf', '듣기 녹음 1.mp3', '듣기 녹음 2.mp3']],
    ['요리 수업', ['레시피 모음.pdf', '수업 노트.docx']],
  ]],
  ['영수증', ['2026년 10월 영수증.pdf', '2026년 11월 영수증.pdf', '연말정산 자료.xlsx']],
  '여권 사본.jpg',
]

const kindOf = (name: string): InternalDriveKind => {
  const extension = name.slice(name.lastIndexOf('.') + 1).toLowerCase()
  if (extension === 'pdf') return 'PDF 문서'
  if (extension === 'docx') return '문서'
  if (extension === 'xlsx') return '스프레드시트'
  if (extension === 'mp4') return '동영상'
  if (extension === 'mp3' || extension === 'm4a') return '오디오'
  return '이미지'
}

const sizeRange: Readonly<Record<Exclude<InternalDriveKind, '폴더'>, readonly [number, number]>> = {
  'PDF 문서': [120_000, 6_000_000], 문서: [15_000, 400_000], 스프레드시트: [20_000, 900_000],
  이미지: [400_000, 9_000_000], 동영상: [40_000_000, 1_400_000_000], 오디오: [3_000_000, 45_000_000],
}

const firstDay = Math.floor(Date.parse('2025-06-01T00:00:00Z') / 86_400_000)

const lastDay = Math.floor(Date.parse('2026-12-12T00:00:00Z') / 86_400_000)

/** Deterministic: the same seed always gives the same drive. */
export function createInternalDriveTree(seed = 1213): readonly InternalDriveNode[] {
  const random = createInternalRandom(seed)
  const owners = [internalPersonName(random), internalPersonName(random), internalPersonName(random)]
  let next = 0
  const pad = (value: number) => String(value).padStart(2, '0')
  const build = (entries: readonly Entry[]): InternalDriveNode[] => entries.map((entry): InternalDriveNode => {
    const id = `drive-${String(++next).padStart(3, '0')}`
    const owner = random.weighted(owners, [6, 3, 1])
    if (typeof entry !== 'string') {
      const children = build(entry[1])
      return {
        id, name: entry[0], kind: '폴더', owner, shared: random.chance(0.3), children,
        sizeBytes: children.reduce((sum, child) => sum + child.sizeBytes, 0),
        modifiedAt: children.reduce((latest, child) => child.modifiedAt > latest ? child.modifiedAt : latest, ''),
      }
    }
    const kind = kindOf(entry)
    const [smallest, largest] = sizeRange[kind as Exclude<InternalDriveKind, '폴더'>]
    return {
      id, name: entry, kind, owner, shared: random.chance(0.15), children: [],
      sizeBytes: Math.round(smallest + random.next() ** 2 * (largest - smallest)),
      modifiedAt: `${internalDay(random.int(firstDay, lastDay))}T${pad(random.int(7, 22))}:${pad(random.int(0, 59))}:${pad(random.int(0, 59))}+09:00`,
    }
  })
  return build(layout)
}

/** The nodes in display order (a folder before its contents) with their parent and depth, as a tree table lists them. */
export function flattenInternalDriveTree(roots: readonly InternalDriveNode[]): readonly InternalDriveRow[] {
  const rows: InternalDriveRow[] = []
  const visit = (nodes: readonly InternalDriveNode[], parentID: string | null, depth: number) => {
    for (const { children, ...node } of nodes) {
      rows.push({ ...node, parentID, depth })
      visit(children, node.id, depth + 1)
    }
  }
  visit(roots, null, 0)
  return rows
}
