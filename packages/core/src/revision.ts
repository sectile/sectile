export {
  applyRevisionedEvent,
  createRevisionSnapshot,
  mapRevisionCommands,
  rejectRevisionInput,
  type EventReducer,
  type MachineUpdate,
  type RevisionSnapshot,
  type RevisionResult,
} from './internal/runtime/revision.runtime.js';

export { tryCreateRevisionSnapshot } from './internal/runtime/revision.runtime.js';
export { createMachineUpdate } from './internal/kernel/machine.js';
