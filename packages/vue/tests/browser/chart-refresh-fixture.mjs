import { createChartController } from '@sectile/chart/controller';
import { createChartHierarchyController } from '@sectile/chart/hierarchy';
import { createDOMChart } from '@sectile/dom/chart';
import { ChartCartesian, ChartInterval, ChartPlot, ChartRenderer, ChartRoot, ChartXAxis, ChartYAxis, createChartComponents } from '@sectile/vue/chart';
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

export async function runChartHierarchyScenario() {
  const owner = createChartHierarchyController({ nodes: [
    { id: 'portfolio', parentID: null }, { id: 'team', parentID: 'portfolio' },
    { id: 'other', parentID: 'portfolio', weight: 6 }, { id: 'project', parentID: 'team', weight: 4, label: 'Project alpha' },
    { id: 'empty', parentID: 'team', weight: 0 },
  ] });
  const chart = createChartComponents(owner.controller);
  const host = document.createElement('div');
  document.body.append(host);
  const app = createApp({ render: () => h(chart.Provider, null, () => h(chart.Root, {
    dom: { renderer: 'canvas2d', getAccessibleDatumLabel: (id) => owner.getDatum(id)?.label },
  }, () => h(chart.Plot, null, () => h(chart.Renderer, { style: 'display:block;width:360px;height:240px' })))) });
  app.mount(host);
  try {
    await nextTick();
    const afterPaint = () => new Promise((resolve) => requestAnimationFrame(resolve));
    await afterPaint();
    const list = host.querySelector('[role="listbox"]');
    const root = list.parentElement;
    const project = [...list.children].find((option) => option.textContent === 'Project alpha');
    root.focus();
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }));
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    const focused = document.activeElement === project;
    owner.setRoot('team');
    await afterPaint();
    const retained = list.firstElementChild === project && document.activeElement === project;
    owner.setRoot('other');
    await afterPaint();
    const replaced = list.firstElementChild.textContent === 'other' && document.activeElement === list.firstElementChild;
    owner.setRoot('empty');
    await afterPaint();
    const empty = list.children.length === 0 && document.activeElement === root && !list.hasAttribute('aria-activedescendant');
    return { ok: focused && retained && replaced && empty, focused, retained, replaced, empty };
  } finally {
    app.unmount(); owner.controller.dispose(); host.remove();
  }
}
