import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEmptyDocument, type ResumeDocument } from "@/lib/schema";
import { EDIT_MERGE_MS, useResumeStore } from "./resume-store";

const store = () => useResumeStore.getState();
const PAUSE = EDIT_MERGE_MS + 1;

function type(text: string, apply: (draft: ResumeDocument, value: string) => void, gap = 50) {
  for (let i = 1; i <= text.length; i++) {
    store().updateDocument((draft) => {
      apply(draft, text.slice(0, i));
      return draft;
    });
    vi.advanceTimersByTime(gap);
  }
}

const setSummary = (draft: ResumeDocument, value: string) => {
  draft.summary = value;
};
const setHeadline = (draft: ResumeDocument, value: string) => {
  draft.contact.headline = value;
};

function addExperience(id: string) {
  store().updateDocument((draft) => {
    draft.experience.push({ id, role: "", company: "", isCurrent: false, bullets: [] });
    return draft;
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  useResumeStore.setState({
    document: createEmptyDocument(),
    past: [],
    future: [],
    lastEdit: null,
  });
});

afterEach(() => vi.useRealTimers());

describe("undo history", () => {
  it("merges continuous typing in one field into one step", () => {
    type("Managed payroll", setSummary);
    expect(store().past).toHaveLength(1);
    store().undo();
    expect(store().document.summary).toBe("");
    store().redo();
    expect(store().document.summary).toBe("Managed payroll");
  });

  it("starts a new step after a pause", () => {
    type("One", setSummary);
    vi.advanceTimersByTime(PAUSE);
    type("One two", setSummary);
    expect(store().past).toHaveLength(2);
    store().undo();
    expect(store().document.summary).toBe("One");
  });

  it("starts a new step when the field changes", () => {
    type("Text", setSummary);
    type("Head", setHeadline);
    expect(store().past).toHaveLength(2);
    store().undo();
    expect(store().document.summary).toBe("Text");
    expect(store().document.contact.headline).toBeUndefined();
  });

  it("merges bullet typing, including a new line", () => {
    addExperience("a");
    vi.advanceTimersByTime(PAUSE);
    type("Ran audits\nClosed books", (draft, value) => {
      draft.experience[0].bullets = value.split("\n");
    });
    expect(store().past).toHaveLength(2);
  });

  it("keeps the same field of two entries apart", () => {
    addExperience("a");
    addExperience("b");
    type("Dev", (draft, value) => {
      draft.experience[0].role = value;
    });
    type("Ops", (draft, value) => {
      draft.experience[1].role = value;
    });
    expect(store().past).toHaveLength(4);
  });

  it("never merges adding, removing or moving entries", () => {
    addExperience("a");
    addExperience("b");
    store().updateDocument((draft) => {
      draft.experience.reverse();
      return draft;
    });
    store().updateDocument((draft) => {
      draft.experience.pop();
      return draft;
    });
    expect(store().past).toHaveLength(4);
  });

  it("does not merge across an undo", () => {
    type("abc", setSummary);
    store().undo();
    type("xyz", setSummary);
    expect(store().past).toHaveLength(1);
    expect(store().future).toHaveLength(0);
    store().undo();
    expect(store().document.summary).toBe("");
  });

  it("does not merge across a section reorder", () => {
    type("abc", setSummary);
    store().reorderSections([...store().document.sectionOrder].reverse());
    type("abcd", setSummary);
    expect(store().past).toHaveLength(3);
  });

  it("records nothing when an edit changes nothing", () => {
    store().updateDocument((draft) => draft);
    expect(store().past).toHaveLength(0);
  });

  it("does not persist the merge marker", () => {
    type("abc", setSummary);
    expect(localStorage.getItem("rm.resume.v1")).not.toContain("lastEdit");
  });
});
