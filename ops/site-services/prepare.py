#!/usr/bin/env python3
"""Generate files only; never install packages, start services, or modify Nginx."""
import json
import os
from pathlib import Path
import re
import secrets
import shlex

ROOT = Path(__file__).resolve().parent
HOST = re.compile(r"[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\Z")


def render():
    sites = json.loads((ROOT / "sites.json").read_text(encoding="utf-8"))
    active = [site for site in sites if site["enabled"]]
    hosts = [site["collector"] for site in active]
    if len(hosts) != len(set(hosts)):
        raise ValueError("Duplicate collector hostname")
    for site in active:
        if not all(HOST.fullmatch(site[key]) for key in ("domain", "collector")):
            raise ValueError("Invalid hostname")
    generated = ROOT / "generated"
    generated.mkdir(exist_ok=True)
    proxy = """        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
"""
    blocks = []
    for names, port in [(" ".join(hosts), 18081), ("comments.msfpswlai.cn", 18082)]:
        blocks.append("server {\n    listen 80;\n    server_name " + names + ";\n"
                      "    client_max_body_size 64k;\n    location / {\n"
                      f"        proxy_pass http://127.0.0.1:{port};\n" + proxy + "    }\n}\n")
    (generated / "site-services.conf").write_text("\n".join(blocks), encoding="utf-8")
    commands = ["#!/usr/bin/env bash", "set -euo pipefail", 'cd -- "$(dirname -- "$0")/.."',
                "# First create the primary site interactively; then run this file once.",
                "# Inspect existing sites first: docker compose exec analytics goatcounter db show site"]
    primary = hosts[0]
    for host in hosts[1:]:
        commands.append("docker compose exec -T analytics goatcounter db create site -vhost="
                        + shlex.quote(host) + " -link=" + shlex.quote(primary))
    (generated / "add-linked-sites.sh").write_text("\n".join(commands) + "\n", encoding="utf-8")
    cert_names = hosts + ["comments.msfpswlai.cn"]
    (generated / "enable-https.sh").write_text(
        "#!/usr/bin/env bash\nset -euo pipefail\n# Run after all DNS records resolve, and after initializing admin accounts.\n"
        "sudo nginx -t\nsudo certbot --nginx " + " ".join("-d " + host for host in cert_names) + "\n",
        encoding="utf-8")
    snippets = {}
    for site in active:
        collector = site["collector"]
        snippets[site["domain"]] = (
            f'<script data-goatcounter="https://{collector}/count" async '
            f'src="https://{collector}/count.js"></script>')
    (generated / "tracking-snippets.json").write_text(json.dumps(snippets, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (generated / "dns-hosts.txt").write_text("\n".join(cert_names) + "\n", encoding="utf-8")
    return active


def main():
    render()
    env = ROOT / ".env"
    if env.exists():
        print("Kept existing .env; regenerated non-secret templates.")
        return
    email = input("Notification email (not published): ").strip()
    if not re.fullmatch(r"[a-zA-Z0-9.!_+%-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", email):
        raise SystemExit("Invalid email; .env not created.")
    values = ["# Private: keep this file out of Git and backups shared with others.",
              "GOATCOUNTER_IMAGE=arp242/goatcounter:latest",
              "WALINE_IMAGE=lizheming/waline:latest",
              "WALINE_JWT=" + secrets.token_hex(32), "AUTHOR_EMAIL=" + email,
              "SMTP_HOST=", "SMTP_PORT=465", "SMTP_SECURE=true", "SMTP_USER=", "SMTP_PASS="]
    fd = os.open(env, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as handle:
        handle.write("\n".join(values) + "\n")
    print("Created private .env and generated templates. No services started.")


if __name__ == "__main__":
    main()
