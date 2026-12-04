import { useEffect, useState, type ReactNode } from "react";
import { fetchCurrentUser, logout } from "./api/auth";
import { SESSION_EXPIRED_EVENT } from "./api/client";
import { fetchTestToolsEnabled } from "./api/testing";
import LoginPage from "./components/auth/LoginPage";
import Dashboard from "./components/dashboard/Dashboard";
import TestingPage from "./components/testing/TestingPage";
import UploadPage from "./components/upload/UploadPage";
import UsersPage from "./components/users/UsersPage";
import { ROLE_LABELS, type User } from "./types/auth";
import "./App.css";

type Tab = "dashboard" | "upload" | "users" | "testing";

interface AppProps {
  loadCurrentUser?: () => Promise<User | null>;
  loadTestToolsEnabled?: () => Promise<boolean>;
  signOut?: () => Promise<void>;
}

// The tab lives in the URL hash so a page refresh stays on the same tab.
function tabFromHash(): Tab {
  const hash = window.location.hash.slice(1);
  return hash === "upload" || hash === "users" || hash === "testing" ? hash : "dashboard";
}

function App({
  loadCurrentUser = fetchCurrentUser,
  loadTestToolsEnabled = fetchTestToolsEnabled,
  signOut = logout,
}: AppProps) {
  // undefined while the first session check is in flight, null when signed out.
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(tabFromHash);
  const [testTools, setTestTools] = useState(false);

  useEffect(() => {
    loadCurrentUser()
      .then(setUser)
      .catch(() => setUser(null));
  }, [loadCurrentUser]);

  const signedIn = Boolean(user);
  useEffect(() => {
    if (!signedIn) return;
    const onExpired = () => {
      setNotice("Your session ended. Please sign in again.");
      setUser(null);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [signedIn]);

  useEffect(() => {
    const onHashChange = () => setTab(tabFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const isAdmin = user?.role === "admin";
  useEffect(() => {
    if (!isAdmin) {
      setTestTools(false);
      return;
    }
    loadTestToolsEnabled()
      .then(setTestTools)
      .catch(() => setTestTools(false));
  }, [isAdmin, loadTestToolsEnabled]);

  const open = (next: Tab) => {
    window.location.hash = next === "dashboard" ? "" : next;
    setTab(next);
  };

  const handleSignOut = async () => {
    await signOut().catch(() => {});
    setNotice(null);
    setUser(null);
  };

  const userBar = user && (
    <div className="user-bar">
      <span>
        Signed in as <strong>{user.username}</strong> ({ROLE_LABELS[user.role]}
        {user.office ? `, ${user.office}` : ""})
      </span>
      <button type="button" className="header-button" onClick={() => void handleSignOut()}>
        Sign out
      </button>
    </div>
  );

  // The black UMBC header band, a centered content column, and a footer band.
  const page = (content: ReactNode, nav?: ReactNode) => (
    <div className="app-shell">
      <header className="site-header">
        <div className="site-header-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              RE
            </span>
            <div>
              <p className="dash-eyebrow">UMBC &middot; Dean of Students &middot; Basic Needs Impact</p>
              <h1>Retriever Essentials Impact Dashboard</h1>
            </div>
          </div>
          {userBar}
        </div>
        {nav}
      </header>
      <main className="dash-page">{content}</main>
      <footer className="site-footer">
        Retriever Essentials &middot; Dean of Students Office &middot; UMBC
      </footer>
    </div>
  );

  if (user === undefined) {
    return page(<p className="card-note">Loading…</p>);
  }

  if (user === null) {
    return page(
      <LoginPage
        notice={notice}
        onSignedIn={(signedIn) => {
          setNotice(null);
          setUser(signedIn);
        }}
      />,
    );
  }

  const canUpload = user.role === "admin" || user.role === "staff";
  const tabs: { id: Tab; label: string }[] = [
    { id: "dashboard", label: "Dashboard" },
    ...(canUpload ? [{ id: "upload" as const, label: "Upload data" }] : []),
    ...(isAdmin ? [{ id: "users" as const, label: "Users" }] : []),
    ...(testTools ? [{ id: "testing" as const, label: "Testing" }] : []),
  ];
  const current = tabs.some(({ id }) => id === tab) ? tab : "dashboard";

  const nav = (
    <nav className="app-tabs" role="tablist" aria-label="Sections">
      {tabs.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          role="tab"
          id={`tab-${id}`}
          aria-selected={current === id}
          aria-controls={`panel-${id}`}
          onClick={() => open(id)}
        >
          {label}
        </button>
      ))}
    </nav>
  );

  return page(
    <div role="tabpanel" id={`panel-${current}`} aria-labelledby={`tab-${current}`} className="app-panel">
      {current === "dashboard" && <Dashboard onGoToUpload={canUpload ? () => open("upload") : undefined} />}
      {current === "upload" && <UploadPage onViewDashboard={() => open("dashboard")} />}
      {current === "users" && <UsersPage currentUserId={user.id} />}
      {current === "testing" && <TestingPage />}
    </div>,
    nav,
  );
}

export default App;
