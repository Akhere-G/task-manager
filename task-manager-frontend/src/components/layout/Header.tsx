import { Moon, Sun } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useTheme } from "../../features/users/ThemeContext";

const links = [
  { title: "About", path: "/about" },
  { title: "Contact", path: "/contact" },
  { title: "Create account", path: "/register" },
  { title: "Log in", path: "/login" },
  { title: "Try demo", path: "/demo" },
];

export default function Header() {
  const { pathname } = useLocation();
  const { darkMode, toggleDarkMode } = useTheme();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 md:px-8">
        <span className="text-lg font-semibold text-brand">
          Task<span className="text-text-main">Flow</span>
        </span>
        <nav className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
          {links.map(({ title, path }) => (
            <Link
              key={path}
              to={path}
              aria-current={pathname === path ? "page" : undefined}
              className={
                pathname === path
                  ? "font-medium text-accent"
                  : "text-text-main hover:text-accent"
              }
            >
              {title}
            </Link>
          ))}
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label="Toggle dark mode"
            className="rounded-md p-1 text-text-sub hover:bg-surface-muted hover:text-text-main"
          >
            {darkMode ? (
              <Sun size={20} aria-hidden />
            ) : (
              <Moon size={20} aria-hidden />
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}
