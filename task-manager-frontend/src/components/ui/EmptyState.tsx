interface EmptyStateProps {
  searchMessage: string;
  action?: { label: string; onClick: () => void };
}

export default function EmptyState({ searchMessage, action }: EmptyStateProps) {
  return (
    <div className="w-full text-center px-2 py-20 border-2 border-dashed h-full rounded-lg flex flex-col gap-4 justify-center items-center">
      <p className="text-text-sub">{searchMessage}</p>
      {action && (
        <button type="button" className="btn-primary" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
}
