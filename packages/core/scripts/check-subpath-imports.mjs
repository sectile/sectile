import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { resolve, join } from 'node:path'
import { tmpdir } from 'node:os'

const directory = await mkdtemp(join(tmpdir(), 'sectile-subpaths-'))
const typescriptCLI = resolve('node_modules/typescript/lib/tsc.js')
try {
  const scope = join(directory, 'node_modules', '@sectile')
  await mkdir(scope, { recursive: true })
  await symlink(resolve('.'), join(scope, 'core'), process.platform === 'win32' ? 'junction' : 'dir')
  await writeFile(join(directory, 'consumer.mjs'), `
    import * as root from '@sectile/core';
    import { createSequence } from '@sectile/core/sequence';
    import { createRange } from '@sectile/core/range';
    import { createIndexSpanSet } from '@sectile/core/index-span';
    import { createSelectionExpression } from '@sectile/core/selection-expression';
    import { createMetricIndex } from '@sectile/core/metric-index';
    import { createRect } from '@sectile/core/geometry';
    import { solveAnchoredLayout } from '@sectile/core/anchored-layout';
    import { createRgba8 } from '@sectile/core/color';
    import { parseColorText } from '@sectile/core/color-text';
    import { createGrid } from '@sectile/core/grid';
    import { createTree } from '@sectile/core/tree';
    import { unwrap } from '@sectile/core/result';
    import { createSelectionState } from '@sectile/core/selection';
    import { createListboxState } from '@sectile/core/listbox';
    import { createComboboxState } from '@sectile/core/combobox';
    import { createSliderState } from '@sectile/core/slider';
    import { createTreeViewState } from '@sectile/core/tree-view';
    import { createTreeGridModel, createTreeGridModelFromRows } from '@sectile/core/tree-grid';
    import { createRevisionSnapshot } from '@sectile/core/revision';
    import { createTextEditingState } from '@sectile/core/text';
    if (Object.keys(root).length !== 0) throw new Error('root runtime is not empty');
    for (const value of [createSequence, createRange, createIndexSpanSet, createSelectionExpression, createMetricIndex, createRect, solveAnchoredLayout, createRgba8, parseColorText, createGrid, createTree, unwrap, createSelectionState, createListboxState, createComboboxState, createSliderState, createTreeViewState, createTreeGridModel, createTreeGridModelFromRows, createRevisionSnapshot, createTextEditingState]) {
      if (typeof value !== 'function') throw new Error('missing runtime export');
    }
  `)
  const runtime = spawnSync(process.execPath, ['consumer.mjs'], { cwd: directory, encoding: 'utf8' })
  assert.equal(runtime.status, 0, runtime.stderr)
  await writeFile(join(directory, 'consumer.ts'), `
    import type { CoreErrorCode, Result } from '@sectile/core';
    import type { SemanticController } from '@sectile/core/adapter-runtime';
    import { createSequence, type Sequence } from '@sectile/core/sequence';
    import { createRange, type QuantizedRange } from '@sectile/core/range';
    import { createIndexSpanSet, type IndexSpanSet } from '@sectile/core/index-span';
    import { createSelectionExpression, type SelectionExpression } from '@sectile/core/selection-expression';
    import { createMetricIndex, type MetricIndex } from '@sectile/core/metric-index';
    import { createRect, type Rect } from '@sectile/core/geometry';
    import { solveAnchoredLayout, type AnchoredLayout } from '@sectile/core/anchored-layout';
    import { createRgba8, type Rgba8 } from '@sectile/core/color';
    import { parseColorText } from '@sectile/core/color-text';
    import { createGrid, type Grid } from '@sectile/core/grid';
    import { createTree, type Tree } from '@sectile/core/tree';
    import { createSelectionState, type SelectionState } from '@sectile/core/selection';
    import { createListboxState, type ListboxState } from '@sectile/core/listbox';
    import { createComboboxItems, createComboboxState, type ComboboxState } from '@sectile/core/combobox';
    import { createSliderState, type SliderState } from '@sectile/core/slider';
    import { createTreeViewState, type TreeViewState } from '@sectile/core/tree-view';
    import { createTreeGridModel, createTreeGridModelFromRows, type TreeGridModel, type TreeGridRowInput } from '@sectile/core/tree-grid';
    import { createRevisionSnapshot, type RevisionSnapshot } from '@sectile/core/revision';
    import { createTextEditingState, type TextEditingState } from '@sectile/core/text';
    const a: Sequence<string> = createSequence(['a']);
    const b: QuantizedRange = createRange({ origin: '0', step: '1', count: 1 });
    const spanSet: IndexSpanSet = createIndexSpanSet([{ start: 0, endExclusive: 1 }]);
    const selectionExpression: SelectionExpression<string> = createSelectionExpression('explicit', ['a']);
    const metricIndex: MetricIndex<string> = createMetricIndex([{ id: 'a', coordinates: [0, 1] }]);
    const rect: Rect = createRect({ x: 0, y: 0, width: 10, height: 10 });
    const anchored: AnchoredLayout = solveAnchoredLayout({ reference: rect, floating: { width: 2, height: 2 }, boundary: rect });
    const color: Rgba8 = createRgba8(51, 102, 153);
    const parsedColorResult = parseColorText('#336699');
    if (!parsedColorResult.ok) throw new Error(parsedColorResult.error.message);
    const parsedColor: Rgba8 = parsedColorResult.value;
    const c: Grid<string> = createGrid([['a']]);
    const d: Tree<string> = createTree([{ id: 'a', parentID: null }]);
    const selectionResult = createSelectionState(a, 'multiple');
    if (!selectionResult.ok) throw new Error(selectionResult.error.message);
    const selection: SelectionState<string> = selectionResult.value;
    const e: ListboxState<string> = createListboxState(a);
    const f: RevisionSnapshot<string> = createRevisionSnapshot('state');
    const g: SliderState = createSliderState(b);
    const h: TreeViewState<string> = createTreeViewState(d);
    const i: ComboboxState<string> = createComboboxState(createComboboxItems([{ id: 'a', label: 'A' }]));
    const j: TextEditingState = createTextEditingState();
    const k: TreeGridModel<string, string> = createTreeGridModel(d, c, ['a']);
    const rows: readonly TreeGridRowInput<string, string>[] = [{ id: 'a', parentID: null, cells: ['a'] }];
    const l: TreeGridModel<string, string> = createTreeGridModelFromRows(rows);
    declare const failure: Result<number, 'no-cursor'>;
    if (!failure.ok) {
      const code: 'no-cursor' = failure.error.code;
      void code;
    }
    declare const controller: SemanticController<string, string, string>;
    const customFailure = controller.reject('consumer-invented-error', 'consumer failure');
    if (!customFailure.ok) {
      const customCode: 'consumer-invented-error' = customFailure.error.code;
      void customCode;
    }
    // @ts-expect-error Core codes remain a closed package-local contract
    const unknownCoreCode: CoreErrorCode = 'consumer-invented-error';
    void [a, b, spanSet, selectionExpression, metricIndex, rect, anchored, color, parsedColor, c, d, selection, e, f, g, h, i, j, k, l, unknownCoreCode];
  `)
  await writeFile(join(directory, 'tsconfig.json'), JSON.stringify({
    compilerOptions: {
      target: 'ES2022', module: 'NodeNext', moduleResolution: 'NodeNext', strict: true,
      skipLibCheck: false, noEmit: true,
    },
    files: ['consumer.ts'],
  }))
  const typecheck = spawnSync(process.execPath, [typescriptCLI, '--project', 'tsconfig.json', '--pretty', 'false'], {
    cwd: directory,
    encoding: 'utf8',
  })
  assert.equal(typecheck.status, 0, `${typecheck.stdout}\n${typecheck.stderr}`)
  console.log(JSON.stringify({ status: 'passed', subpaths: 21, typeConsumer: 'passed' }, null, 2))
} finally {
  await rm(directory, { recursive: true, force: true })
}
