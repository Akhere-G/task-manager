import {
  BarChart3,
  ListChecks,
  LogOut,
  Moon,
  Plus,
  Settings,
  Sun,
  Trash2,
} from "lucide-react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuthContext } from "../../context/AuthContext";
import ProjectNav from "../../features/projects/ProjectNav";
import { inboxParams, projectParams } from "../../features/tasks/taskParams";
import { useTheme } from "../../features/users/ThemeContext";
import { trackEvent } from "../../services/analytics";
import { SidebarButton } from "./SidebarButton";
import { SidebarLink } from "./SidebarLink";

const footLinks = [
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
  { to: "/privacy", label: "Privacy" },
  { to: "/terms", label: "Terms" },
];

interface SidebarNavProps {
  onNavigate?: () => void;
}

export function SidebarNav({ onNavigate }: SidebarNavProps) {
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { logout } = useAuthContext();
  const { darkMode, toggleDarkMode } = useTheme();

  const onTasksPage = pathname === "/";
  const taskParams = onTasksPage ? searchParams : new URLSearchParams();
  const allTasksCurrent =
    onTasksPage && !taskParams.has("view") && !taskParams.has("project");

  const openTasks = (params: URLSearchParams) => {
    navigate({ pathname: "/", search: params.toString() });
    onNavigate?.();
  };

  const selectInbox = () => {
    trackEvent("tasks_view_selected", { view: "inbox" });
    openTasks(inboxParams(taskParams));
  };

  const selectProject = (projectId: string) => {
    trackEvent("tasks_filtered", { filter: "project" });
    openTasks(projectParams(taskParams, projectId));
  };

  const handleLogout = () => {
    logout().catch(console.error);
    onNavigate?.();
  };

  return (
    <nav
      aria-label="Main"
      className="flex min-h-0 grow flex-col gap-4 overflow-y-auto p-3"
    >
      <div className="flex flex-col gap-1">
        <SidebarLink
          to="/addtask"
          icon={Plus}
          variant="primary"
          onNavigate={onNavigate}
        >
          Add task
        </SidebarLink>
        <SidebarLink
          to="/"
          icon={ListChecks}
          current={allTasksCurrent}
          onNavigate={onNavigate}
        >
          All tasks
        </SidebarLink>
        <ProjectNav
          selected={onTasksPage ? (taskParams.get("project") ?? "") : null}
          isInboxSelected={taskParams.get("view") === "inbox"}
          onSelect={selectProject}
          onSelectInbox={selectInbox}
        />
      </div>

      <div className="mt-auto flex flex-col gap-1">
        <SidebarLink to="/stats" icon={BarChart3} onNavigate={onNavigate}>
          Stats
        </SidebarLink>
        <SidebarLink to="/trash" icon={Trash2} onNavigate={onNavigate}>
          Trash
        </SidebarLink>
        <SidebarLink to="/settings" icon={Settings} onNavigate={onNavigate}>
          Settings
        </SidebarLink>
        <SidebarButton
          icon={darkMode ? Sun : Moon}
          pressed={darkMode}
          onClick={toggleDarkMode}
        >
          Dark mode
        </SidebarButton>
        <SidebarButton icon={LogOut} onClick={handleLogout}>
          Log out
        </SidebarButton>
      </div>

      <div className="flex flex-wrap gap-x-2 gap-y-1 px-2">
        {footLinks.map(({ to, label }) => (
          <SidebarLink key={to} to={to} variant="foot" onNavigate={onNavigate}>
            {label}
          </SidebarLink>
        ))}
      </div>
    </nav>
  );
}
