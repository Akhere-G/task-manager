import { PageHeader } from "../../../components/ui";

interface AuthPageProps {
  title: string;
  children: React.ReactNode;
}

export default function AuthPage({ title, children }: AuthPageProps) {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6 py-8">
      <PageHeader title={title} />
      {children}
    </div>
  );
}
