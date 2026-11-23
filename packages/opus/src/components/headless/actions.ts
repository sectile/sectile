export interface UIAsyncActionContext {
  signal: AbortSignal;
}

export type UIAsyncActionHandler<Result, Context extends UIAsyncActionContext = UIAsyncActionContext> =
  (context: Context) => Result | Promise<Result>;

export function createUIAsyncAction<Result, Context extends UIAsyncActionContext = UIAsyncActionContext>(
  execute: UIAsyncActionHandler<Result, Context>,
) {
  return async (context: Context): Promise<Awaited<Result>> => {
    context.signal.throwIfAborted();
    const result = await execute(context);
    context.signal.throwIfAborted();
    return result;
  };
}
