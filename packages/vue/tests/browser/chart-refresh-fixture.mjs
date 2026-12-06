import { createChartController } from '@sectile/chart/controller';
import { createDOMChart } from '@sectile/dom/chart';
import { ChartCartesian, ChartInterval, ChartPlot, ChartRenderer, ChartRoot, ChartXAxis, ChartYAxis } from '@sectile/vue/chart';
import { createApp, h, nextTick } from 'vue';

export function runChartRefreshScenario() {
  const root = document.createElement('section');
  root.style.position = 'relative';
  const canvas = document.createElement('canvas');
  canvas.style.width = '320px';
  canvas.style.height = '200px';
  root.append(canvas);
  document.body.append(root);
  const definition = (today, order = ['Mon', 'Tue', 'Wed']) => ({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'day', orientation: 'x', scale: 'categorical', domain: { kind: 'categorical', values: ['Mon', 'Tue', 'Wed'] } },
      { id: 'count', orientation: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 10 } },
    ] },
    layers: [{ id: 'orders', kind: 'bar', xAxis: 'day', yAxis: 'count', data: order.map((id) => ({ id, x: id, y: id === 'Mon' ? today : 5 })) }],
  });
  const controller = createChartController({ definition: definition(3) });
  const labels = new Map([['Mon', 'Monday'], ['Tue', 'Tuesday'], ['Wed', 'Wednesday']]);
  const connection = createDOMChart({ root, canvas, controller, renderer: 'canvas2d', getAccessibleDatumLabel: (id) => labels.get(id) });
  const svg = root.querySelector('svg');
  const list = root.querySelector('[role="listbox"]');
  const [monday, tuesday, wednesday] = list.children;
  const observer = new MutationObserver(() => {});
  const changes = { attributes: true, childList: true, characterData: true, subtree: true };
  observer.observe(svg, changes);
  observer.observe(list, changes);
  try {
    const update = controller.replaceDefinition(definition(6));
    connection.flush();
    const markOnlyMutations = observer.takeRecords().length;
    const identityRetained = list.children[0] === monday && list.children[1] === tuesday && list.children[2] === wednesday;
    labels.set('Mon', 'Updated Monday');
    connection.refresh();
    const labelChanges = observer.takeRecords();
    const oneLabelChanged = labelChanges.length > 0 && labelChanges.every(({ target }) => target === monday || monday.contains(target));

    root.focus();
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }));
    const focusedByKeyboard = document.activeElement === monday && list.getAttribute('aria-activedescendant') === monday.id;
    const removed = controller.replaceDefinition(definition(6, ['Wed', 'Tue']));
    connection.flush();
    const next = list.querySelector('[aria-current="true"]');
    const focusReconciled = document.activeElement === (next ?? root)
      && list.getAttribute('aria-activedescendant') === (next?.id ?? null)
      && list.children[0] === wednesday && list.children[1] === tuesday && !monday.isConnected;
    return { ok: update.ok && removed.ok && markOnlyMutations === 0 && identityRetained && oneLabelChanged && focusedByKeyboard && focusReconciled,
      markOnlyMutations, identityRetained, oneLabelChanged, focusedByKeyboard, focusReconciled };
  } finally {
    observer.disconnect(); connection.disconnect(); controller.dispose(); root.remove();
  }
}

export async function runChartIntervalScenario() {
  const host = document.createElement('div');
  document.body.append(host);
  let projection;
  let controller;
  const diagnostics = [];
  const data = [{ id: 'long', start: new Date(0), end: 90, lane: 'Build' }, { id: 'review', start: 50, end: 50, lane: 'Review' }];
  const app = createApp({ render: () => h(ChartRoot, {
    dom: { renderer: 'canvas2d', onProjectionChange: (value) => { projection = value; } },
    onError: (error) => diagnostics.push(String(error)),
  }, ({ controller: owner }) => {
    controller = owner;
    return [
      h(ChartCartesian, null, () => [
        h(ChartXAxis, { id: 'time', scale: 'temporal' }),
        h(ChartYAxis, { id: 'lane', scale: 'categorical' }),
        h(ChartInterval, { id: 'jobs', data, xAxis: 'time', yAxis: 'lane' }),
      ]),
      h(ChartPlot, null, () => h(ChartRenderer, { style: 'display:block;width:360px;height:240px' })),
    ];
  }) });
  app.mount(host);
  try {
    await nextTick();
    const batch = projection?.batches[0];
    if (batch?.type !== 'rectangle') return { ok: false, diagnostics };
    const canvas = host.querySelector('canvas');
    const { left, top } = canvas.getBoundingClientRect();
    const [x, y, width, height] = batch.rectangles;
    canvas.dispatchEvent(new MouseEvent('click', { clientX: left + x + width / 2, clientY: top + y + height / 2, bubbles: true }));
    const selected = controller.getSnapshot().state.selection.ids;
    return { ok: diagnostics.length === 0 && selected?.[0] === 'long' && batch.rectangles[6] === 1, diagnostics, selected };
  } finally {
    app.unmount(); host.remove();
  }
}
