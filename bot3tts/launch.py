"""
launch.py — Start the Dangme learning platform and make it accessible
from ANY device on your network or over the internet.

NO changes to existing code. Just a launcher.

Usage:
    python launch.py              # LAN only (no internet tunnel)
    python launch.py --tunnel     # LAN + internet via Cloudflare (free, no signup)
"""

import subprocess
import sys
import time
import os
import re
import threading
import argparse
import urllib.request

APP_PORT = 10000
WEB_PORT = 5000

CLOUDFLARED = os.path.join(os.path.expanduser("~"), "AppData", "Local", "Temp", "cloudflared.exe")


def print_banner():
    print("=" * 60)
    print("  DANGME LEARNING PLATFORM - Network Launcher")
    print("=" * 60)
    print()


def get_local_ip():
    import socket
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


def ensure_cloudflared():
    if os.path.exists(CLOUDFLARED):
        return True
    print("[*] Downloading cloudflared tunnel client...")
    try:
        r = urllib.request.urlopen(
            "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe",
            timeout=120,
        )
        data = r.read()
        with open(CLOUDFLARED, "wb") as f:
            f.write(data)
        print("[+] cloudflared downloaded (%d MB)" % (len(data) // 1024 // 1024))
        return True
    except Exception as e:
        print("[!] Failed to download cloudflared: %s" % e)
        return False


def start_flask_app():
    print("[*] Starting main app (app.py) on port %d..." % APP_PORT)
    proc = subprocess.Popen(
        [sys.executable, "app.py"],
        cwd=os.path.dirname(os.path.abspath(__file__)),
        stdout=sys.stdout,
        stderr=sys.stderr,
    )
    print("[+] Main app started (PID: %d)" % proc.pid)
    return proc


def start_web_app():
    print("[*] Starting translator UI (web_app.py) on port %d..." % WEB_PORT)
    proc = subprocess.Popen(
        [sys.executable, "web_app.py"],
        cwd=os.path.dirname(os.path.abspath(__file__)),
        stdout=sys.stdout,
        stderr=sys.stderr,
    )
    print("[+] Translator UI started (PID: %d)" % proc.pid)
    return proc


def start_cloudflare_tunnel(port):
    """Start a Cloudflare quick tunnel (free, no signup needed)."""
    print("[*] Starting tunnel for port %d via Cloudflare..." % port)

    proc = subprocess.Popen(
        [CLOUDFLARED, "tunnel", "--url", "http://localhost:%d" % port],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
    )

    url = [None]

    def reader():
        for line in iter(proc.stdout.readline, ""):
            line = line.rstrip()
            match = re.search(r"(https?://[a-z0-9-]+\.trycloudflare\.com)", line)
            if match:
                url[0] = match.group(1)
            elif line and ("INF" in line or "ERR" in line):
                tag = "[tunnel:%d]" % port
                print("  %s %s" % (tag, line))

    t = threading.Thread(target=reader, daemon=True)
    t.start()

    for _ in range(30):
        if url[0]:
            break
        time.sleep(0.5)

    if url[0]:
        print("[+] Tunnel active for port %d: %s" % (port, url[0]))
    else:
        print("[!] Could not get tunnel URL for port %d" % port)

    return proc, url[0]


def main():
    parser = argparse.ArgumentParser(description="Launch Dangme platform with network access")
    parser.add_argument("--tunnel", action="store_true", help="Enable internet tunnel via Cloudflare")
    parser.add_argument("--no-web", action="store_true", help="Don't start the translator UI")
    args = parser.parse_args()

    print_banner()

    local_ip = get_local_ip()

    if args.tunnel and not ensure_cloudflared():
        print("[!] Cannot start tunnel without cloudflared. Continuing in LAN-only mode.")
        args.tunnel = False

    app_proc = start_flask_app()
    time.sleep(2)

    web_proc = None
    if not args.no_web:
        web_proc = start_web_app()
        time.sleep(1)

    tunnel_procs = []
    tunnel_urls = {}

    if args.tunnel:
        proc, url = start_cloudflare_tunnel(APP_PORT)
        tunnel_procs.append(proc)
        if url:
            tunnel_urls[APP_PORT] = url

        if not args.no_web:
            proc2, url2 = start_cloudflare_tunnel(WEB_PORT)
            tunnel_procs.append(proc2)
            if url2:
                tunnel_urls[WEB_PORT] = url2

    print()
    print("=" * 60)
    print("  ACCESS INFO")
    print("=" * 60)
    print()
    print("  LAN (same WiFi/network):")
    print("    Main app:       http://%s:%d" % (local_ip, APP_PORT))
    if not args.no_web:
        print("    Translator UI:  http://%s:%d" % (local_ip, WEB_PORT))
    if tunnel_urls:
        print()
        print("  Internet (any device, anywhere):")
        if APP_PORT in tunnel_urls:
            print("    Main app:       %s" % tunnel_urls[APP_PORT])
        if WEB_PORT in tunnel_urls:
            print("    Translator UI:  %s" % tunnel_urls[WEB_PORT])
    print()
    print("=" * 60)
    print("  Press Ctrl+C to stop all services.")
    print("=" * 60)
    print()

    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\n[*] Shutting down...")
        app_proc.terminate()
        if web_proc:
            web_proc.terminate()
        for p in tunnel_procs:
            p.terminate()
        print("[+] All services stopped.")


if __name__ == "__main__":
    main()
