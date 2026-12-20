#!/usr/bin/env python3
"""Builds Wayne Connect into dist/ from one shared template, so every page has the
identical header, navigation, accessibility toolbar, AI assistant and footer."""
import pathlib, shutil

ROOT = pathlib.Path(__file__).parent
SRC, DIST = ROOT / "src", ROOT / "docs"
VERSION = "1.0.0"

NAV = [("index", "Home"), ("resources", "Find Resources"), ("events", "Events"), ("help", "Get Help Now"), ("about", "About &amp; Planning"), ("sources", "Sources")]

LOGO = """<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="12" fill="#0b5470"/>
<path d="M24 9c-6.6 0-12 5.2-12 11.7 0 8.4 12 18.3 12 18.3s12-9.9 12-18.3C36 14.2 30.6 9 24 9z" fill="#fbf8f3"/>
<path d="M17.5 22.5 24 17l6.5 5.5V29h-4.2v-4.3h-4.6V29h-4.2z" fill="#c2410c"/></svg>"""

def page(slug, title, desc, body, scripts=""):
    nav = "".join(f'<li><a href="{s}.html"{" aria-current=\"page\"" if s == slug else ""}>{label}</a></li>' for s, label in NAV)
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} | Wayne Connect — Community Resource Hub</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#0b5470">
<meta property="og:title" content="{title} | Wayne Connect">
<meta property="og:description" content="{desc}">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="assets/icon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&display=swap">
<link rel="stylesheet" href="assets/style.css?v={VERSION}">
<script>/* apply saved theme before paint to avoid a flash */try{{var t=JSON.parse(localStorage.getItem('wc:theme'));var c=JSON.parse(localStorage.getItem('wc:contrast'));var s=JSON.parse(localStorage.getItem('wc:scale'));var r=document.documentElement;if(t)r.dataset.theme=t;else if(matchMedia('(prefers-color-scheme: dark)').matches)r.dataset.theme='dark';if(c)r.dataset.contrast=c;if(s)r.style.setProperty('--scale',s);}}catch(e){{}}</script>
</head>
<body data-page="{slug}">
<a class="skip" href="#main">Skip to main content</a>
<div class="utility"><div class="wrap">
  <div><a href="help.html">Emergency? Call 911</a> · Crisis: call or text <a href="tel:988">988</a> · Services: <a href="tel:211">211</a> · <span id="net-status" aria-live="polite"></span></div>
  <div class="a11y-tools" role="group" aria-label="Display and language options">
    <button id="btn-text-down" aria-label="Make text smaller">A−</button>
    <button id="btn-text-up" aria-label="Make text larger">A+</button>
    <button id="btn-contrast" aria-pressed="false">◐ High contrast</button>
    <button id="btn-theme" aria-pressed="false">🌙 Dark</button>
    <label class="sr-only" for="lang">Translate this page</label>
    <select id="lang"><option value="">🌐 Language</option><option value="es">Español</option><option value="pt">Português</option><option value="ko">한국어</option><option value="zh-CN">中文</option><option value="hi">हिन्दी</option><option value="gu">ગુજરાતી</option><option value="ar">العربية</option><option value="pl">Polski</option><option value="it">Italiano</option></select>
  </div>
</div></div>
<header class="site-header"><div class="wrap">
  <a class="logo" href="index.html">{LOGO}<span>Wayne Connect<small>Community Resource Hub</small></span></a>
  <button class="menu-btn" id="menu-btn" aria-expanded="false" aria-controls="site-nav"><span aria-hidden="true">☰</span> Menu</button>
  <nav class="nav" id="site-nav" aria-label="Main"><ul>{nav}</ul></nav>
</div></header>
<main id="main" tabindex="-1">
{body}
</main>
<footer class="site-footer"><div class="wrap">
  <div class="cols">
    <div><b style="font-size:1.1rem">Wayne Connect</b><p>One place to find the organizations, programs, services and events that support residents of Wayne, New Jersey.</p></div>
    <div><b>Explore</b><ul>{nav}</ul></div>
    <div><b>Need help now?</b><ul><li>Emergency: <a href="tel:911">911</a></li><li>Crisis line: call or text <a href="tel:988">988</a></li><li>NJ 211: call <a href="tel:211">211</a> or text 898-211</li><li>Wayne Town Hall: <a href="tel:9736941800">973-694-1800</a></li></ul></div>
    <div><b>About this site</b><ul><li><a href="about.html#metrics">How we measure success</a></li><li><a href="about.html#accessibility">Accessibility statement</a></li><li><a href="sources.html">Sources &amp; credits</a></li></ul></div>
  </div>
  <small>Created by Jaineil Rana for FBLA Website Design 2026–2027 (Community Resource Website). Information was verified from the cited sources in December 2026; services can change, so please confirm with each provider. This independent student project is not affiliated with the Township of Wayne. Map data © OpenStreetMap contributors.</small>
</div></footer>
<script src="assets/data.js?v={VERSION}"></script>
<script src="assets/config.js?v={VERSION}"></script>
<script src="assets/app.js?v={VERSION}"></script>
<script src="assets/assistant.js?v={VERSION}"></script>
{scripts}
</body>
</html>"""

def build():
    if DIST.exists(): shutil.rmtree(DIST)
    shutil.copytree(SRC / "assets", DIST / "assets")
    for f in ["sw.js", "manifest.webmanifest", "robots.txt", "404.html"]:
        if (SRC / f).exists(): shutil.copy(SRC / f, DIST / f)
    for p in sorted((SRC / "pages").glob("*.html")):
        text = p.read_text(encoding="utf-8")
        head, body = text.split("\n---\n", 1)
        meta = dict(line.split(": ", 1) for line in head.strip().splitlines())
        (DIST / p.name).write_text(page(p.stem, meta["title"], meta["description"], body, meta.get("scripts", "")), encoding="utf-8")
        print("built", p.name)
    (DIST / ".nojekyll").write_text("")

if __name__ == "__main__":
    build()
