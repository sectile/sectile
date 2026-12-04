type LineChartSeries = {
  data: ReadonlyArray<Record<string, string | number>>;
  x: { field: string };
  y: { field: string; label: string; ticks: number; domain: { minimum: number; maximum: number } };
};

const formatDate = new Intl.DateTimeFormat("en-US", { month: "numeric", day: "numeric", timeZone: "UTC" });

function escapeText(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
}

export function renderLineChartSnapshot(source: string) {
  const series = JSON.parse(source) as LineChartSeries;
  const dates = series.data.map(row => new Date(row[series.x.field]!));
  const first = Math.min(...dates.map(date => date.getTime()));
  const last = Math.max(...dates.map(date => date.getTime()));
  const { minimum, maximum } = series.y.domain;
  const plot = { left: 42, right: 660, top: 32, bottom: 242 };
  const x = (time: number) => plot.left + (plot.right - plot.left) * (time - first) / (last - first || 1);
  const y = (value: number) => plot.bottom - (plot.bottom - plot.top) * (value - minimum) / (maximum - minimum || 1);
  const points = series.data.map((row, index) => ({ x: x(dates[index]!.getTime()), y: y(Number(row[series.y.field])) }));

  const yTicks = Array.from({ length: series.y.ticks }, (_, index) => {
    const value = minimum + (maximum - minimum) * index / (series.y.ticks - 1 || 1);
    return `<line x1="${plot.left}" x2="${plot.right}" y1="${y(value)}" y2="${y(value)}" stroke="var(--ui-chart-grid)"/>`
      + `<text x="${plot.left - 6}" y="${y(value)}" text-anchor="end" dominant-baseline="middle">${value}</text>`;
  });
  const xTicks = dates.map(date =>
    `<text x="${x(date.getTime())}" y="260" text-anchor="middle">${formatDate.format(date)}</text>`);
  const dots = points.map(point =>
    `<circle cx="${point.x}" cy="${point.y}" r="3" fill="var(--ui-chart-series-1)" stroke="var(--playground-demo-surface)"/>`);

  return `<svg data-example-chart-drawing viewBox="0 0 680 272" width="100%" aria-hidden="true" style="display:block">`
    + `<g fill="var(--ui-chart-label)" font-size="12"><text x="0" y="14" font-weight="600">${escapeText(series.y.label)}</text>`
    + yTicks.join("") + xTicks.join("") + "</g>"
    + `<polyline points="${points.map(point => `${point.x},${point.y}`).join(" ")}" fill="none" stroke="var(--ui-chart-series-1)" stroke-width="2.5"/>`
    + dots.join("") + "</svg>";
}
