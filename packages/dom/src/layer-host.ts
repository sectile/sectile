import { getDOMLayerManager, type LayerHostConnection, type LayerHostErrorCode, type LayerHostPolicy, type LayerReservation, type LayerReservationErrorCode } from './overlay/layer/manager.js';
import type { Result } from '@sectile/core/result';
import { paintTopLayer } from './overlay/layer/top-layer.js';

export type { LayerHostConnection, LayerHostErrorCode, LayerHostPolicy, LayerHostTransferErrorCode, LayerReservation, LayerReservationErrorCode } from './overlay/layer/manager.js';

/** Join this element's document paint policy. Does not move nodes or inject CSS. */
export function connectLayerHost(options: { readonly element: HTMLElement; readonly policy: LayerHostPolicy }): Result<LayerHostConnection, LayerHostErrorCode> {
  // The painter enters bundles only through this entry, which every top-layer host uses.
  return getDOMLayerManager(options.element).connectHost(options.policy, paintTopLayer);
}

/** Reserve before asynchronous mounting; the accepting popup consumes the slot. */
export function reserveLayerPresentation(options: { readonly element: HTMLElement; readonly layerHost?: LayerHostConnection }): Result<LayerReservation, LayerReservationErrorCode> {
  return getDOMLayerManager(options.element).reserve(options.layerHost);
}
