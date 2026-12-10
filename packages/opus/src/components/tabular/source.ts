import type {
  TabularColumnSchema,
  TabularCount,
  TabularRequest,
  TabularRow,
  TabularViewResponse,
} from "@sectile/tabular";
import type { DataSource } from "../headless/data-source.contracts";

export interface TabularSourceResult<Row extends TabularRow = TabularRow> {
  readonly rows: readonly Row[];
  readonly matchingLeafCount?: number | "unknown";
  readonly visibleRowCount?: number | "unknown";
  readonly removedRowIDs?: TabularViewResponse["removedRowIDs"];
}

export interface TabularSourceOptions<Row extends TabularRow = TabularRow> {
  readonly columns: TabularColumnSchema["columns"];
  readonly headers?: TabularColumnSchema["headers"];
  readonly source: DataSource<TabularRequest, TabularSourceResult<Row>>;
}

function count(value: number | "unknown"): TabularCount {
  return value === "unknown" ? { kind: "unknown" } : { kind: "known", value };
}

type ResponseIdentity = Pick<TabularRequest, "protocolVersion" | "requestID" | "sourceGeneration" | "queryRevision" | "expansionRevision" | "access" | "columnSchemaRevision">;
type SourceColumns = Pick<TabularSourceOptions, "columns" | "headers">;

export interface InitialTabularViewOptions<Row extends TabularRow = TabularRow> {
  readonly access: TabularRequest["access"];
  readonly schema: SourceColumns;
  readonly result: TabularSourceResult<Row>;
}

function tabularResponse<Row extends TabularRow>(
  request: ResponseIdentity,
  { columns, headers = [] }: SourceColumns,
  { rows, matchingLeafCount, visibleRowCount = rows.length, removedRowIDs = [] }: TabularSourceResult<Row>,
): TabularViewResponse<Row> {
  return {
    protocolVersion: request.protocolVersion,
    requestID: request.requestID,
    sourceGeneration: request.sourceGeneration,
    queryRevision: request.queryRevision,
    expansionRevision: request.expansionRevision,
    viewRevision: request.requestID,
    access: request.access,
    rows,
    matchingLeafCount: count(matchingLeafCount ?? rows.filter(row => row.kind === "leaf").length),
    visibleRowCount: count(visibleRowCount),
    columnSchema: { revision: request.columnSchemaRevision, columns, headers },
    removedRowIDs,
  };
}

/** Build the response to the controller's first request from an already available projection. */
export function createInitialTabularView<Row extends TabularRow>({ access, schema, result }: InitialTabularViewOptions<Row>): TabularViewResponse<Row> {
  return tabularResponse({
    protocolVersion: 1,
    requestID: 1,
    sourceGeneration: 0,
    queryRevision: 0,
    expansionRevision: 0,
    columnSchemaRevision: 0,
    access,
  }, schema, result);
}

export function createUITabularSource<Row extends TabularRow>({ columns, headers = [], source }: TabularSourceOptions<Row>) {
  const schema = { columns, headers };
  return (request: TabularRequest, context: { readonly signal: AbortSignal }) => {
    const result = source.read(request, context);
    return "then" in result ? Promise.resolve(result).then(result => tabularResponse(request, schema, result))
      : tabularResponse(request, schema, result);
  };
}
