"use client";

import { create } from "zustand";
import { AiRequestError, fetchAiStatus, sendRequest } from "@/lib/ai/client";
import type { AiOutcome, AnyRequest, PrepareInput } from "@/lib/ai/prepare";
import type { AiStatus } from "@/lib/ai/tasks";
import { resolveResume } from "@/lib/model";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { announce, focusOn } from "../studio-ui";
import { currentResume, currentWorkspace } from "../workspace";

/** One question put to the AI, and what came of it. */
export interface AiJob {
  status: "running" | "done" | "failed";
  request?: AnyRequest;
  outcome?: AiOutcome;
  /** Why it failed, for the user. */
  problem?: string;
  /** Builds the request again from the text as it is then. */
  prepare: Prepare;
}
type Prepare = (input: PrepareInput) => AnyRequest | undefined;

interface AiState {
  status: AiStatus;
  /** The user has seen what is sent and agreed, for this visit. */
  agreed: boolean;
  /** Waiting for that agreement. */
  asking: { place: string; prepare: Prepare; request: AnyRequest } | null;
  /** Shown again on request, after sending. */
  viewing: AnyRequest | null;
  /**
   * By where the answer appears: "point:…", "entry:…", "summary:…", "tailor",
   * "review" or "letter". Never saved: an answer is only good for the text it
   * was made from.
   */
  jobs: Readonly<Record<string, AiJob>>;
}

const AGREED_KEY = "rl.ai-agreed";

export const useAi = create<AiState>(() => ({
  status: { enabled: false },
  agreed: false,
  asking: null,
  viewing: null,
  jobs: {},
}));

const set = useAi.setState;
const running = new Map<string, AbortController>();

const setJob = (place: string, job: AiJob) => set(({ jobs }) => ({ jobs: { ...jobs, [place]: job } }));

/** Where focus goes when an answer, a problem or a closed panel changes the page. */
export const aiFocusKey = (place: string) => `ai:${place}`;

/** The button that was pressed goes away while waiting, and focus with it. */
function keepFocus(place: string): void {
  requestAnimationFrame(() => {
    if (document.activeElement === document.body) focusOn(aiFocusKey(place));
  });
}

export function closeJob(place: string): void {
  running.get(place)?.abort();
  running.delete(place);
  set(({ jobs }) => {
    const rest = { ...jobs };
    delete rest[place];
    return { jobs: rest };
  });
}

async function run(place: string, prepare: Prepare, request: AnyRequest): Promise<void> {
  running.get(place)?.abort();
  const controller = new AbortController();
  running.set(place, controller);
  setJob(place, { status: "running", request, prepare });
  announce("Waiting for the AI");
  keepFocus(place);
  let job: AiJob;
  try {
    const outcome = await sendRequest(request, controller.signal);
    job = { status: "done", request, outcome, prepare };
  } catch (error) {
    // Closed, replaced, or the user moved to another resume.
    if (controller.signal.aborted) return;
    const problem = error instanceof AiRequestError ? error.message : new AiRequestError("provider_unreadable").message;
    job = { status: "failed", request, problem, prepare };
  }
  if (controller.signal.aborted) return;
  running.delete(place);
  setJob(place, job);
  const count = (job.outcome?.suggestions.length ?? 0) + (job.outcome?.letter?.length ?? 0);
  announce(job.problem ?? (count ? "The AI's suggestions are ready" : "The AI had nothing to suggest"));
  keepFocus(place);
}

/** Ask the AI, after showing what will be sent if this is the first time. */
export function askAi(place: string, prepare: Prepare): void {
  const { profile } = currentWorkspace();
  const resume = currentResume();
  const request = prepare({ profile, resume, resolved: resolveResume(profile, resume) });
  if (!request) {
    const problem = "There is nothing here to send yet. Write something first, and show it in this resume.";
    setJob(place, { status: "failed", problem, prepare });
    announce(problem);
    return;
  }
  if (useAi.getState().agreed) void run(place, prepare, request);
  else set({ asking: { place, prepare, request } });
}

export function answerConsent(yes: boolean): void {
  const { asking } = useAi.getState();
  set({ asking: null });
  if (!yes || !asking) return;
  set({ agreed: true });
  try {
    window.sessionStorage.setItem(AGREED_KEY, "1");
  } catch {
    // Asked again after a reload, which does no harm.
  }
  void run(asking.place, asking.prepare, asking.request);
}

/** An answer that was used or turned down is not offered again. */
export function forgetSuggestion(id: string): void {
  set(({ jobs }) => ({
    jobs: Object.fromEntries(
      Object.entries(jobs).flatMap(([place, job]) => {
        const { outcome } = job;
        if (!outcome?.suggestions.some((suggestion) => suggestion.id === id)) return [[place, job]];
        const suggestions = outcome.suggestions.filter((suggestion) => suggestion.id !== id);
        // Under a line there is nothing left to show; a list keeps its place.
        if (!suggestions.length && place.includes(":")) return [];
        return [[place, { ...job, outcome: { ...outcome, suggestions } }]];
      }),
    ),
  }));
}

export function forgetLetterChange(index: number): void {
  set(({ jobs }) => {
    const { letter: job } = jobs;
    if (!job?.outcome) return {};
    const letter = job.outcome.letter?.filter((change) => change.index !== index);
    return { jobs: { ...jobs, letter: { ...job, outcome: { ...job.outcome, letter } } } };
  });
}

/** Find out whether AI is on, and forget answers when another resume opens. */
export function startAi(): () => void {
  let agreed = false;
  try {
    agreed = window.sessionStorage.getItem(AGREED_KEY) === "1";
  } catch {
    // Treated as not agreed.
  }
  set({ agreed });
  let stopped = false;
  void fetchAiStatus().then((status) => {
    if (!stopped) set({ status });
  });
  const reset = () => {
    for (const controller of running.values()) controller.abort();
    running.clear();
    set({ jobs: {}, asking: null, viewing: null });
  };
  const unsubscribe = useWorkspaceStore.subscribe((state, previous) => {
    if (state.workspace?.activeResumeId !== previous.workspace?.activeResumeId) reset();
  });
  return () => {
    stopped = true;
    unsubscribe();
    reset();
  };
}

export const useAiOn = () => useAi((state) => state.status.enabled);
export const useAiJob = (place: string): AiJob | undefined => useAi((state) => state.jobs[place]);
