import { defineComponentHandlers, Form, useComponentEvent, useComponentTransition, type ComponentHandlers, type FormSubmitContext } from "@connextable/ui";
import { defineComponent } from "vue";

const ProjectChoice = defineComponent({
  emits: {
    select: (project: string) => project.length > 0,
    "update:expanded": (expanded: boolean) => typeof expanded === "boolean",
  },
});

declare module "vue" {
  interface GlobalComponents {
    ProjectChoice: typeof ProjectChoice;
  }
}

defineComponentHandlers("Dialog", {
  "update:open"(open) {
    const value: boolean = open;
    return value;
  },
});

const projectHandlers = {
  select(project) {
    return project.toUpperCase();
  },
  "update:expanded"(open) {
    const value: boolean = open;
    return value;
  },
} satisfies ComponentHandlers<typeof ProjectChoice>;
const local = defineComponentHandlers(ProjectChoice, projectHandlers);
const registered = defineComponentHandlers("ProjectChoice", { select: project => project.toUpperCase() });
const result: string = local.onSelect("spring");
const registeredResult: string = registered.onSelect("summer");

defineComponentHandlers("AppButton", {
  click(event) {
    const mouse: MouseEvent = event;
    return mouse.button;
  },
});

const misspelled = { ...projectHandlers, selected: () => {} };
// @ts-expect-error Only public listener keys are allowed, including on objects passed by reference.
defineComponentHandlers("ProjectChoice", misspelled);
declare const conditionalHandlers: Pick<typeof projectHandlers, "select"> | typeof misspelled;
// @ts-expect-error Every branch must use public listener keys.
defineComponentHandlers("ProjectChoice", conditionalHandlers);
// @ts-expect-error Unknown component names have no public event contract.
defineComponentHandlers("MissingProjectChoice", {});
// @ts-expect-error Listener arguments come from the declared emit payload.
defineComponentHandlers(ProjectChoice, { select: (project: number) => String(project) });
// @ts-expect-error Inputs use the event name.
defineComponentHandlers(ProjectChoice, { onSelect() {} });
// @ts-expect-error Vue renderer hooks are distinct from component listeners.
defineComponentHandlers("Dialog", { vnodeMounted() {} });
// @ts-expect-error Regular component props do not belong in the listener object.
defineComponentHandlers("Dialog", { open: true });

const NumericProjectChoice = defineComponent({ emits: { select: (project: number) => Number.isFinite(project) } });
declare const choice: typeof ProjectChoice | typeof NumericProjectChoice;
defineComponentHandlers(choice, { select: project => String(project) });
// @ts-expect-error The handler must accept the event payload of either component.
defineComponentHandlers(choice, { select: (project: string) => project.toUpperCase() });
const choiceEvents = useComponentEvent(choice, "select");
const choiceValue: string | number | undefined = choiceEvents.latest.value;
choiceEvents.bindings.onSelect("spring");
choiceEvents.bindings.onSelect(1);

const schema: {
  readonly "~standard": {
    readonly version: 1;
    readonly vendor: string;
    readonly types?: { readonly input: { quantity: string }; readonly output: { quantity: number } };
    validate(input: unknown): { value: { quantity: number } };
  };
} = {
  "~standard": {
    version: 1,
    vendor: "type-fixture",
    validate: input => ({ value: { quantity: Number(input) } }),
  },
};

const form = defineComponentHandlers("Form", {
  schema,
  async "submit:form"({ value: values, detail: { event } }) {
    values.quantity.toFixed();
    event.values.quantity.toFixed();
    // @ts-expect-error The schema converts quantity to a number.
    values.quantity.toUpperCase();
    return values.quantity > 0 ? { ok: true } : { ok: false, issues: [{ message: "Positive quantity required" }] };
  },
  "reset:form"() {},
});
const formState = useComponentTransition("Form", "state");
const submitCount: number | undefined = formState.latest.value?.current.submission.count;
const schemaWithSameType: typeof schema = form.schema;
const observed = useComponentEvent("ProjectChoice", "select");
const latest: string | undefined = observed.latest.value;
observed.bindings.onSelect("spring");
// @ts-expect-error The latest value is read-only.
observed.latest.value = "summer";

defineComponentHandlers("Form", {
  "submit:form"({ value: values }) {
    const quantity = values.quantity;
    // @ts-expect-error A named field is unknown when no schema supplies an output type.
    quantity.toFixed();
  },
});
defineComponentHandlers("AppForm", { "submit:form": ({ value }) => String(value.quantity) === "42" ? { ok: true } : undefined });
defineComponentHandlers(Form<{ quantity: number }>, {
  "submit:form"({ value: values }) {
    values.quantity.toFixed();
  },
});

// @ts-expect-error The submit result must match Form's sync or async result contract.
defineComponentHandlers("Form", { schema, async "submit:form"() { return "saved"; } });
// @ts-expect-error The result contract also applies to Form without a schema.
defineComponentHandlers("Form", { "submit:form"() { return "saved"; } });
// @ts-expect-error The callback cannot cause the schema output to widen.
defineComponentHandlers("Form", { schema, "submit:form"(_context: FormSubmitContext<{ quantity: string }>) {} });

// @ts-expect-error The former submit listener name is no longer available.
defineComponentHandlers("Form", { submit() {} });

export { result, registeredResult, schemaWithSameType };
