import type { FileUploadAttempt, FileUploadState } from "@sectile/form/uploads";
import type { StateTransitionContext } from "../../component-transitions";

export interface FileUploadFileTransitionContext extends StateTransitionContext<File | null, "picker" | "prop"> {}

type UploadStatus = FileUploadState["status"] | null;
interface UploadDetail {
  readonly file: File;
  readonly attempt: FileUploadAttempt | null;
}

export type FileUploadStatusTransitionContext<Receipt = unknown> = StateTransitionContext<UploadStatus> & {
  readonly detail: UploadDetail;
} & (
  | { readonly current: null; readonly reason: "released" }
  | { readonly current: "queued"; readonly reason: "queued" | "reset" }
  | { readonly current: "uploading"; readonly reason: "started"; readonly detail: { readonly attempt: FileUploadAttempt } }
  | { readonly current: "succeeded"; readonly reason: "succeeded"; readonly detail: { readonly receipt: Receipt } }
  | { readonly current: "failed"; readonly reason: "failed";
      readonly detail: { readonly failure: { readonly stage: "admission" | "transfer" | "unknown"; readonly cause: unknown } } }
  | { readonly current: "canceled"; readonly reason: "canceled" }
);

export type FileUploadQueueItemStatusTransitionContext<ID extends string = string, Receipt = unknown> =
  FileUploadStatusTransitionContext<Receipt> & { readonly detail: { readonly id: ID } };

interface AdmissionFailure {
  readonly file: File;
  readonly cause: unknown;
}

export function createUploadStatusObserver<Receipt>() {
  let observed: FileUploadStatusTransitionContext<Receipt> | undefined;

  return (state: FileUploadState<File, Receipt> | undefined, admission?: AdmissionFailure) => {
    const transitions: FileUploadStatusTransitionContext<Receipt>[] = [];
    const file = admission?.file ?? state?.file;
    if (observed && file !== observed.detail.file) {
      transitions.push({
        previous: observed.current, current: null, reason: "released",
        detail: { file: observed.detail.file, attempt: observed.detail.attempt },
      });
      observed = undefined;
    }
    const current = admission ? "failed" : state?.status;
    const previous = observed?.current ?? null;
    if (!file || !current || previous === current) return transitions;

    const attempt = current === "queued" ? null : observed?.detail.attempt ?? null;
    const detail = { file, attempt };
    if (admission) {
      observed = { previous, current: "failed", reason: "failed",
        detail: { ...detail, failure: { stage: "admission", cause: admission.cause } } };
    } else if (state) {
      switch (state.status) {
        case "queued": observed = { previous, current: "queued", reason: previous ? "reset" : "queued", detail }; break;
        case "uploading": observed = { previous, current: "uploading", reason: "started", detail: { file, attempt: state.attempt } }; break;
        case "succeeded": observed = { previous, current: "succeeded", reason: "succeeded", detail: { ...detail, receipt: state.receipt } }; break;
        case "failed": observed = { previous, current: "failed", reason: "failed",
          detail: { ...detail, failure: { stage: attempt ? "transfer" : "unknown", cause: state.error } } }; break;
        case "canceled": observed = { previous, current: "canceled", reason: "canceled", detail }; break;
      }
    }
    if (observed) transitions.push(observed);
    return transitions;
  };
}
