import { createApp, h, nextTick, shallowRef } from 'vue';
import { hitTestChartProjection } from '@sectile/chart/query';
import {
  ChartAxisView, ChartCartesian, ChartNavigation, ChartPanControl, ChartPlot, ChartRenderer,
  ChartResetView, ChartRoot, ChartScatter, ChartViewControls, ChartXAxis, ChartYAxis, ChartZoomControl,
} from '@sectile/vue/chart';

export async function mountChartNavigationFixture() {
  const host = document.body.appendChild(document.createElement('div'));
  const data = shallowRef([{ id: 1, time: 0, value: 25 }, { id: 2, time: 120_000, value: 75 }]);
  const trailing = { kind: 'duration', milliseconds: 600_000 };
  const navigationEvents = [];
  const errors = [];
  const clicks = [];
  let slot;
  let pointerID;
  const app = createApp({
    render: () => h(ChartRoot, {
      style: { width: '260px', height: '160px' },
      onError: (error) => errors.push(String(error)),
      dom: { renderer: 'canvas2d', onPointerNavigationChange: (value) => navigationEvents.push(value?.mode ?? null) },
    }, { default: (value) => {
      slot = value;
      return [
        h(ChartCartesian, null, () => [
          h(ChartXAxis, { id: 'x', scale: 'temporal', field: 'time' }, () => h(ChartAxisView, { trailing, update: 'follow-end' })),
          h(ChartYAxis, { id: 'y', field: 'value' }, () => h(ChartAxisView)),
          h(ChartScatter, { id: 'series', xAxis: 'x', yAxis: 'y', data: data.value }),
          h(ChartNavigation, { axes: ['x'], drag: 'pan', keyboard: true }),
          h(ChartViewControls, { axis: 'x' }, () => [
            h(ChartPanControl, { id: 'pointer-pan', direction: 'forward' }),
            h(ChartZoomControl, { id: 'pointer-zoom', direction: 'in' }),
            h(ChartResetView, { id: 'pointer-reset', to: 'latest' }),
            h(ChartZoomControl, { id: 'independent-zoom', axis: 'y', direction: 'in' }),
          ]),
        ]),
        h(ChartPlot, null, () => h(ChartRenderer, { style: { width: '260px', height: '160px' } })),
      ];
    } }),
  });
  app.mount(host);
  await nextTick();
  await nextTick();
  const canvas = host.querySelector('canvas');
  canvas.addEventListener('pointerdown', (event) => { pointerID = event.pointerId; });
  canvas.addEventListener('click', (event) => { clicks.push(event.isTrusted); });
  return {
    hit() {
      const box = canvas.getBoundingClientRect();
      for (let y = 1; y < box.height; y += 1) for (let x = 24; x < box.width - 24; x += 1) {
        const hit = hitTestChartProjection(slot.projection, { x, y, radius: 0, maximumHits: 1 })[0];
        if (hit?.kind === 'datum') return { x: box.left + x, y: box.top + y, id: hit.id };
      }
      throw new Error('Chart fixture expected a selectable datum');
    },
    async append(time) {
      data.value = [...data.value, { id: data.value.length + 1, time, value: 55 }];
      await nextTick();
      await nextTick();
    },
    async state() {
      await nextTick();
      const state = slot.controller.getSnapshot().state;
      return {
        view: state.view.axes[0].visible, independentView: state.view.axes[1].visible, selection: state.selection.ids,
        count: slot.controller.getDefinition().diagnostics.resolvedDatums,
        navigation: slot.pointerNavigation, capture: pointerID !== undefined && canvas.hasPointerCapture(pointerID),
        clicks: [...clicks], navigationEvents: [...navigationEvents], errors: [...errors],
      };
    },
    cancel() { canvas.dispatchEvent(new PointerEvent('pointercancel', { pointerId: pointerID })); },
    dispose() { app.unmount(); host.remove(); },
  };
}
