import type { Design } from "@/lib/model";
import { headerStyle, pageMetrics, type HeaderTokens, type PageMetrics } from "./styles";

/** A letter needs more air than a resume, whose margins may be very small. */
const MIN_MARGIN_PT = 54;

/** The resume's paper and letterhead, without the photo. */
export function letterPage(design: Design): { page: PageMetrics; header: HeaderTokens } {
  return {
    page: pageMetrics({
      ...design,
      margins: Math.max(design.margins, MIN_MARGIN_PT),
      marginY: Math.max(design.marginY ?? design.margins, MIN_MARGIN_PT),
    }),
    header: { ...headerStyle(design), photo: false },
  };
}
