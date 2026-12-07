import { unwrap } from '@sectile/core/result';
import type { VirtualResult } from '../error.js';
import { fail, ok, validateMaxItems } from '../foundation.js';
import { gapExtentLocation, uniformExtentMetadata } from './extent-metadata.js';

export type Extent =
  | { readonly kind: 'exact'; readonly value: number }
  | { readonly kind: 'estimated'; readonly value: number }
  | { readonly kind: 'unknown'; readonly fallback: number };

export interface ExtentUpdate {
  readonly index: number;
  readonly extent: Extent;
}

export interface ExtentLocation {
  readonly index: number;
  readonly itemOffset: number;
  readonly offsetWithin: number;
  readonly extent: Extent;
}

export interface ExtentIndexOptions {
  readonly maxItems?: number;
}

export interface ExtentIndex {
  readonly size: number;
  readonly totalExtent: number;
  readonly maxItems: number;
  extentAt(index: number): Extent | null;
  slice(start: number, end: number): readonly Extent[] | null;
  offsetAt(index: number): number | null;
  indexAtOffset(offset: number): number | null;
  locateOffset(offset: number): ExtentLocation | null;
  update(updates: readonly ExtentUpdate[]): VirtualResult<ExtentIndex>;
  splice(start: number, deleteCount: number, inserted?: readonly Extent[]): VirtualResult<ExtentIndex>;
  move(from: number, to: number, count?: number): VirtualResult<ExtentIndex>;
}

type Node = Leaf | Run | Branch;
interface Leaf {
  readonly kind: 'leaf';
  readonly entries: readonly Extent[];
  readonly size: number;
  readonly sum: number;
  readonly height: 1;
}
interface Run {
  readonly kind: 'run';
  readonly entry: Extent;
  readonly size: number;
  readonly sum: number;
  readonly height: 1;
}
interface Branch {
  readonly kind: 'branch';
  readonly left: Node;
  readonly right: Node;
  readonly size: number;
  readonly sum: number;
  readonly height: number;
}

const LEAF_SIZE = 64;

export function createExtentIndex(
  extents: readonly Extent[],
  options: ExtentIndexOptions = {},
): ExtentIndex {
  return unwrap(tryCreateExtentIndex(extents, options));
}

export function tryCreateExtentIndex(
  extents: readonly Extent[],
  options: ExtentIndexOptions = {},
): VirtualResult<ExtentIndex> {
  const maxItems = options.maxItems ?? 1_000_000;
  const ceilingError = validateMaxItems(maxItems);
  if (ceilingError !== null) return { ok: false, error: ceilingError };
  if (extents.length > maxItems) {
    return fail('resource-rejection', 'extent-index-ceiling-exceeded', 'Extent index exceeds maxItems.', {
      size: extents.length,
      maxItems,
    });
  }
  const validated = validateExtents(extents);
  if (!validated.ok) return validated;
  return createCheckedIndex(build(validated.value), maxItems);
}

/**
 * Creates an extent index backed by one shared extent and sparse overrides.
 * This avoids allocating one extent entry per item when a large collection
 * starts from the same fixed or estimated size.
 */
export function createUniformExtentIndex(
  size: number,
  extent: Extent,
  options: ExtentIndexOptions = {},
): ExtentIndex {
  return unwrap(tryCreateUniformExtentIndex(size, extent, options));
}

export function tryCreateUniformExtentIndex(
  size: number,
  extent: Extent,
  options: ExtentIndexOptions = {},
): VirtualResult<ExtentIndex> {
  const maxItems = options.maxItems ?? 1_000_000;
  const ceilingError = validateMaxItems(maxItems);
  if (ceilingError !== null) return { ok: false, error: ceilingError };
  if (!Number.isSafeInteger(size) || size < 0) {
    return fail('construction', 'extent-index-size-invalid', 'Extent index size must be a non-negative safe integer.', {
      size,
    });
  }
  if (size > maxItems) {
    return fail('resource-rejection', 'extent-index-ceiling-exceeded', 'Extent index exceeds maxItems.', {
      size,
      maxItems,
    });
  }
  const validated = validateExtent(extent);
  if (!validated.ok) return validated;
  return createCheckedIndex(size === 0 ? null : run(validated.value, size), maxItems);
}

