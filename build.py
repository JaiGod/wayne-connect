#!/usr/bin/env python3
"""Builds Wayne Connect into dist/ from one shared template, so every page has the
identical header, navigation, accessibility toolbar, AI assistant and footer."""
import pathlib, shutil

ROOT = pathlib.Path(__file__).parent
SRC, DIST = ROOT / "src", ROOT / "docs"
VERSION = "1.20.4"

NAV = [("index", "Home"), ("resources", "Find Resources"), ("events", "Events"), ("help", "Get Help Now"), ("purpose", "Purpose"), ("sources", "Sources")]

LOGO = """<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="12" fill="#1f3d2b"/>
<path d="M24 9c-6.6 0-12 5.2-12 11.7 0 8.4 12 18.3 12 18.3s12-9.9 12-18.3C36 14.2 30.6 9 24 9z" fill="#fbf8f3"/>
<path d="M17.5 22.5 24 17l6.5 5.5V29h-4.2v-4.3h-4.6V29h-4.2z" fill="#c2410c"/></svg>"""

CHAPTERS = {"index": ("I", "Welcome"), "resources": ("II", "Find Resources"), "events": ("III", "Events"), "help": ("IV", "Get Help Now"), "purpose": ("V", "Purpose"), "sources": ("VI", "Sources")}

def leaf(slug, title):
    num, name = CHAPTERS.get(slug, ("", title))
    n = list(CHAPTERS).index(slug) + 1 if slug in CHAPTERS else 1
    return f"""<div class="leaf-wrap" aria-hidden="true"><div class="leaf"><div class="leaf-front">
  <div class="leaf-page"><small>Chapter {num}</small><b>{name}</b><span class="orn">✦ ❦ ✦</span><em>Wayne Connect · Community Resource Hub</em><i>{n}</i></div>
</div><div class="leaf-back"></div></div></div>"""

