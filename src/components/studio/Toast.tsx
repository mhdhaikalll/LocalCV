"use client";

import { useEffect, useRef } from "react";
import { CloseButton } from "@mantine/core";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { announce, setUi, useStudioUi } from "./studio-ui";

const SHOWN_MS = 6000;

/**
 * What just happened, with a way back. The words are read out by the announcer,
 * so this is only drawn. The offer to undo ends with the next edit, because
 * undoing then would take back that edit instead.
 */
export function Toast() {
  const toast = useStudioUi((state) => state.toast);
  const paused = useRef(false);

  useEffect(() => {
    if (!toast) return;
    const { workspace } = useWorkspaceStore.getState();
    const close = () => setUi((state) => (state.toast?.id === toast.id ? { toast: null } : state));
    let timer = window.setTimeout(function tick() {
      if (paused.current) timer = window.setTimeout(tick, 1000);
      else close();
    }, SHOWN_MS);
    const unsubscribe = useWorkspaceStore.subscribe((state) => {
      if (toast.undo && state.workspace !== workspace) close();
    });
    return () => {
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, [toast]);

  if (!toast) return null;
  const pause = (value: boolean) => () => {
    paused.current = value;
  };
  return (
    <div
      key={toast.id}
      className="rl-toast"
      role="group"
      aria-label="Last action"
      onPointerEnter={pause(true)}
      onPointerLeave={pause(false)}
      onFocus={pause(true)}
      onBlur={pause(false)}
    >
      <span className="rl-toast-text" aria-hidden>
        {toast.text}
      </span>
      {toast.undo ? (
        <button
          type="button"
          className="rl-toast-undo"
          aria-label={`Undo: ${toast.text}`}
          onClick={() => {
            useWorkspaceStore.getState().undo();
            paused.current = false;
            setUi({ toast: null });
            announce("Undone");
          }}
        >
          Undo
        </button>
      ) : null}
      <CloseButton
        aria-label="Dismiss"
        size={44}
        iconSize={16}
        c="inherit"
        variant="transparent"
        onClick={() => {
          paused.current = false;
          setUi({ toast: null });
        }}
      />
    </div>
  );
}