function createCheckedIndex(root: Node | null, maxItems: number): VirtualResult<ExtentIndex> {
  if (!Number.isFinite(root?.sum ?? 0)) {
    return fail('construction', 'extent-invalid', 'Extent index aggregate must remain finite.');
  }
  return ok(createIndex(root, maxItems));
}

function createIndex(root: Node | null, maxItems: number): ExtentIndex {
  const index = Object.freeze({
    [uniformExtentMetadata]: root?.kind === 'run' ? valueOf(root.entry) : null,
    [gapExtentLocation]: (offset: number, gap: number): number | null =>
      locateOffset(root, offset, gap)?.index ?? null,
    size: root?.size ?? 0,
    totalExtent: root?.sum ?? 0,
    maxItems,
    extentAt: (index: number): Extent | null => extentAt(root, index),
    slice: (start: number, end: number): readonly Extent[] | null => sliceExtents(root, start, end),
    offsetAt: (index: number): number | null => offsetAt(root, index),
    indexAtOffset: (offset: number): number | null => locateOffset(root, offset)?.index ?? null,
    locateOffset: (offset: number): ExtentLocation | null => locateOffset(root, offset),
    update: (updates: readonly ExtentUpdate[]): VirtualResult<ExtentIndex> => updateIndex(index, root, maxItems, updates),
    splice: (
      start: number,
      deleteCount: number,
      inserted: readonly Extent[] = [],
    ): VirtualResult<ExtentIndex> => spliceIndex(root, maxItems, start, deleteCount, inserted),
    move: (from: number, to: number, count = 1): VirtualResult<ExtentIndex> => (
      moveIndex(root, maxItems, from, to, count)
    ),
  });
  return index;
}

function updateIndex(
  current: ExtentIndex,
  root: Node | null,
  maxItems: number,
  updates: readonly ExtentUpdate[],
): VirtualResult<ExtentIndex> {
  const size = root?.size ?? 0;
  const changes: [number, Extent][] = [];
  let ordered = true;
  for (const update of updates) {
    let index: number;
    let extentInput: Extent;
    try {
      index = update.index;
      extentInput = update.extent;
    } catch {
      return fail('transition-rejection', 'extent-index-update-invalid', 'Extent update properties must be readable.');
    }
    if (!Number.isSafeInteger(index) || index < 0 || index >= size) {
      return fail('transition-rejection', 'extent-index-update-invalid', 'Extent update index is outside the domain.', {
        index,
        size,
      });
    }
    const validated = validateExtent(extentInput);
    if (!validated.ok) return validated;
    if (changes.length > 0 && index <= changes[changes.length - 1]![0]) ordered = false;
    changes.push([index, validated.value]);
  }
  const sorted = ordered ? changes : [...new Map(changes)].sort(([left], [right]) => left - right);
  const next = root === null ? null : updateNode(root, 0, sorted, 0, sorted.length);
  return next === root ? ok(current) : createCheckedIndex(next, maxItems);
}

function spliceIndex(
  root: Node | null,
  maxItems: number,
  start: number,
  deleteCount: number,
  inserted: readonly Extent[],
): VirtualResult<ExtentIndex> {
  const size = root?.size ?? 0;
  if (
    !Number.isSafeInteger(start)
    || !Number.isSafeInteger(deleteCount)
    || start < 0
    || deleteCount < 0
    || start > size
    || deleteCount > size - start
  ) {
    return fail('transition-rejection', 'extent-index-splice-invalid', 'Extent splice range is invalid.', {
      start,
      deleteCount,
      size,
    });
  }
  if (inserted.length > maxItems - (size - deleteCount)) {
    return fail('resource-rejection', 'extent-index-ceiling-exceeded', 'Extent splice exceeds maxItems.', {
      size: size - deleteCount + inserted.length,
      maxItems,
    });
  }
  const validated = validateExtents(inserted);
  if (!validated.ok) return validated;
  if (
    root?.kind === 'run'
    && validated.value.every((extent) => sameExtent(extent, root.entry))
  ) {
    const nextSize = size - deleteCount + validated.value.length;
    return createCheckedIndex(nextSize === 0 ? null : run(root.entry, nextSize), maxItems);
  }
  const [before, remainder] = split(root, start);
  const [, after] = split(remainder, deleteCount);
  return createCheckedIndex(join(join(before, build(validated.value)), after), maxItems);
}

