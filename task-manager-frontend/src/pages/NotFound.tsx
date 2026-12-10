import { Link } from "react-router-dom";
import { PageHeader } from "../components/ui";

export default function NotFound() {
  return (
    <section className="flex flex-col items-start gap-4 px-4 py-12 md:px-0">
      <PageHeader title="Page not found" />
      <p className="text-sm text-text-sub">That address doesn&apos;t exist.</p>
      <Link to="/" className="btn-primary text-sm">
        Go to tasks
      </Link>
    </section>
  );
}
