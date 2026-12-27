import type { ApiNotes } from './catalog-reference.ts'

const rowId = '행의 고유 키를 반환합니다. 생략하면 행의 id 또는 배열 인덱스를 사용합니다.'
const legend = '차트의 색과 대응하는 범례를 표시합니다.'
const axis = '필드, 스케일, 범위, 눈금과 단위 등 축의 표시 방식을 지정합니다.'
const axisDisplay = '축의 범위, 눈금 수, 라벨과 단위를 설정합니다.'
const category = '범주 값을 읽을 필드입니다. 문자열과 숫자를 사용할 수 있습니다.'

interface ChartCatalogEntry {
  slug: string
  title: string
  description: string
  primary: string
  examples?: readonly string[]
  api: ApiNotes
}

export const chartCatalog: readonly ChartCatalogEntry[] = [
  {
    slug: 'heatmap-chart', title: 'HeatmapChart', description: '행과 열의 값을 색상으로 비교합니다.', primary: 'chart-heatmap',
    examples: ['chart-aggregate-heatmap', 'chart-live-heatmap'],
    api: { data: '열, 행과 수치를 담은 관측값 배열입니다. 기본 필드는 x, y, value입니다.', x: axis, y: axis, value: '셀의 색을 정할 수치 필드입니다.',
      styles: { description: '`scale.low`, `scale.mid`, `scale.high`는 값의 색상 척도를 정합니다. `cell`로 셀의 여백과 모서리를 바꿀 수 있습니다.', example: 'basic-example' },
      'value-label': '색 범례와 툴팁에 사용할 값의 이름입니다.', reduction: '같은 셀에 있는 관측값을 합계, 평균, 최솟값 또는 최댓값으로 집계합니다.',
      legend, 'format-tick': '축의 눈금 텍스트를 바꿉니다. undefined는 기본 서식을, 빈 문자열은 숨김을 의미합니다.', 'get-i-d': rowId },
  },
  {
    slug: 'calendar-heatmap', title: 'CalendarHeatmap', description: '날짜별 값을 주차와 요일로 배치해 활동을 비교합니다.', primary: 'chart-calendar-heatmap',
    api: { data: '기본 필드인 date와 value로 날짜와 값을 받습니다. 같은 UTC 날짜의 값은 합산합니다.',
      date: '날짜를 읽을 필드입니다. Date, epoch 밀리초, YYYY-MM-DD 형식의 문자열을 받습니다.', value: '날짜별로 합산할 수치 필드입니다.',
      styles: { description: '`scale`로 값의 색상 척도를 정하고 `cell`로 셀 여백과 모서리를 바꿉니다. `byID`의 키로 해당 UTC 날짜 자정의 epoch 밀리초를 사용합니다.', example: 'heatmap-chart#basic-example' },
      'value-label': '색 범례에서 사용할 값의 이름입니다.', 'week-starts-on': '0은 일요일, 1은 월요일부터 한 주를 시작합니다. 기본값은 1입니다.', legend },
  },
  {
    slug: 'pie-chart', title: 'PieChart', description: '전체에서 차지하는 비중을 원형이나 도넛으로 표시합니다.', primary: 'chart-pie',
    examples: ['chart-pie-distribution', 'chart-donut', 'chart-donut-top-share', 'chart-live-donut', 'chart-provider'],
    api: { data: '범주와 수치를 담은 배열입니다. 기본 필드는 label과 value입니다. 양수 값이 원의 각도를 결정합니다.', category, value: '조각의 크기를 정할 수치 필드입니다.',
      styles: { description: '`palette`로 조각의 순서별 색을 지정합니다. `slice`로 조각의 색, 투명도, 테두리를 설정하고 `byID`로 개별 조각을 강조할 수 있습니다.', example: 'chart#chart-colors' },
      'inner-radius': { description: '0부터 1 미만의 비율입니다. 0보다 큰 값을 지정하면 가운데가 빈 도넛을 그립니다.', example: 'chart-donut' },
      'outer-radius': '그릴 수 있는 전체 반지름에 대한 바깥쪽 반지름의 비율입니다. 안쪽 반지름보다 커야 합니다.',
      center: { description: '도넛 가운데 요약의 라벨과 값을 지정합니다. 값을 생략하면 양수 값의 합계를 표시합니다.', example: 'chart-donut' }, legend, 'get-i-d': rowId },
  },
  {
    slug: 'scatter-chart', title: 'ScatterChart', description: '두 값의 관계를 점으로 표시하고 점 크기로 세 번째 값을 비교합니다.', primary: 'chart-scatter',
    examples: ['chart-bubble', 'chart-log-scatter', 'chart-density', 'chart-scatter-selection', 'chart-live-scatter'],
    api: { data: '각 점의 X축과 Y축 값을 담은 관측값 배열입니다. 기본 필드는 x와 y입니다.', x: axis, y: axis,
      styles: { description: '`point`에 점의 모양, 색, 반경을 지정합니다. `size`로 값의 크기를 연결하면 데이터가 반경을 정하고, 밀도 보기에서는 `cell`로 집계 표시의 외형을 바꿉니다.', example: 'chart#chart-mark-styles' },
      size: { description: '점의 넓이를 정할 필드와 최대 반지름을 지정합니다.', example: 'chart-bubble' },
      density: { description: '가까운 점을 모아 밀도를 표시합니다.', example: 'chart-density' }, 'get-i-d': rowId },
  },
  {
    slug: 'candlestick-chart', title: 'CandlestickChart', description: '날짜별 시가, 고가, 저가와 종가를 봉으로 비교합니다.', primary: 'chart-candlestick-history',
    examples: ['chart-candlestick'],
    api: { data: 'date, open, high, low, close를 가진 배열입니다. 날짜는 Date 또는 epoch 밀리초를 받습니다.',
      styles: '`candle`에서 몸통 폭과 테두리, 꼬리 두께를 지정합니다. 상승과 하락 색은 `rise`, `fall`에 지정합니다. `byID`의 키로 거래 시점의 epoch 밀리초를 사용합니다.',
      spacing: '`even`은 휴장일을 건너뛰고 모든 봉을 같은 간격으로 놓습니다. `time`은 실제 날짜 간격만큼 띄우므로 주말과 휴장일이 빈자리로 남습니다. 기본값은 `even`입니다.',
      'x-axis': axisDisplay, 'y-axis': axisDisplay, legend },
  },
  {
    slug: 'histogram-chart', title: 'HistogramChart', description: '수치 관측값을 구간별로 집계해 분포를 그립니다.', primary: 'chart-histogram',
    api: { data: '구간별로 집계할 원본 수치 배열입니다.', 'bin-width': '양수 구간 너비입니다. 생략하면 관측값에서 계산합니다. 한 번에 표시하는 구간 수에 맞춰 너비를 늘릴 수 있습니다.',
      styles: '`bar`로 구간 막대의 폭, 색, 모서리를 바꿉니다. `byID`의 키는 해당 구간의 하한입니다.',
      'x-axis': axisDisplay, 'y-axis': axisDisplay },
  },
  {
    slug: 'box-plot-chart', title: 'BoxPlotChart', description: '범주별 중앙값과 사분위수, 수염을 한눈에 비교합니다.', primary: 'chart-box-plot',
    api: { data: '범주와 각 범주의 분포 요약을 담은 행 배열입니다. 기본 필드는 category와 summary입니다.', category,
      styles: '`box`는 사분위 범위를 표시하는 상자, `line`은 중앙값과 수염 선의 외형을 조절합니다.',
      summary: '아래 수염, 제1사분위수, 중앙값, 제3사분위수, 위 수염을 그 순서로 담은 필드입니다.',
      'category-axis': axisDisplay, 'value-axis': axisDisplay, 'get-i-d': rowId },
  },
  {
    slug: 'band-chart', title: 'BandChart', description: '시점별 하한과 상한 사이를 띠로 표시합니다.', primary: 'chart-band',
    api: { data: 'X값, 하한과 상한을 담은 행 배열입니다. 기본 필드는 x, lower, upper입니다.', x: axis, y: axisDisplay,
      styles: '`area`에서 띠의 색과 투명도를 지정합니다.',
      lower: '띠의 하한을 읽을 수치 필드입니다.', upper: '띠의 상한을 읽을 수치 필드입니다. 하한이나 상한이 비어 있으면 해당 구간을 비웁니다.', 'get-i-d': rowId },
  },
  {
    slug: 'interval-chart', title: 'IntervalChart', description: '업무나 사건의 시작과 종료를 가로 구간으로 그립니다.', primary: 'chart-interval',
    api: { data: '각 업무의 분류와 시간 범위를 담은 배열입니다. 기본 필드는 lane, start, end입니다.', lane: '가로 구간을 배치할 행의 범주 필드입니다.',
      styles: { description: '`interval`에서 가로 구간 막대의 두께와 모서리를 조절합니다. `byID`로 구간마다 색을 지정할 수 있습니다.', example: 'basic-example' },
      start: '시작 시간을 읽을 Date 또는 epoch 밀리초 필드입니다.', end: '종료 시간을 읽을 Date 또는 epoch 밀리초 필드입니다.',
      'time-axis': axisDisplay, 'lane-axis': axisDisplay, grid: '플롯에 표시할 보조선의 방향을 지정합니다. `none`으로 숨길 수 있습니다.', 'get-i-d': rowId },
  },
  {
    slug: 'waterfall-chart', title: 'WaterfallChart', description: '기초값에서 항목별 증감을 거쳐 합계가 바뀌는 과정을 그립니다.', primary: 'chart-waterfall',
    api: { data: '범주별 증감, 중간 합계 또는 최종 합계를 담은 배열입니다. 기본 필드는 category, delta, role입니다.', category, delta: '각 범주에서 더하거나 뺄 수치 필드입니다.',
      styles: { description: '`rise`, `fall`, `total`은 증가, 감소, 합계 막대의 색을 지정합니다. 공통 막대 모양은 `bar`, 막대 사이 연결선은 `line`에 설정합니다.', example: 'basic-example' },
      role: 'change, subtotal, total을 읽을 필드입니다. 행에 값이 없으면 증감으로 처리합니다.', 'opening-value': '첫 번째 증감에 적용할 기초값입니다.',
      'category-axis': axisDisplay, 'value-axis': axisDisplay, legend, grid: '플롯에 표시할 보조선의 방향을 지정합니다. `none`으로 숨길 수 있습니다.', 'get-i-d': rowId },
  },
  {
    slug: 'hierarchy-chart', title: 'HierarchyChart', description: '계층 데이터의 비중을 트리맵이나 선버스트로 표시합니다.', primary: 'chart-hierarchy',
    api: { data: '고유 ID, 부모 ID, 이름과 가중치를 담은 노드 배열입니다.', layout: '트리맵(treemap) 또는 선버스트(sunburst)를 지정합니다.',
      styles: '팔레트는 트리맵의 최상위 그룹에 배정됩니다. `tile`은 트리맵 타일, `slice`는 선버스트 조각의 외형을 바꿉니다.',
      'root-i-d': '현재 화면에서 루트로 사용할 노드의 ID입니다.', 'visible-depth': '루트 아래에 표시할 계층 깊이입니다.' },
  },
  {
    slug: 'sankey-chart', title: 'SankeyChart', description: '단계 사이의 이동량을 연결선의 너비로 비교합니다.', primary: 'chart-sankey',
    api: { data: '노드가 속한 순서 있는 단계(stages)와 시작, 도착, 가중치를 가진 연결(links)을 전달합니다.',
      styles: '`node`와 `link`로 노드와 연결의 외형을 지정합니다. 개별 색은 `byID`에 노드나 연결 ID로 지정합니다.' },
  },
  {
    slug: 'radar-chart', title: 'RadarChart', description: '공통 범위에서 여러 지표의 값을 방사형으로 비교합니다.', primary: 'chart-radar',
    api: { data: '지표(spokes), 공통 수치 범위(domain), 지표별 값이 들어 있는 계열(series)을 전달합니다.',
      styles: '`line`과 `point`로 계열의 선과 점, `area`로 채우기를 켠 계열의 면을 꾸밉니다. 계열마다 다르게 꾸밀 때는 `bySeries`의 키로 계열 ID를 사용합니다.', legend },
  },
  {
    slug: 'combo-chart', title: 'ComboChart', description: '한 플롯에서 막대, 선, 점을 조합하고 보조 Y축을 사용할 수 있습니다.', primary: 'chart-combination',
    examples: ['chart-pareto', 'chart-combination-update'],
    api: { data: '공통 X값과 각 계열의 값을 하나의 행에 담은 배열입니다. 공통 X값의 기본 필드는 x입니다.',
      series: '필드와 계열 이름, 막대(bar), 선(line), 점(scatter) 중 그릴 형태와 값을 표시할 Y축을 지정합니다.',
      x: axis, y: axisDisplay, 'secondary-y': { description: 'axis를 secondary로 지정한 계열의 오른쪽 Y축입니다.', example: 'chart-pareto' },
      legend, 'get-i-d': rowId, grid: '표시할 보조선 방향입니다.',
      'format-tick': '축 눈금 텍스트를 바꿉니다.', 'tooltip-group': '공유 툴팁에서 축 값을 묶을 그룹을 지정합니다.' },
  },
]

