import { describe, expect, it } from "vitest";
import { checkRemoteUrl, isBlockedIp } from "@/lib/images/ssrf";

describe("isBlockedIp", () => {
  it.each([
    "0.0.0.0",
    "0.1.2.3",
    "10.0.0.1",
    "10.255.255.255",
    "100.64.0.1",
    "100.127.255.255",
    "127.0.0.1",
    "127.255.0.9",
    "169.254.169.254",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "192.0.0.1",
    "198.18.0.1",
    "224.0.0.1",
    "239.255.255.255",
    "240.0.0.1",
    "255.255.255.255",
    "::",
    "::1",
    "fc00::1",
    "fd12:3456::1",
    "fe80::1",
    "fe80::1%eth0",
    "ff02::1",
    "::ffff:127.0.0.1",
    "::ffff:10.0.0.1",
    "::ffff:7f00:1",
    "::ffff:a9fe:a9fe",
    "::127.0.0.1",
    "64:ff9b::7f00:1",
    "2002:7f00:1::1",
    "2001:db8::1",
    "[::1]",
    "no-es-ip",
    "999.1.1.1",
    "",
  ])("bloquea %s", (ip) => {
    expect(isBlockedIp(ip)).toBe(true);
  });

  it.each([
    "8.8.8.8",
    "1.1.1.1",
    "93.184.216.34",
    "100.63.255.255",
    "100.128.0.1",
    "172.15.0.1",
    "172.32.0.1",
    "192.169.0.1",
    "223.255.255.255",
    "2606:4700:4700::1111",
    "2a00:1450:4009:81f::200e",
    "::ffff:8.8.8.8",
    "64:ff9b::808:808",
  ])("permite %s", (ip) => {
    expect(isBlockedIp(ip)).toBe(false);
  });
});

describe("checkRemoteUrl", () => {
  it("acepta https público", () => {
    const r = checkRemoteUrl("https://example.com/a/b.jpg?x=1");
    expect(r.ok).toBe(true);
  });

  it.each([
    "http://example.com/a.jpg",
    "ftp://example.com/a.jpg",
    "file:///etc/passwd",
    "data:image/png;base64,AAAA",
    "javascript:alert(1)",
    "https://user:pass@example.com/a.jpg",
    "https://user@example.com/a.jpg",
    "https://example.com:8443/a.jpg",
    "https://localhost/a.jpg",
    "https://foo.localhost/a.jpg",
    "https://127.0.0.1/a.jpg",
    "https://2130706433/a.jpg",
    "https://0x7f.1/a.jpg",
    "https://169.254.169.254/latest/meta-data",
    "https://[::1]/a.jpg",
    "https://[::ffff:127.0.0.1]/a.jpg",
    "https://[fd00::1]/a.jpg",
    "https://10.1.2.3/a.jpg",
  ])("rechaza %s", (u) => {
    const r = checkRemoteUrl(u);
    expect(r.ok).toBe(false);
  });

  it("rechaza texto que no es URL", () => {
    expect(checkRemoteUrl("esto no es una url")).toMatchObject({ ok: false, code: "invalid_url" });
  });
});
