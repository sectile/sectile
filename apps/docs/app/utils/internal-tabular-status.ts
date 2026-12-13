import type { useDataTable } from '@sectile/opus'

/** The load status a Tabular controller reports; the sources of the examples forward it through a model. */
export type InternalTabularStatus = ReturnType<typeof useDataTable>['status']['value']

/**
 * One Korean sentence per load status for an example footer, so every state the preview controls can reach
 * (loading, ready, empty, failed, cancelled) is told in the same words across the Tabular examples.
 */
export const internalTabularStatusLabels: Readonly<Record<InternalTabularStatus, string>> = {
  'not-loaded': '아직 요청하지 않았습니다',
  'loading-initial': '불러오는 중입니다',
  'refetching': '다시 불러오는 중입니다',
  'ready': '표시 중입니다',
  'stale': '요청을 취소했습니다. 이전 행을 그대로 둡니다',
  'empty-no-data': '표시할 행이 없습니다',
  'empty-no-matches': '조건에 맞는 행이 없습니다',
  'error-initial': '불러오지 못했습니다',
  'error-refetch': '다시 불러오지 못했습니다. 이전 행을 그대로 둡니다',
}
