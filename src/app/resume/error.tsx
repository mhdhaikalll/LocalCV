"use client";

import { useEffect, useState } from "react";
import { MessagePage } from "@/components/message/MessagePage";
import { downloadText } from "@/lib/export/download";
import { serializeBackup } from "@/lib/model";
import { useWorkspaceStore } from "@/lib/store/workspace-store";

/** The first worry here is the resume, so that is what this answers first. */
export default function EditorError({ error, retry }: { error: unknown; retry: () => void }) {
  const workspace = useWorkspaceStore((state) => state.workspace);
  const saved = useWorkspaceStore((state) => state.save.status === "saved");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <MessagePage
      title="The editor stopped working."
      actions={
        <>
          <button type="button" className="rl-message-main lapis-press" onClick={retry}>
            Try again
          </button>
          {workspace ? (
            <button
              type="button"
              className="rl-message-other lapis-press"
              onClick={() => {
                try {
                  downloadText("resumelah-backup.json", serializeBackup(workspace));
                } catch {
                  setFailed(true);
                }
              }}
            >
              Download a backup
            </button>
          ) : null}
          <button
            type="button"
            className="rl-message-other lapis-press"
            onClick={() => window.location.reload()}
          >
            Reload the page
          </button>
        </>
      }
    >
      <p>
        {workspace && saved
          ? "Your resume is safe: everything up to your last change is saved in this browser."
          : "Your last change may not be saved yet. Download a backup before you reload."}
      </p>
      {failed ? <p role="alert">The backup could not be made. Reload the page and try there.</p> : null}
    </MessagePage>
  );
}
