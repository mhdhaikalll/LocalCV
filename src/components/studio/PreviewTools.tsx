"use client";

import { ActionIcon, Button, Tooltip } from "@mantine/core";
import { IconFileTypePdf, IconZoomIn, IconZoomOut } from "@tabler/icons-react";
import { printPreview } from "./print";
import { setUi, useStudioUi } from "./studio-ui";

/** 1 fits the page to the space there is. */
const STEPS = [1, 1.25, 1.6, 2.1];

export function PreviewTools({ canSave }: { canSave: boolean }) {
  const zoom = useStudioUi((state) => state.zoom);
  const at = STEPS.indexOf(zoom);
  return (
    <div className="rl-preview-tools">
      <Tooltip label="Zoom out" withArrow>
        <ActionIcon
          variant="subtle"
          color="gray"
          className="rl-touch"
          aria-label="Zoom out"
          disabled={at <= 0}
          onClick={() => setUi({ zoom: STEPS[at - 1] })}
        >
          <IconZoomOut size={18} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label="Zoom in" withArrow>
        <ActionIcon
          variant="subtle"
          color="gray"
          className="rl-touch"
          aria-label="Zoom in"
          disabled={at === STEPS.length - 1}
          onClick={() => setUi({ zoom: STEPS[at + 1] })}
        >
          <IconZoomIn size={18} />
        </ActionIcon>
      </Tooltip>
      {/* On a wide screen this is under Export, right above. */}
      <Button
        hiddenFrom="md"
        size="sm"
        className="rl-touch-row"
        leftSection={<IconFileTypePdf size={18} />}
        disabled={!canSave}
        onClick={printPreview}
      >
        Save PDF
      </Button>
    </div>
  );
}
