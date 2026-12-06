import { useEffect, useState, type FormEvent } from "react";
import { login } from "../../api/auth";
import type { DemoAccount } from "../../api/testing";
import { ROLE_LABELS, type User } from "../../types/auth";
import "./LoginPage.css";

interface LoginPageProps {
  onSignedIn: (user: User) => void;
  signIn?: (username: string, password: string) => Promise<User>;
  /** Shown above the form, e.g. after a session runs out. */
  notice?: string | null;
  /** Demo accounts to offer as one-click sign-ins; only returned when the API has test tools on. */
  loadDemoAccounts?: (signal?: AbortSignal) => Promise<DemoAccount[]>;
}

const noDemoAccounts = () => Promise.resolve([]);

function LoginPage({ onSignedIn, signIn = login, notice, loadDemoAccounts = noDemoAccounts }: LoginPageProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    loadDemoAccounts(controller.signal)
      .then(setDemoAccounts)
      .catch(() => setDemoAccounts([]));
    return () => controller.abort();
  }, [loadDemoAccounts]);

  const attempt = async (name: string, secret: string) => {
    setBusy(true);
    setError(null);
    try {
      onSignedIn(await signIn(name, secret));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Something went wrong.");
      setPassword("");
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void attempt(username, password);
  };

  return (
    <div className="login-layout">
      <aside className="login-intro">
        <img src="/umbc-shield.png" alt="" width={64} height={64} />
        <h2>The combined impact of basic needs support at UMBC</h2>
        <p>
          Retriever Essentials and partner offices upload their weekly numbers here, so staff and leadership can see
          the whole picture in one place.
        </p>
        <ul>
          <li>Weekly visits, students served and food distributed</li>
          <li>Trends and comparisons with earlier periods</li>
          <li>Totals only. No individual student records are stored.</li>
        </ul>
      </aside>
      <section className="dash-card login-card" aria-labelledby="login-title">
        <h2 id="login-title">Sign in</h2>
        <p className="card-note">Use the username and password your administrator gave you.</p>
        {notice && !error && <div className="login-notice">{notice}</div>}
        {error && (
          <div className="dash-alert" role="alert">
            {error}
          </div>
        )}
        {demoAccounts.length > 0 && (
          <div className="demo-accounts" role="group" aria-labelledby="demo-accounts-title">
            <div className="demo-accounts-title" id="demo-accounts-title">
              Demo accounts <span>one click to sign in</span>
            </div>
            {demoAccounts.map((account) => (
              <button
                key={account.username}
                type="button"
                className="demo-account"
                disabled={busy}
                aria-label={`Sign in as ${account.username} (${ROLE_LABELS[account.role]})`}
                onClick={() => void attempt(account.username, account.password)}
              >
                <span className={`demo-avatar role-${account.role}`} aria-hidden="true">
                  {account.username.slice(0, 2).toUpperCase()}
                </span>
                <span className="demo-text">
                  <strong>
                    {account.username}
                    <span className="demo-role">
                      {ROLE_LABELS[account.role]}
                      {account.office ? ` · ${account.office}` : ""}
                    </span>
                  </strong>
                  <span>{account.description}</span>
                </span>
                <span className="demo-go" aria-hidden="true">
                  &rarr;
                </span>
              </button>
            ))}
            <div className="demo-divider">
              <span>or sign in with a password</span>
            </div>
          </div>
        )}
        <form className="login-form" onSubmit={submit}>
          <label htmlFor="login-username">Username</label>
          <input
            id="login-username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
          />
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <button type="submit" className="primary-button" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </section>
    </div>
  );
}

export default LoginPage;