export const chartGuideSlugs = ['line-chart', 'bar-chart', ...chartCatalog.map(({ slug }) => slug)]

export const chartTimeSection = { section: 'over-time', heading: { title: '데이터 갱신' } } as const
export const chartMembershipSection = { section: 'data-membership', heading: { title: '항목 추가와 제거' } } as const

type ChartUpdateExample = readonly [title: string, description: string]

// Each example derives its data from an unbounded playback step and reports its own status.
const timelineExamples: Readonly<Record<string, ChartUpdateExample>> = {
  chart: ['같은 시각의 요청 건수 정정하기', '집계 결과가 정정되면 시간축은 유지되고 같은 시각의 요청 건수만 바뀝니다.'],
  'line-chart': ['월별 매출 전망 다시 보기', '전망을 갱신할 때마다 같은 다섯 달의 예상 매출이 움직입니다. 고정된 목표선과 차이를 비교합니다.'],
  'bar-chart': ['시간대별 주문 구성', '시간대가 바뀔 때 매장 주문과 배달 주문이 전체에서 차지하는 비중을 비교합니다.'],
  'heatmap-chart': ['혼잡한 구역의 이동', '시간대가 바뀌면 혼잡한 좌석 구역이 이동합니다. 같은 좌석 배치에서 색이 진해지는 곳을 확인합니다.'],
  'calendar-heatmap': ['같은 날짜의 활동량 다시 집계하기', '날짜 범위를 유지하면서 늦게 들어온 기록과 정정을 반영해 일별 완료 건수를 다시 집계합니다. 활동이 집중된 요일이 어떻게 바뀌는지 확인합니다.'],
  'pie-chart': ['달마다 달라지는 방문 경로', '유입이 늘어도 각 경로의 비중이 같은 방향으로 바뀌지는 않습니다. 도넛 조각과 전체 방문 수를 함께 확인합니다.'],
  'scatter-chart': ['트래픽 변동에 따른 응답 시간과 가용성', '같은 서비스의 점이 이동하고 요청량에 따라 원 넓이가 달라집니다.'],
  'candlestick-chart': ['장중에 움직이는 현재 봉', '같은 거래일의 고가, 저가, 종가가 30분마다 갱신됩니다. 장이 마감되면 종가가 확정되고 다음 거래일 봉이 열립니다.'],
  'histogram-chart': ['배포 이후 응답 시간 분포', '한 시간마다 배포한 뒤 10분마다 분포를 다시 집계합니다. 배포 직후 늦은 구간에 몰린 관측이 빠른 구간으로 모이는 과정을 봅니다.'],
  'box-plot-chart': ['개선 후 줄어드는 응답 시간 편차', '결제 API를 개선한 뒤 주마다 분포를 다시 집계합니다. 결제의 상자와 위쪽 수염이 짧아진 뒤 안정되고, 목록 조회와 검색은 평소 범위에서 조금씩만 흔들립니다.'],
  'band-chart': ['날짜가 가까워질수록 좁아지는 예보 범위', '매일 다음 7일의 일 평균기온 예보를 다시 발표합니다. 같은 날짜의 띠는 날짜가 가까워질수록 좁아지고 실제 기온 쪽으로 옮겨 갑니다.'],
  'interval-chart': ['대응 작업의 시작과 종료 갱신', '같은 세 작업의 시작과 종료가 조정되면서 막대가 이동하거나 길어집니다.'],
  'waterfall-chart': ['마감까지 바뀌는 현금 잔액', '수입과 지출이 갱신될 때 증감 막대의 시작점과 최종 잔액이 함께 움직입니다.'],
  'hierarchy-chart': ['분기별 예산 배분', '같은 부문이 차지하는 사각형의 면적이 분기마다 어떻게 바뀌는지 비교합니다.'],
  'sankey-chart': ['주차별 가입 경로', '유입 경로와 가입 결과는 유지한 채 각 경로의 인원만 바뀝니다. 가장 많이 늘어난 흐름을 찾습니다.'],
  'radar-chart': ['서비스 지표의 개선 추적', '기준선은 고정되어 있고 서비스 점수만 주차별로 바뀝니다. 개선된 지표와 아직 뒤처진 지표를 비교합니다.'],
  'combo-chart': ['처리량과 오류율의 동시 변화', '막대는 처리 건수, 선은 오른쪽 축의 오류율입니다. 부하가 늘어나는 동안 오류율이 어떻게 변하는지 확인합니다.'],
}

