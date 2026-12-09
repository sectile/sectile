import { onScopeDispose } from "vue";

export function createScopedDispatch<Message>(deliver: (message: Message) => void) {
  const pending: Message[] = [];
  let dispatching = false;
  let active = true;
  onScopeDispose(() => { active = false; });

  return (...messages: Message[]): void => {
    if (!active || !messages.length) return;
    pending.push(...messages);
    if (dispatching) return;
    dispatching = true;
    try {
      // A listener can enqueue more work while the current batch is being delivered.
      for (const message of pending) {
        if (!active) break;
        deliver(message);
      }
    } finally {
      pending.length = 0;
      dispatching = false;
    }
  };
}
