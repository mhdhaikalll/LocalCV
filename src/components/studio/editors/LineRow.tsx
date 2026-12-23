"use client";

import { memo } from "react";
import { ActionIcon, Button, Menu, Tooltip } from "@mantine/core";
import {
  IconArrowBackUp,
  IconArrowDown,
  IconArrowUp,
  IconCopy,
  IconDotsVertical,
  IconEye,
  IconEyeOff,
  IconGripVertical,
  IconIndentDecrease,
  IconIndentIncrease,
  IconPalette,
  IconPlus,
  IconSparkles,
  IconTrash,
  IconWorldUpload,
} from "@tabler/icons-react";
import * as model from "@/lib/model";
import type { RichText } from "@/lib/model";
import { useAiOn } from "../ai/ai-store";
import { improvePoint, PointAnswer } from "../ai/AiHelp";
import { Advice } from "../suggest/Advice";
import { startDragSort } from "../drag-sort";
import {
  addLineFocusKey,
  addLines,
  duplicateLine,
  indentLine,
  lineFocusKey,
  moveLine,
  neighbourLine,
  pastedLines,
  pasteLines,
  placeLine,
  removeEmptyLine,
  setLevel,
  setLineText,
  splitLine,
} from "../lines";
import { announce, focusOn, registerFocus, setUi, showPane } from "../studio-ui";
import { RichLine } from "../text/RichLine";
import { act, isTailored, useResume } from "../workspace";

export interface LineRowProps {
  id: string;
  parentId: string;
  sectionId: string;
  text: RichText;
  /** Only points have one. */
  level?: 0 | 1;
  index: number;
  /** "Point" or "Paragraph". */
  noun: string;
}

/** Hide, reset or promote wording: the same for every piece of editable text. */
export function useWording(id: string, original: RichText, part?: model.TextPart) {
  const key = model.textKey(id, part);
  const override = useResume((resume) => resume.overrides[key]);
  const tailored = useResume(isTailored);
  return { text: override ?? original, reworded: override !== undefined, tailored };
}

export function WordingMark({ reworded }: { reworded: boolean }) {
  if (!reworded) return null;
  return (
    <Tooltip label="Worded differently in this resume" withArrow>
      <span className="rl-reworded" role="img" aria-label="Worded differently in this resume" />
    </Tooltip>
  );
}

