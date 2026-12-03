import { ChevronLeft, ChevronRight } from "@lucide/vue";
import { CarouselNext, CarouselPrevious } from "@sectile/vue/carousel";
import type { WithControlSize } from "../control-recipes";
import { iconButtonPart } from "./icon-button-composition";

export const UICarouselPrevious: WithControlSize<typeof CarouselPrevious> = iconButtonPart(CarouselPrevious, ChevronLeft, "이전 슬라이드");
export const UICarouselNext: WithControlSize<typeof CarouselNext> = iconButtonPart(CarouselNext, ChevronRight, "다음 슬라이드");
