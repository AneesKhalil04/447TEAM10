import { useEffect, useId, useRef, useState } from "react";
import { ROLE_LABELS, type User } from "../../types/auth";

interface AccountMenuProps {
  user: User;
  /** Shown only when the server has test tools turned on and the user is an admin. */
  showTestingTools: boolean;
  onOpenAccount: () => void;
  onOpenTesting: () => void;
  onSignOut: () => void;
}

function initials(username: string): string {
  const parts = username.split(/[._-]+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : username.slice(0, 2)).toUpperCase();
}

/** The signed-in user's name in the header; opens account settings, testing tools and sign out. */
function AccountMenu({ user, showTestingTools, onOpenAccount, onOpenTesting, onSignOut }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const choose = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <div className="account-menu" ref={wrapper}>
      <button
        ref={button}
        type="button"
        className="account-button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="account-avatar" aria-hidden="true">
          {initials(user.username)}
        </span>
        <span className="account-text">
          <strong>{user.username}</strong>
          <span>
            {ROLE_LABELS[user.role]}
            {user.office ? `, ${user.office}` : ""}
          </span>
        </span>
        <span className="account-caret" aria-hidden="true">
          ▾
        </span>
      </button>
      {open && (
        <div className="account-dropdown" id={menuId}>
          <button type="button" onClick={choose(onOpenAccount)}>
            Account &amp; password
          </button>
          {showTestingTools && (
            <button type="button" onClick={choose(onOpenTesting)}>
              Testing tools
              <span className="account-tag">Demo</span>
            </button>
          )}
          <hr />
          <button type="button" onClick={choose(onSignOut)}>
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export default AccountMenu;
