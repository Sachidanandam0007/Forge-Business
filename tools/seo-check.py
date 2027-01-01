#!/usr/bin/env python3
"""Forge SEO check. Run from the repo root.
  python3 tools/seo-check.py         before every push
  python3 tools/seo-check.py --live  after the site has deployed
Exit code 1 means: do not publish."""
import glob, json, os, re, subprocess, sys
import xml.dom.minidom as minidom
from urllib.parse import urljoin, urlparse

BASE = "https://forgeyourimpression.com/"
errors = []
def err(where, msg): errors.append(f"{where}: {msg}")
def url_of(f): return BASE + re.sub(r"(^|(?<=/))index\.html$|\.html$", "", f)
def exists(path):
    p = path.lstrip("/")
    return p == "" or any(map(os.path.isfile, (p, p + ".html", os.path.join(p, "index.html"))))
def canon(s): return re.findall(r'<link[^>]*rel="canonical"[^>]*href="([^"]*)"', s)

pages = ["index.html"] + sorted(glob.glob("work/*.html") + glob.glob("insights/*.html") + glob.glob("results/*.html"))
urls = [n.firstChild.data.strip() for n in minidom.parse("sitemap.xml").getElementsByTagName("loc")]
titles = {}
for f in pages + ["404.html"]:
    s = open(f, encoding="utf-8").read(); u = url_of(f)
    if f != "404.html":
        if canon(s) != [u]: err(f, f"canonical is {canon(s)}, must be {u}")
        og = re.findall(r'property="og:url" content="([^"]*)"', s)
        if og != [u]: err(f, f"og:url is {og}, must be {u}")
        if re.search(r'<meta name="robots"[^>]*noindex', s): err(f, "page is set to noindex")
        if u not in urls: err(f, "missing from sitemap.xml")
        t = re.search(r"<title>(.*?)</title>", s, re.S); t = t and t.group(1).strip()
        if not t: err(f, "no title")
        elif t in titles: err(f, f"same title as {titles[t]}")
        titles[t] = f
        if not re.search(r'<meta name="description" content="[^"]+', s): err(f, "no meta description")
        if len(re.findall(r"<h1[\s>]", s)) != 1: err(f, "must have exactly one H1")
    for j in re.findall(r"<script[^>]*ld\+json[^>]*>(.*?)</script>", s, re.S):
        try: json.loads(j)
        except ValueError as e: err(f, f"invalid JSON-LD: {e}")
    for h in re.findall(r'(?<![\w-])(?:href|src)="([^"#]+)', re.sub(r"<script.*?</script>", "", s, flags=re.S)):
        t = urljoin(u, h)
        if t.startswith(BASE) and not exists(urlparse(t).path): err(f, f"broken link {h}")

if len(urls) != len(set(urls)): err("sitemap.xml", "duplicate URLs")
for u in urls:
    if u not in map(url_of, pages): err("sitemap.xml", f"{u} is not a page's clean address")
for f in pages + ["404.html", "sitemap.xml", "llms.txt", "llms-full.txt", "projects.json"]:
    for m in sorted(set(re.findall(r'(?:work/|insights/|forgeyourimpression\.com/|href=")(?!https?:)[\w/.-]*\.html', open(f, encoding="utf-8").read()))):
        err(f, f".html address found: {m}")

if "--live" in sys.argv:
    for u in urls:
        r = subprocess.run(["curl", "-s", "-m", "20", "-w", "\n%{http_code}", u], capture_output=True, text=True).stdout
        body, code = r.rsplit("\n", 1)
        if code != "200": err(u, f"live status {code}, must be 200 with no redirect")
        elif canon(body) != [u]: err(u, f"live canonical is {canon(body)}")

print("\n".join("FAIL " + e for e in errors) or f"OK: {len(pages)} pages, {len(urls)} sitemap URLs")
sys.exit(bool(errors))
