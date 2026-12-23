import { flushSync } from "react-dom";
import { driver, type DriverHook, type Side } from "driver.js";
import "driver.js/dist/driver.css";
import type { Layer } from "@/components/brand/layers";
import { focusOn, showPane, useStudioUi, type Pane } from "../studio-ui";

interface Stop {
  /** What has to be open for it to be seen. */
  pane: Pane;
  element: string;
  side: Side;
  layer: Layer;
  title: string;
  text: string;
}

const WIDE: Stop[] = [
  {
    pane: "write",
    element: ".rl-outline-pane",
    side: "right",
    layer: "gula",
    title: "Your sections, in order",
    text: "Pick one to write in it. Drag to change the order, or use the dots to hide one.",
  },
  {
    pane: "write",
    element: ".rl-edit-pane",
    side: "right",
    layer: "rose",
    title: "Write here",
    text: "Suggestions appear as you write. Use them or leave them. Everything saves by itself.",
  },
  {
    pane: "write",
    element: ".rl-studio-header .mantine-SegmentedControl-root",
    side: "bottom",
    layer: "pandan",
    title: "Then shape it",
    text: "Tailor fits a copy to a job post. Design changes the look. Check lists what to fix. Letter writes the cover letter.",
  },
  {
    pane: "write",
    element: ".rl-preview-pane",
    side: "left",
    layer: "corn",
    title: "The page you will send",
    text: "It follows as you type. Click anything on it to edit that part.",
  },
  {
    pane: "write",
    element: '[data-tour="export"]',
    side: "bottom",
    layer: "telang",
    title: "Take it with you",
    text: "Save a PDF or a Word file. Download a backup too: this browser has the only copy.",
  },
];

/** One pane at a time, so it goes where the thumb goes. */
const NARROW: Stop[] = [
  {
    pane: "write",
    element: ".rl-strip",
    side: "bottom",
    layer: "gula",
    title: "Your sections, in order",
    text: "Tap one to write in it. The button on the left is for moving, adding and hiding them.",
  },
  {
    pane: "write",
    element: ".rl-pane-tabs",
    side: "top",
    layer: "rose",
    title: "Then shape it",
    text: "Tailor fits a copy to a job post. Design changes the look. Check lists what to fix.",
  },
  {
    pane: "preview",
    element: ".rl-page-readout",
    side: "top",
    layer: "pandan",
    title: "See it and save it",
    text: "Preview shows the page you will send. Save the PDF here.",
  },
  {
    pane: "preview",
    element: ".rl-resume-button",
    side: "bottom",
    layer: "corn",
    title: "One copy for each job",
    text: "Your resumes are in here, and this tour. Word files and a backup are under the dots on the right.",
  },
];

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Every stop lays one more layer. The count is beside it in words. */
function layers(stops: Stop[], at: number): HTMLElement {
  const slab = document.createElement("span");
  slab.className = "rl-tour-layers";
  slab.setAttribute("aria-hidden", "true");
  stops.forEach(({ layer }, index) => {
    const bar = document.createElement("i");
    if (index <= at) bar.dataset.layer = layer;
    if (index === at) bar.dataset.new = "";
    slab.append(bar);
  });
  return slab;
}

/** Returns the way to stop it early. `onEnd` runs once, however it ends. */
export function runTour(onEnd: () => void): () => void {
  const wide = window.matchMedia("(min-width: 62em)");
  const stops = wide.matches ? WIDE : NARROW;
  const show = ({ pane }: Stop) => flushSync(() => showPane(pane));

  const go =
    (by: 1 | -1): DriverHook =>
    (_element, _step, { driver: tour, index = 0 }) => {
      const next = stops[index + by];
      if (!next) {
        if (by > 0) tour.destroy();
        return;
      }
      // Its pane has to be drawn before it can be pointed at.
      show(next);
      if (by > 0) tour.moveNext();
      else tour.movePrevious();
    };

  const tour = driver({
    steps: stops.map(({ element, side, title, text }) => ({
      element,
      popover: { title, description: text, side, align: "start" },
    })),
    animate: !reduced(),
    duration: 320,
    smoothScroll: false,
    // A stray tap must not end it, or change what is being pointed at.
    overlayClickBehavior: "none",
    disableActiveInteraction: true,
    skipMissingElement: true,
    overlayColor: "#1b0a17",
    overlayOpacity: 0.62,
    stagePadding: 4,
    stageRadius: 12,
    popoverClass: "rl-tour",
    popoverOffset: 12,
    showProgress: true,
    progressText: "{{current}} of {{total}}",
    nextBtnText: "Next",
    prevBtnText: "Back",
    doneBtnText: "Start writing",
    closeBtnLabel: "End the tour",
    onNextClick: go(1),
    onPrevClick: go(-1),
    onDoneClick: go(1),
    onPopoverRender: ({ progress }, { index = 0 }) => progress.prepend(layers(stops, index)),
    onDestroyed: () => {
      wide.removeEventListener("change", stop);
      // Everyone ends up where the writing is, with the keyboard there too.
      if (document.querySelector(".rl-studio")) {
        if (useStudioUi.getState().pane !== "write") flushSync(() => showPane("write"));
        window.requestAnimationFrame(() => focusOn("pane"));
      }
      onEnd();
    },
  });
  // The two layouts have different stops.
  const stop = () => tour.destroy();
  wide.addEventListener("change", stop);
  show(stops[0]);
  tour.drive();
  return () => {
    if (tour.isActive()) tour.destroy();
  };
}
