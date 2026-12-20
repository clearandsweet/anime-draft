"use client";

export type DraftPreset = "classic" | "blitz" | "chaos";

const PRESETS: Array<{
  id: DraftPreset;
  name: string;
  eyebrow: string;
  description: string;
}> = [
  {
    id: "classic",
    name: "Classic",
    eyebrow: "5 min · full board",
    description: "Standard full-board draft.",
  },
  {
    id: "blitz",
    name: "Blitz",
    eyebrow: "60 sec · 6 random slots",
    description: "Short, fast draft.",
  },
  {
    id: "chaos",
    name: "Chaos",
    eyebrow: "90 sec · 10 random slots",
    description: "Random category draft.",
  },
];

type Props = {
  value: DraftPreset;
  onChange: (preset: DraftPreset) => void;
};

export function DraftPresetPicker({ value, onChange }: Props) {
  return (
    <fieldset className="club-preset-picker">
      <legend className="sr-only">Format</legend>
      <div className="club-formats">
        {PRESETS.map((preset) => {
          const selected = value === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(preset.id)}
              className="club-format"
            >
              <strong>{preset.name}</strong>
              <span>{preset.eyebrow}</span>
              <small>{preset.description}</small>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