def page(slug, title, desc, body, scripts=""):
    nav = "".join(f'<li><a href="{s}.html"{" aria-current=\"page\"" if s == slug else ""}>{label}</a></li>' for s, label in NAV)
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} | Wayne Connect — Community Resource Hub</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#1f3d2b">
<meta property="og:title" content="{title} | Wayne Connect">
<meta property="og:description" content="{desc}">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="assets/icon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&display=swap">
<link rel="stylesheet" href="assets/style.css?v={VERSION}">
<link rel="stylesheet" href="assets/forest.css?v={VERSION}">
<link rel="stylesheet" href="assets/forest2d.css?v={VERSION}">
<link rel="stylesheet" href="assets/a11y.css?v={VERSION}">
<script>/* apply saved display and accessibility settings before paint to avoid a flash */try{{var r=document.documentElement,g=function(k){{try{{return JSON.parse(localStorage.getItem('wc:'+k))}}catch(e){{return null}}}},on=function(k,a,v){{if(g(k)===v)r.setAttribute(a,v)}};var t=g('theme');if(t)r.dataset.theme=t;else if(matchMedia('(prefers-color-scheme: dark)').matches)r.dataset.theme='dark';var s=g('scale');if(s)r.style.setProperty('--scale',s);var mo=g('motion'),an=g('anim');if(mo==='off'||an==='none'){{mo='off';an='none'}}else{{mo='on';if(an!=='reduced')an='full'}}r.dataset.motion=mo;r.dataset.anim=an;r.style.setProperty('--anim',an==='none'?'0':an==='reduced'?'.4':'1');on('contrast','data-contrast','high');on('three','data-3d','off');on('simple','data-simple','on');on('lineSpacing','data-line-spacing','on');on('letterSpacing','data-letter-spacing','on');on('readingFont','data-reading-font','on');var q=g('quality');r.dataset.quality=/^(high|medium|low)$/.test(q)?q:'auto';if(g('readingFont')==='on'){{var l=document.createElement('link');l.id='wc-lexend';l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Lexend:wght@400;700&display=swap';document.head.appendChild(l)}}}}catch(e){{document.documentElement.dataset.motion=document.documentElement.dataset.motion||'on'}}</script>
</head>
<body data-page="{slug}">
<div id="splash" role="presentation">
  <canvas id="sp-fire" aria-hidden="true"></canvas>
  <div class="sp-in" aria-hidden="true">
    <div class="sp-name">JaKing</div>
    <div class="sp-sub">presents</div>
    <div class="sp-title">Wayne Connect</div>
  </div>
  <button id="sp-sound" type="button" hidden>🔊 Tap for sound</button>
  <button id="sp-skip" type="button">Skip intro ›</button>
</div>
<script>
/* JaKing intro splash: plays once per visit (not again for 30 minutes), skippable, off for "reduce motion". */
(function(){{
  var sp=document.getElementById('splash'); if(!sp) return;
  var last=0; try{{last=+localStorage.getItem('wc:intro')||0}}catch(e){{}}
  var calm=document.documentElement.dataset.motion==='off'||document.documentElement.dataset.simple==='on';
  var force=/[?&]intro(&|=|$)/.test(location.search);
  if(!force && (calm || Date.now()-last<30*60*1000)){{ sp.remove(); return; }}
  try{{localStorage.setItem('wc:intro',Date.now())}}catch(e){{}}
  document.documentElement.classList.add('sp-lock');
  var cv=document.getElementById('sp-fire'),c=cv.getContext('2d'),W,H,ps=[],raf,t0=performance.now(),done=false;
  function size(){{W=cv.width=innerWidth;H=cv.height=innerHeight}} size(); addEventListener('resize',size);
  function spawn(n){{var el=document.querySelector('.sp-name'); if(!el) return; var nm=el.getBoundingClientRect(); for(var i=0;i<n;i++){{var x=nm.left+Math.random()*nm.width,y=nm.bottom-nm.height*.18+Math.random()*nm.height*.12;ps.push({{x:x,y:y,vx:(Math.random()-.5)*.8,vy:-(1.4+Math.random()*2.8),r:8+Math.random()*22,l:1,d:.012+Math.random()*.018,e:Math.random()<.12}})}}}}
  function frame(t){{
    c.globalCompositeOperation='source-over'; c.fillStyle='rgba(8,2,0,.32)'; c.fillRect(0,0,W,H);
    c.globalCompositeOperation='lighter'; if(!done) spawn(14);
    for(var i=ps.length-1;i>=0;i--){{var p=ps[i]; p.x+=p.vx+Math.sin((t+p.y)/180)*.35; p.y+=p.vy; p.l-=p.d; if(p.l<=0){{ps.splice(i,1);continue}}
      if(p.e){{ c.fillStyle='rgba(255,'+(180+p.l*60|0)+',90,'+p.l+')'; c.beginPath(); c.arc(p.x,p.y,1.6,0,6.28); c.fill(); p.vy-=.02; continue; }}
      var r=p.r*p.l, g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
      g.addColorStop(0,'rgba(255,240,180,'+(.55*p.l)+')'); g.addColorStop(.35,'rgba(255,140,30,'+(.4*p.l)+')'); g.addColorStop(.7,'rgba(200,40,10,'+(.25*p.l)+')'); g.addColorStop(1,'rgba(80,0,0,0)');
      c.fillStyle=g; c.beginPath(); c.arc(p.x,p.y,r,0,6.28); c.fill(); }}
    raf=requestAnimationFrame(frame);
  }}
  raf=requestAnimationFrame(frame);
  /* Intro music: riser + boom + epic trailer cut (Pixabay, free to use). Browsers may block sound until a tap. */
  var au=new Audio('assets/audio/intro.mp3'); au.volume=0.9; var timer;
  function restart(){{ var inn=sp.querySelector('.sp-in'), cl=inn.cloneNode(true); inn.replaceWith(cl); ps.length=0; t0=performance.now(); }}
  function fadeOut(){{ var v=au.volume, f=setInterval(function(){{ v=Math.max(0,v-0.08); au.volume=v; if(v<=0){{clearInterval(f); au.pause();}} }},60); }}
  function end(){{ if(sp.classList.contains('out')) return; done=true; sp.classList.add('out'); document.documentElement.classList.remove('sp-lock'); fadeOut();
    setTimeout(function(){{cancelAnimationFrame(raf); sp.remove();}},900); }}
  function schedule(ms){{ clearTimeout(timer); timer=setTimeout(end,ms); }}
  var snd=document.getElementById('sp-sound');
  au.play().then(function(){{ schedule(6200); }}).catch(function(){{ snd.hidden=false; schedule(5200); }});
  snd.addEventListener('click',function(e){{ e.stopPropagation(); snd.hidden=true; au.currentTime=0; au.volume=0.9; au.play().catch(function(){{}}); restart(); schedule(6200); }});
  document.getElementById('sp-skip').addEventListener('click',function(e){{ e.stopPropagation(); clearTimeout(timer); end(); }});
  sp.addEventListener('click',function(){{ if(!snd.hidden){{ snd.click(); }} }});
  addEventListener('keydown',function k(e){{ if(e.key==='Escape'){{clearTimeout(timer);end();removeEventListener('keydown',k)}} }});
}})();
</script>
<a class="skip" href="#main">Skip to main content</a>
<div class="utility"><div class="wrap">
  <div><a href="help.html">Emergency? Call 911</a> · Crisis: call or text <a href="tel:988">988</a> · Services: <a href="tel:211">211</a> · <span id="net-status" aria-live="polite"></span></div>
  <div class="a11y-tools" role="group" aria-label="Display and language options">
    <button id="btn-text-down" aria-label="Make text smaller">A−</button>
    <button id="btn-text-up" aria-label="Make text larger">A+</button>
    <button id="btn-motion" aria-pressed="true">✨ Motion</button>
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
    <div><b>About this site</b><ul><li><a href="purpose.html">Purpose</a></li><li><a href="index.html?intro" class="no-newtab">▶ Play intro</a></li><li><a href="sources.html">Sources &amp; credits</a></li></ul></div>
  </div>
  <small>Created by Jaineil Rana for FBLA Website Design 2026–2027 (Community Resource Website). Information was verified from the cited sources in December 2026; services can change, so please confirm with each provider. This independent student project is not affiliated with the Township of Wayne. Map data © OpenStreetMap contributors.</small>
</div></footer>
<script src="assets/data.js?v={VERSION}"></script>
<script src="assets/config.js?v={VERSION}"></script>
<script src="assets/app.js?v={VERSION}"></script>
<script src="assets/a11y.js?v={VERSION}"></script>
<script src="assets/assistant.js?v={VERSION}"></script>
<script src="assets/interactive.js?v={VERSION}"></script>
<script src="assets/sound.js?v={VERSION}"></script>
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
