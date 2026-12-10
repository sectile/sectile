import { Button, actionFeature, createChartData, createComponentOwner, createTableData, dataFeature, defineComponentContract, defineComponentFeature, defineStyleRecipe, styleFeature, styleTokens, useActionBinding, useDataSource } from "@connextable/ui";
import type { CanvasViewportRulers, CanvasViewportView, ChartStyles, DescriptionList, Drawer, DrawerContent, Sheet, SheetContent } from "@connextable/ui";
import "@connextable/ui/vue";
import type { GlobalComponents } from "vue";

const rows = [{ id: "invoice", cells: { amount: 120 } }];
const data = createTableData({ rows, columns: [{ id: "amount", label: "Amount" }] });

// @ts-expect-error Column IDs are checked against the row model.
createTableData({ rows, columns: [{ id: "amout", label: "Amount" }] });

const chartRows = [{ month: "April", revenue: 120 }];
const sales = createChartData("line", { data: chartRows, x: { field: "month" }, series: [{ field: "revenue" }] });
sales.data[0]?.revenue satisfies number | undefined;
const lineStyles = { line: { width: 3 }, bySeries: new Map([["revenue", { point: { shape: "diamond" } }]]) } satisfies ChartStyles<"line" | "point", "revenue">;
createChartData("line", { data: chartRows, x: { field: "month" }, series: [{ field: "revenue" }], styles: lineStyles });
// @ts-expect-error Only styles for marks in a bar chart are accepted.
createChartData("bar", { data: chartRows, category: "month", series: [{ field: "revenue" }], styles: { point: { radius: 7 } } });
// @ts-expect-error The override must name a declared series, even when the field exists on the row.
createChartData("line", { data: [{ month: "April", revenue: 120, cost: 60 }], x: { field: "month" }, series: [{ field: "revenue" }], styles: { bySeries: new Map([["cost", { line: { width: 2 } }]]) } });
// @ts-expect-error Axis fields must exist on the row.
createChartData("line", { data: chartRows, x: { field: "period" }, series: [{ field: "revenue" }] });
// @ts-expect-error A text field cannot be used as a numeric series.
createChartData("line", { data: chartRows, x: { field: "month" }, series: [{ field: "month" }] });
// @ts-expect-error Rows without default pie keys need field mappings.
createChartData("pie", { data: chartRows });
// @ts-expect-error A box summary requires five numbers.
createChartData("box-plot", { data: [{ category: "Orders", summary: [1, 2, 3, 4] }] });
createChartData("waterfall", { data: [{ category: "Sales", delta: 20 }, { category: "Balance", role: "total" }] });
// @ts-expect-error A hierarchy parent must be an existing node ID.
createChartData("hierarchy", { data: [{ id: "root", parentID: null }, { id: "child", parentID: "missing", weight: 1 }] });
const stages = [{ id: "first", nodes: [{ id: "search" }] }, { id: "last", nodes: [{ id: "order" }] }] as const;
const routes = createChartData("sankey", { data: { stages, links: [{ id: "sale", source: "search", target: "order", weight: 1 }] } });
routes.data.links[0]?.source satisfies "search" | undefined;
// @ts-expect-error The link target is not present in the stages.
createChartData("sankey", { data: { stages, links: [{ id: "sale", source: "search", target: "missing", weight: 1 }] } });
// @ts-expect-error A radar value must reference a declared spoke.
createChartData("radar", { data: { domain: { minimum: 0, maximum: 10 }, spokes: [{ id: "speed", label: "Speed" }], series: [{ id: "score", values: [{ id: "value", spokeID: "missing", value: 1 }] }] } });

type RemoteDescription = { id: string; label: string; source: string };
type StatusDescription = { id: "status"; label: string; tone: "accent" };
type MixedDescriptionSlots = NonNullable<Parameters<typeof DescriptionList<RemoteDescription | StatusDescription>>[1]>["slots"];
type StatusSlotItem = Parameters<NonNullable<MixedDescriptionSlots["value-status"]>>[0]["item"];

({ id: "status", label: "Status", tone: "accent" } satisfies StatusSlotItem);
({ id: "status", label: "Remote status", source: "Server" } satisfies StatusSlotItem);

const button: GlobalComponents["AppButton"] = Button;
const vueButton: GlobalComponents["UIButton"] = Button;

const view = { x: 0, y: 0, zoom: 125 } satisfies CanvasViewportView;
const rulers = { visible: false, unit: "mm", x: { start: -20, step: 5 } } satisfies CanvasViewportRulers;
({ width: 160, height: 100, view, rulers } satisfies InstanceType<GlobalComponents["AppCanvasViewport"]>["$props"]);
({ end: 100, orientation: "vertical" } satisfies InstanceType<GlobalComponents["UIRuler"]>["$props"]);
({ end: 360, rotation: 90 } satisfies InstanceType<GlobalComponents["UIAngleScale"]>["$props"]);
({ d: "M 0 0 L 10 0", length: 120 } satisfies InstanceType<GlobalComponents["UIPathScale"]>["$props"]);
({ size: { x: 120, y: 80, z: 60 }, projection: "perspective" } satisfies InstanceType<GlobalComponents["UICoordinateAxes"]>["$props"]);
// @ts-expect-error The linear ruler's range has an explicit end.
({ width: 160, height: 100 } satisfies InstanceType<GlobalComponents["UIRuler"]>["$props"]);
// @ts-expect-error Each scale declares its own geometry props.
({ geometry: { type: "angle" } } satisfies InstanceType<GlobalComponents["UIAngleScale"]>["$props"]);

