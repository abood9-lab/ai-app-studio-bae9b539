import { Bot, ChevronDown, Users, Hammer, ListChecks, Paintbrush } from "lucide-react";
import type { ExecutionMode } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const MODES = [
  { id: "build", label: "Build", icon: Hammer },
  { id: "plan", label: "Plan", icon: ListChecks },
  { id: "design", label: "Design", icon: Paintbrush },
  { id: "agent", label: "Agent", icon: Bot },
  { id: "swarm", label: "Multi-Agent", icon: Users },
] as const;

interface ModeSelectorProps {
  mode: ExecutionMode;
  onSelect: (mode: ExecutionMode) => void;
  disabled?: boolean;
}

export function ModeSelector({ mode, onSelect, disabled = false }: ModeSelectorProps) {
  const selected = MODES.find((option) => option.id === mode) ?? MODES[0];
  const Icon = selected.icon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          aria-label={`Mode: ${selected.label}`}
          className="h-8 gap-1.5 px-2 text-xs font-semibold"
        >
          <Icon className="text-primary" />
          <span>{selected.label}</span>
          <ChevronDown className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" sideOffset={8} className="w-40">
        <DropdownMenuRadioGroup
          value={mode}
          onValueChange={(value) => {
            const option = MODES.find((item) => item.id === value);
            if (option) onSelect(option.id);
          }}
        >
          {MODES.map(({ id, label, icon: ModeIcon }) => (
            <DropdownMenuRadioItem key={id} value={id} className="gap-2 py-2">
              <ModeIcon className={`size-4 ${mode === id ? "text-primary" : "text-muted-foreground"}`} />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}