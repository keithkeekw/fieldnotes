import {
  ColorArea,
  ColorField,
  ColorPicker as HeroColorPicker,
  ColorSlider,
  ColorSwatch,
  ColorSwatchPicker,
  Label,
} from "@heroui/react";
import { cn } from "@/lib/utils";

const PRESETS = [
  "#64748b",
  "#78716c",
  "#b91c1c",
  "#c2410c",
  "#a16207",
  "#4d7c0f",
  "#15803d",
  "#0f766e",
  "#0369a1",
  "#4338ca",
  "#a21caf",
  "#18181b",
];

export function ColorPicker({
  value,
  onChange,
  label,
  className,
}: {
  value: string;
  onChange: (color: string) => void;
  label: string;
  className?: string;
}) {
  return (
    <HeroColorPicker
      value={value}
      onChange={(color) => onChange(color.toString("hex").toLowerCase())}
    >
      <HeroColorPicker.Trigger
        aria-label={label}
        className={cn(
          "h-9 w-10 shrink-0 justify-center gap-0 rounded-md border border-border bg-card px-0 shadow-xs hover:bg-muted",
          className,
        )}
      >
        <ColorSwatch size="md" shape="square" />
      </HeroColorPicker.Trigger>
      <HeroColorPicker.Popover className="z-[70] w-64 gap-2">
        <ColorSwatchPicker className="grid grid-cols-6 gap-1.5 px-1">
          {PRESETS.map((preset) => (
            <ColorSwatchPicker.Item key={preset} color={preset}>
              <ColorSwatchPicker.Swatch />
            </ColorSwatchPicker.Item>
          ))}
        </ColorSwatchPicker>
        <ColorArea
          aria-label={`${label} color area`}
          className="max-w-full"
          colorSpace="hsb"
          xChannel="saturation"
          yChannel="brightness"
        >
          <ColorArea.Thumb />
        </ColorArea>
        <ColorSlider
          aria-label={`${label} hue`}
          channel="hue"
          className="gap-1 px-1"
          colorSpace="hsb"
        >
          <Label className="text-xs text-muted-foreground">Hue</Label>
          <ColorSlider.Output className="text-xs text-muted-foreground" />
          <ColorSlider.Track>
            <ColorSlider.Thumb />
          </ColorSlider.Track>
        </ColorSlider>
        <ColorField aria-label={`${label} hex value`} className="px-1">
          <ColorField.Group variant="secondary">
            <ColorField.Prefix>
              <ColorSwatch size="xs" />
            </ColorField.Prefix>
            <ColorField.Input />
          </ColorField.Group>
        </ColorField>
      </HeroColorPicker.Popover>
    </HeroColorPicker>
  );
}
