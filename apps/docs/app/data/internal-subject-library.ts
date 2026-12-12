import { createInternalRandom, internalDay, internalDayNumber, internalPersonName } from '../utils/internal-seeded-random.ts'
import type { InternalSubjectColumn } from './internal-subject-column.ts'

/**
 * DataTable subject: the catalog of a city library. Read-mostly records with text, categories, numbers, dates
 * and an empty due date, enough rows to page, sort and filter. Copies of one title exist in several branches.
 */
export const internalLibraryCategories = ['총류', '철학', '종교', '사회과학', '자연과학', '기술과학', '예술', '언어', '문학', '역사'] as const

export const internalLibraryBranches = ['중앙도서관', '동백분관', '한빛분관', '솔숲어린이도서관', '물빛분관', '새말분관'] as const

export const internalLibraryStatuses = ['대출 가능', '대출 중', '예약 있음', '정리 중'] as const

export type InternalLibraryCategory = (typeof internalLibraryCategories)[number]

export type InternalLibraryStatus = (typeof internalLibraryStatuses)[number]

export interface InternalLibraryTitle {
  readonly id: string
  readonly callNumber: string
  readonly title: string
  readonly author: string
  readonly category: InternalLibraryCategory
  readonly publishedYear: number
  readonly branch: string
  readonly status: InternalLibraryStatus
  /** `YYYY-MM-DD`; null while the copy is on the shelf. */
  readonly dueDate: string | null
  readonly loanCount: number
}

export const internalLibraryColumns: readonly InternalSubjectColumn<keyof InternalLibraryTitle & string>[] = [
  { id: 'callNumber', label: '청구기호', kind: 'text', capabilities: ['sort', 'filter'] },
  { id: 'title', label: '도서명', kind: 'text', capabilities: ['sort', 'filter'] },
  { id: 'author', label: '저자', kind: 'text', capabilities: ['sort', 'filter'] },
  { id: 'category', label: '분류', kind: 'select', options: internalLibraryCategories, capabilities: ['sort', 'filter'] },
  { id: 'publishedYear', label: '출판연도', kind: 'number', capabilities: ['sort', 'filter'] },
  { id: 'branch', label: '소장 도서관', kind: 'select', options: internalLibraryBranches, capabilities: ['sort', 'filter'] },
  { id: 'status', label: '대출 상태', kind: 'select', options: internalLibraryStatuses, capabilities: ['sort', 'filter'] },
  { id: 'dueDate', label: '반납 예정일', kind: 'date', capabilities: ['sort', 'filter'] },
  { id: 'loanCount', label: '누적 대출', kind: 'number', unit: '회', capabilities: ['sort', 'filter'] },
]

/** The day the catalog snapshot was taken; due dates are relative to it, never to the clock. */
export const internalLibrarySnapshotDay = '2026-12-14'

/** Rows of the default catalog: enough for dozens of pages. */
export const internalLibraryTitleCount = 1200

