import type { ApiNotes } from "./catalog-reference.ts";

const rowId = "행의 고유 키를 반환합니다. 생략하면 행의 id 또는 배열 인덱스를 사용합니다.";
const legend = "차트의 색과 대응하는 범례를 표시합니다.";
const axis = "필드, 스케일, 범위, 눈금과 단위 등 축의 표시 방식을 지정합니다.";
const axisDisplay = "축의 범위, 눈금 수, 라벨과 단위를 설정합니다.";
const category = "범주 값을 읽을 필드입니다. 문자열과 숫자를 사용할 수 있습니다.";

interface ChartCatalogEntry {
  slug: string;
  title: string;
  description: string;
  primary: string;
  examples?: readonly string[];
  api: ApiNotes;
}

export const chartCatalog: readonly ChartCatalogEntry[] = [
  {
    slug: "heatmap-chart", title: "HeatmapChart", description: "행과 열의 값을 색상으로 비교합니다.", primary: "chart-heatmap",
    examples: ["chart-aggregate-heatmap", "chart-live-heatmap"],
    api: { data: "열, 행과 수치를 담은 관측값 배열입니다. 기본 필드는 x, y, value입니다.", x: axis, y: axis, value: "셀의 색을 정할 수치 필드입니다.",
      "value-label": "색 범례와 툴팁에 사용할 값의 이름입니다.", reduction: "같은 셀에 있는 관측값을 합계, 평균, 최솟값 또는 최댓값으로 집계합니다.",
      legend, "format-tick": "축의 눈금 텍스트를 바꿉니다. undefined는 기본 서식을, 빈 문자열은 숨김을 의미합니다.", "get-id": rowId },
  },
  {
    slug: "calendar-heatmap", title: "CalendarHeatmap", description: "날짜별 값을 주차와 요일로 배치해 활동을 비교합니다.", primary: "chart-calendar-heatmap",
    api: { data: "기본 필드인 date와 value로 날짜와 값을 받습니다. 같은 UTC 날짜의 값은 합산합니다.",
      date: "날짜를 읽을 필드입니다. Date, epoch 밀리초, YYYY-MM-DD 형식의 문자열을 받습니다.", value: "날짜별로 합산할 수치 필드입니다.",
      "value-label": "색 범례에서 사용할 값의 이름입니다.", "week-starts-on": "0은 일요일, 1은 월요일부터 한 주를 시작합니다. 기본값은 1입니다.", legend },
  },
  {
    slug: "pie-chart", title: "PieChart", description: "전체에서 차지하는 비중을 원형이나 도넛으로 표시합니다.", primary: "chart-pie",
    examples: ["chart-pie-distribution", "chart-donut", "chart-donut-top-share", "chart-live-donut", "chart-provider"],
    api: { data: "범주와 수치를 담은 배열입니다. 기본 필드는 label과 value입니다. 양수 값이 원의 각도를 결정합니다.", category, value: "조각의 크기를 정할 수치 필드입니다.",
      "inner-radius": { description: "0부터 1 미만의 비율입니다. 0보다 큰 값을 지정하면 가운데가 빈 도넛을 그립니다.", example: "chart-donut" },
      "outer-radius": "그릴 수 있는 전체 반지름에 대한 바깥쪽 반지름의 비율입니다. 안쪽 반지름보다 커야 합니다.",
      center: { description: "도넛 가운데 요약의 라벨과 값을 지정합니다. 값을 생략하면 양수 값의 합계를 표시합니다.", example: "chart-donut" }, legend, "get-id": rowId },
  },
  {
    slug: "scatter-chart", title: "ScatterChart", description: "두 값의 관계를 점으로 표시하고 점 크기로 세 번째 값을 비교합니다.", primary: "chart-scatter",
    examples: ["chart-bubble", "chart-log-scatter", "chart-density", "chart-scatter-selection", "chart-live-scatter"],
    api: { data: "각 점의 X축과 Y축 값을 담은 관측값 배열입니다. 기본 필드는 x와 y입니다.", x: axis, y: axis,
      size: { description: "점의 넓이를 정할 필드와 최대 반지름을 지정합니다.", example: "chart-bubble" },
      density: { description: "가까운 점을 모아 밀도를 표시합니다.", example: "chart-density" }, "get-id": rowId },
  },
  {
    slug: "candlestick-chart", title: "CandlestickChart", description: "날짜별 시가, 고가, 저가와 종가를 봉으로 비교합니다.", primary: "chart-candlestick-history",
    examples: ["chart-candlestick"],
    api: { data: "date, open, high, low, close를 가진 배열입니다. 날짜는 Date 또는 epoch 밀리초를 받습니다.",
      "x-axis": axisDisplay, "y-axis": axisDisplay, legend },
  },
  {
    slug: "histogram-chart", title: "HistogramChart", description: "수치 관측값을 구간별로 집계해 분포를 그립니다.", primary: "chart-histogram",
    api: { data: "구간별로 집계할 원본 수치 배열입니다.", "bin-width": "양수 구간 너비입니다. 생략하면 관측값에서 계산합니다. 한 번에 표시하는 구간 수에 맞춰 너비를 늘릴 수 있습니다.",
      "x-axis": axisDisplay, "y-axis": axisDisplay },
  },
  {
    slug: "box-plot-chart", title: "BoxPlotChart", description: "범주별 중앙값과 사분위수, 수염을 한눈에 비교합니다.", primary: "chart-box-plot",
    api: { data: "범주와 각 범주의 분포 요약을 담은 행 배열입니다. 기본 필드는 category와 summary입니다.", category,
      summary: "아래 수염, 제1사분위수, 중앙값, 제3사분위수, 위 수염을 그 순서로 담은 필드입니다.",
      "category-axis": axisDisplay, "value-axis": axisDisplay, "get-id": rowId },
  },
  {
    slug: "band-chart", title: "BandChart", description: "시점별 하한과 상한 사이를 띠로 표시합니다.", primary: "chart-band",
    api: { data: "X값, 하한과 상한을 담은 행 배열입니다. 기본 필드는 x, lower, upper입니다.", x: axis, y: axisDisplay,
      lower: "띠의 하한을 읽을 수치 필드입니다.", upper: "띠의 상한을 읽을 수치 필드입니다. 하한이나 상한이 비어 있으면 해당 구간을 비웁니다.", "get-id": rowId },
  },
  {
    slug: "interval-chart", title: "IntervalChart", description: "업무나 사건의 시작과 종료를 가로 구간으로 그립니다.", primary: "chart-interval",
    api: { data: "각 업무의 분류와 시간 범위를 담은 배열입니다. 기본 필드는 lane, start, end입니다.", lane: "가로 구간을 배치할 행의 범주 필드입니다.",
      start: "시작 시간을 읽을 Date 또는 epoch 밀리초 필드입니다.", end: "종료 시간을 읽을 Date 또는 epoch 밀리초 필드입니다.",
      "time-axis": axisDisplay, "lane-axis": axisDisplay, grid: "플롯에 표시할 보조선의 방향을 지정합니다. `none`으로 숨길 수 있습니다.", "get-id": rowId },
  },
  {
    slug: "waterfall-chart", title: "WaterfallChart", description: "기초값에서 항목별 증감을 거쳐 합계가 바뀌는 과정을 그립니다.", primary: "chart-waterfall",
    api: { data: "범주별 증감, 중간 합계 또는 최종 합계를 담은 배열입니다. 기본 필드는 category, delta, role입니다.", category, delta: "각 범주에서 더하거나 뺄 수치 필드입니다.",
      role: "change, subtotal, total을 읽을 필드입니다. 행에 값이 없으면 증감으로 처리합니다.", "opening-value": "첫 번째 증감에 적용할 기초값입니다.",
      "category-axis": axisDisplay, "value-axis": axisDisplay, legend, grid: "플롯에 표시할 보조선의 방향을 지정합니다. `none`으로 숨길 수 있습니다.", "get-id": rowId },
  },
  {
    slug: "hierarchy-chart", title: "HierarchyChart", description: "계층 데이터의 비중을 트리맵이나 선버스트로 표시합니다.", primary: "chart-hierarchy",
    api: { data: "고유 ID, 부모 ID, 이름과 가중치를 담은 노드 배열입니다.", layout: "트리맵(treemap) 또는 선버스트(sunburst)를 지정합니다.",
      "root-id": "현재 화면에서 루트로 사용할 노드의 ID입니다.", "visible-depth": "루트 아래에 표시할 계층 깊이입니다." },
  },
  {
    slug: "sankey-chart", title: "SankeyChart", description: "단계 사이의 이동량을 연결선의 너비로 비교합니다.", primary: "chart-sankey",
    api: { data: "노드가 속한 순서 있는 단계(stages)와 시작, 도착, 가중치를 가진 연결(links)을 전달합니다." },
  },
  {
    slug: "radar-chart", title: "RadarChart", description: "공통 범위에서 여러 지표의 값을 방사형으로 비교합니다.", primary: "chart-radar",
    api: { data: "지표(spokes), 공통 수치 범위(domain), 지표별 값이 들어 있는 계열(series)을 전달합니다.", legend },
  },
  {
    slug: "combo-chart", title: "ComboChart", description: "한 플롯에서 막대, 선, 점을 조합하고 보조 Y축을 사용할 수 있습니다.", primary: "chart-combination",
    examples: ["chart-pareto", "chart-combination-update"],
    api: { data: "공통 X값과 각 계열의 값을 하나의 행에 담은 배열입니다. 공통 X값의 기본 필드는 x입니다.",
      series: "필드와 계열 이름, 막대(bar), 선(line), 점(scatter) 중 그릴 형태와 값을 표시할 Y축을 지정합니다.",
      x: axis, y: axisDisplay, "secondary-y": { description: "axis를 secondary로 지정한 계열의 오른쪽 Y축입니다.", example: "chart-pareto" },
      legend, "get-id": rowId, grid: "표시할 보조선 방향입니다.",
      "format-tick": "축 눈금 텍스트를 바꿉니다.", "tooltip-group": "공유 툴팁에서 축 값을 묶을 그룹을 지정합니다." },
  },
];

