interface OwnedRequest<Details> {
  readonly details: Details;
  readonly signal: AbortSignal;
  isCurrent(): boolean;
  release(): boolean;
  cancel(reason?: unknown): void;
}

export function createAsyncRequestOwner<Details = undefined>(onCancel?: (details: Details) => void) {
  let current: OwnedRequest<Details> | undefined;

  function take() {
    const request = current;
    current = undefined;
    return request;
  }

  function reserve(details: Details) {
    const previous = current;
    const controller = new AbortController();
    const request: OwnedRequest<Details> = {
      details,
      signal: controller.signal,
      isCurrent: () => current === request,
      release() {
        if (current !== request) return false;
        current = undefined;
        return true;
      },
      cancel(reason) {
        // Abort listeners can start another request synchronously.
        request.release();
        if (controller.signal.aborted) return;
        try {
          onCancel?.(details);
        } finally {
          controller.abort(reason);
        }
      },
    };
    current = request;
    return { request, previous };
  }

  return { get current() { return current; }, reserve, take };
}
