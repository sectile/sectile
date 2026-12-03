import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "@lucide/vue";
import { PaginationFirst, PaginationLast, PaginationNext, PaginationPrevious } from "@sectile/vue/pagination";
import type { WithControlSize } from "../control-recipes";
import { iconButtonPart } from "./icon-button-composition";

export const UIPaginationFirst: WithControlSize<typeof PaginationFirst> = iconButtonPart(PaginationFirst, ChevronsLeft, "첫 페이지");
export const UIPaginationPrevious: WithControlSize<typeof PaginationPrevious> = iconButtonPart(PaginationPrevious, ChevronLeft, "이전 페이지");
export const UIPaginationNext: WithControlSize<typeof PaginationNext> = iconButtonPart(PaginationNext, ChevronRight, "다음 페이지");
export const UIPaginationLast: WithControlSize<typeof PaginationLast> = iconButtonPart(PaginationLast, ChevronsRight, "마지막 페이지");
