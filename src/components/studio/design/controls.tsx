"use client";

import { useId, type ReactNode } from "react";
import { ColorInput, Select, Slider, Switch, Text } from "@mantine/core";

/**
 * Design controls. Each shows the value that really applies; one set on this
 * layer also offers a way back to the inherited value.
 */
interface Base<T> {
  label: string;
  /** What this layer sets, if anything. */
  own: T | undefined;
  /** What applies without it. */
  inherited: T;
  onChange: (value: T | undefined) => void;
}

function Reset({ label, show, onReset }: { label: string; show: boolean; onReset: () => void }) {
  return show ? (
    <button
      type="button"
      className="rl-text-button"
      aria-label={`Reset ${label.toLowerCase()} to inherited`}
      onClick={onReset}
    >
      Reset to inherited
    </button>
  ) : null;
}

function Frame({ label, id, reset, children }: { label: string; id?: string; reset: ReactNode; children: ReactNode }) {
  return (
    <div className="rl-control">
      <div className="rl-control-head">
        <Text component={id ? "label" : "span"} htmlFor={id} size="sm" fw={600}>
          {label}
        </Text>
        {reset}
      </div>
      {children}
    </div>
  );
}

export function Choice<T extends string>({
  label,
  own,
  inherited,
  options,
  onChange,
}: Base<T> & { options: readonly (readonly [T, string])[] }) {
  const id = useId();
  return (
    <Frame
      label={label}
      id={id}
      reset={
        <Reset label={label} show={own !== undefined} onReset={() => onChange(undefined)} />
      }
    >
      <Select
        id={id}
        allowDeselect={false}
        data={options.map(([value, text]) => ({ value, label: text }))}
        value={own ?? inherited}
        onChange={(value) => value && onChange(value as T)}
      />
    </Frame>
  );
}

export function Amount({
  label,
  own,
  inherited,
  min,
  max,
  step,
  format,
  onChange,
}: Base<number> & { min: number; max: number; step: number; format: (value: number) => string }) {
  const value = own ?? inherited;
  return (
    <Frame
      label={`${label}: ${format(value)}`}
      reset={
        <Reset label={label} show={own !== undefined} onReset={() => onChange(undefined)} />
      }
    >
      <Slider
        thumbLabel={label}
        min={min}
        max={max}
        step={step}
        label={null}
        value={value}
        thumbProps={{ "aria-valuetext": format(value) }}
        onChange={(next) => next !== value && onChange(Number(next.toFixed(2)))}
      />
    </Frame>
  );
}

export function Toggle({ label, own, inherited, onChange }: Base<boolean>) {
  return (
    <div className="rl-control rl-control-row">
      <Switch
        label={label}
        checked={own ?? inherited}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      <Reset label={label} show={own !== undefined} onReset={() => onChange(undefined)} />
    </div>
  );
}

export function Colour({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <ColorInput
      label={label}
      format="hex"
      eyeDropperButtonProps={{ "aria-label": `Pick from the screen: ${label}` }}
      value={value}
      // Half-typed values are not colours yet.
      onChange={(next) => /^#[0-9a-f]{6}$/i.test(next) && onChange(next)}
      swatches={["#111827", "#235154", "#1e3a5f", "#5f2430", "#3f4a2c", "#2563eb"]}
    />
  );
}
