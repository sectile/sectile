import type { ChartPlotRect } from '../layout/layout.contracts.js';
import type { ChartPolygonBatch } from './project.js';

export function filledVertexLimit(maximumRepresentatives: number): number {
  return Math.min(262_144, maximumRepresentatives * 32);
}

export class FilledPathWriter {
  readonly #positions: Float32Array;
  readonly #indices: Uint32Array;
  readonly #identities: Uint32Array;
  readonly #otherIdentities?: Uint32Array;
  readonly #knotX?: Float32Array;
  #vertex = 0;
  #triangle = 0;

  public constructor(vertices: number, triangles: number, provenance: 'single' | 'nearest-x' | 'radial' = 'single') {
    this.#positions = new Float32Array(vertices * 2);
    this.#indices = new Uint32Array(triangles * 3);
    this.#identities = new Uint32Array(triangles);
    if (provenance !== 'single') this.#otherIdentities = new Uint32Array(triangles);
    if (provenance === 'nearest-x') this.#knotX = new Float32Array(triangles * 2);
  }

  public append(points: ArrayLike<number>, count: number, identity: number, other: number = identity, firstX = 0, secondX = 0): void {
    if (count < 3) return;
    const base = this.#vertex;
    for (let index = 0; index < count; index++) {
      this.#positions[this.#vertex * 2] = points[index * 2] as number;
      this.#positions[this.#vertex * 2 + 1] = points[index * 2 + 1] as number;
      this.#vertex++;
    }
    for (let index = 1; index + 1 < count; index++) {
      const target = this.#triangle++;
      this.#indices[target * 3] = base;
      this.#indices[target * 3 + 1] = base + index;
      this.#indices[target * 3 + 2] = base + index + 1;
      this.#identities[target] = identity;
      if (this.#otherIdentities !== undefined) this.#otherIdentities[target] = other;
      if (this.#knotX !== undefined) {
        this.#knotX[target * 2] = firstX;
        this.#knotX[target * 2 + 1] = secondX;
      }
    }
  }

  public finish(layerIndex: number, part?: number): ChartPolygonBatch {
    return Object.freeze({ type: 'polygon', layerIndex, positions: this.#positions.subarray(0, this.#vertex * 2),
      triangles: this.#indices.subarray(0, this.#triangle * 3), identityIndices: this.#identities.subarray(0, this.#triangle),
      ...(part === undefined ? {} : { part }),
      ...(this.#otherIdentities === undefined ? {} : { otherIdentityIndices: this.#otherIdentities.subarray(0, this.#triangle) }),
      ...(this.#knotX === undefined
        ? (this.#otherIdentities === undefined ? {} : { hit: 'radial' as const })
        : { knotX: this.#knotX.subarray(0, this.#triangle * 2) }),
    });
  }
}

export function clipFilledQuadrilateral(points: Float64Array, scratch: Float64Array, plot: ChartPlotRect): number {
  let count = clipEdge(points, 4, scratch, 0, plot.x, true);
  count = clipEdge(scratch, count, points, 0, plot.x + plot.width, false);
  count = clipEdge(points, count, scratch, 1, plot.y, true);
  return clipEdge(scratch, count, points, 1, plot.y + plot.height, false);
}

function clipEdge(input: Float64Array, count: number, output: Float64Array, axis: 0 | 1, edge: number, greater: boolean): number {
  if (count === 0) return 0;
  let out = 0;
  let previous = (count - 1) * 2;
  for (let index = 0; index < count * 2; index += 2) {
    const from = input[previous + axis] as number;
    const to = input[index + axis] as number;
    const wasInside = greater ? from >= edge : from <= edge;
    const inside = greater ? to >= edge : to <= edge;
    if (inside !== wasInside) {
      const t = (edge - from) / (to - from);
      const other = 1 - axis;
      output[out + axis] = edge;
      output[out + other] = (input[previous + other] as number) * (1 - t) + (input[index + other] as number) * t;
      out += 2;
    }
    if (inside) {
      output[out] = input[index] as number;
      output[out + 1] = input[index + 1] as number;
      out += 2;
    }
    previous = index;
  }
  return out / 2;
}