export const chartGuideSlugs = ["line-chart", "bar-chart", ...chartCatalog.map(({ slug }) => slug)];

export const chartTimeSection = { section: "over-time", heading: { title: "데이터 갱신" } } as const;
export const chartMembershipSection = { section: "data-membership", heading: { title: "항목 추가와 제거" } } as const;

const timelineExamples: Readonly<Record<string, readonly [string, string, readonly string[]]>> = {
  chart: ["최근 관측 구간 이동", "새 관측이 오른쪽에 들어오면 가장 오래된 관측이 왼쪽에서 빠집니다.", ["14:10", "14:20", "14:30", "14:40", "14:50"]],
  "line-chart": ["월별 매출 전망 다시 보기", "전망을 갱신할 때마다 같은 다섯 달의 예상 매출이 움직입니다. 고정된 목표선과 차이를 비교합니다.", ["초기 전망", "수요 반영", "지역별 조정", "계약 재검토", "최종 전망"]],
  "bar-chart": ["시간대별 주문 구성", "시간대가 바뀔 때 매장 주문과 배달 주문이 전체에서 차지하는 비중을 비교합니다.", ["11:00", "12:00", "13:00", "14:00", "15:00"]],
  "heatmap-chart": ["혼잡한 구역의 이동", "시간대가 바뀌면 혼잡한 좌석 구역이 이동합니다. 같은 좌석 배치에서 색이 진해지는 곳을 확인합니다.", ["09:00", "11:00", "13:00", "15:00", "17:00"]],
  "calendar-heatmap": ["표시할 작업 주차 바꾸기", "기간을 바꾸면 주차 열이 들어오거나 빠집니다. 겹치는 날짜에는 같은 작업 기록이 표시됩니다.", ["1–2주차", "1–4주차", "3–5주차", "4–5주차", "2–4주차"]],
  "pie-chart": ["달마다 달라지는 방문 경로", "유입이 늘어도 각 경로의 비중이 같은 방향으로 바뀌지는 않습니다. 도넛 조각과 전체 방문 수를 함께 확인합니다.", ["4월", "5월", "6월", "7월", "8월"]],
  "scatter-chart": ["트래픽 변동에 따른 응답 시간과 가용성", "같은 서비스의 점이 이동하고 요청량에 따라 원 넓이가 달라집니다.", ["09:00", "10:00", "11:00", "12:00", "13:00"]],
  "candlestick-chart": ["장중에 움직이는 현재 봉", "같은 거래일의 고가, 저가, 종가가 갱신됩니다. 상승하던 봉이 하락으로 바뀌었다가 반등하는 모습을 확인합니다.", ["09:00", "10:30", "12:00", "14:00", "종가 확정"]],
  "histogram-chart": ["배포 이후 응답 시간 분포", "같은 너비의 구간에서 늦은 응답이 줄고 빠른 구간에 관측이 모이는 과정을 봅니다.", ["배포 직전", "10분 후", "20분 후", "30분 후", "40분 후"]],
  "box-plot-chart": ["매주 달라지는 응답 시간 편차", "같은 축에서 주차별 중앙값과 사분위 범위가 얼마나 줄어드는지 확인합니다.", ["1주차", "2주차", "3주차", "4주차", "5주차"]],
  "band-chart": ["새 예보가 반영되는 범위", "한파와 기온 반등이 반영되면 같은 날짜의 예상 범위가 이동하고 폭도 달라집니다.", ["초기 예보", "한파 반영", "기온 반등", "고온 확인", "최종 예보"]],
  "interval-chart": ["대응 작업의 시작과 종료 갱신", "같은 세 작업의 시작과 종료가 조정되면서 막대가 이동하거나 길어집니다.", ["초기 계획", "분석 연장", "복구 지연", "검증 연장", "최종 일정"]],
  "waterfall-chart": ["마감까지 바뀌는 현금 잔액", "수입과 지출이 갱신될 때 증감 막대의 시작점과 최종 잔액이 함께 움직입니다.", ["월요일", "화요일", "수요일", "목요일", "금요일"]],
  "hierarchy-chart": ["분기별 예산 배분", "같은 부문이 차지하는 사각형의 면적이 분기마다 어떻게 바뀌는지 비교합니다.", ["1분기", "2분기", "3분기", "4분기", "연말 조정"]],
  "sankey-chart": ["주차별 가입 경로", "유입 경로와 가입 결과는 유지한 채 각 경로의 인원만 바뀝니다. 가장 많이 늘어난 흐름을 찾습니다.", ["1주차", "2주차", "3주차", "4주차", "5주차"]],
  "radar-chart": ["서비스 지표의 개선 추적", "기준선은 고정되어 있고 서비스 점수만 주차별로 바뀝니다. 개선된 지표와 아직 뒤처진 지표를 비교합니다.", ["1주차", "2주차", "3주차", "4주차", "5주차"]],
  "combo-chart": ["처리량과 오류율의 동시 변화", "막대는 처리 건수, 선은 오른쪽 축의 오류율입니다. 부하가 늘어나는 동안 오류율이 어떻게 변하는지 확인합니다.", ["09:00", "10:00", "11:00", "12:00", "13:00"]],
};

