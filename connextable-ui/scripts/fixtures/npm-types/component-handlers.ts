import { defineComponentHandlers, Form, type ComponentHandlers, type FormSubmitContext } from "@connextable/ui";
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
  "onUpdate:open"(open) {
    const value: boolean = open;
    return value;
  },
});

const projectHandlers = {
  onSelect(project) {
    return project.toUpperCase();
  },
  "onUpdate:expanded"(open) {
    const value: boolean = open;
    return value;
  },
} satisfies ComponentHandlers<typeof ProjectChoice>;
const local = defineComponentHandlers(ProjectChoice, projectHandlers);
const registered = defineComponentHandlers("ProjectChoice", { onSelect: project => project.toUpperCase() });
const result: string = local.onSelect("spring");
const registeredResult: string = registered.onSelect("summer");

defineComponentHandlers("AppButton", {
  onClick(event) {
    const mouse: MouseEvent = event;
    return mouse.button;
  },
});

const misspelled = { ...projectHandlers, onSelected: () => {} };
// @ts-expect-error Only public listener keys are allowed, including on objects passed by reference.
defineComponentHandlers("ProjectChoice", misspelled);
declare const conditionalHandlers: Pick<typeof projectHandlers, "onSelect"> | typeof misspelled;
// @ts-expect-error Every branch must use public listener keys.
defineComponentHandlers("ProjectChoice", conditionalHandlers);
// @ts-expect-error Unknown component names have no public event contract.
defineComponentHandlers("MissingProjectChoice", {});
// @ts-expect-error Listener arguments come from the declared emit payload.
defineComponentHandlers(ProjectChoice, { onSelect: (project: number) => String(project) });
// @ts-expect-error Vue renderer hooks are distinct from component listeners.
defineComponentHandlers("Dialog", { onVnodeMounted() {} });
// @ts-expect-error Regular component props do not belong in the listener object.
defineComponentHandlers("Dialog", { open: true });

const NumericProjectChoice = defineComponent({ emits: { select: (project: number) => Number.isFinite(project) } });
declare const choice: typeof ProjectChoice | typeof NumericProjectChoice;
defineComponentHandlers(choice, { onSelect: project => String(project) });
// @ts-expect-error The handler must accept the event payload of either component.
defineComponentHandlers(choice, { onSelect: (project: string) => project.toUpperCase() });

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
  async "onSubmit:form"({ value: values, detail: { event } }) {
    values.quantity.toFixed();
    event.values.quantity.toFixed();
    // @ts-expect-error The schema converts quantity to a number.
    values.quantity.toUpperCase();
    return values.quantity > 0 ? { ok: true } : { ok: false, issues: [{ message: "Positive quantity required" }] };
  },
  "onReset:form"() {},
  "onChange:state"({ current }) {
    const count: number = current.submission.count;
    return count;
  },
});
const schemaWithSameType: typeof schema = form.schema;

defineComponentHandlers("Form", {
  "onSubmit:form"({ value: values }) {
    const quantity = values.quantity;
    // @ts-expect-error A named field is unknown when no schema supplies an output type.
    quantity.toFixed();
  },
});
defineComponentHandlers("AppForm", { "onSubmit:form": ({ value }) => String(value.quantity) === "42" ? { ok: true } : undefined });
defineComponentHandlers(Form<{ quantity: number }>, {
  "onSubmit:form"({ value: values }) {
    values.quantity.toFixed();
  },
});

// @ts-expect-error The submit result must match Form's sync or async result contract.
defineComponentHandlers("Form", { schema, async "onSubmit:form"() { return "saved"; } });
// @ts-expect-error The result contract also applies to Form without a schema.
defineComponentHandlers("Form", { "onSubmit:form"() { return "saved"; } });
// @ts-expect-error The callback cannot cause the schema output to widen.
defineComponentHandlers("Form", { schema, "onSubmit:form"(_context: FormSubmitContext<{ quantity: string }>) {} });

// @ts-expect-error The former submit listener name is no longer available.
defineComponentHandlers("Form", { onSubmit() {} });

export { result, registeredResult, schemaWithSameType };
