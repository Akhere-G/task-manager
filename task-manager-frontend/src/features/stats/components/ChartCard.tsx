import { useId } from "react";
import InfoTip from "./InfoTip";

interface ChartCardProps {
  title: string;
  description: string;
  children: React.ReactElement;
  width: string;
  height: string;
}

export default function ChartCard({
  title,
  description,
  children,
  width,
  height,
}: ChartCardProps) {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className={`card ${width} ${height} flex flex-col`}
    >
      <div className="relative mb-4 flex items-center gap-1">
        <h2 id={titleId} className="text-sm font-semibold text-text-main">
          {title}
        </h2>
        <InfoTip label={`About ${title}`} text={description} />
      </div>
      <div className="grow w-full">{children}</div>
    </section>
  );
}
