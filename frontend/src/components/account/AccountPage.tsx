import { useState, type FormEvent } from "react";
import { changePassword } from "../../api/auth";
import { ROLE_LABELS, type User } from "../../types/auth";
import { useToast } from "../common/toastContext";
import "./AccountPage.css";

interface AccountPageProps {
  user: User;
  savePassword?: (currentPassword: string, newPassword: string) => Promise<void>;
}

const MIN_LENGTH = 8;

const ROLE_ABILITIES: Record<User["role"], string> = {
  admin: "View the dashboard, upload data for any office, undo uploads, and manage accounts.",
  staff: "View the dashboard and upload data for your office.",
  leadership: "View the dashboard and export its totals.",
};

function AccountPage({ user, savePassword = changePassword }: AccountPageProps) {
  const notify = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (next.length < MIN_LENGTH) {
      setError(`Your new password must be at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (next !== confirm) {
      setError("The new passwords do not match.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await savePassword(current, next);
      setCurrent("");
      setNext("");
      setConfirm("");
      notify("Password changed. Other devices have been signed out.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="account-page">
      <section className="dash-card account-summary" aria-labelledby="account-title">
        <h2 id="account-title">Your account</h2>
        <dl>
          <div>
            <dt>Username</dt>
            <dd>{user.username}</dd>
          </div>
          <div>
            <dt>Role</dt>
            <dd>{ROLE_LABELS[user.role]}</dd>
          </div>
          {user.office && (
            <div>
              <dt>Office</dt>
              <dd>{user.office}</dd>
            </div>
          )}
        </dl>
        <p className="card-note">{ROLE_ABILITIES[user.role]}</p>
      </section>

      <section className="dash-card" aria-labelledby="password-title">
        <h2 id="password-title">Change password</h2>
        <p className="card-note">
          At least {MIN_LENGTH} characters. Changing it signs you out everywhere else, but keeps you signed in here.
        </p>
        {error && (
          <div className="dash-alert" role="alert">
            {error}
          </div>
        )}
        <form className="account-form" onSubmit={(event) => void submit(event)}>
          <label htmlFor="current-password">Current password</label>
          <input
            id="current-password"
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
            required
          />
          <label htmlFor="new-password">New password</label>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(event) => setNext(event.target.value)}
            required
          />
          <label htmlFor="confirm-password">Confirm new password</label>
          <input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            required
          />
          <button type="submit" className="primary-button" disabled={busy}>
            {busy ? "Saving…" : "Change password"}
          </button>
        </form>
      </section>
    </div>
  );
}

export default AccountPage;
