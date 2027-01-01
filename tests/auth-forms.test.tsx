import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/features/auth/actions", () => ({
  loginAction: vi.fn().mockResolvedValue({ status: "idle" }),
  signupAction: vi.fn().mockResolvedValue({ status: "idle" }),
  forgotPasswordAction: vi.fn().mockResolvedValue({ status: "idle" }),
  resetPasswordAction: vi.fn().mockResolvedValue({ status: "idle" }),
  updateProfileAction: vi.fn().mockResolvedValue({ status: "idle" }),
  logoutAction: vi.fn(),
}));

import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";
import { LoginForm } from "@/features/auth/components/login-form";
import { ProfileForm } from "@/features/auth/components/profile-form";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";
import { SignupForm } from "@/features/auth/components/signup-form";

describe("auth forms UI", () => {
  it("renders accessible login fields, recovery link, and notice banner", () => {
    render(<LoginForm initialNotice="Configuration required." />);

    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Configuration required.");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });

  it("updates live password strength guidance on signup", async () => {
    const user = userEvent.setup();
    render(<SignupForm />);

    const passwordInput = screen.getByLabelText("Password");
    await user.type(passwordInput, "StrongPass123!");
    expect(screen.getByText(/Strength: Strong\./)).toBeInTheDocument();
    expect(screen.getByLabelText("Confirm password")).toBeInTheDocument();
  });

  it("renders forgot-password form with invalid-link warning", () => {
    render(<ForgotPasswordForm initialNotice="Recovery link expired." />);

    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Recovery link expired.");
    expect(screen.getByRole("button", { name: "Send recovery link" })).toBeInTheDocument();
  });

  it("renders reset-password form with accessible password confirmation", async () => {
    const user = userEvent.setup();
    render(<ResetPasswordForm />);

    await user.type(screen.getByLabelText("New password"), "Password1");
    expect(screen.getByText(/Strength: Good\./)).toBeInTheDocument();
    expect(screen.getByLabelText("Confirm new password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Update password" })).toBeInTheDocument();
  });

  it("keeps email read-only and private in profile form", () => {
    render(
      <ProfileForm
        displayName="Chaitanya"
        avatarUrl="https://example.com/avatar.png"
        email="private@example.com"
      />,
    );

    expect(screen.getByLabelText("Display name")).toHaveValue("Chaitanya");
    expect(screen.getByLabelText("Avatar URL (optional)")).toHaveValue(
      "https://example.com/avatar.png",
    );
    const emailInput = screen.getByLabelText("Account email (private)");
    expect(emailInput).toBeDisabled();
    expect(emailInput).toHaveAttribute("readonly");
    expect(screen.getByRole("button", { name: "Save profile" })).toBeInTheDocument();
  });

  it("toggles password visibility on login and signup forms", async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    const passwordInput = screen.getByLabelText("Password");
    expect(passwordInput).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(passwordInput).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Hide password" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(passwordInput).toHaveAttribute("type", "password");
  });

  it("validates login and signup inputs client-side before submission", async () => {
    const user = userEvent.setup();
    const { loginAction, signupAction } = await import("@/features/auth/actions");
    vi.mocked(loginAction).mockClear();
    vi.mocked(signupAction).mockClear();

    const { unmount } = render(<LoginForm />);
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText("Email is required.")).toBeInTheDocument();
    expect(screen.getByText("Password is required.")).toBeInTheDocument();
    expect(loginAction).not.toHaveBeenCalled();
    unmount();

    render(<SignupForm />);
    await user.type(screen.getByLabelText("Display name"), "Alex");
    await user.type(screen.getByLabelText("Email"), "alex@example.com");
    await user.type(screen.getByLabelText("Password"), "StrongPass1!");
    await user.type(screen.getByLabelText("Confirm password"), "Mismatch1!");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByText("Passwords do not match.")).toBeInTheDocument();
    expect(signupAction).not.toHaveBeenCalled();
  });
});
