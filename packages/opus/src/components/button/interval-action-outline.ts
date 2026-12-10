interface Point { readonly x: number; readonly y: number }

function resolveLength(value: string, reference: number) {
  const amount = Number.parseFloat(value) || 0;
  return value.endsWith("%") ? amount * reference / 100 : amount;
}

function corner(value: string, width: number, height: number): Point {
  const [horizontal = "0", vertical = horizontal] = value.split(/\s+/);
  return { x: resolveLength(horizontal, width), y: resolveLength(vertical, height) };
}

function arc(radius: Point, x: number, y: number) {
  if (!radius.x || !radius.y) return `L ${x} ${y}`;
  return `A ${radius.x} ${radius.y} 0 0 1 ${x} ${y}`;
}

export function buttonOutlinePath(width: number, height: number, style: CSSStyleDeclaration) {
  const left = resolveLength(style.borderLeftWidth, 0);
  const right = resolveLength(style.borderRightWidth, 0);
  const top = resolveLength(style.borderTopWidth, 0);
  const bottom = resolveLength(style.borderBottomWidth, 0);
  const outerWidth = width + left + right;
  const outerHeight = height + top + bottom;
  const topLeft = corner(style.borderTopLeftRadius, outerWidth, outerHeight);
  const topRight = corner(style.borderTopRightRadius, outerWidth, outerHeight);
  const bottomRight = corner(style.borderBottomRightRadius, outerWidth, outerHeight);
  const bottomLeft = corner(style.borderBottomLeftRadius, outerWidth, outerHeight);

  // CSS scales all four corners together when their radii overlap, then insets the curves at the border.
  const scale = Math.min(1,
    outerWidth / (topLeft.x + topRight.x), outerWidth / (bottomLeft.x + bottomRight.x),
    outerHeight / (topLeft.y + bottomLeft.y), outerHeight / (topRight.y + bottomRight.y),
  );
  const inset = (radius: Point, x: number, y: number) => {
    const horizontal = Math.max(0, radius.x * scale - x);
    const vertical = Math.max(0, radius.y * scale - y);
    return horizontal && vertical ? { x: horizontal, y: vertical } : { x: 0, y: 0 };
  };
  const tl = inset(topLeft, left, top);
  const tr = inset(topRight, right, top);
  const br = inset(bottomRight, right, bottom);
  const bl = inset(bottomLeft, left, bottom);

  return [
    `M ${(tl.x + width - tr.x) / 2} 0`,
    `H ${width - tr.x}`, arc(tr, width, tr.y),
    `V ${height - br.y}`, arc(br, width - br.x, height),
    `H ${bl.x}`, arc(bl, 0, height - bl.y),
    `V ${tl.y}`, arc(tl, tl.x, 0), "Z",
  ].join(" ");
}

type PathGeometry = Pick<SVGGeometryElement, "getTotalLength" | "getPointAtLength">;

function normalizeAngle(degrees: number) {
  return (degrees % 360 + 360) % 360;
}

export function outlineStartOffset(path: PathGeometry, center: Point, degrees: number) {
  const length = path.getTotalLength();
  if (length <= 0) return 0;

  const bearing = (point: Point) => Math.atan2(point.x - center.x, center.y - point.y) * 180 / Math.PI;
  const start = bearing(path.getPointAtLength(0));
  const target = normalizeAngle((Number.isFinite(degrees) ? degrees : 0) - start);
  if (target < 0.0001 || target > 359.9999) return 0;

  // The bearing increases around this convex outline. Find the corresponding path distance once.
  let low = 0;
  let high = length;
  while (high - low > 0.01) {
    const mid = (low + high) / 2;
    if (normalizeAngle(bearing(path.getPointAtLength(mid)) - start) < target) low = mid;
    else high = mid;
  }
  return -((low + high) / 2) * 100 / length;
}
