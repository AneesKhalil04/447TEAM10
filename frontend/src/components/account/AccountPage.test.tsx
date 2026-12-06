import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { User } from "../../types/auth";
import { ToastProvider } from "../common/Toast";
import AccountPage from "./AccountPage";

const user: User = {
  id: 3,
  username: "j.doe",
  role: "staff",
  office_id: 1,
  office: "Retriever Essentials",
  is_active: true,
};

function fill(current: string, next: string, confirm: string) {
  fireEvent.change(screen.getByLabelText("Current password"), { target: { value: current } });
  fireEvent.change(screen.getByLabelText("New password"), { target: { value: next } });
  fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: confirm } });
  fireEvent.click(screen.getByRole("button", { name: "Change password" }));
}

describe("AccountPage", () => {
  it("shows who is signed in", () => {
    render(<AccountPage user={user} savePassword={vi.fn()} />);
    expect(screen.getByText("j.doe")).toBeInTheDocument();
    expect(screen.getByText("Retriever Essentials")).toBeInTheDocument();
  });

  it("checks the new password before sending it", () => {
    const savePassword = vi.fn();
    render(<AccountPage user={user} savePassword={savePassword} />);

    fill("old-password", "short", "short");
    expect(screen.getByRole("alert")).toHaveTextContent("at least 8 characters");

    fill("old-password", "long-enough-1", "long-enough-2");
    expect(screen.getByRole("alert")).toHaveTextContent("do not match");
    expect(savePassword).not.toHaveBeenCalled();
  });

  it("saves, clears the form and confirms", async () => {
    const savePassword = vi.fn(() => Promise.resolve());
    render(
      <ToastProvider>
        <AccountPage user={user} savePassword={savePassword} />
      </ToastProvider>,
    );
    fill("old-password", "a-new-password", "a-new-password");

    expect(await screen.findByText(/Password changed/)).toBeInTheDocument();
    expect(savePassword).toHaveBeenCalledWith("old-password", "a-new-password");
    expect(screen.getByLabelText("Current password")).toHaveValue("");
  });

  it("shows the server's message when the current password is wrong", async () => {
    const savePassword = vi.fn(() => Promise.reject(new Error("Your current password is not correct.")));
    render(<AccountPage user={user} savePassword={savePassword} />);
    fill("wrong", "a-new-password", "a-new-password");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("not correct"));
  });
});
