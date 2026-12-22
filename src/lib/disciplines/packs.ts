import type { DisciplineId } from "@/lib/model";
import { accountingPack } from "./accounting";
import { generalPack } from "./general";
import { hrPack } from "./hr";
import { itPack } from "./it";
import type { DisciplinePack } from "./types";

export const DISCIPLINE_PACKS: Record<DisciplineId, DisciplinePack> = {
  general: generalPack,
  it: itPack,
  hr: hrPack,
  accounting: accountingPack,
};
