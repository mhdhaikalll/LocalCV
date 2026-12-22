"use client";

import { useEffect, useRef } from "react";
import { Text, TextInput, type TextInputProps } from "@mantine/core";
import * as model from "@/lib/model";
import type { DateValue, RichText } from "@/lib/model";
import { registerFocus } from "../studio-ui";
import { RichLine } from "../text/RichLine";
import { act } from "../workspace";
import { useWording, WordingMark } from "./LineRow";

/** A plain field. `focusKey` lets the preview and "Add" buttons jump to it. */
export function Field({
  focusKey,
  onText,
  ...props
}: Omit<TextInputProps, "onChange"> & { focusKey?: string; onText: (text: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(
    () => (focusKey ? registerFocus(focusKey, () => ref.current?.focus()) : undefined),
    [focusKey],
  );
  return (
    <TextInput
      ref={ref}
      autoComplete="off"
      {...props}
      onChange={(event) => onText(event.currentTarget.value)}
    />
  );
}

/** A date as typed. It is understood where possible and printed as typed otherwise. */
export function DateField({
  label,
  value,
  disabled,
  placeholder,
  onDate,
}: {
  label: string;
  value: DateValue | undefined;
  disabled?: boolean;
  placeholder?: string;
  onDate: (date: DateValue | undefined) => void;
}) {
  return (
    <Field
      label={label}
      value={value?.text ?? ""}
      disabled={disabled}
      placeholder={placeholder}
      description={
        model.dateNeedsReview(value) ? "Not a date we recognise. It prints as typed." : undefined
      }
      inputWrapperOrder={["label", "input", "description"]}
      onText={(text) => onDate(text === "" ? undefined : model.parseDate(text))}
    />
  );
}

/** An entry's title or summary: formatted text that a tailored resume can reword. */
export function EntryText({
  entryId,
  part,
  text: original,
  label,
  placeholder,
  focusKey,
}: {
  entryId: string;
  part: model.TextPart;
  text: RichText;
  label: string;
  placeholder?: string;
  focusKey?: string;
}) {
  const { text, reworded } = useWording(entryId, original, part);
  const key = `text:${model.textKey(entryId, part)}`;
  return (
    <div>
      <Text component="span" size="sm" fw={600} mb={4} display="flex" className="rl-field-label">
        {label}
        <WordingMark reworded={reworded} />
        {reworded ? (
          <button
            type="button"
            className="rl-text-button"
            onClick={() => act((ws, resumeId) => model.resetText(ws, resumeId, entryId, part))}
          >
            Reset wording
          </button>
        ) : null}
      </Text>
      <div className="rl-field-line">
        <RichLine
          value={text}
          label={label}
          placeholder={placeholder}
          focusKey={focusKey ?? key}
          onChange={(next) =>
            act((ws, resumeId) => model.setText(ws, resumeId, entryId, next, part), key)
          }
        />
      </div>
    </div>
  );
}
