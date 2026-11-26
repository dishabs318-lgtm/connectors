import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret, safeCompare } from "../src/lib/security";

describe("token encryption", () => {
  it("round-trips a secret", () => {
    const encrypted = encryptSecret("ya29.refresh-token");
    expect(encrypted).not.toContain("refresh-token");
    expect(decryptSecret(encrypted)).toBe("ya29.refresh-token");
  });

  it("returns null for tampered payloads", () => {
    expect(decryptSecret("bad.value.payload")).toBeNull();
  });

  it("compares strings safely", () => {
    expect(safeCompare("secret", "secret")).toBe(true);
    expect(safeCompare("secret", "other")).toBe(false);
  });
});
