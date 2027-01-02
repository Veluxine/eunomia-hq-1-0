from html.parser import HTMLParser
from pathlib import Path
import json
import re
import subprocess
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"


class MarkupCheck(HTMLParser):
    def __init__(self):
        super().__init__()
        self.views = []
        self.refs = []
        self.ids = []
        self.external_scripts = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "button" and "data-view" in attrs:
            self.views.append(attrs["data-view"])
        if "id" in attrs:
            self.ids.append(attrs["id"])
        for key in ("src", "href"):
            value = attrs.get(key, "")
            if value:
                self.refs.append(value)
        if tag == "script" and attrs.get("src", "").startswith(("http:", "https:")):
            self.external_scripts.append(attrs["src"])


html = (PUBLIC / "index.html").read_text()
css = (PUBLIC / "styles.css").read_text()
js = (PUBLIC / "app.js").read_text()
manifest = json.loads((ROOT / "config.example.json").read_text())
parser = MarkupCheck()
parser.feed(html)
parser.close()

assert "<title>Eunomia • HQ</title>" in html
assert len(parser.views) == len(set(parser.views)) == 7
assert len(parser.ids) == len(set(parser.ids)), parser.ids
assert {"commandLayer", "commandInput", "commandOptions", "app"} <= set(parser.ids)
labels = set(re.findall(r"([a-z_]+):'[^']*'", js.split("const labels={", 1)[1].split("};", 1)[0]))
assert set(parser.views) == labels, (parser.views, labels)
assert not parser.external_scripts
assert 'rel="preload"' not in html
assert 'Montserrat,-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,Arial,sans-serif' in css
for ref in parser.refs:
    if ref.startswith(("http:", "https:", "#")):
        continue
    assert (PUBLIC / ref).exists(), f"Missing local asset: {ref}"
for ref in re.findall(r"url\(['\"]?([^)'\"]+)", css):
    if ref.startswith(("http:", "https:", "data:")):
        continue
    assert (PUBLIC / ref).exists(), f"Missing CSS asset: {ref}"

assert css.count("{") == css.count("}")
assert "prefers-reduced-motion:reduce" in css
assert "-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)" in css
assert "prefers-reduced-motion: reduce" in js
assert "duration:150" in js
assert ".nav-item::before{transform:scaleY(0);transform-origin:center;transition:transform 150ms var(--ease-out)}" in css
assert "clearTimeout(toastTimer);toastTimer=setTimeout" in js
assert "if(hasRendered&&!window.matchMedia" in js
assert "sidebar nav{min-height:0;overflow-y:auto" in css
assert "@media(max-width:900px){.setup-columns{grid-template-columns:1fr}}" in css
assert "@media(max-width:820px){.split{grid-template-columns:1fr}}" in css
assert ".source-row input,.meta-field input,.command-search input{font-size:16px}" in css
assert "content.is-entering" not in css
assert "@media(hover:hover){.nav-item:hover" in css and "@media(hover:hover){.link-btn:hover" in css
assert ".command-options{max-height:360px}" in css
assert ".command-panel{display:flex;flex-direction:column;max-height:calc(100vh - 40px);max-height:calc(100dvh - 40px)}" in css
assert "@media(max-height:560px){.command-layer{padding-top:max(20px,env(safe-area-inset-top))}}" in css
assert ".command-close{width:40px;height:40px" in css
assert ".command-search:focus-within{border-bottom-color:#62c6d8}" in css
assert ".link-btn{display:inline-flex;align-items:center;justify-content:center;min-height:36px" in css
assert "@media(max-width:700px){.link-btn{min-height:40px;padding:8px 10px}}" in css
assert ".command-option{height:42px;font-size:12px}" in css
assert "env(safe-area-inset-top)" in css and "env(safe-area-inset-bottom)" in css
assert "aria-activedescendant" in html and "aria-selected=" in js
assert 'id="commandInput" type="search" role="combobox" aria-autocomplete="list"' in html
assert 'aria-haspopup="dialog" aria-controls="commandLayer" aria-expanded="false"' in html
assert 'class="mobile-search" aria-hidden="true"' in html
assert 'id="commandClose" type="button" aria-label="Close quick switcher"' in html
assert "document.querySelector('#commandClose').onclick=closeCommands" in js
assert 'class="button-long">Connect sources</span><span class="button-short">Sources</span>' in html
assert ".quick-open{display:grid;width:36px;height:36px" in css
assert "@media(max-width:700px){.button-long,.outline .arrow{display:none}.button-short{display:inline}}" in css
assert "@media(max-width:700px){.nav-item{height:44px}.quick-open{width:40px;height:40px}.outline{min-height:40px}.command-option{height:44px}}" in css
assert "@media(max-width:700px){.sidebar nav{padding:3px 4px}}" in css
assert "document.querySelector('#commandButton').setAttribute('aria-expanded','true')" in js
assert "e.key==='Home'||e.key==='End'" in js
assert ".nav-item:active,.outline:active,.link-btn:active,.quick-open:active{transform:scale(.985)}" in css
assert "navigator.platform||navigator.userAgent)?'⌘ K':'Ctrl K'" in js
assert "overscroll-behavior:contain" in css
assert "commandFocusOrigin=document.activeElement" in js
assert '<h1 tabindex="-1">${title}</h1>' in js
assert "const origin=commandFocusOrigin,focusView=origin===document.body||Boolean(origin?.closest('#app'))" in js
assert "if(focusView)document.querySelector('#app h1')?.focus({preventScroll:true})" in js
assert "input?.focus({preventScroll:true})" in js
assert "origin.getClientRects().length" in js
assert "origin.focus({preventScroll:true})" in js
assert "else document.querySelector('#app h1')?.focus({preventScroll:true})" in js
assert "if(layer.classList.contains('open'))commandInput.focus()" in js
assert "window.matchMedia('(min-width: 701px)').matches" in js
assert len(js.encode()) < 64_000 and len(css.encode()) < 64_000
core_payload = int(subprocess.check_output([
    "node", "-e",
    "const z=require('zlib'),fs=require('fs'); console.log(['public/index.html','public/styles.css','public/app.js'].reduce((n,f)=>n+z.brotliCompressSync(fs.readFileSync(f),{params:{[z.constants.BROTLI_PARAM_QUALITY]:11}}).length,0))"
], cwd=ROOT, text=True).strip())
assert core_payload < 24_000, core_payload
assert manifest["portal_title"] == "Eunomia • HQ"
report_ids = set(re.findall(r"\{id:'([a-z_]+)'", js))
assert set(manifest["source_links"]) <= report_ids
wrangler = json.loads((ROOT / "wrangler.jsonc").read_text())
assert wrangler["name"] == "eunomia-hq" and wrangler["assets"]["directory"] == "./public"


