import { Info } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

interface InfoTipProps {
  label: string;
  text: string;
}

export default function InfoTip({ label, text }: InfoTipProps) {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const tipId = useId();
  const open = pinned || hovered;

  const close = () => {
    setPinned(false);
    setHovered(false);
  };

  useEffect(() => {
    if (!open) return;
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (!button.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("pointerdown", closeOnOutsidePress);
    return () =>
      document.removeEventListener("pointerdown", closeOnOutsidePress);
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? tipId : undefined}
        onClick={() => setPinned((value) => !value)}
        onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onBlur={close}
        onKeyDown={(e) => e.key === "Escape" && close()}
        className="cursor-pointer rounded-full p-1 text-text-sub hover:text-text-main"
      >
        <Info aria-hidden size={14} />
      </button>
      {open && (
        <p
          id={tipId}
          role="tooltip"
          className="absolute left-0 top-full z-10 mt-1 max-w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text-main shadow-lg"
        >
          {text}
        </p>
      )}
    </>
  );
}
