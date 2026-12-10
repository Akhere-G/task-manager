interface PageHeaderProps {
  title: string;
  count?: number;
  actions?: React.ReactNode;
}

export default function PageHeader({ title, count, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-baseline gap-3">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {count !== undefined && (
          <span className="text-sm text-text-sub">{count}</span>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}
