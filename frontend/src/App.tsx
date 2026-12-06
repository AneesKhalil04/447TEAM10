import { useEffect, useState, type ReactNode } from "react";
import { fetchCurrentUser, logout } from "./api/auth";
import { SESSION_EXPIRED_EVENT } from "./api/client";
import { fetchDemoAccounts, fetchTestToolsEnabled, type DemoAccount } from "./api/testing";
import AccountPage from "./components/account/AccountPage";
import LoginPage from "./components/auth/LoginPage";
import AccountMenu from "./components/common/AccountMenu";
import { ToastProvider } from "./components/common/Toast";
import Dashboard from "./components/dashboard/Dashboard";
import TestingPage from "./components/testing/TestingPage";
import UploadPage from "./components/upload/UploadPage";
import UsersPage from "./components/users/UsersPage";
import type { User } from "./types/auth";
import "./App.css";

/** Sections in the tab bar, plus pages reached from the account menu. */
type Tab = "dashboard" | "upload" | "users" | "account" | "testing";
const MENU_PAGES: { id: Tab; title: string }[] = [
  { id: "account", title: "Account & password" },
  { id: "testing", title: "Testing tools" },
];

interface AppProps {
  loadCurrentUser?: () => Promise<User | null>;
  loadTestToolsEnabled?: () => Promise<boolean>;
  loadDemoAccounts?: (signal?: AbortSignal) => Promise<DemoAccount[]>;
  signOut?: () => Promise<void>;
}

// The tab lives in the URL hash so a page refresh stays on the same tab.
function tabFromHash(): Tab {
  const hash = window.location.hash.slice(1);
  return hash === "upload" || hash === "users" || hash === "account" || hash === "testing" ? hash : "dashboard";
}

function App({
  loadCurrentUser = fetchCurrentUser,
  loadTestToolsEnabled = fetchTestToolsEnabled,
  loadDemoAccounts = fetchDemoAccounts,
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
    <AccountMenu
      user={user}
      showTestingTools={testTools}
      onOpenAccount={() => open("account")}
      onOpenTesting={() => open("testing")}
      onSignOut={() => void handleSignOut()}
    />
  );

  // The black UMBC header band, a centered content column, and a footer band.
  const page = (content: ReactNode, nav?: ReactNode) => (
    <ToastProvider>
      <div className="app-shell">
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <header className="site-header">
          <div className="site-header-inner">
            <div className="brand">
              <img className="brand-logo" src="/umbc-logo-dark.png" alt="UMBC" width={174} height={40} />
              <span className="brand-divider" aria-hidden="true" />
              <div>
                <p className="dash-eyebrow">Dean of Students &middot; Basic Needs</p>
                <h1>Retriever Essentials Impact Dashboard</h1>
              </div>
            </div>
            {userBar}
          </div>
          {nav}
        </header>
        <main className="dash-page" id="main-content">
          {content}
        </main>
        <footer className="site-footer">
          <img src="/umbc-shield.png" alt="" width={28} height={28} />
          <span>Retriever Essentials &middot; Dean of Students Office</span>
          <span>University of Maryland, Baltimore County</span>
          <span>Aggregated data only &middot; no individual student records</span>
        </footer>
      </div>
    </ToastProvider>
  );

  if (user === undefined) {
    return page(<p className="card-note">Loading…</p>);
  }

  if (user === null) {
    return page(
      <LoginPage
        notice={notice}
        loadDemoAccounts={loadDemoAccounts}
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
  ];
  // Account and Testing open from the account menu, so they never take space in the tab bar.
  const menuPages = MENU_PAGES.filter(({ id }) => id === "account" || (id === "testing" && testTools));
  const current =
    tabs.some(({ id }) => id === tab) || menuPages.some(({ id }) => id === tab) ? tab : "dashboard";
  const menuPage = menuPages.find(({ id }) => id === current);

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

  if (menuPage) {
    return page(
      <section className="app-panel" aria-labelledby="menu-page-title">
        <div className="page-heading">
          <button type="button" className="back-link" onClick={() => open("dashboard")}>
            &larr; Back to dashboard
          </button>
          <h2 id="menu-page-title">{menuPage.title}</h2>
        </div>
        {current === "account" && <AccountPage user={user} />}
        {current === "testing" && <TestingPage />}
      </section>,
      nav,
    );
  }

  return page(
    <div role="tabpanel" id={`panel-${current}`} aria-labelledby={`tab-${current}`} className="app-panel">
      {current === "dashboard" && <Dashboard onGoToUpload={canUpload ? () => open("upload") : undefined} />}
      {current === "upload" && <UploadPage onViewDashboard={() => open("dashboard")} canUndo={isAdmin} />}
      {current === "users" && <UsersPage currentUserId={user.id} />}
    </div>,
    nav,
  );
}

export default App;
