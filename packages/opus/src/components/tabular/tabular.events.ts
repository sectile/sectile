import { errorEvent, valueEvent, type ErrorEventContext, type ValueEventContext } from "../../component.events";

export type TabularEvents<Command, Error> = {
  "command": [context: ValueEventContext<Command>];
  "error": [context: ErrorEventContext<Error>];
};

export function tabularEventRoutes() {
  return {
    onCommand: ["onCommand", valueEvent],
    onError: ["onError", errorEvent],
  } as const;
}
