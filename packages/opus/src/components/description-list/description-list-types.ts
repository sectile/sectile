import type { VNodeChild } from "vue";

export interface DescriptionItem {
  id: string;
  label: string;
  value?: string | number | null;
  /** Connects the row label to the input using the value slot's ID. */
  input?: boolean;
  /** Explicit ID for an input already identified by its caller. */
  controlId?: string;
  fullWidth?: boolean;
}

type ItemWithId<Item extends DescriptionItem, Id extends string> = Item extends DescriptionItem
  ? (Id & Item["id"]) extends never ? never : Item & { id: Id }
  : never;

type ItemSlots<Item extends DescriptionItem, Prefix extends string, Props = object> = {
  [Name in `${Prefix}-${Item["id"]}`]?: (scope: {
    item: ItemWithId<Item, Name extends `${Prefix}-${infer Id}` ? Id : never>;
  } & Props) => VNodeChild;
};

export type DescriptionListSlots<Item extends DescriptionItem> = {
  label?(scope: { item: Item }): VNodeChild;
  value?(scope: { item: Item; id: string }): VNodeChild;
} & ItemSlots<Item, "label"> & ItemSlots<Item, "value", { id: string }>;
