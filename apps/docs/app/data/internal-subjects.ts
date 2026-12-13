import type { InternalSubjectColumn } from './internal-subject-column.ts'
import { internalDriveColumns } from './internal-subject-drive.ts'
import { internalLibraryColumns, internalLibraryTitleCount } from './internal-subject-library.ts'
import { internalLodgingColumns, internalLodgingPropertyCount } from './internal-subject-lodging.ts'
import { internalPlaylistColumns, internalPlaylistTrackCount } from './internal-subject-playlist.ts'
import { internalStudioColumns } from './internal-subject-studio.ts'

export { createInternalDriveTree, flattenInternalDriveTree, internalDriveColumns } from './internal-subject-drive.ts'
export { createInternalLibraryTitles, internalLibraryColumns, internalLibrarySnapshotDay } from './internal-subject-library.ts'
export { createInternalLodgingRooms, internalLodgingColumns } from './internal-subject-lodging.ts'
export { createInternalPlaylistTracks, internalPlaylistColumns } from './internal-subject-playlist.ts'
export { createInternalStudioSchedule, internalStudioColumns } from './internal-subject-studio.ts'

/**
 * The realistic subject of each tabular component page. A page's examples draw their rows from its subject,
 * so every example of one component shares one story, and the five subjects span different kinds of service.
 */
export interface InternalSubject {
  readonly id: string
  /** The component page (guide slug) that owns the subject. */
  readonly page: 'data-table' | 'data-grid' | 'data-tree-grid' | 'grid' | 'tree-grid'
  readonly service: string
  /** What the rows are, in Korean. */
  readonly title: string
  readonly columns: readonly InternalSubjectColumn[]
  /** What the generator makes by default: titles, tracks, properties (each with several rooms), time slots or tree nodes. */
  readonly defaultCount: number
}

export const internalSubjects: readonly InternalSubject[] = [
  { id: 'library', page: 'data-table', service: '도서관', title: '장서 목록', columns: internalLibraryColumns, defaultCount: internalLibraryTitleCount },
  { id: 'playlist', page: 'data-grid', service: '음악 스트리밍', title: '플레이리스트 곡', columns: internalPlaylistColumns, defaultCount: internalPlaylistTrackCount },
  { id: 'lodging', page: 'data-tree-grid', service: '숙박 예약', title: '객실 재고', columns: internalLodgingColumns, defaultCount: internalLodgingPropertyCount },
  { id: 'studio', page: 'grid', service: '요가와 필라테스 스튜디오', title: '주간 수업표', columns: internalStudioColumns, defaultCount: 9 },
  { id: 'drive', page: 'tree-grid', service: '클라우드 드라이브', title: '파일과 폴더', columns: internalDriveColumns, defaultCount: 38 },
]
