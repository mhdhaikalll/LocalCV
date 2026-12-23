import { z } from "zod";
import { DisciplineIdSchema, StageSchema } from "@/lib/model";

/**
 * What a visitor chose on the landing page, handed to the editor. Kept in this
 * tab's storage and not in the address: a name does not belong in a URL.
 */
const ChoiceSchema = z.object({
  name: z.string().max(200).catch(""),
  discipline: DisciplineIdSchema,
  stage: StageSchema,
  /** "import" still needs a file and "ask" the way to begin, so those open the first screen. */
  how: z.enum(["blank", "import", "ask"]),
});

export type StartChoice = z.infer<typeof ChoiceSchema>;

const KEY = "resumelah:start";

export function leaveStartChoice(choice: StartChoice): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(choice));
  } catch {
    // The editor then asks the same questions itself.
  }
}

/** Reads it once. */
export function takeStartChoice(): StartChoice | null {
  try {
    const stored = window.sessionStorage.getItem(KEY);
    window.sessionStorage.removeItem(KEY);
    return stored ? (ChoiceSchema.safeParse(JSON.parse(stored)).data ?? null) : null;
  } catch {
    return null;
  }
}
