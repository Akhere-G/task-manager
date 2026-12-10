interface InlineErrorProps {
  id?: string;
  children: React.ReactNode;
}

export default function InlineError({ id, children }: InlineErrorProps) {
  return (
    <p
      id={id}
      role="alert"
      className="mt-2 text-sm text-failure bg-failure/10 py-1 px-3 rounded-md border-l-failure border-l-4"
    >
      {children}
    </p>
  );
}
