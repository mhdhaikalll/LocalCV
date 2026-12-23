import { applyPack, type PackChoice } from "@/lib/disciplines";
import { buildExample } from "@/lib/examples";
import {
  createWorkspace,
  isBlankWorkspace,
  updateContact,
  type Workspace,
} from "@/lib/model";
import { takeStartChoice } from "@/lib/start-choice";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { offerTour } from "../tour/Tour";
import { announce, changeAndFocus, setUi, showPane } from "../studio-ui";
import { currentResume, currentWorkspace } from "../workspace";

/** An empty resume with the field's sections, ready to type a name into. */
export function startBlank(field: PackChoice = currentResume(), name = ""): void {
  const workspace = createWorkspace();
  updateContact(workspace, { name });
  applyPack(workspace, workspace.activeResumeId, field);
  const begin = () =>
    changeAndFocus(() => {
      setUi({ started: true, target: { sectionId: "contact" }, open: {}, notice: null });
      showPane("write");
    }, "contact");
  if (isBlankWorkspace(currentWorkspace())) {
    // Nothing to keep a copy of, and focus has to move within the tap.
    useWorkspaceStore.getState().apply((ws) => void Object.assign(ws, workspace));
    begin();
  } else {
    void useWorkspaceStore.getState().replaceWorkspace(workspace, "Before starting again").then(begin);
  }
  announce("New resume started");
  offerTour();
}

/**
 * Carry on from what was chosen on the landing page, if this visit began there.
 * Runs before the first screen is drawn, so it is right from the start.
 */
export function followStartChoice(): void {
  const choice = takeStartChoice();
  if (!choice || useWorkspaceStore.getState().status !== "ready") return;
  const { discipline, stage, how, name } = choice;
  if (!isBlankWorkspace(currentWorkspace())) {
    if (how === "import") setUi({ dialog: "import" });
    // Someone coming back to their resume just wants to see it.
    else if (how === "blank")
      setUi({
        notice: {
          title: "This is the resume you already have",
          lines: ["Nothing was started over. For another job, open the menu at the top left and choose “Tailor for a job…”."],
        },
      });
  } else if (how !== "blank") setUi({ field: { discipline, stage, name } });
  else {
    useWorkspaceStore.getState().apply((ws) => {
      applyPack(ws, ws.activeResumeId, { discipline, stage });
      updateContact(ws, { name });
    });
    setUi({ started: true });
    announce("New resume started");
    offerTour();
  }
}

export function openExample({ discipline, track, stage }: PackChoice): void {
  useWorkspaceStore.getState().apply((ws) => void Object.assign(ws, buildExample(discipline, stage, track)));
  setUi({ started: true, target: { sectionId: "contact" }, open: {} });
  showPane("write");
  announce("Example opened");
  offerTour();
}

export async function openImported(workspace: Workspace, fileName: string, lines: string[]): Promise<void> {
  await useWorkspaceStore.getState().replaceWorkspace(workspace, "Before import");
  setUi({
    dialog: null,
    review: null,
    started: true,
    open: {},
    target: { sectionId: "contact" },
    notice: { title: `Imported from ${fileName}`, lines, undo: "Undo import" },
  });
  showPane("write");
  announce(`Imported from ${fileName}`);
  offerTour();
}
