import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret, maskApiKey } from "@/lib/crypto";

describe("crypto (AES-256-GCM API key encryption)", () => {
  it("encrypts and decrypts a Google AI Studio API key round-trip", () => {
    const raw = "AIzaSyDummyKeyForUnitTesting1234567890";
    const encrypted = encryptSecret(raw);

    expect(encrypted).not.toContain(raw);
    expect(encrypted.split(":")).toHaveLength(3);
    expect(decryptSecret(encrypted)).toBe(raw);
  });

  it("produces unique ciphertexts for identical plaintexts (random IV)", () => {
    const raw = "AIzaSySameKeyDifferentIV";
    const first = encryptSecret(raw);
    const second = encryptSecret(raw);

    expect(first).not.toBe(second);
    expect(decryptSecret(first)).toBe(raw);
    expect(decryptSecret(second)).toBe(raw);
  });

  it("throws when ciphertext or auth tag is tampered with", () => {
    const encrypted = encryptSecret("AIzaSySensitiveKey999");
    const [iv, tag, data] = encrypted.split(":");
    const tamperedData =
      data.slice(0, -2) + (data.endsWith("00") ? "ff" : "00");

    expect(() => decryptSecret(`${iv}:${tag}:${tamperedData}`)).toThrow();
  });

  it("throws on malformed encrypted payload format", () => {
    expect(() => decryptSecret("not-a-valid-payload")).toThrow(
      /invalid encrypted secret format/i
    );
  });

  it("masks API keys safely without exposing middle characters", () => {
    expect(maskApiKey("AIzaSyAbcDef123456WXYZ")).toBe("AIza••••••••WXYZ");
    expect(maskApiKey("short")).toBe("••••••••");
  });
});
