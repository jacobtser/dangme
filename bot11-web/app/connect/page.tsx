"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { QRCodeSVG } from "qrcode.react";
import SiteNav from "@/components/SiteNav";
import { Reveal } from "@/components/motion";
import { Button, Card, Loader } from "@/components/ui";
import { copyReady, notify } from "@/lib/feedback";

type Address = {
  interface: string;
  address: string;
  url: string;
  kind: "wifi" | "hotspot" | "ethernet" | "other";
  label: string;
};

type ConnectInfo = {
  ok: boolean;
  local: boolean;
  host: string;
  ports: { frontend: number; backend: number };
  urls: {
    local: string;
    wifi: string;
    hotspot: string;
    mdns: string;
    public: string;
    addresses: Address[];
  };
  health: { backend: boolean; frontend: boolean; tunnel: boolean };
  updatedUtc: string;
};

function statusTime(value: string): string {
  if (!value) return "waiting";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "now";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      notify(copyReady(label));
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      notify({
        tone: "error",
        icon: "⚠️",
        title: "Could not copy",
        body: "Select the address and copy it manually.",
      });
    }
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      className="shrink-0 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg transition-colors hover:border-accent hover:text-accent"
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function StatusPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-muted">
      <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-kente-500" : "bg-gold-500"}`} />
      {label}
    </span>
  );
}

function QrCard({
  label,
  title,
  url,
  emptyText,
  tone = "clay",
  children,
}: {
  label: string;
  title: string;
  url: string;
  emptyText?: string;
  tone?: "clay" | "gold" | "info";
  children?: ReactNode;
}) {
  const toneRing =
    tone === "gold"
      ? "border-gold-400/40 bg-gold-100/40 dark:bg-gold-500/10"
      : tone === "info"
        ? "border-info-500/25 bg-info-500/5"
        : "border-line bg-surface";

  return (
    <Card className={`overflow-hidden border ${toneRing}`}>
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-accent">{label}</p>
          <h2 className="mt-1 text-xl font-extrabold text-fg">{title}</h2>

          {url ? (
            <div className="mt-4 flex flex-col gap-2 rounded-2xl border border-line bg-elevated/70 px-3 py-2 sm:flex-row sm:items-center">
              <code className="min-w-0 break-all text-xs font-semibold text-fg sm:flex-1">{url}</code>
              <div className="flex shrink-0 gap-2 self-end sm:self-auto">
                <CopyButton value={url} label={title} />
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg transition-colors hover:border-accent hover:text-accent"
                >
                  Open
                </a>
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-2xl border border-dashed border-line-strong bg-elevated/50 px-3 py-2 text-xs text-muted">
              {emptyText || "Starting…"}
            </div>
          )}

          {children}
        </div>

        <div className="shrink-0 self-center">
          {url ? (
            <div className="rounded-2xl border border-line bg-white p-3 shadow-[var(--shadow-soft)]">
              <QRCodeSVG
                value={url}
                size={184}
                level="M"
                marginSize={2}
                fgColor="#3b2517"
                bgColor="#ffffff"
                title={`QR code for ${url}`}
              />
            </div>
          ) : (
            <div className="grid h-[208px] w-[208px] place-items-center rounded-2xl border border-dashed border-line-strong bg-elevated/50 px-4 text-center text-xs text-muted">
              QR code starting…
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

export default function ConnectPage() {
  const [info, setInfo] = useState<ConnectInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/connect-info", { cache: "no-store" });
      if (!response.ok) throw new Error(`Connection details unavailable (${response.status})`);
      const data = (await response.json()) as ConnectInfo;
      setInfo(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read the connection details.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 20_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const wifiAddresses = info?.urls.addresses.filter((item) => item.kind !== "hotspot") || [];
  const sameWifiUrl = info?.urls.wifi || wifiAddresses[0]?.url || "";
  const hotspotUrl = info?.urls.hotspot || "";
  const publicUrl = info?.urls.public || "";

  return (
    <div className="min-h-dvh">
      <SiteNav />

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Connect</p>
              <h1 className="mt-1 text-3xl font-extrabold text-fg sm:text-4xl">Scan to open</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill ok={Boolean(info?.health.backend)} label="Backend" />
              <StatusPill ok={Boolean(info?.health.frontend)} label="Frontend" />
              <StatusPill ok={Boolean(info?.health.tunnel)} label="Tunnel" />
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void load()}
                disabled={loading}
              >
                {loading ? <Loader size="xs" label="Refreshing…" /> : "Refresh"}
              </Button>
            </div>
          </div>
          <p className="mt-2 text-xs text-subtle">
            Updated {statusTime(info?.updatedUtc || "")}
          </p>
        </Reveal>

        {error && (
          <Reveal className="mt-5">
            <div className="rounded-2xl border border-danger-500/30 bg-danger-500/10 px-4 py-3 text-sm text-danger-500">
              {error}
            </div>
          </Reveal>
        )}

        {!info && loading ? (
          <Reveal className="mt-6">
            <Card className="flex items-center gap-3 p-6 text-sm text-muted">
              <Loader label="Reading the live link…" />
            </Card>
          </Reveal>
        ) : (
          <div className="mt-6 space-y-5">
            <Reveal>
              <QrCard
                label="Public link"
                title="Open from anywhere"
                url={publicUrl}
                emptyText="The tunnel is still starting. Leave the app running and press Refresh."
                tone="clay"
              >
                <p className="mt-3 text-xs text-muted">
                  Works on mobile data or any Wi-Fi. This quick-tunnel address changes when the tunnel restarts.
                </p>
              </QrCard>
            </Reveal>

            {info?.local && (
              <>
                <Reveal>
                  <QrCard
                    label="Same network"
                    title="Same Wi-Fi as this laptop"
                    url={sameWifiUrl}
                    emptyText="No Wi-Fi address detected. Connect the laptop to Wi-Fi, then refresh."
                    tone="gold"
                  >
                    {wifiAddresses.length > 1 && (
                      <div className="mt-4 rounded-2xl border border-line bg-elevated/60 p-3">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-subtle">
                          Other local addresses
                        </p>
                        <ul className="mt-2 space-y-1.5">
                          {wifiAddresses.map((address) => (
                            <li key={address.url} className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="rounded-full border border-line px-2 py-0.5 text-[10px] font-semibold text-muted">
                                {address.label}
                              </span>
                              <code className="min-w-0 flex-1 break-all font-semibold text-fg">
                                {address.url}
                              </code>
                              <CopyButton value={address.url} label={address.label} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </QrCard>
                </Reveal>

                <Reveal>
                  <QrCard
                    label="No router"
                    title="Laptop mobile hotspot"
                    url={hotspotUrl}
                    emptyText="Hotspot not detected. Turn on Windows Mobile hotspot, then press Refresh."
                    tone="info"
                  />
                </Reveal>
              </>
            )}

            {!info?.local && (
              <Reveal>
                <p className="pb-4 text-center text-xs text-muted">
                  Local Wi-Fi and hotspot codes are available when this page is opened on the laptop.
                </p>
              </Reveal>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
