import { create } from "zustand";
import { checkResume, type CheckResult } from "@/lib/check";
import { resolveResume } from "@/lib/model";
import { reuseUnchanged } from "@/lib/render";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { advise, type JobContext, type Suggestion } from "@/lib/suggestions";
import { useStudioUi } from "../studio-ui";

/** What the rules and checks say about the open resume. */
interface Analysis {
  suggestions: readonly Suggestion[];
  /** By the point, paragraph or entry they are about. */
  byPlace: Readonly<Record<string, readonly Suggestion[]>>;
  bySection: Readonly<Record<string, number>>;
  job: JobContext | null;
  check: CheckResult | null;
}

export const useAnalysis = create<Analysis>(() => ({
  suggestions: [],
  byPlace: {},
  bySection: {},
  job: null,
  check: null,
}));

/** Advice that changes under every key press is a distraction. */
const PAUSE_MS = 500;

export function analyse(): void {
  const { workspace } = useWorkspaceStore.getState();
  const resume = workspace?.resumes.find(({ id }) => id === workspace.activeResumeId);
  if (!workspace || !resume) return;
  const { plan, lines } = useStudioUi.getState();
  const input = {
    profile: workspace.profile,
    resume,
    resolved: resolveResume(workspace.profile, resume),
    lines,
    ...(plan ? { pages: plan } : {}),
  };
  const advice = advise(input);
  const byPlace: Record<string, Suggestion[]> = {};
  const bySection: Record<string, number> = {};
  for (const suggestion of advice.suggestions) {
    const { target } = suggestion;
    if (!target) continue;
    const place = target.childId ?? target.itemId;
    if (place) (byPlace[place] ??= []).push(suggestion);
    bySection[target.sectionId] = (bySection[target.sectionId] ?? 0) + 1;
  }
  useAnalysis.setState((previous) =>
    reuseUnchanged(previous, {
      suggestions: advice.suggestions,
      byPlace,
      bySection,
      job: advice.job ?? null,
      check: checkResume(input, advice),
    }),
  );
}

/** Keep the analysis up to date while the studio is open. Returns the clean-up. */
export function startAnalysis(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(analyse, PAUSE_MS);
  };
  analyse();
  const stopWorkspace = useWorkspaceStore.subscribe((state, previous) => {
    if (state.workspace === previous.workspace) return;
    // Another resume's advice must not stay up for even a moment.
    if (state.workspace?.activeResumeId !== previous.workspace?.activeResumeId) analyse();
    else later();
  });
  const stopUi = useStudioUi.subscribe((state, previous) => {
    if (state.plan !== previous.plan || state.lines !== previous.lines) later();
  });
  return () => {
    clearTimeout(timer);
    stopWorkspace();
    stopUi();
  };
}
