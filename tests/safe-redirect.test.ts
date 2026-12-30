import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";

describe("safeRedirectPath", () => {
  it("allows safe relative paths with query strings and hashes", () => {
    expect(safeRedirectPath("/dashboard")).toBe("/dashboard");
    expect(safeRedirectPath("/invite/abc123")).toBe("/invite/abc123");
    expect(safeRedirectPath("/settings?tab=profile#top")).toBe("/settings?tab=profile#top");
  });

  it("falls back for missing, empty, or malformed values", () => {
    expect(safeRedirectPath(null)).toBe("/dashboard");
    expect(safeRedirectPath(undefined)).toBe("/dashboard");
    expect(safeRedirectPath("")).toBe("/dashboard");
    expect(safeRedirectPath("   ")).toBe("/dashboard");
    expect(safeRedirectPath("%E0%A4%A")).toBe("/dashboard");
  });

  it("blocks external URLs, protocol-relative URLs, backslashes, and schemes", () => {
    expect(safeRedirectPath("https://evil.example")).toBe("/dashboard");
    expect(safeRedirectPath("http://evil.example/login")).toBe("/dashboard");
    expect(safeRedirectPath("//evil.example/phish")).toBe("/dashboard");
    expect(safeRedirectPath("/\\evil.example")).toBe("/dashboard");
    expect(safeRedirectPath("/%2Fevil.example")).toBe("/dashboard");
    expect(safeRedirectPath("/%5Cevil.example")).toBe("/dashboard");
    expect(safeRedirectPath("javascript:alert(1)")).toBe("/dashboard");
    expect(safeRedirectPath("/dashboard\r\nSet-Cookie: bad=1")).toBe("/dashboard");
  });

  it("supports custom fallback paths", () => {
    expect(safeRedirectPath("https://evil.example", "/login")).toBe("/login");
  });
});
