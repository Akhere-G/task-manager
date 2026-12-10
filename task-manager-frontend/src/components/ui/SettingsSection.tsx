import Toggle from "./Toggle";

interface SettingsSectionProps {
  title: string;
  description: string;
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  toggleLabel: string;
  children?: React.ReactNode;
}

export default function SettingsSection({
  title,
  description,
  enabled,
  onEnabledChange,
  toggleLabel,
  children,
}: SettingsSectionProps) {
  return (
    <section className="flex flex-col gap-4 border-t border-border pt-4">
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <strong className="text-sm text-text-main">{title}</strong>
          <span className="truncate text-xs text-text-sub">{description}</span>
        </div>
        <Toggle
          checked={enabled}
          onChange={onEnabledChange}
          label={toggleLabel}
        />
      </div>
      {enabled && children}
    </section>
  );
}