/** One point or paragraph. Renders again only when this line changes. */
export const LineRow = memo(function LineRow({
  id,
  parentId,
  sectionId,
  text: original,
  level,
  index,
  noun,
}: LineRowProps) {
  const ref = { id, parentId };
  const { text, reworded, tailored } = useWording(id, original);
  const hidden = useResume((resume) => resume.selection.hidden.includes(id));
  const ownLevel = useResume((resume) => resume.design.points[id]?.level);
  const shownLevel = level === undefined ? undefined : (ownLevel ?? level);
  const label = `${noun} ${index + 1}`;
  // A paragraph of a summary has its own button, and other paragraphs vary too much.
  const canImprove = useAiOn() && level !== undefined && !hidden && !model.isBlank(text);
  const preview = model.toPlain(text).slice(0, 40) || label;

  const setHidden = (value: boolean) => {
    act((ws, resumeId) => model.setHidden(ws, resumeId, id, value));
    announce(value ? `${label} hidden in this resume` : `${label} shown`, "undo");
  };

  return (
    <div
      className="rl-line-row"
      data-sort-item={id}
      data-level={shownLevel || undefined}
      data-hidden={hidden || undefined}
      onFocus={() => setUi({ target: { sectionId, itemId: parentId, pointId: id } })}
    >
      <ActionIcon
        variant="subtle"
        color="gray"
        className="rl-touch rl-grip"
        aria-label={`Move ${label}`}
        aria-describedby="rl-move-help"
        onPointerDown={(event) =>
          startDragSort(event, (drop) => placeLine(ref, drop.containerId, drop.index))
        }
        onKeyDown={(event) => {
          if (!event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
          event.preventDefault();
          moveLine(ref, event.key === "ArrowUp" ? -1 : 1, "end");
        }}
      >
        <IconGripVertical size={16} />
      </ActionIcon>
      <div className="rl-line-main">
        <RichLine
          value={text}
          label={label}
          placeholder={noun === "Point" ? "What you did, and the result" : "Write a short paragraph"}
          focusKey={lineFocusKey(id)}
          onChange={(next) => setLineText(id, next)}
          onEnter={(before, after) => splitLine(ref, before, after)}
          onBackspaceEmpty={() => removeEmptyLine(ref)}
          onIndent={(direction) => indentLine(ref, direction)}
          onMove={(direction, caret) => moveLine(ref, direction, caret)}
          onLeave={(direction) => {
            const next = neighbourLine(ref, direction);
            if (!next) return false;
            focusOn(lineFocusKey(next), direction === 1 ? "start" : "end");
            return true;
          }}
          onPasteLines={(before, pasted, after) => {
            const lines = pastedLines(pasted);
            if (lines.length < 2) return false;
            pasteLines(ref, before, lines, after);
            return true;
          }}
          onEscape={() => focusOn(`menu:${id}`)}
        />
        <Advice id={id} fallback={`menu:${id}`} />
        <PointAnswer id={id} fallback={`menu:${id}`} />
      </div>
      <WordingMark reworded={reworded} />
      {hidden ? (
        <Button
          variant="subtle"
          size="compact-xs"
          leftSection={<IconEye size={14} />}
          aria-label={`Show ${label} in this resume`}
          onClick={() => setHidden(false)}
        >
          Show
        </Button>
      ) : null}
      {canImprove ? (
        <Tooltip label="Improve with AI" withArrow>
          <ActionIcon
            variant="subtle"
            className="rl-ai-point"
            aria-label={`Improve ${label} with AI`}
            onClick={() => improvePoint(id)}
          >
            <IconSparkles size={16} />
          </ActionIcon>
        </Tooltip>
      ) : null}
      <Menu position="bottom-end" withinPortal width={230}>
        <Menu.Target>
          <ActionIcon
            ref={(element) => (element ? registerFocus(`menu:${id}`, () => element.focus()) : undefined)}
            variant="subtle"
            color="gray"
            className="rl-touch"
            aria-label={`Actions for ${label}: ${preview}`}
          >
            <IconDotsVertical size={16} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          {canImprove ? (
            <>
              <Menu.Item leftSection={<IconSparkles size={16} />} onClick={() => improvePoint(id)}>
                Improve with AI
              </Menu.Item>
              <Menu.Divider />
            </>
          ) : null}
          <Menu.Item leftSection={<IconArrowUp size={16} />} onClick={() => moveLine(ref, -1)}>
            Move up
          </Menu.Item>
          <Menu.Item leftSection={<IconArrowDown size={16} />} onClick={() => moveLine(ref, 1)}>
            Move down
          </Menu.Item>
          {shownLevel === undefined ? null : shownLevel === 0 ? (
            <Menu.Item
              leftSection={<IconIndentIncrease size={16} />}
              disabled={index === 0}
              onClick={() => setLevel(id, 1)}
            >
              Indent
            </Menu.Item>
          ) : (
            <Menu.Item
              leftSection={<IconIndentDecrease size={16} />}
              onClick={() => setLevel(id, 0)}
            >
              Move out
            </Menu.Item>
          )}
          <Menu.Item leftSection={<IconCopy size={16} />} onClick={() => duplicateLine(ref)}>
            Duplicate
          </Menu.Item>
          {level === undefined ? null : (
            <Menu.Item
              leftSection={<IconPalette size={16} />}
              onClick={() => {
                setUi({ scope: "target", target: { sectionId, itemId: parentId, pointId: id } });
                showPane("design");
              }}
            >
              Style this point
            </Menu.Item>
          )}
          {reworded ? (
            <>
              <Menu.Divider />
              <Menu.Item
                leftSection={<IconArrowBackUp size={16} />}
                onClick={() => act((ws, resumeId) => model.resetText(ws, resumeId, id))}
              >
                Reset wording
              </Menu.Item>
              <Menu.Item
                leftSection={<IconWorldUpload size={16} />}
                onClick={() => act((ws, resumeId) => model.promoteText(ws, resumeId, id))}
              >
                Use this wording everywhere
              </Menu.Item>
            </>
          ) : null}
          <Menu.Divider />
          <Menu.Item
            leftSection={hidden ? <IconEye size={16} /> : <IconEyeOff size={16} />}
            onClick={() => setHidden(!hidden)}
          >
            {hidden ? "Show in this resume" : "Hide in this resume"}
          </Menu.Item>
          <Menu.Item
            color="red"
            leftSection={<IconTrash size={16} />}
            onClick={() => setUi({ deleting: { id, label: `“${preview}”` } })}
          >
            {tailored ? "Delete from every resume" : "Delete"}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </div>
  );
});

/** The lines of an entry or a text section, and a button for one more. */
export function LineList({
  parentId,
  sectionId,
  lines,
  noun,
}: {
  parentId: string;
  sectionId: string;
  lines: readonly { id: string; text: RichText; level?: 0 | 1 }[];
  noun: string;
}) {
  const order = useResume((resume) => resume.selection.order[parentId]);
  const shown = model.applyOrder(lines, order);
  return (
    <div>
      <div
        className="rl-line-list"
        role="group"
        aria-label={`${noun}s`}
        // Points move between the jobs of one section, never to another section.
        data-sort-list={`lines:${sectionId}`}
        data-sort-container={parentId}
      >
        {shown.map((line, index) => (
          <LineRow
            key={line.id}
            id={line.id}
            parentId={parentId}
            sectionId={sectionId}
            text={line.text}
            level={line.level}
            index={index}
            noun={noun}
          />
        ))}
      </div>
      <Button
        ref={(element) =>
          element ? registerFocus(addLineFocusKey(parentId), () => element.focus()) : undefined
        }
        variant="subtle"
        size="compact-sm"
        className="rl-touch-row"
        leftSection={<IconPlus size={15} />}
        onClick={() => addLines(parentId, [[]], shown[shown.length - 1]?.id ?? null)}
      >
        Add {noun.toLowerCase()}
      </Button>
    </div>
  );
}
