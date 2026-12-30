import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/layout/app-shell";
import { ThemeProvider } from "@/components/shared/theme-provider";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
}));

describe("AppShell", () => {
  it("renders TeamBoard branding, primary MVP navigation, and profile placeholder", () => {
    render(
      <ThemeProvider>
        <AppShell>
          <div>Shell body</div>
        </AppShell>
      </ThemeProvider>,
    );

    expect(screen.getAllByText("TeamBoard").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Projects" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Tasks" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Team" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Settings" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Calendar" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("User profile placeholder")).toBeInTheDocument();
    expect(screen.getByText("Shell body")).toBeInTheDocument();
  });

  it("toggles between light and dark themes", async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <AppShell>
          <div>Body</div>
        </AppShell>
      </ThemeProvider>,
    );

    const toggle = screen.getByRole("button", { name: "Switch to dark theme" });
    await user.click(toggle);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(screen.getByRole("button", { name: "Switch to light theme" })).toBeInTheDocument();
  });
});