export function chartTimeExample(slug: string) {
  const entry = timelineExamples[slug]
  if (!entry) throw new Error(`Missing time example for ${slug}`)
  const [title, description] = entry
  return { id: `${slug}-timeline`, section: chartTimeSection.section, title, description, timeline: true }
}

const membershipExamples: Readonly<Record<string, readonly [ChartUpdateExample, ChartUpdateExample]>> = {
  chart: [
    ['새 요청 관측 이어 붙이기', '10분마다 마감된 집계를 시간축 오른쪽에 추가합니다. 최근 12개 구간을 보여 주고, 앞 시각의 집계는 유지됩니다.'],
    ['오류가 있는 관측 제외하기', '수집 오류가 확인된 관측을 다음 집계에서 제외합니다. 시간 범위를 유지해서 선이 어느 관측을 건너뛰는지 확인합니다.'],
  ],
  'line-chart': [
    ['새로운 날의 실측치 연결하기', '측정이 끝난 날의 응답 시간을 선 끝에 이어 붙입니다. 최근 7일만 표시합니다.'],
    ['실측된 날의 예측값 빼기', '하루 측정이 끝나면 그날의 상한과 하한 예측값을 빼고 실측선을 잇습니다. 예측 구간은 다음 날로 한 칸씩 밀립니다.'],
  ],
  'bar-chart': [
    ['새 지점의 주문 막대 추가하기', '새로 영업을 시작한 지점이 생기면 지점 이름과 주문 막대가 함께 들어옵니다. 최근 개점한 여섯 곳만 표시합니다.'],
    ['품절된 상품을 순위에서 빼기', '품절된 상품은 순위에서 빠지고 새로 입고된 상품이 들어옵니다. 남은 상품의 주문량은 유지되고 행 간격이 다시 배분됩니다.'],
  ],
  'heatmap-chart': [
    ['새 집계 구간의 열 추가하기', '10분마다 층별 입장 인원이 새 열로 추가됩니다. 최근 8개 구간만 표시해서 가장 오래된 열은 왼쪽에서 빠집니다.'],
    ['오류가 난 센서의 셀 비우기', '기록마다 오류가 난 센서를 제외하고, 복구되면 다시 표시합니다. 축은 유지되고 해당 위치만 비워집니다.'],
  ],
  'calendar-heatmap': [
    ['활동 기록을 주차별로 추가하기', '한 주치 기록이 들어올 때 달력에 새 주차 열이 추가됩니다. 최근 6주를 넘으면 가장 오래된 주가 빠집니다.'],
    ['잘못 기록된 날짜 비우기', '새 날짜가 들어오는 동안 중복 집계로 확인된 날을 비웁니다. 남은 날짜는 같은 요일과 주차에 표시됩니다.'],
  ],
  'pie-chart': [
    ['새 유입 경로를 도넛에 추가하기', '새 유입 경로에서 방문이 발생하면 조각이 생기고 전체 방문 수도 함께 바뀝니다. 최근 경로 4개까지 보여 주고 가장 먼저 잡힌 경로부터 내립니다.'],
    ['종료한 채널을 원형 차트에서 빼기', '계약이 끝난 단기 채널을 집계에서 제외하면 남은 조각의 비중이 다시 계산됩니다. 세 단계마다 새 단기 채널이 계약되어 들어옵니다.'],
  ],
  'scatter-chart': [
    ['측정한 장비를 점으로 추가하기', '장비 측정을 마칠 때마다 소비 전력과 처리량에 해당하는 좌표에 점을 추가합니다. 최근 측정한 16대만 표시합니다.'],
    ['이상치를 분포에서 제외하기', '새 시험 결과가 들어오는 동안 기준 범위를 벗어난 이상치를 확인하고 다음 시험부터 제외합니다. 좌표축과 남은 점의 위치는 그대로입니다.'],
  ],
  'candlestick-chart': [
    ['거래가 마감된 날의 봉 추가하기', '거래일이 마감될 때마다 새 봉을 오른쪽에 추가합니다. 이미 마감된 봉은 같은 가격을 유지하고, 최근 10거래일만 표시합니다.'],
    ['조회 시작일을 하루씩 옮기기', '최근 6거래일을 조회하므로 새 거래일이 마감될 때마다 가장 오래된 날의 봉이 빠집니다. 남은 봉의 가격은 유지됩니다.'],
  ],
  'histogram-chart': [
    ['새 관측 묶음이 빈도에 합산되는 과정', '응답 시간 기록을 묶음으로 추가합니다. 최근 세 묶음을 합산하므로 같은 10ms 구간의 막대가 새 관측으로 높아지고 오래된 묶음이 빠지면 낮아집니다.'],
    ['느린 관측을 제외해 분포 좁히기', '새 요청 묶음에 섞여 들어온 재시도와 타임아웃을 다음 집계에서 제외합니다. 오른쪽 느린 구간이 생겼다가 사라집니다.'],
  ],
  'box-plot-chart': [
    ['새 시험 환경의 분포 추가하기', '새 시험 환경에서 측정을 마칠 때마다 중앙값과 사분위수 상자가 하나씩 들어옵니다. 최근 다섯 환경을 비교합니다.'],
    ['표본이 적은 집단 제외하기', '주마다 표본 기준에 못 미친 지역을 그 주 비교에서 뺍니다. 남은 지역은 같은 수치 축에서 비교하고, 다음 주에 기준을 채우면 다시 포함됩니다.'],
  ],
  'band-chart': [
    ['예보 범위를 미래로 연장하기', '새 날짜의 최저 기온과 최고 기온 예보가 오른쪽에 이어집니다. 최근 7일 범위를 보여 주고 지난 날짜는 왼쪽으로 밀려납니다.'],
    ['지난 날짜의 예보 제거하기', '날짜가 지나면 그날의 예상 범위를 지웁니다. 사흘마다 새 예보가 발표되고, 그 사이에는 날짜 범위를 유지해 지운 자리가 비어 보입니다.'],
  ],
  'interval-chart': [
    ['장애 대응 작업 추가하기', '새로 잡힌 대응 작업을 해당 작업 행에 추가합니다. 기존 작업의 시각은 유지되고, 최근 8개 작업에 맞춰 시간 범위가 밀립니다.'],
    ['끝난 점검을 일정에서 빼기', '완료된 점검을 일정에서 숨기고, 다음 점검이 예약되면 시간 범위를 옮깁니다. 남은 막대의 시작 시각과 길이는 유지됩니다.'],
  ],
  'waterfall-chart': [
    ['정산 항목 이어서 반영하기', '새 정산이 오른쪽에 추가될 때 앞선 증감은 그대로이고 마감 잔액이 다시 계산됩니다. 최근 여섯 건만 보이고 이전 정산은 시작 잔액으로 이월됩니다.'],
    ['취소된 지출을 정산에서 빼기', '지출이 취소될 때 해당 막대를 제거하고 새로 예정된 지출을 더합니다. 이후 증감의 시작 잔액과 최종 합계가 바뀝니다.'],
  ],
  'hierarchy-chart': [
    ['승인된 예산 항목 추가하기', '승인된 항목이 해당 부문 상자 안에 들어오고, 처음 승인된 부문은 새 상자로 추가됩니다. 최근 8건을 유지하도록 가장 오래된 항목이 빠집니다.'],
    ['세부 항목과 부문을 차례로 빼기', '예산에서 제외된 항목을 차례로 뺍니다. 남은 항목이 없는 부문은 함께 사라지고, 세 단계마다 새 항목이 반영됩니다.'],
  ],
  'sankey-chart': [
    ['새 배송 경로 연결하기', '창고와 배송 방법 사이에 새 경로가 차례로 연결됩니다. 처음 쓰는 창고나 배송 방법은 노드로 추가되고, 최근 6개 경로를 유지합니다.'],
    ['중단된 연결 빼기', '접수 경로가 중단되면 해당 연결을 없애고, 세 단계마다 새 경로가 열립니다. 다른 경로의 이동량은 유지됩니다.'],
  ],
  'radar-chart': [
    ['비교할 후보 추가하기', '같은 다섯 지표 위에 시험을 마친 후보 프로필을 한 선씩 얹어 비교합니다. 최근 4개 후보까지 표시하고 가장 오래된 후보부터 빠집니다.'],
    ['평가 지표 줄이기', '가장 오래된 지표부터 평가에서 빼면 축과 다각형 모양이 함께 바뀝니다. 세 단계마다 새 지표가 반영되고, 남은 지표 점수는 유지됩니다.'],
  ],
  'combo-chart': [
    ['마감한 교대조의 처리량과 오류율 추가하기', '새 교대조가 마감되면 같은 위치에 처리량 막대와 오류율 선의 점을 추가합니다. 최근 8개 교대조만 표시합니다.'],
    ['중단한 서비스를 두 계열에서 빼기', '서비스가 중단되면 처리량 막대와 오류율 선의 관측이 함께 사라지고, 새로 출시한 서비스가 비교 대상에 들어옵니다.'],
  ],
}

