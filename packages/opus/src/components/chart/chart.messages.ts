export interface ChartMessages {
  /** Series name of heatmap values without a value label or field name. */
  readonly value: string
  /** Waterfall legend entries. */
  readonly increase: string
  readonly decrease: string
  readonly total: string
  /** Candlestick price names, used in the tooltip and each candle's accessible label. */
  readonly open: string
  readonly high: string
  readonly low: string
  readonly close: string
  /** Candlestick legend entry of a candle that closes above its open. */
  readonly rise: string
  /** Candlestick legend entry of a candle that closes below its open. */
  readonly fall: string
  /** Series name of the candlestick prices. */
  readonly price: string
  /** Group of the chart view toolbar. */
  readonly viewControls: string
  /** View toolbar buttons of one axis, named by the axis label. */
  readonly panBackward: (axis: string) => string
  readonly panForward: (axis: string) => string
  readonly zoomIn: (axis: string) => string
  readonly zoomOut: (axis: string) => string
  readonly resetView: (axis: string) => string
  /** Tooltip description of a box plot datum. */
  readonly median: (value: string) => string
  /** Box plot tooltip rows, in summary order: lower whisker, first quartile, median, third quartile, upper whisker. */
  readonly boxSummary: readonly [string, string, string, string, string]
  /** Tooltip description of a waterfall change: the signed change and the balance after it. */
  readonly runningTotal: (change: string, total: string) => string
}

export const chartMessages: ChartMessages = {
  value: 'Value',
  increase: 'Increase',
  decrease: 'Decrease',
  total: 'Total',
  open: 'Open',
  high: 'High',
  low: 'Low',
  close: 'Close',
  rise: 'Up',
  fall: 'Down',
  price: 'Price',
  viewControls: 'Chart controls',
  panBackward: axis => `${axis} Pan backward`,
  panForward: axis => `${axis} Pan forward`,
  zoomIn: axis => `${axis} Zoom in`,
  zoomOut: axis => `${axis} Zoom out`,
  resetView: axis => `${axis} Reset view`,
  median: value => `Median ${value}`,
  boxSummary: ['Lower whisker', 'First quartile', 'Median', 'Third quartile', 'Upper whisker'],
  runningTotal: (change, total) => `${change}, running total ${total}`,
}

export const chartMessagesKo: ChartMessages = {
  value: '값',
  increase: '증가',
  decrease: '감소',
  total: '합계',
  open: '시가',
  high: '고가',
  low: '저가',
  close: '종가',
  rise: '상승',
  fall: '하락',
  price: '가격',
  viewControls: '차트 조작',
  panBackward: axis => `${axis} 뒤로 이동`,
  panForward: axis => `${axis} 앞으로 이동`,
  zoomIn: axis => `${axis} 확대`,
  zoomOut: axis => `${axis} 축소`,
  resetView: axis => `${axis} 보기 초기화`,
  median: value => `중앙값 ${value}`,
  boxSummary: ['하단 수염', '1사분위수', '중앙값', '3사분위수', '상단 수염'],
  runningTotal: (change, total) => `${change}, 누계 ${total}`,
}