export function chartTimeExample(slug: string) {
  const entry = timelineExamples[slug];
  if (!entry) throw new Error(`Missing time example for ${slug}`);
  const [title, description, timeline] = entry;
  const section = slug === "calendar-heatmap" || slug === "chart" ? chartMembershipSection.section : chartTimeSection.section;
  return { id: `${slug}-timeline`, section, title, description, timeline };
}

export function chartMembershipExamples(slug: string) {
  const section = chartMembershipSection.section;
  if (slug === "interval-chart") return [{ id: "interval-chart-membership", section, title: "대응 작업 추가와 제거",
    description: "새 작업을 표시하거나 종료된 작업을 제거합니다. 남아 있는 작업의 시작과 종료는 그대로 유지됩니다.",
    timeline: ["분석과 복구", "검증과 안내 추가", "분석 종료", "안내 종료", "검증만 표시"] }];
  if (slug === "candlestick-chart") return [{ id: "candlestick-chart-membership", section, title: "다음 거래일 봉 추가하기",
    description: "표시 기간을 옮기면 새 거래일의 봉이 들어오고 지난 거래일의 봉이 빠집니다. 남은 봉의 거래 가격은 유지됩니다.",
    timeline: ["8월 10–12일", "8월 10–14일", "8월 12–15일", "8월 13–16일", "8월 14–16일"] }];
  return [];
}

const exampleLocations = new Map(chartCatalog.flatMap(({ slug, primary, examples }) => [
  [primary, { slug, id: "basic-example" }] as const,
  ...(examples ?? []).map(id => [id, { slug, id }] as const),
]));
exampleLocations.set("chart-cumulative", { slug: "line-chart", id: "chart-cumulative" });

export function relocatedChartExample(id: string) {
  return exampleLocations.get(id);
}

export function chartArchiveDestination(id: string) {
  const sections: Readonly<Record<string, string>> = {
    "chart-range-examples": "band-chart", "chart-distribution-examples": "histogram-chart",
    "chart-scatter-examples": "scatter-chart", "chart-heatmap-examples": "heatmap-chart",
    "chart-radial-examples": "pie-chart", "chart-structure-examples": "hierarchy-chart",
    "chart-candlestick-examples": "candlestick-chart", "chart-combination-examples": "combo-chart",
  };
  const slug = sections[id];
  return relocatedChartExample(id) ?? (slug ? { slug, id: "usage" } : undefined);
}
