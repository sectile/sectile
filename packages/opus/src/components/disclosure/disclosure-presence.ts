import type { InjectionKey } from "vue";

export const disclosureUnmountOnExit: InjectionKey<() => boolean> = Symbol("disclosureUnmountOnExit");
