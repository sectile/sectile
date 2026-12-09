import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "@lucide/vue";
import { PaginationFirst, PaginationLast, PaginationNext, PaginationPrevious, type PaginationControlLabelResolver } from "@sectile/vue/pagination";
import type { UIButtonProps } from "../button/UIButton.vue";
import type { LocalizedLabel } from "../shared/control-labels";
import type { WithControlSize } from "../shared/control-recipes";
import { iconButtonPart } from "../button/icon-button-composition";

export const paginationControlLabels: Record<Parameters<PaginationControlLabelResolver>[0], LocalizedLabel> = {
  "first-page": { ko: "첫 페이지", en: "First page" },
  "previous-page": { ko: "이전 페이지", en: "Previous page" },
  "next-page": { ko: "다음 페이지", en: "Next page" },
  "last-page": { ko: "마지막 페이지", en: "Last page" },
};

const appearance = { variant: "ghost", layout: "neutral-icon" } satisfies Pick<UIButtonProps, "variant" | "layout">;

export const UIPaginationFirst: WithControlSize<typeof PaginationFirst> = iconButtonPart(PaginationFirst, ChevronsLeft, paginationControlLabels["first-page"], appearance);
export const UIPaginationPrevious: WithControlSize<typeof PaginationPrevious> = iconButtonPart(PaginationPrevious, ChevronLeft, paginationControlLabels["previous-page"], appearance);
export const UIPaginationNext: WithControlSize<typeof PaginationNext> = iconButtonPart(PaginationNext, ChevronRight, paginationControlLabels["next-page"], appearance);
export const UIPaginationLast: WithControlSize<typeof PaginationLast> = iconButtonPart(PaginationLast, ChevronsRight, paginationControlLabels["last-page"], appearance);
