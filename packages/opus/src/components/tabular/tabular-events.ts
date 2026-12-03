import { errorEvent, valueEvent, type ErrorEventContext, type ValueEventContext } from "../../component-events";

export type TabularEvents<Command, Error> = {
  "dispatch:command": [context: ValueEventContext<Command>];
  "report:error": [context: ErrorEventContext<Error>];
};

export function tabularEventRoutes() {
  return {
    onCommand: ["onDispatch:command", valueEvent],
    onError: ["onReport:error", errorEvent],
  } as const;
}
