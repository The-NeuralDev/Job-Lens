import { describe, expect, it, vi } from "vitest";
import dns from "dns/promises";
import { assertSafePublicUrl } from "@/lib/ssrf-guard";

describe("ssrf-guard (Home LAN & metadata SSRF protection)", () => {
  it("blocks non-HTTP(S) protocols", async () => {
    await expect(assertSafePublicUrl("ftp://example.com/job")).rejects.toThrow(
      /http\/https/i
    );
    await expect(
      assertSafePublicUrl("javascript:alert(1)")
    ).rejects.toThrow();
    await expect(assertSafePublicUrl("file:///etc/passwd")).rejects.toThrow();
  });

  it("blocks localhost and internal hostnames", async () => {
    for (const host of [
      "http://localhost:3000",
      "http://localhost.localdomain",
      "http://router.local",
      "http://db.internal:5432",
      "http://metadata.google.internal/computeMetadata/v1/",
    ]) {
      await expect(assertSafePublicUrl(host)).rejects.toThrow();
    }
  });

  it("blocks private, loopback, link-local, and CGNAT IPv4 literals", async () => {
    for (const ipUrl of [
      "http://127.0.0.1:8000",
      "http://10.0.0.1",
      "http://172.16.0.1",
      "http://172.31.255.254",
      "http://192.168.0.137:8000",
      "http://169.254.169.254/latest/meta-data/",
      "http://100.64.0.1",
      "http://0.0.0.0",
    ]) {
      await expect(assertSafePublicUrl(ipUrl)).rejects.toThrow();
    }
  });

  it("blocks private IPv6 literals", async () => {
    await expect(assertSafePublicUrl("http://[::1]:3000")).rejects.toThrow();
  });

  it("blocks domains whose DNS resolves to a private IP (DNS rebinding guard)", async () => {
    vi.spyOn(dns, "lookup").mockResolvedValueOnce([
      { address: "192.168.0.1", family: 4 },
    ] as never);

    await expect(
      assertSafePublicUrl("https://evil-rebind.example.com/jobs/1")
    ).rejects.toThrow(/private or loopback/i);
  });

  it("allows valid public HTTPS job URLs resolving to public IPs", async () => {
    vi.spyOn(dns, "lookup").mockResolvedValueOnce([
      { address: "13.107.42.14", family: 4 },
    ] as never);

    const parsed = await assertSafePublicUrl(
      "https://www.linkedin.com/jobs/view/4477773259/"
    );
    expect(parsed.hostname).toBe("www.linkedin.com");
  });
});