const shelves: Readonly<Record<InternalLibraryCategory, { kdc: readonly string[]; heads: readonly string[]; tails: readonly string[]; weight: number }>> = {
  총류: {
    kdc: ['020', '030', '050'], weight: 5,
    heads: ['쉽게 찾는', '모두를 위한', '정보를 다루는'],
    tails: ['도서관 이용법', '자료 검색', '디지털 기록', '독서 토론', '백과사전 활용', '정보 리터러시'],
  },
  철학: {
    kdc: ['150', '170', '180', '190'], weight: 6,
    heads: ['오늘을 위한', '쉽게 읽는', '마음을 다스리는', '고전에서 찾는'],
    tails: ['동양철학', '윤리학 수업', '논어 읽기', '행복론', '심리학', '인문학 강의', '사유의 기술', '삶의 태도'],
  },
  종교: {
    kdc: ['200', '220', '290'], weight: 3,
    heads: ['삶과', '비교해 읽는', '처음 만나는'],
    tails: ['종교학', '불교 사상', '세계 종교', '명상 수업', '신화와 믿음', '기독교 역사'],
  },
  사회과학: {
    kdc: ['320', '330', '350', '370'], weight: 12,
    heads: ['청년', '주거', '노동', '교육', '돌봄', '도시', '소비', '미디어', '세대', '지역'],
    tails: [' 사회학', '의 시대', ' 정책 읽기', ' 입문', ' 쉽게 읽기', ', 무엇이 문제인가', '의 경제학'],
  },
  자연과학: {
    kdc: ['410', '430', '440', '470'], weight: 9,
    heads: ['처음 읽는', '쉽게 배우는', '그림으로 보는', '질문으로 풀어낸', '하루 한 장'],
    tails: ['천문학', '지구과학', '생명과학', '물리학', '화학', '수학', '기후 이야기', '바다의 과학', '곤충의 세계', '뇌과학'],
  },
  기술과학: {
    kdc: ['510', '520', '580', '590'], weight: 11,
    heads: ['실전', '입문자를 위한', '한 권으로 끝내는', '현장에서 쓰는', '집에서 하는'],
    tails: ['웹 개발', '데이터 분석', '요리', '인테리어', '정원 가꾸기', '자전거 정비', '건강 관리', '목공', '로봇 제작', '전기 배선'],
  },
  예술: {
    kdc: ['650', '670', '680', '690'], weight: 8,
    heads: ['사진으로 읽는', '한눈에 보는', '귀로 듣는', '무대 위의'],
    tails: ['한국 미술사', '재즈의 역사', '영화 음악', '현대 건축', '디자인 사고', '사진 구도', '클래식 입문', '전통 공예'],
  },
  언어: {
    kdc: ['710', '740', '750', '760'], weight: 7,
    heads: ['바로 쓰는', '일상에서 쓰는', '소리 내어 읽는', '하루 10분'],
    tails: ['영어 회화', '일본어 문법', '한국어 맞춤법', '스페인어 첫걸음', '중국어 단어', '글쓰기 수업', '발음 교정', '말하기 연습'],
  },
  문학: {
    kdc: ['811', '813.7', '814', '843'], weight: 30,
    heads: ['새벽의', '마지막', '여름밤의', '낯선', '조용한', '빛나는', '잊힌', '겨울', '봄날의', '오래된'],
    tails: ['편지', '정원', '기차', '도서관', '바다', '골목', '하루', '약속', '목소리', '계절'],
  },
  역사: {
    kdc: ['910', '911', '920', '980'], weight: 9,
    heads: ['사진으로 보는', '이야기로 읽는', '지도로 읽는', '다시 쓰는'],
    tails: ['조선의 일상', '대한민국 현대사', '세계사 열두 장면', '실크로드', '고대 문명', '도시의 역사', '근대 한국', '전쟁과 평화'],
  },
}

/** A tail that starts with a space, a comma or `의 ` continues the head; any other tail follows a space. */
const joinTitle = (head: string, tail: string) => /^(?: |,|의 )/.test(tail) ? head + tail : `${head} ${tail}`

const categoryWeights =internalLibraryCategories.map(category => shelves[category].weight)

const branchWeights = [30, 18, 16, 12, 14, 10]

/** Deterministic: the same count and seed always give the same records. */
export function createInternalLibraryTitles(count = internalLibraryTitleCount, seed = 1204): readonly InternalLibraryTitle[] {
  const random = createInternalRandom(seed)
  const snapshot = internalDayNumber(internalLibrarySnapshotDay)
  return Array.from({ length: count }, (_, index): InternalLibraryTitle => {
    const category = random.weighted(internalLibraryCategories, categoryWeights)
    const shelf = shelves[category]
    const author = internalPersonName(random)
    const status = random.weighted(internalLibraryStatuses, [60, 28, 8, 4])
    const dueOffset = status === '대출 중' ? random.int(-6, 14) : status === '예약 있음' ? random.int(0, 10) : 0
    const publishedYear = 2026 - Math.floor(random.next() ** 1.6 * 38)
    return {
      id: `book-${String(index + 1).padStart(5, '0')}`,
      callNumber: `${random.pick(shelf.kdc)}-${author[0]}${index + 101}`,
      title: joinTitle(random.pick(shelf.heads), random.pick(shelf.tails)),
      author,
      category,
      publishedYear,
      branch: random.weighted(internalLibraryBranches, branchWeights),
      status,
      dueDate: status === '대출 중' || status === '예약 있음' ? internalDay(snapshot + dueOffset) : null,
      // An older title has had longer on the shelves, so its count can reach higher.
      loanCount: Math.floor(random.next() ** 2 * (30 + (2026 - publishedYear) * 10)),
    }
  })
}
