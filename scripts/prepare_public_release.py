#!/usr/bin/env python3
"""Prepare a publishable COPY of public/ after approval; never mutate staging."""
from pathlib import Path
from html import escape
import argparse
import os
import shutil

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
DEST = ROOT / "dist" / "public-release"
DOMAIN = "https://fundeddestruction.com"
PAGES = {
    "/": "index.html",
    "/follow-the-money/": "follow-the-money/index.html",
    "/education/": "education/index.html",
    "/education/ogoniland-student/": "education/ogoniland-student/index.html",
    "/education/ogoniland-instructor/": "education/ogoniland-instructor/index.html",
    "/evidence-desk/": "evidence-desk/index.html",
    "/editorial-policy/": "editorial-policy/index.html",
    "/privacy/": "privacy/index.html",
}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--confirm", action="store_true", help="Human-approved publication only")
    args = parser.parse_args()
    if not args.confirm or os.environ.get("LAUNCH_APPROVED") != "yes":
        parser.error("Release blocked. Requires --confirm and LAUNCH_APPROVED=yes.")
    if DEST.exists():
        shutil.rmtree(DEST)
    shutil.copytree(PUBLIC, DEST)
    for route, rel in PAGES.items():
        page = DEST / rel
        if not page.is_file():
            raise FileNotFoundError(f"Approved page missing: {rel}")
        html = page.read_text()
        old_tags = (
            '<meta name="robots" content="noindex,nofollow">',
            '<meta name="robots" content="noindex,nofollow"/>',
        )
        old = next((tag for tag in old_tags if tag in html), None)
        if old is None:
            raise ValueError(f"Expected staging noindex tag missing in {rel}")
        html = html.replace(old, '<meta name="robots" content="index,follow">', 1)
        canonical = f'<link rel="canonical" href="{escape(DOMAIN+route, quote=True)}">'
        if '</head>' not in html:
            raise ValueError(f"Missing head in {rel}")
        html = html.replace("</head>", canonical+"</head>", 1)
        page.write_text(html)
    # Prototype-only and protected routes remain explicitly nonindexable.
    (DEST / "robots.txt").write_text(
        "User-agent: *\nDisallow: /editor/\nDisallow: /api/\nDisallow: /evidence-desk/submit/\n\n"
        f"Sitemap: {DOMAIN}/sitemap.xml\n"
    )
    entries = "\n".join(f'  <url><loc>{escape(DOMAIN+route)}</loc></url>' for route in PAGES)
    (DEST / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        +entries+'\n</urlset>\n'
    )
    print(f"Approved release assets generated at {DEST}; staging public/ untouched.")

if __name__ == "__main__":
    main()
