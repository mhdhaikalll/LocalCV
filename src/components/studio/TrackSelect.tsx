import { Select } from "@mantine/core";
import { DISCIPLINE_PACKS } from "@/lib/disciplines";
import type { DisciplineId } from "@/lib/model";

/** Only for fields that have specialities. Leaving it open is a fine answer. */
export function TrackSelect({
  discipline,
  value,
  onChange,
}: {
  discipline: DisciplineId;
  value: string | undefined;
  onChange: (track: string | undefined) => void;
}) {
  const { tracks } = DISCIPLINE_PACKS[discipline];
  if (!tracks) return null;
  return (
    <Select
      label="Speciality"
      allowDeselect={false}
      data={[
        { value: "", label: "Any, or not sure yet" },
        ...tracks.map(({ id, label }) => ({ value: id, label })),
      ]}
      value={value ?? ""}
      onChange={(track) => onChange(track || undefined)}
    />
  );
}
