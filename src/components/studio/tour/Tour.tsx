"use client";

import { useEffect } from "react";
import { announce, setUi, useStudioUi } from "../studio-ui";

/** Outside the workspace, so it never travels in a backup. */
const SEEN_KEY = "rl.tour-seen";

function seen(): boolean {
  try {
    return window.localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    // Blocked storage could not remember an answer, so do not keep asking.
    return true;
  }
}

function answer(tour: "on" | null): void {
  try {
    window.localStorage.setItem(SEEN_KEY, "1");
  } catch {}
  setUi({ tour });
}

/** For someone who has just begun. They are asked, never taken along. */
export function offerTour(): void {
  if (!seen()) setUi({ tour: "offer" });
}

export const startTour = () => answer("on");

export function declineTour(): void {
  answer(null);
  announce("The tour stays in the menu at the top left", "show");
}

/** Long enough for a menu that started it to close and hand focus back. */
const SETTLE_MS = 200;

/** Shows nothing itself. The tour and its library load when it is started. */
export function Tour() {
  const on = useStudioUi((state) => state.tour === "on");
  useEffect(() => {
    if (!on) return;
    let left = false;
    let stop: (() => void) | undefined;
    const settled = new Promise((done) => window.setTimeout(done, SETTLE_MS));
    void Promise.all([import("./run-tour"), settled])
      .then(([{ runTour }]) => {
        if (!left) stop = runTour(() => setUi({ tour: null }));
      })
      .catch(() => {
        if (left) return;
        setUi({ tour: null });
        announce("The tour could not be loaded. Check your connection and try again.", "show");
      });
    return () => {
      left = true;
      stop?.();
    };
  }, [on]);
  return null;
}
