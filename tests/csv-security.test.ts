import { describe, expect, it } from "vitest";
import { buildSafeCsv, escapeCsvCell } from "@/features/reporting/csv";

describe("CSV formula-injection protection", () => {
  it("neutralizes cells starting with formula characters", () => {
    expect(escapeCsvCell("=SUM(A1:A5)")).toBe("'=SUM(A1:A5)");
    expect(escapeCsvCell("+1+1")).toBe("'+1+1");
    expect(escapeCsvCell("-2+3")).toBe("'-2+3");
    expect(escapeCsvCell("@IMPORTXML()")).toBe("'@IMPORTXML()");
    expect(escapeCsvCell("\tcmd")).toBe("'\tcmd");
  });

  it("escapes commas, quotes, and newlines per RFC 4180", () => {
    expect(escapeCsvCell('Hello, "Team"')).toBe('"Hello, ""Team"""');
    expect(escapeCsvCell("Line 1\nLine 2")).toBe('"Line 1\nLine 2"');
    expect(escapeCsvCell(null)).toBe("");
  });

  it("builds a complete safe CSV payload", () => {
    const csv = buildSafeCsv(["Title", "Notes"], [["=1+1", 'a, "b"']]);
    expect(csv).toBe('Title,Notes\r\n\'=1+1,"a, ""b"""');
  });
});
