import type { MediaPointerAdmission } from '@sectile/vue/media-gesture'
import type { RulerProps } from './ruler-options'

/** Displacement from the viewport center in CSS pixels and zoom in percent. */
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