export function chartMembershipExamples(slug: string) {
  const entry = membershipExamples[slug]
  if (!entry) throw new Error(`Missing membership examples for ${slug}`)
  const addExample = slug === 'interval-chart' || slug === 'candlestick-chart' ? 'membership' : 'add'
  return entry.map(([title, description], index) => ({
    id: `${slug}-${index === 0 ? addExample : 'remove'}`,
    section: chartTimeSection.section, title, description, timeline: true,
  }))
}

const exampleLocations = new Map(chartCatalog.flatMap(({ slug, primary, examples }) => [
  [primary, { slug, id: 'basic-example' }] as const,
  ...(examples ?? []).map(id => [id, { slug, id }] as const),
]))
exampleLocations.set('chart-cumulative', { slug: 'line-chart', id: 'chart-cumulative' })

export function relocatedChartExample(id: string) {
  return exampleLocations.get(id)
}

export function chartArchiveDestination(id: string) {
  const sections: Readonly<Record<string, string>> = {
    'chart-range-examples': 'band-chart', 'chart-distribution-examples': 'histogram-chart',
    'chart-scatter-examples': 'scatter-chart', 'chart-heatmap-examples': 'heatmap-chart',
    'chart-radial-examples': 'pie-chart', 'chart-structure-examples': 'hierarchy-chart',
    'chart-candlestick-examples': 'candlestick-chart', 'chart-combination-examples': 'combo-chart',
  }
  const slug = sections[id]
  return relocatedChartExample(id) ?? (slug ? { slug, id: 'usage' } : undefined)
}
