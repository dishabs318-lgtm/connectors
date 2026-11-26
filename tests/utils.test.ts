import { describe, expect, it } from "vitest";
import { clamp, formatNumber, initials, stripHtml } from "../src/lib/utils";

describe("utility helpers", () => {
  it("formats numbers", () => {
    expect(formatNumber(1234)).toBe("1,234");
  });

  it("builds initials", () => {
    expect(initials("Maya Chen")).toBe("MC");
  });

  it("strips HTML", () => {
    expect(stripHtml("<p>Hello <strong>world</strong></p>")).toBe("Hello world");
  });

  it("clamps values", () => {
    expect(clamp(120, 0, 100)).toBe(100);
    expect(clamp(-3, 0, 100)).toBe(0);
  });
});
