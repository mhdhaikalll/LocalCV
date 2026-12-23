import { applyPack } from "@/lib/disciplines";
import { buildExample } from "@/lib/examples";
import {
  createWorkspace,
  isBlankWorkspace,
  type DisciplineId,
  type Stage,
  type Workspace,
} from "@/lib/model";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { announce, changeAndFocus, setUi, showPane } from "../studio-ui";
import { currentResume, currentWorkspace } from "../workspace";

interface Field {
  discipline: DisciplineId;
  stage: Stage;
}

/** An empty resume with the field's sections, ready to type a name into. */
export function startBlank({ discipline, stage }: Field = currentResume()): void {
  const workspace = createWorkspace();
  applyPack(workspace, workspace.activeResumeId, discipline, stage);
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
}

export function openExample({ discipline, stage }: Field): void {
  useWorkspaceStore.getState().apply((ws) => void Object.assign(ws, buildExample(discipline, stage)));
  setUi({ started: true, target: { sectionId: "contact" }, open: {} });
  showPane("write");
  announce("Example opened");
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
}
