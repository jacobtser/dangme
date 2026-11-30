import { NextResponse, type NextRequest } from "next/server";
import os from "node:os";
import path from "node:path";
import { readFile } from "node:fs/promises";

/**
 * Connection details for the phone-access page.
 *
 * This lives outside /api on purpose: the Next middleware proxies every
 * /api/* request to Flask. The supervisor's status file is the source of truth
 * for the live frontend port and public tunnel URL, while `os.networkInterfaces`
 * supplies the local Wi-Fi and Windows-hotspot addresses.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type StackStatus = {
  backendPort?: number;
  frontendPort?: number;
  publicUrl?: string;
  localUrl?: string;
  lanUrl?: string;
  backendHealthy?: boolean;
  frontendHealthy?: boolean;
  tunnelHealthy?: boolean;
  updatedUtc?: string;
};

type AddressKind = "wifi" | "hotspot" | "ethernet" | "other";

type Address = {
  interface: string;
  address: string;
  url: string;
  kind: AddressKind;
  label: string;
};

const ADDRESS_ORDER: Record<AddressKind, number> = {
  wifi: 0,
  hotspot: 1,
  ethernet: 2,
  other: 3,
};

function cleanUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const url = value.trim().replace(/\/+$/, "");
  return /^https?:\/\//i.test(url) ? url : "";
}

function isPrivateIpv4(address: string): boolean {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return false;
  }
  const [a, b] = parts;
  return (
    a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254) ||
    (a === 100 && b >= 64 && b <= 127) // Tailscale / CGNAT range
  );
}

function classifyAddress(name: string, address: string): AddressKind {
  const lower = name.toLowerCase();
  if (address.startsWith("192.168.137.") || /hotspot|local area connection/.test(lower)) {
    return "hotspot";
  }
  if (/wi-?fi|wlan|wireless/.test(lower)) return "wifi";
  if (/ethernet|usb|tether|rndis/.test(lower)) return "ethernet";
  return "other";
}

function labelFor(kind: AddressKind): string {
  if (kind === "wifi") return "Same Wi-Fi";
  if (kind === "hotspot") return "Laptop hotspot";
  if (kind === "ethernet") return "USB / Ethernet";
  return "Other network";
}

function hostnameFromHost(host: string): string {
  if (host.startsWith("[")) {
    const end = host.indexOf("]");
    return (end > 0 ? host.slice(1, end) : host).toLowerCase();
  }
  return host.split(":")[0].toLowerCase();
}

function hostIsLocal(host: string): boolean {
  const hostname = hostnameFromHost(host);
  return (
    hostname === "localhost" ||
    hostname === "::1" ||
    hostname === "127.0.0.1" ||
    hostname.endsWith(".local") ||
    hostname === os.hostname().toLowerCase() ||
    isPrivateIpv4(hostname)
  );
}

async function readStatus(): Promise<StackStatus | null> {
  const candidates = [
    path.join(process.env.TEMP || os.tmpdir(), "opencode", "stack-status.json"),
    path.join(process.cwd(), "stack-status.json"),
  ];
  for (const file of candidates) {
    try {
      // Windows PowerShell writes UTF-8 with a BOM; JSON.parse rejects it.
      const raw = (await readFile(file, "utf8")).replace(/^\uFEFF/, "");
      return JSON.parse(raw) as StackStatus;
    } catch {
      /* try the next location */
    }
  }
  return null;
}

async function readTunnelFile(): Promise<string> {
  const candidates = [
    path.join(process.cwd(), "tunnel-url.txt"),
    path.join(process.cwd(), "..", "tunnel-url.txt"),
  ];
  for (const file of candidates) {
    try {
      const raw = (await readFile(file, "utf8"))
        .replace(/^\uFEFF/, "")
        .split(/\r?\n/)[0]
        ?.trim() ?? "";
      if (cleanUrl(raw)) return cleanUrl(raw);
    } catch {
      /* try the next location */
    }
  }
  return "";
}

function portFromHost(host: string): number {
  const match = host.match(/:(\d+)$/);
  const value = match ? Number(match[1]) : 0;
  return Number.isInteger(value) && value > 0 && value < 65536 ? value : 0;
}

function collectAddresses(port: number): Address[] {
  const found: Address[] = [];
  const seen = new Set<string>();

  for (const [name, entries] of Object.entries(os.networkInterfaces())) {
    for (const entry of entries || []) {
      if (entry.family !== "IPv4" || entry.internal) continue;
      if (!isPrivateIpv4(entry.address) || seen.has(entry.address)) continue;
      seen.add(entry.address);
      const kind = classifyAddress(name, entry.address);
      found.push({
        interface: name,
        address: entry.address,
        url: `http://${entry.address}:${port}`,
        kind,
        label: labelFor(kind),
      });
    }
  }

  return found.sort(
    (a, b) => ADDRESS_ORDER[a.kind] - ADDRESS_ORDER[b.kind] || a.address.localeCompare(b.address),
  );
}

export async function GET(request: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return new Response("Not found", { status: 404 });
  }
  const status = await readStatus();
  const tunnelFile = await readTunnelFile();

  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
  const frontendPort =
    Number(status?.frontendPort) || portFromHost(host) || 3100;
  const backendPort = Number(status?.backendPort) || 10000;
  const local = hostIsLocal(host);

  const publicUrl = cleanUrl(status?.publicUrl) || tunnelFile;
  const localUrl = cleanUrl(status?.localUrl) || `http://localhost:${frontendPort}`;
  const mdnsHost = os.hostname().toLowerCase().replace(/\s+/g, "-");

  let addresses: Address[] = [];
  if (local) {
    addresses = collectAddresses(frontendPort);
    const lanUrl = cleanUrl(status?.lanUrl);
    if (lanUrl && !addresses.some((item) => item.url === lanUrl)) {
      const address = lanUrl.replace(/^https?:\/\//, "").split(":")[0];
      const kind = classifyAddress("", address);
      addresses.unshift({
        interface: "Supervisor",
        address,
        url: lanUrl,
        kind,
        label: labelFor(kind),
      });
    }
  }

  return NextResponse.json(
    {
      ok: true,
      app: "dangme-kannelo",
      generatedAt: new Date().toISOString(),
      local,
      host,
      ports: { frontend: frontendPort, backend: backendPort },
      urls: {
        local: local ? localUrl : "",
        wifi: local ? addresses.find((item) => item.kind === "wifi")?.url || "" : "",
        hotspot: local ? addresses.find((item) => item.kind === "hotspot")?.url || "" : "",
        mdns: local ? `http://${mdnsHost}.local:${frontendPort}` : "",
        public: publicUrl,
        addresses,
      },
      health: {
        backend: Boolean(status?.backendHealthy),
        frontend: Boolean(status?.frontendHealthy),
        tunnel: Boolean(status?.tunnelHealthy),
      },
      updatedUtc: status?.updatedUtc || "",
    },
    { headers: { "cache-control": "no-store, max-age=0" } },
  );
}
