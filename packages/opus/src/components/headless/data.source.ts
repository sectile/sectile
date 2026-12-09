import type { AsyncWork } from "./actions";

export interface DataSource<Query, Result> {
  readonly read: AsyncWork<Query, Result>;
}

export interface DataValue<Query, Result> {
  readonly query: Query;
  readonly result: Result;
}

export type DataSnapshot<Query, Result> =
  | { readonly status: "idle"; readonly query?: undefined; readonly data?: undefined }
  | { readonly status: "pending"; readonly query: Query; readonly data?: DataValue<Query, Result> }
  | { readonly status: "ready"; readonly query: Query; readonly data: DataValue<Query, Result> }
  | { readonly status: "failed"; readonly query: Query; readonly data?: DataValue<Query, Result>; readonly error: unknown };