def luminance(color):
    channels = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    channels = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in channels]
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]


def contrast(foreground, background):
    a, b = luminance(foreground), luminance(background)
    return (max(a, b) + 0.05) / (min(a, b) + 0.05)


assert "--bg:#fff" in css
assert "--ink:#141c24" in css and "--muted:#6b7885" in css
assert ".source-row small,.meta-field span{color:#5f6e77}" in css
assert ".side-label,.eyebrow,.status,.command-caption{font-size:10px}" in css
assert ".card-title h2{font-size:15px}.report-card h3{font-size:13px}" in css
assert ".card{background:var(--panel);border:1px solid var(--line);border-radius:18px;" in css
assert ".nav-item:hover{background:#f1fbfd" in css and ".nav-item.active{background:#eaf7fa" in css
assert "content="#ffffff"" in html
for surface in ("#ffffff", "#f4f9fb"):
    assert contrast("#5f6e77", surface) >= 4.5, surface
assert contrast("#6b7885", "#ffffff") >= 4.5
assert contrast("#141c24", "#00b5de") >= 4.5
assert contrast("#08768a", "#ffffff") >= 4.5
assert ".eyebrow{font-size:9px;letter-spacing:1.4px;color:#08768a" in css
assert contrast("#865000", "#fff3dc") >= 4.5
assert contrast("#5f6e77", "#f4f7f8") >= 4.5
assert contrast("#41727e", "#e8f8fb") >= 4.5
assert contrast("#1c7d5b", "#ffffff") >= 4.5
assert contrast("#086c82", "#dff5fa") >= 4.5
assert ".command-hint span{color:#5f6e77}" in css
assert contrast("#12677b", "#edf8fa") >= 4.5
assert contrast("#12677b", "#eaf7fa") >= 4.5

bundle = ROOT / "Eunomia-HQ-1.0-cloudflare-upload.zip"
with ZipFile(bundle) as archive:
    files = [name for name in archive.namelist() if not name.endswith("/")]
    expected = ["app.js", "index.html", "styles.css", "assets/Montserrat_400Regular.ttf", "assets/Montserrat_700Bold.ttf", "assets/eunomia-osl-mark.png"]
    assert sorted(files) == sorted(expected), files
    for name in expected:
        assert archive.read(name) == (PUBLIC / name).read_bytes(), f"Stale bundle file: {name}"

print("Portal smoke checks passed: views, local assets, compressed payload, motion, accessibility, and muted-text contrast.")
