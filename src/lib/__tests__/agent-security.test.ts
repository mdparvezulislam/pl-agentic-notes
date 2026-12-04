import { describe, expect, it } from "vitest";
import {
  isBlockedAddress,
  isBlockedHostname,
  isIpLiteral,
  parseHttpUrl,
  UnsafeUrlError,
} from "@/lib/browser/safe-url";

describe("SSRF guard", () => {
  it("blocks loopback, private, link-local and metadata addresses", () => {
    const blocked = [
      "127.0.0.1",
      "127.255.255.254",
      "10.0.0.5",
      "172.16.0.1",
      "172.31.255.255",
      "192.168.1.1",
      "169.254.169.254",
      "0.0.0.0",
      "100.64.0.1",
      "224.0.0.1",
      "::1",
      "::",
      "fc00::1",
      "fd12:3456:789a::1",
      "fe80::1",
      "::ffff:127.0.0.1",
      "::ffff:10.0.0.1",
    ];
    for (const address of blocked) {
      expect(isBlockedAddress(address), address).toBe(true);
    }
  });

  it("allows ordinary public addresses", () => {
    const allowed = ["8.8.8.8", "1.1.1.1", "142.250.190.78", "2606:4700:4700::1111"];
    for (const address of allowed) {
      expect(isBlockedAddress(address), address).toBe(false);
    }
  });

  it("blocks local hostnames and allows public ones", () => {
    expect(isBlockedHostname("localhost")).toBe(true);
    expect(isBlockedHostname("foo.localhost")).toBe(true);
    expect(isBlockedHostname("printer.local")).toBe(true);
    expect(isBlockedHostname("metadata.google.internal")).toBe(true);
    expect(isBlockedHostname("example.com")).toBe(false);
    expect(isBlockedHostname("api.browserbase.com")).toBe(false);
  });

  it("only accepts http/https URLs without credentials or private hosts", () => {
    expect(parseHttpUrl("https://example.com/article").hostname).toBe("example.com");
    expect(parseHttpUrl("http://example.com").protocol).toBe("http:");

    expect(() => parseHttpUrl("file:///etc/passwd")).toThrow(UnsafeUrlError);
    expect(() => parseHttpUrl("javascript:alert(1)")).toThrow(UnsafeUrlError);
    expect(() => parseHttpUrl("ftp://example.com")).toThrow(UnsafeUrlError);
    expect(() => parseHttpUrl("http://127.0.0.1/admin")).toThrow(UnsafeUrlError);
    expect(() => parseHttpUrl("http://169.254.169.254/latest/meta-data")).toThrow(UnsafeUrlError);
    expect(() => parseHttpUrl("http://user:pass@example.com")).toThrow(UnsafeUrlError);
    expect(() => parseHttpUrl("http://[::1]/")).toThrow(UnsafeUrlError);
  });

  it("detects IP literals in many forms", () => {
    expect(isIpLiteral("1.2.3.4")).toBe(true);
    expect(isIpLiteral("[::1]")).toBe(true);
    expect(isIpLiteral("example.com")).toBe(false);
  });
});
