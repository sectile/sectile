import { createInternalRandom, internalDay, internalDayNumber } from '../utils/internal-seeded-random.ts'
import type { InternalSubjectColumn } from './internal-subject-column.ts'

/**
 * DataGrid subject: the tracks of a music streaming service's curated playlist. Every cell type an editor
 * handles is here: text, a choice, numbers, a date and two switches. Plays are heavily skewed, as real
 * listening counts are.
 */
export const internalPlaylistGenres = ['발라드', '인디', '힙합', 'R&B', '록', '재즈', '일렉트로닉', '어쿠스틱', '시티팝'] as const

export type InternalPlaylistGenre = (typeof internalPlaylistGenres)[number]

export interface InternalPlaylistTrack {
  readonly id: string
  readonly title: string
  readonly artist: string
  readonly genre: InternalPlaylistGenre
  readonly bpm: number
  /** Length in whole seconds; a cell formats it as `m:ss`. */
  readonly durationSeconds: number
  /** `YYYY-MM-DD`. */
  readonly releasedOn: string
  readonly plays: number
  readonly explicit: boolean
  /** Shown on the service's home screen. */
  readonly featured: boolean
}

export const internalPlaylistColumns: readonly InternalSubjectColumn<keyof InternalPlaylistTrack & string>[] = [
  { id: 'title', label: '곡명', kind: 'text', capabilities: ['sort', 'filter', 'edit'] },
  { id: 'artist', label: '아티스트', kind: 'text', capabilities: ['sort', 'filter', 'edit'] },
  { id: 'genre', label: '장르', kind: 'select', options: internalPlaylistGenres, capabilities: ['sort', 'filter', 'edit'] },
  { id: 'bpm', label: '템포', kind: 'number', unit: 'bpm', capabilities: ['sort', 'filter', 'edit'] },
  { id: 'durationSeconds', label: '길이', kind: 'number', unit: '초', capabilities: ['sort', 'filter', 'edit'] },
  { id: 'releasedOn', label: '발매일', kind: 'date', capabilities: ['sort', 'filter', 'edit'] },
  { id: 'plays', label: '재생 수', kind: 'number', unit: '회', capabilities: ['sort', 'filter'] },
  { id: 'explicit', label: '청소년 유해', kind: 'boolean', capabilities: ['filter', 'edit'] },
  { id: 'featured', label: '홈 노출', kind: 'boolean', capabilities: ['filter', 'edit'] },
]

export const internalPlaylistTrackCount = 600

const artists = [
  '해무', '푸른밤', '안녕 오월', '소금유리', '달빛 아틀리에', '네온 파인', '민트 라디오', '이서린', '오로라 하우스', '검은 고양이 클럽',
  '윤하늘', '여름 방학', '서쪽 정류장', '하루살이 밴드', '모래시계', '정원사들', '라이트하우스 서울', '백지', '비밀 편지', '한결',
  '낮은 구름', '소란한 오후', '파도소리 연구소', '은하수 택시', '유진과 다섯 개의 의자', '새벽 두 시', '코랄 블루', '느린 열차',
]

const heads = ['새벽 두 시의', '여름밤의', '네가 없는', '우리가 걷던', '조용히 켜진', '비 오는 날의', '늦가을의', '마지막 계절의', '오래된 필름 속', '낯선 도시의']

const tails = ['골목', '노래', '불빛', '편지', '바다', '라디오', '정류장', '기억', '하늘', '안부', '산책', '거리', '속삭임', '밤하늘']

const genreTempo: Readonly<Record<InternalPlaylistGenre, readonly [number, number]>> = {
  발라드: [60, 84], 인디: [88, 128], 힙합: [82, 104], 'R&B': [66, 96], 록: [112, 168],
  재즈: [72, 140], 일렉트로닉: [118, 138], 어쿠스틱: [70, 110], 시티팝: [96, 122],
}

const firstRelease = internalDayNumber('2019-03-01')

const lastRelease = internalDayNumber('2026-11-27')

/** Deterministic: the same count and seed always give the same tracks. */
export function createInternalPlaylistTracks(count = internalPlaylistTrackCount, seed = 2611): readonly InternalPlaylistTrack[] {
  const random = createInternalRandom(seed)
  return Array.from({ length: count }, (_, index): InternalPlaylistTrack => {
    const genre = random.weighted(internalPlaylistGenres, [14, 18, 12, 10, 9, 8, 10, 12, 7])
    const [slowest, fastest] = genreTempo[genre]
    return {
      id: `track-${String(index + 1).padStart(4, '0')}`,
      title: `${random.pick(heads)} ${random.pick(tails)}`,
      artist: random.pick(artists),
      genre,
      bpm: random.int(slowest, fastest),
      durationSeconds: random.int(158, 286),
      releasedOn: internalDay(random.int(firstRelease, lastRelease)),
      plays: Math.round(1_200 + random.next() ** 4 * 4_800_000),
      explicit: random.chance(genre === '힙합' ? 0.28 : 0.04),
      featured: random.chance(0.06),
    }
  })
}
