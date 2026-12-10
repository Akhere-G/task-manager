import { useId } from "react";

interface ChartCardProps {
  title: string;
  children: React.ReactElement;
  width: string;
  height: string;
}

export default function ChartCard({
  title,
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
      <h2 id={titleId} className="mb-4 text-sm font-semibold text-text-main">
        {title}
      </h2>
      <div className="grow w-full">{children}</div>
    </section>
  );
}
