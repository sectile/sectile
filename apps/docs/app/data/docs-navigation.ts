import { catalogNavigation } from './catalog-navigation.ts'

const startSection = { id: 'start', title: '시작하기', path: '/', description: '라이브러리 개요, 설치와 프레임워크 연동' } as const

export const docsSections = [
  startSection,
  { id: 'design', title: '시스템', path: '/design-system', description: '디자인 토큰, 기본 스타일, UI 상태와 이벤트' },
  { id: 'components', title: '컴포넌트', path: '/components', description: '사용법과 예제' },
  { id: 'layouts', title: '레이아웃', path: '/layouts', description: 'Dashboard와 Workspace' },
  { id: 'showcase', title: '쇼케이스', path: '/showcase', description: '실제 업무 흐름을 체험하는 샘플 앱' },
  { id: 'api', title: 'API 레퍼런스', path: '/api', description: '공개 타입과 시그니처' },
] as const

export const docsTopics = {
  overview: { path: '/', title: '라이브러리 개요', description: '공통 스타일과 동작을 연결하고, 컴포넌트를 앱 화면으로 조립합니다.' },
  installation: { path: '/installation', title: '설치하기', description: '호환 버전을 확인하고 Sectile Opus를 설치합니다.' },
  nuxt: { path: '/integrations/nuxt', title: 'Nuxt', description: 'Nuxt 모듈로 자동 임포트와 스타일을 연결하고, Nuxt Image로 알맞은 크기의 이미지를 받습니다.' },
  vite: { path: '/integrations/vite', title: 'Vue + Vite', description: 'Vite 플러그인으로 자동 임포트와 템플릿 타입을 연결합니다.' },
  vue: { path: '/integrations/vue', title: 'Plain Vue', description: 'Vue 앱에 컴포넌트를 모두 등록하거나 필요한 것만 직접 가져오고, Vue Router의 링크와 이미지 서비스를 연결합니다.' },
  webview: { path: '/integrations/webview', title: '브라우저와 WebView', description: '같은 Vue 화면을 브라우저와 Tauri 데스크톱에서 실행합니다.' },
  design: { path: '/design-system', title: '디자인 토큰', description: '공통 토큰이 실제 화면과 컴포넌트에 어떻게 적용되는지 살펴봅니다.' },
  theming: { path: '/design-system/theming', title: '테마와 아이콘 바꾸기', description: '브랜드색 하나로 테마를 만들고, 밀도와 밝게, 어둡게, 시스템 모드, 아이콘을 앱에 맞춥니다.', relatedApi: ['createTheme', 'defineTheme', 'ThemeProvider', 'useColorScheme', 'AppProvider'] },
  themeGenerator: { path: '/design-system/theme-generator', title: '테마 만들기', description: '메인컬러 하나로 밝은 화면과 어두운 화면의 테마를 만들고, 완성된 코드를 복사합니다.', relatedApi: ['createTheme', 'explainTheme', 'measureThemeContrast'] },
  baseStyles: { path: '/design-system/base-styles', title: '브라우저 기본 스타일', description: '앱에 기본으로 적용되는 CSS와 필요한 값을 덮어쓰는 방법을 확인합니다.' },
  componentEvents: {
    path: '/design-system/component-events',
    title: '컴포넌트 이벤트 연결하기',
    description: 'Vue 이벤트를 연결하고 컴포넌트의 상태 변경 이벤트를 관찰합니다.',
    relatedApi: ['useComponentEvent', 'defineComponentHandlers', 'defineFormHandlers', 'ComponentHandlers', 'StateChange'],
  },
  overlays: {
    path: '/design-system/overlays',
    title: '오버레이 공통 규칙',
    description: '열고 닫는 요청, 좁은 화면의 시트, 기준 요소가 가려질 때의 동작과 겹침 순서를 확인합니다.',
    relatedApi: ['Dialog', 'Popover', 'AppProvider'],
  },
  sharedOverlay: {
    path: '/design-system/shared-overlay',
    title: '오버레이 패널 공유하기',
    description: '여러 트리거가 패널 하나를 함께 쓰고, 열린 패널의 내용, 위치, 크기를 전환합니다.',
    relatedApi: ['SharedPopover', 'SharedTooltip', 'OverlayMotionSurface'],
  },
  overlayAsync: {
    path: '/design-system/overlay-async',
    title: '비동기 작업으로 오버레이 열고 닫기',
    description: '데이터가 준비되면 창을 열고, 저장이 끝나면 닫습니다.',
    relatedApi: ['useOverlay', 'OverlayController', 'OverlayOptions', 'OverlayOpenOutcome', 'OverlayCloseOutcome', 'OverlayMessages', 'OverlayFeedbackState', 'useControlledOverlay', 'ControlledOverlay', 'ControlledOverlayOptions'],
  },
} as const

type InternalSectionId = (typeof docsSections)[number]['id']
type InternalTopic = (typeof docsTopics)[keyof typeof docsTopics]
export const docsTopicNavigation: Partial<Record<InternalSectionId, readonly { title: string; items: readonly InternalTopic[] }[]>> = {
  start: [
    { title: '개요와 설치', items: [docsTopics.overview, docsTopics.installation] },
    { title: '프로젝트 연동', items: [docsTopics.nuxt, docsTopics.vite, docsTopics.vue, docsTopics.webview] },
  ],
  design: [
    { title: '스타일', items: [docsTopics.design, docsTopics.theming, docsTopics.themeGenerator, docsTopics.baseStyles] },
    { title: '상태와 동작', items: [docsTopics.componentEvents, docsTopics.overlays, docsTopics.sharedOverlay, docsTopics.overlayAsync] },
  ],
}
export const docsTopicPages = Object.values(docsTopics)
export const docsPagePaths = [...new Set([
  ...docsSections.map(page => page.path),
  ...docsTopicPages.map(page => page.path),
  ...catalogNavigation.flatMap(group => group.slugs.map(slug => `/components/${slug}`)),
])]

export const layoutSlugs = ['dashboard', 'workspace'] as const
export const renderlessSlugs = ['in-view', 'copy-to-clipboard', 'async-action', 'fullscreen', 'media-gesture', 'infinite-scroll', 'scroll-spy'] as const
export const providerSlugs = ['app-provider', 'host-provider', 'theme-provider', 'temporal-provider', 'confirm-provider'] as const
const separated = new Set<string>([...layoutSlugs, ...renderlessSlugs, ...providerSlugs])

export const componentNavigation = [
  ...catalogNavigation.map(({ title, slugs }) => ({
    title: title === '레이아웃' ? '배치와 구조' : title,
    slugs: slugs.filter(slug => !separated.has(slug)),
  })),
  { title: '렌더리스', slugs: renderlessSlugs },
  { title: 'Provider', slugs: providerSlugs },
].filter(group => group.slugs.length)

export const layoutNavigation = [{ title: '화면 구성', slugs: layoutSlugs }]

export function docsSection(path: string) {
  const normalizedPath = path.replace(/\/$/, '') || '/'
  const sectionPath = layoutSlugs.some(slug => normalizedPath === `/components/${slug}`) ? '/layouts' : normalizedPath
  return docsSections.find(({ path: root }) => sectionPath === root || sectionPath.startsWith(`${root}/`)) ?? startSection
}