({ showClose: false } satisfies InstanceType<typeof DrawerContent>["$props"]);
({ size: "sm", block: true } satisfies InstanceType<typeof Sheet>["$props"]);
// @ts-expect-error Drawer has its own panel composition.
({ variant: "sheet" } satisfies InstanceType<typeof Drawer>["$props"]);
// @ts-expect-error SheetContent owns the sheet size.
({ size: "sm" } satisfies InstanceType<typeof DrawerContent>["$props"]);
// @ts-expect-error DrawerContent owns the built-in close button option.
({ showClose: false } satisfies InstanceType<typeof SheetContent>["$props"]);

const action = useActionBinding({ pending: false, invoke() {} });
const source = useDataSource({ read: (term: string) => [{ id: term }] });
const recipe = defineStyleRecipe({
  slots: { root: { role: "field", slot: "root" }, wrapper: { local: true } },
  variants: {
    size: { sm: { root: { size: "sm" }, wrapper: { css: { gap: styleTokens["space-sm"].reference } } } },
  },
  defaults: { size: "sm" },
});
const feature = defineComponentFeature((text: string) => text.trim().length);
const definition = defineComponentContract({
  name: "CustomerPicker", kind: "component", slots: ["root", "wrapper"],
  features: { style: styleFeature, action: actionFeature, data: dataFeature<string, { id: string }[]>(), label: feature },
});
const bound = definition.bind({ style: { recipe }, action, data: source, label: "Customer" });
const custom: typeof Button = bound.component(Button);
const labelLength: number = bound.bindings.label;

// @ts-expect-error Every declared feature has an input binding.
definition.bind({ style: { recipe }, action, data: source });
// @ts-expect-error A number query does not satisfy the string query contract.
definition.bind({ style: { recipe }, action, data: useDataSource({ read: (id: number) => [{ id: String(id) }] }), label: "" });
// @ts-expect-error The recipe must include every declared DOM slot.
definition.bind({ style: { recipe: defineStyleRecipe({ slots: { root: { local: true } } }) }, action, data: source, label: "" });
// @ts-expect-error The recipe cannot expose a slot beyond the declared DOM slots.
definition.bind({ style: { recipe: defineStyleRecipe({ slots: { root: { local: true }, wrapper: { local: true }, extra: { local: true } } }) }, action, data: source, label: "" });
// @ts-expect-error Unknown variants must be rejected.
recipe({ size: "xl" });
// @ts-expect-error A color token cannot set a length.
defineStyleRecipe({ slots: { root: { local: true } }, variants: { tone: { bad: { root: { css: { gap: styleTokens["color-accent"].reference } } } } } });
const withExtraSlot = { root: { size: "md" as const }, typo: { size: "sm" as const } };
// @ts-expect-error Undeclared slots must be rejected even when spread from a typed object.
defineStyleRecipe({ slots: { root: { role: "field", slot: "root" } }, variants: { size: { md: { ...withExtraSlot } } } });
const managedOverride = { appearance: "solid" as const, css: { color: styleTokens["color-text"].reference } };
// @ts-expect-error A managed slot cannot override its CSS through a spread variant.
defineStyleRecipe({ slots: { root: { role: "button", slot: "root" } }, variants: { tone: { default: { root: { ...managedOverride } } } } });
const undeclaredProperty = { gap: styleTokens["space-sm"].reference, width: "50px" };
// @ts-expect-error Local inline CSS must use the declared property and token contract.
defineStyleRecipe({ slots: { root: { local: true } }, variants: { size: { sm: { root: { css: { ...undeclaredProperty } } } } } });
const extraState = { pending: true, activating: true };
// @ts-expect-error State keys remain exact when passed through a variable.
defineStyleRecipe({ slots: { root: { role: "button", slot: "root" } } })(undefined, { root: extraState });
recipe(undefined, { root: { invalid: true, open: true } });
const fieldState = { invalid: true, selected: true };
// @ts-expect-error A field cannot select a row, even when the state comes from a variable.
recipe(undefined, { root: fieldState });
// @ts-expect-error A local slot has no built-in interaction states.
recipe(undefined, { wrapper: { disabled: true } });
// @ts-expect-error Button layouts are accepted only by button roots.
defineStyleRecipe({ slots: { root: { role: "field", slot: "root" } }, variants: { density: { compact: { root: { buttonLayout: "inline" } } } } });
const extraDefaults = { size: "md" as const, tone: "quiet" };
// @ts-expect-error Only defined variant axes may be supplied as defaults.
defineStyleRecipe({ slots: { root: { role: "button", slot: "root" } }, variants: { size: { md: { root: { size: "md" } } } }, defaults: extraDefaults });
const ambiguousSlot = { role: "button", slot: "root", local: true } as const;
// @ts-expect-error A named slot has one style owner.
defineStyleRecipe({ slots: { root: ambiguousSlot } });
const part = defineComponentContract({ name: "CustomerRow", kind: "part", owner: "CustomerPicker" });
part.bind({ owner: createComponentOwner("CustomerPicker") });
// @ts-expect-error The owning component must match the part definition.
part.bind({ owner: createComponentOwner("Chart") });
const factory = defineComponentContract({ name: "CustomerParts", kind: "factory", parts: ["Provider", "Root"] }).bind({});
factory.component({ Provider: Button, Root: Button });
factory.component(() => ({ Provider: Button, Root: Button }));
// @ts-expect-error The implementation must include every declared factory part.
factory.component({ Provider: Button });
// @ts-expect-error The factory return value may include only the declared parts.
factory.component(() => ({ Provider: Button, Root: Button, Extra: Button }));

export { button, data, vueButton };
export { custom, labelLength };
