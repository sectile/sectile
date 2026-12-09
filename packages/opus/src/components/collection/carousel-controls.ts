import { ChevronLeft, ChevronRight } from "@lucide/vue";
import { CarouselNext, CarouselPrevious } from "@sectile/vue/carousel";
import type { WithControlSize } from "../shared/control-recipes";
import { iconButtonPart } from "../button/icon-button-composition";

export const UICarouselPrevious: WithControlSize<typeof CarouselPrevious> = iconButtonPart(CarouselPrevious, ChevronLeft, { ko: "이전 슬라이드", en: "Previous slide" });
export const UICarouselNext: WithControlSize<typeof CarouselNext> = iconButtonPart(CarouselNext, ChevronRight, { ko: "다음 슬라이드", en: "Next slide" });
