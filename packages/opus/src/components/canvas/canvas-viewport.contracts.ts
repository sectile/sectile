import type { MediaPointerAdmission } from '@sectile/vue/media-gesture'
import type { RulerProps } from './ruler-options'

/**
 * How far the center of the sheet lies from the center of the area, in the units of the sheet, and the zoom in percent.
 * It names the same place of the sheet in an area of any size.
 */
export interface CanvasViewportView {
  x: number
  y: number
  zoom: number
}

type ViewportRuler = Omit<RulerProps, 'end' | 'orientation' | 'unit'>

export interface CanvasViewportRulers {
  visible?: boolean
  unit?: string
  x?: ViewportRuler
  y?: ViewportRuler
}

export interface CanvasViewportProps {
  width: number
  height: number
  rulers?: CanvasViewportRulers | undefined
  label?: string | undefined
  fill?: boolean | undefined
  interactive?: boolean | undefined
  controls?: boolean | undefined
  grid?: boolean | undefined
  pixelsPerUnit?: number | undefined
  zoomLimits?: { min: number; max: number } | undefined
  admitPointer?: ((input: MediaPointerAdmission) => boolean) | undefined
}