function moveIndex(
  root: Node | null,
  maxItems: number,
  from: number,
  to: number,
  count: number,
): VirtualResult<ExtentIndex> {
  const size = root?.size ?? 0;
  if (
    !Number.isSafeInteger(from)
    || !Number.isSafeInteger(to)
    || !Number.isSafeInteger(count)
    || from < 0
    || count < 0
    || from > size
    || count > size - from
    || to < 0
    || to > size - count
  ) {
    return fail(
      'transition-rejection',
      'extent-index-move-invalid',
      'Extent move must identify a valid source and post-removal destination.',
      { from, to, count, size },
    );
  }
  if (root === null || count === 0 || from === to) return createCheckedIndex(root, maxItems);
  const [before, remainder] = split(root, from);
  const [moved, after] = split(remainder, count);
  const withoutMoved = join(before, after);
  const [destinationBefore, destinationAfter] = split(withoutMoved, to);
  return createCheckedIndex(join(join(destinationBefore, moved), destinationAfter), maxItems);
}

function extentAt(root: Node | null, index: number): Extent | null {
  if (root === null || !Number.isSafeInteger(index) || index < 0 || index >= root.size) return null;
  let node = root;
  let local = index;
  while (node.kind === 'branch') {
    if (local < node.left.size) node = node.left;
    else {
      local -= node.left.size;
      node = node.right;
    }
  }
  return node.kind === 'run' ? node.entry : node.entries[local] ?? null;
}

function sliceExtents(root: Node | null, start: number, end: number): readonly Extent[] | null {
  const size = root?.size ?? 0;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || end > size) return null;
  if (start === end || root === null) return Object.freeze([]);
  const output: Extent[] = [];
  collectExtents(root, 0, start, end, output);
  return Object.freeze(output);
}

function collectExtents(node: Node, nodeStart: number, start: number, end: number, output: Extent[]): void {
  const nodeEnd = nodeStart + node.size;
  if (end <= nodeStart || start >= nodeEnd) return;
  if (node.kind === 'run') {
    const count = Math.min(node.size, end - nodeStart) - Math.max(0, start - nodeStart);
    for (let index = 0; index < count; index += 1) output.push(node.entry);
    return;
  }
  if (node.kind === 'leaf') {
    output.push(...node.entries.slice(Math.max(0, start - nodeStart), Math.min(node.size, end - nodeStart)));
    return;
  }
  collectExtents(node.left, nodeStart, start, end, output);
  collectExtents(node.right, nodeStart + node.left.size, start, end, output);
}

function offsetAt(root: Node | null, index: number): number | null {
  const size = root?.size ?? 0;
  if (!Number.isSafeInteger(index) || index < 0 || index > size) return null;
  if (root === null || index === 0) return 0;
  if (index === size) return root.sum;
  let node = root;
  let local = index;
  let offset = 0;
  while (node.kind === 'branch') {
    if (local <= node.left.size) node = node.left;
    else {
      local -= node.left.size;
      offset += node.left.sum;
      node = node.right;
    }
  }
  if (node.kind === 'run') return offset + (local * valueOf(node.entry));
  for (let current = 0; current < local; current += 1) offset += valueOf(node.entries[current]!);
  return offset;
}

