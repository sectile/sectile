import assert from "node:assert/strict";
import test from "node:test";
import { defineStyleRecipe } from "@connextable/ui";

test("field layouts resolve to one class and state bindings apply to the control that owns them", () => {
  const recipe = defineStyleRecipe({
    slots: {
      button: { role: "button", slot: "root" },
      field: { role: "field", slot: "root" },
      row: { role: "choice-row", slot: "root" },
      label: { role: "choice-row", slot: "label" },
    },
    variants: { layout: { text: { field: { layout: "input" } } } },
  });
  const slots = recipe({ layout: "text" }, {
    button: { selected: true },
    field: { invalid: true, open: true, selected: true },
    row: { disabled: true, selected: true },
    label: { disabled: true },
  });
  const inputClasses = slots.field.class.split(/\s+/);
  assert.ok(inputClasses.includes("ui-field-control") && inputClasses.includes("ui-input"));
  assert.ok(!inputClasses.includes("ui-popup-trigger"));
  assert.equal(slots.field["data-invalid"], "true");
  assert.equal(slots.field["data-ui-open"], "true");
  assert.equal(slots.field["data-ui-selected"], undefined);
  assert.equal(slots.field["data-ui-feedback"], undefined);
  assert.equal(slots.button["data-ui-selected"], "true");
  assert.equal(slots.button["data-ui-feedback"], "suppressed");
  assert.equal(slots.row["data-ui-selected"], "true");
  assert.equal(slots.row["data-disabled"], "true");
  assert.equal(slots.row["data-ui-feedback"], "suppressed");
  assert.equal(slots.label["data-disabled"], undefined);
  const defaultClasses = recipe().field.class.split(/\s+/);
  assert.ok(defaultClasses.includes("ui-field-control") && defaultClasses.includes("ui-popup-trigger"));
  assert.ok(!defaultClasses.includes("ui-input"));
  assert.equal(recipe(undefined, { row: { highlighted: true } }).row["data-ui-feedback"], undefined);
});
