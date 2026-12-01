type Style = { class?: string } & Partial<Record<`data-${string}`, string>>;
type Slots = Record<string, Style>;
type Axes<Slot extends string> = Record<string, Record<string, Partial<Record<Slot, Style>>>>;
type Selection<Variants> = { [Axis in keyof Variants]?: keyof Variants[Axis] & string };
export type ExactVariantSlots<Variants, Slot> = {
  [Axis in keyof Variants]: {
    [Value in keyof Variants[Axis]]: Record<Exclude<keyof Variants[Axis][Value], Slot>, never>;
  };
};

export function attributeVariants<const Slot extends string, const Value extends string>(
  slot: Slot | readonly Slot[], attributes: readonly `data-${string}`[], values: readonly Value[],
) {
  const slots = typeof slot === "string" ? [slot] : slot;
  return Object.fromEntries(values.map(value => [value, Object.fromEntries(slots.map(name => [
    name, Object.fromEntries(attributes.map(attribute => [attribute, value])),
  ]))])) as unknown as Record<Value, Record<Slot, Style>>;
}

export function defineRecipe<const Base extends Slots, const Variants extends Axes<keyof Base & string>>(recipe: {
  slots: Base;
  variants: Variants & ExactVariantSlots<NoInfer<Variants>, keyof Base>;
  defaults?: Selection<NoInfer<Variants>>;
}) {
  return (selection: Selection<Variants> = {}) => {
    const result: Slots = { ...recipe.slots };
    for (const axis of Object.keys(recipe.variants) as (keyof Variants & string)[]) {
      const value = selection[axis] ?? recipe.defaults?.[axis];
      if (value === undefined) continue;
      const rules = recipe.variants[axis]?.[value];
      if (!rules) continue;
      for (const [slot, style] of Object.entries(rules)) {
        if (!style) continue;
        const base = result[slot];
        const className = [base?.class, style.class].filter(Boolean).join(" ");
        result[slot] = { ...base, ...style, ...(className ? { class: className } : {}) };
      }
    }
    return result as Record<keyof Base, Style>;
  };
}
