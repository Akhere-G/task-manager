import { lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import {
  AppSidebar,
  DemoBanner,
  ErrorBoundary,
  Footer,
  Header,
  ProtectedRoute,
} from "./components/layout";
import CookieConsentBanner from "./components/privacy/CookieConsentBanner";
import { useAuthContext } from "./context/AuthContext";
import NotificationsPrompt from "./features/notifications/components/NotificationsPrompt";
import usePageViewTracking from "./hooks/usePageViewTracking";
import NotFound from "./pages/NotFound";

const Settings = lazy(() => import("./pages/Settings"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const RequestPasswordReset = lazy(() => import("./pages/RequestPasswordReset"));
const DecomposeTask = lazy(() => import("./pages/DecomposeTask"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Demo = lazy(() => import("./pages/Demo"));
const Pomodoro = lazy(() => import("./pages/Pomodoro"));
const Stats = lazy(() => import("./pages/Stats"));
const WeeklyReview = lazy(() => import("./pages/WeeklyReview"));
const TasksPage = lazy(() => import("./pages/TasksPage"));
const Contact = lazy(() => import("./pages/Contact"));
const AddTask = lazy(() => import("./pages/AddTask"));
const About = lazy(() => import("./pages/About"));
const Trash = lazy(() => import("./pages/Trash"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));

function App() {
  const { isAuthenticated, logout, user } = useAuthContext();
  const isDemo = Boolean(user?.isDemo);
  usePageViewTracking();

  const handleLogout = () => {
    logout().catch(console.error);
  };

  return (
    <div
      className={`min-h-screen bg-canvas flex flex-col ${isAuthenticated ? "md:flex-row" : ""}`}
    >
      {isAuthenticated ? <AppSidebar /> : <Header />}
      <div className="flex min-w-0 grow flex-col">
        {isDemo && <DemoBanner onExit={handleLogout} />}
        {isAuthenticated && !isDemo && <NotificationsPrompt />}
        <main className="grow max-w-7xl mx-auto w-full px-4 py-3 md:px-8 md:py-6">
          <ErrorBoundary onRetry={() => window.location.reload()}>
            <Routes>
              <Route
                path="/"
                element={
                  <ProtectedRoute redirect={!isAuthenticated}>
                    <TasksPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/addtask"
                element={
                  <ProtectedRoute redirect={!isAuthenticated}>
                    <AddTask />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/calendar"
                element={<Navigate to="/?layout=calendar&cal=month" replace />}
              />
              <Route
                path="/stats"
                element={
                  <ProtectedRoute redirect={!isAuthenticated}>
                    <Stats />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/review"
                element={
                  <ProtectedRoute redirect={!isAuthenticated}>
                    <WeeklyReview />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/pomodoro/:taskId"
                element={
                  <ProtectedRoute redirect={!isAuthenticated}>
                    <Pomodoro />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/breakdown/:taskId"
                element={
                  <ProtectedRoute redirect={!isAuthenticated}>
                    <DecomposeTask />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute redirect={!isAuthenticated}>
                    <Settings />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/inbox"
                element={<Navigate to="/?view=inbox" replace />}
              />
              <Route
                path="/trash"
                element={
                  <ProtectedRoute redirect={!isAuthenticated}>
                    <Trash />
                  </ProtectedRoute>
                }
              />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/terms" element={<Terms />} />
              <Route
                path="/register"
                element={
                  <ProtectedRoute redirect={isAuthenticated} redirectTo="/">
                    <Register />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/login"
                element={
                  <ProtectedRoute redirect={isAuthenticated} redirectTo="/">
                    <Login />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/demo"
                element={
                  <ProtectedRoute redirect={isAuthenticated} redirectTo="/">
                    <Demo />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/login/request-password-reset"
                element={
                  <ProtectedRoute redirect={isAuthenticated} redirectTo="/">
                    <RequestPasswordReset />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reset-password"
                element={
                  <ProtectedRoute redirect={isAuthenticated} redirectTo="/">
                    <ResetPassword />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<NotFound />} />
            </Routes>
          </ErrorBoundary>
        </main>
        {!isAuthenticated && <Footer />}
      </div>
      <CookieConsentBanner />
    </div>
  );
}

export default App;
