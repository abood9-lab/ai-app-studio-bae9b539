import {
  Braces,
  ChevronDown,
  Globe2,
  Laptop,
  MonitorSmartphone,
  Smartphone,
  TabletSmartphone,
} from "lucide-react";
import { APP_PLATFORMS, getAppPlatform, type AppPlatform } from "@/lib/app-platforms";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const PLATFORM_ICONS = {
  web: Globe2,
  flutter: MonitorSmartphone,
  android: Smartphone,
  ios: TabletSmartphone,
  desktop: Laptop,
  other: Braces,
} as const;

interface PlatformSelectorProps {
  platform: AppPlatform;
  onSelect: (platform: AppPlatform) => void;
  disabled?: boolean;
}

export function PlatformSelector({ platform, onSelect, disabled = false }: PlatformSelectorProps) {
  const selected = getAppPlatform(platform);
  const Icon = PLATFORM_ICONS[platform];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          aria-label={`Application platform: ${selected.label}`}
          title={`Build for: ${selected.label}`}
          className="h-8 gap-1.5 px-2 text-xs font-semibold"
        >
          <Icon className="text-primary" />
          <span className="@max-md:hidden">{selected.shortLabel}</span>
          <ChevronDown className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" sideOffset={8} className="w-80 p-1.5">
        <div className="px-2 pb-2 pt-1">
          <p className="text-xs font-semibold">What are you building?</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Download a complete source project for your target.
          </p>
        </div>
        <DropdownMenuRadioGroup
          value={platform}
          onValueChange={(value) => {
            if (APP_PLATFORMS.some((item) => item.id === value)) onSelect(value as AppPlatform);
          }}
        >
          {APP_PLATFORMS.map((option) => {
            const OptionIcon = PLATFORM_ICONS[option.id];
            return (
              <DropdownMenuRadioItem
                key={option.id}
                value={option.id}
                aria-label={option.label}
                className="items-start gap-2.5 px-2 py-2.5"
              >
                <OptionIcon
                  className={`mt-0.5 size-4 shrink-0 ${platform === option.id ? "text-primary" : "text-muted-foreground"}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium">{option.label}</span>
                  <span className="mt-0.5 block whitespace-normal text-[11px] leading-4 text-muted-foreground">
                    {option.description}
                  </span>
                </span>
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