function locateOffset(root: Node | null, offset: number, gap = 0): ExtentLocation | null {
  if (root === null || !Number.isFinite(offset) || offset < 0 || offset >= root.sum + root.size * gap) return null;
  let node = root;
  let localOffset = offset;
  let base = 0;
  while (node.kind === 'branch') {
    const end = node.left.sum + node.left.size * gap;
    if (localOffset < end) node = node.left;
    else {
      localOffset -= end;
      base += node.left.size;
      node = node.right;
    }
  }
  if (node.kind === 'run') {
    const extent = valueOf(node.entry) + gap;
    const index = Math.floor(localOffset / extent);
    const offsetWithin = localOffset - (index * extent);
    return Object.freeze({ index: base + index, itemOffset: offset - offsetWithin, offsetWithin, extent: node.entry });
  }
  for (let index = 0; index < node.entries.length; index += 1) {
    const entry = node.entries[index]!;
    const extent = valueOf(entry) + gap;
    if (localOffset < extent) return Object.freeze({ index: base + index, itemOffset: offset - localOffset, offsetWithin: localOffset, extent: entry });
    localOffset -= extent;
  }
  return null;
}

function updateNode(
  node: Node,
  start: number,
  changes: readonly (readonly [number, Extent])[],
  from: number,
  to: number,
): Node {
  if (from === to) return node;
  if (node.kind === 'branch') {
    const boundary = start + node.left.size;
    let middle = from;
    while (middle < to && changes[middle]![0] < boundary) middle += 1;
    const left = updateNode(node.left, start, changes, from, middle);
    const right = updateNode(node.right, boundary, changes, middle, to);
    return left === node.left && right === node.right ? node : branch(left, right);
  }
  if (node.kind === 'leaf') {
    const entries = [...node.entries];
    let changed = false;
    for (let index = from; index < to; index += 1) {
      const [position, extent] = changes[index]!;
      const local = position - start;
      if (sameExtent(entries[local]!, extent)) continue;
      entries[local] = extent;
      changed = true;
    }
    return changed ? leaf(entries) : node;
  }
  let output: Node | null = null;
  let cursor = 0;
  for (let index = from; index < to; index += 1) {
    const [position, extent] = changes[index]!;
    const local = position - start;
    if (sameExtent(node.entry, extent)) continue;
    if (local > cursor) output = join(output, run(node.entry, local - cursor));
    output = join(output, run(extent, 1));
    cursor = local + 1;
  }
  if (output === null) return node;
  if (cursor < node.size) output = join(output, run(node.entry, node.size - cursor));
  return output!;
}

function split(node: Node | null, index: number): readonly [Node | null, Node | null] {
  if (node === null) return [null, null];
  if (index === 0) return [null, node];
  if (index === node.size) return [node, null];
  if (node.kind === 'run') return [run(node.entry, index), run(node.entry, node.size - index)];
  if (node.kind === 'leaf') return [leaf(node.entries.slice(0, index)), leaf(node.entries.slice(index))];
  if (index < node.left.size) {
    const [before, remainder] = split(node.left, index);
    return [before, join(remainder, node.right)];
  }
  const [remainder, after] = split(node.right, index - node.left.size);
  return [join(node.left, remainder), after];
}

function join(left: Node | null, right: Node | null): Node | null {
  if (left === null) return right;
  if (right === null) return left;
  if (left.kind === 'run' && right.kind === 'run' && sameExtent(left.entry, right.entry)) {
    return run(left.entry, left.size + right.size);
  }
  if (left.kind === 'leaf' && right.kind === 'leaf' && left.size + right.size <= LEAF_SIZE) {
    return leaf([...left.entries, ...right.entries]);
  }
  if (left.height > right.height + 1 && left.kind === 'branch') {
    return balance(left.left, join(left.right, right)!);
  }
  if (right.height > left.height + 1 && right.kind === 'branch') {
    return balance(join(left, right.left)!, right.right);
  }
  return branch(left, right);
}

function balance(left: Node, right: Node): Node {
  if (left.height > right.height + 1 && left.kind === 'branch') {
    if (left.right.height > left.left.height && left.right.kind === 'branch') {
      return branch(branch(left.left, left.right.left), branch(left.right.right, right));
    }
    return branch(left.left, branch(left.right, right));
  }
  if (right.height > left.height + 1 && right.kind === 'branch') {
    if (right.left.height > right.right.height && right.left.kind === 'branch') {
      return branch(branch(left, right.left.left), branch(right.left.right, right.right));
    }
    return branch(branch(left, right.left), right.right);
  }
  return branch(left, right);
}

