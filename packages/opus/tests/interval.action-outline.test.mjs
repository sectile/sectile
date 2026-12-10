import assert from "node:assert/strict";
import test from "node:test";
import { buttonOutlinePath, outlineStartOffset } from "../dist/components/button/interval.action-outline.js";

test("start angles map to distance along a wide button", () => {
  const vertices = [[120, 0], [240, 0], [240, 40], [0, 40], [0, 0], [120, 0]];
  const path = {
    getTotalLength: () => 560,
    getPointAtLength(distance) {
      for (let index = 1; index < vertices.length; index += 1) {
        const [x, y] = vertices[index - 1];
        const [endX, endY] = vertices[index];
        const length = Math.abs(endX - x) + Math.abs(endY - y);
        if (distance <= length) {
          const fraction = distance / length;
          return { x: x + (endX - x) * fraction, y: y + (endY - y) * fraction };
        }
        distance -= length;
      }
      throw new RangeError("distance is outside the outline");
    },
  };
  const center = { x: 120, y: 20 };
  assert.equal(outlineStartOffset(path, center, 0), 0);
  // At 45 degrees the ray reaches the top after 20 px, about 3.57% of the perimeter.
  assert.ok(Math.abs(outlineStartOffset(path, center, 45) + 20 / 560 * 100) < 0.001);
  assert.ok(Math.abs(outlineStartOffset(path, center, 90) + 25) < 0.001);
  assert.ok(Math.abs(outlineStartOffset(path, center, -90) + 75) < 0.001);
});

test("a pill uses the same inner corner radius as its button", () => {
  const style = {
    borderLeftWidth: "1px", borderRightWidth: "1px", borderTopWidth: "1px", borderBottomWidth: "1px",
    borderTopLeftRadius: "1000px", borderTopRightRadius: "1000px",
    borderBottomRightRadius: "1000px", borderBottomLeftRadius: "1000px",
  };
  const radii = style => [...buttonOutlinePath(238, 38, style).matchAll(/A ([\d.]+) ([\d.]+)/g)]
    .map(([, x, y]) => [Number(x), Number(y)]);
  assert.deepEqual(radii(style), [[19, 19], [19, 19], [19, 19], [19, 19]]);
  const ellipse = Object.fromEntries(Object.entries(style).map(([name, value]) =>
    [name, name.endsWith("Radius") ? "50%" : value]));
  assert.deepEqual(radii(ellipse), [[119, 19], [119, 19], [119, 19], [119, 19]]);
});
