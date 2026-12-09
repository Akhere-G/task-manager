interface ErrorStateProps {
  error: string;
  onRetry?: () => void;
}

export default function ErrorState({ error, onRetry }: ErrorStateProps) {
  return (
    <div className="p-6 text-center rounded-lg border bg-failure/10 border-failure/20 text-failure w-full">
      <h2 className="text-lg font-bold">Something went wrong</h2>
      <p className="text-sm opacity-90 mb-4">{error}</p>

      <button
        onClick={onRetry ?? (() => window.location.reload())}
        className="btn-failure px-6 py-2"
      >
        Try again
      </button>
    </div>
  );
}