function build(entries: readonly Extent[]): Node | null {
  if (entries.length === 0) return null;
  const leaves: Node[] = [];
  for (let index = 0; index < entries.length; index += LEAF_SIZE) {
    leaves.push(leaf(entries.slice(index, index + LEAF_SIZE)));
  }
  let nodes = leaves;
  while (nodes.length > 1) {
    const next: Node[] = [];
    for (let index = 0; index < nodes.length; index += 2) {
      const left = nodes[index]!;
      const right = nodes[index + 1];
      next.push(right === undefined ? left : branch(left, right));
    }
    nodes = next;
  }
  return nodes[0]!;
}

function leaf(entries: readonly Extent[]): Leaf {
  const frozen = Object.freeze([...entries]);
  return Object.freeze({
    kind: 'leaf',
    entries: frozen,
    size: frozen.length,
    sum: frozen.reduce((sum, extent) => sum + valueOf(extent), 0),
    height: 1,
  });
}

function run(entry: Extent, size: number): Run {
  return Object.freeze({ kind: 'run', entry, size, sum: valueOf(entry) * size, height: 1 });
}

function branch(left: Node, right: Node): Branch {
  return Object.freeze({
    kind: 'branch',
    left,
    right,
    size: left.size + right.size,
    sum: left.sum + right.sum,
    height: Math.max(left.height, right.height) + 1,
  });
}

function validateExtents(extents: readonly Extent[]): VirtualResult<readonly Extent[]> {
  const result: Extent[] = [];
  for (const extent of extents) {
    const validated = validateExtent(extent);
    if (!validated.ok) return validated;
    result.push(validated.value);
  }
  return ok(Object.freeze(result));
}

function validateExtent(extent: Extent): VirtualResult<Extent> {
  let kind: Extent['kind'];
  let value: number;
  try {
    kind = extent.kind;
    value = kind === 'unknown'
      ? (extent as Extract<Extent, { readonly kind: 'unknown' }>).fallback
      : (extent as Exclude<Extent, { readonly kind: 'unknown' }>).value;
  } catch {
    return fail('construction', 'extent-invalid', 'Extent properties must be readable.');
  }
  if (
    (kind !== 'exact' && kind !== 'estimated' && kind !== 'unknown')
    || !Number.isFinite(value)
    || value < 0
  ) {
    return fail('construction', 'extent-invalid', 'Extent must have a non-negative finite effective value.');
  }
  if (Object.isFrozen(extent) && isFrozenDataExtent(extent, kind, value)) return ok(extent);
  return ok(kind === 'unknown'
    ? Object.freeze({ kind, fallback: value })
    : Object.freeze({ kind, value }));
}

function isFrozenDataExtent(extent: Extent, kind: Extent['kind'], value: number): boolean {
  try {
    const kindDescriptor = Object.getOwnPropertyDescriptor(extent, 'kind');
    const scalarKey = kind === 'unknown' ? 'fallback' : 'value';
    const scalarDescriptor = Object.getOwnPropertyDescriptor(extent, scalarKey);
    return kindDescriptor !== undefined
      && scalarDescriptor !== undefined
      && 'value' in kindDescriptor
      && 'value' in scalarDescriptor
      && kindDescriptor.value === kind
      && scalarDescriptor.value === value;
  } catch {
    return false;
  }
}

function sameExtent(left: Extent, right: Extent): boolean {
  if (left.kind === 'unknown') return right.kind === 'unknown' && left.fallback === right.fallback;
  return right.kind !== 'unknown' && left.kind === right.kind && left.value === right.value;
}

function valueOf(extent: Extent): number {
  return extent.kind === 'unknown' ? extent.fallback : extent.value;
}

export type { VirtualResult } from '../error.js';
