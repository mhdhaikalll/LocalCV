"use client";

import { useEffect } from "react";
import { MessagePage } from "@/components/message/MessagePage";

export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <MessagePage
      title="This page stopped working."
      actions={
        <>
          <button type="button" className="rl-message-main lapis-press" onClick={retry}>
            Try again
          </button>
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
      <p>Something went wrong while showing it. Trying again is often enough.</p>
    </MessagePage>
  );
}
