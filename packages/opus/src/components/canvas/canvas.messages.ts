export interface CanvasMessages {
  /** Default label of the horizontal ruler. */
  readonly horizontalRuler: string
  /** Default label of the vertical ruler. */
  readonly verticalRuler: string
  /** Default label of an interactive canvas viewport. */
  readonly workArea: string
  /** Group of the viewport zoom buttons. */
  readonly zoomControls: string
  readonly zoomOut: string
  readonly zoomIn: string
  /** Fits the whole work area into the viewport. */
  readonly fit: string
}

export const canvasMessages: CanvasMessages = {
  horizontalRuler: 'Horizontal ruler', verticalRuler: 'Vertical ruler', workArea: 'Work area',
  zoomControls: 'Zoom controls', zoomOut: 'Zoom out', zoomIn: 'Zoom in', fit: 'Fit to view',
}

export const canvasMessagesKo: CanvasMessages = {
  horizontalRuler: '가로 눈금', verticalRuler: '세로 눈금', workArea: '작업 영역',
  zoomControls: '배율 조작', zoomOut: '축소', zoomIn: '확대', fit: '작업 영역에 맞춤',
}
