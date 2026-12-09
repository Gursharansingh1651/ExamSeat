import React, { useEffect, useState } from "react";
import { clearSession, getStoredSession } from "./lib/api";
import AuthPage from "./pages/AuthPage";
import StudentPortal from "./pages/StudentPortal";
import TeacherWorkspace from "./pages/TeacherWorkspace";
import type { Session } from "./types";

type AppRoute = "auth" | "teacher" | "student";

function resolveInitialRoute(session: Session | null): AppRoute {
  const pathname = window.location.pathname.toLowerCase();
  if (pathname.startsWith("/teacher")) {
    if (session?.role === "teacher") return "teacher";
    window.history.replaceState(null, "", "/");
    return "auth";
  }
  if (pathname.startsWith("/student")) {
    if (session?.role === "student") return "student";
    window.history.replaceState(null, "", "/");
    return "auth";
  }
  return "auth";
}

export default function App() {
  const [session, setSession] = useState<Session | null>(() => getStoredSession());
  const [route, setRoute] = useState<AppRoute>(() => resolveInitialRoute(getStoredSession()));

  useEffect(() => {
    const syncSession = () => {
      const current = getStoredSession();
      setSession(current);
      setRoute((prev) => {
        if (prev === "teacher" && current?.role !== "teacher") {
          window.history.replaceState(null, "", "/");
          return "auth";
        }
        if (prev === "student" && current?.role !== "student") {
          window.history.replaceState(null, "", "/");
          return "auth";
        }
        return prev;
      });
    };

    window.addEventListener("pageshow", syncSession);
    window.addEventListener("storage", syncSession);
    return () => {
      window.removeEventListener("pageshow", syncSession);
      window.removeEventListener("storage", syncSession);
    };
  }, []);

  function handleAuthenticated(nextSession: Session) {
    setSession(nextSession);
    if (nextSession.role === "teacher") {
      window.history.pushState(null, "", "/teacher");
      setRoute("teacher");
    } else {
      window.history.pushState(null, "", "/student");
      setRoute("student");
    }
  }

  function handleLogout() {
    clearSession();
    setSession(null);
    window.history.replaceState(null, "", "/");
    setRoute("auth");
  }

  function handleSwitchRole() {
    window.history.pushState(null, "", "/");
    setRoute("auth");
  }

  if (route === "teacher" && session?.role === "teacher") {
    return <TeacherWorkspace onLogout={handleLogout} onSwitchRole={handleSwitchRole} />;
  }

  if (route === "student" && session?.role === "student") {
    return <StudentPortal onLogout={handleLogout} onSwitchRole={handleSwitchRole} />;
  }

  return <AuthPage onAuthenticated={handleAuthenticated} />;
}
