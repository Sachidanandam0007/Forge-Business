"""Assemble the new Forge index.html from the saved head, the body template, and the live CMS blocks."""
import re, json, html, sys
V = sys.argv[1] if len(sys.argv) > 1 else '20261222a'
REPO = '/home/claude/forge-business'
src = open(f'{REPO}/index.html', encoding='utf8').read()
head = open('/home/claude/forge/head_part.html', encoding='utf8').read()
body = open('/home/claude/forge/fg_body.html', encoding='utf8').read()

cards = re.search(r'<!--CARDS-->[\s\S]*?<!--/CARDS-->', src).group(0)
seed = re.search(r'<script id="seed" type="application/json">[\s\S]*?</script>', src).group(0)
ld = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', head, re.S).group(1))
faq = [g for g in ld['@graph'] if g.get('@type') == 'FAQPage'][0]['mainEntity']
faq_html = ''.join(
    f'<details><summary>{html.escape(q["name"])}<i class="pl" aria-hidden="true"></i></summary><div class="acc-b"><p>{html.escape(q["acceptedAnswer"]["text"])}</p></div></details>'
    for q in faq)

# head edits
head = head.replace('<link rel="preload" href="fonts/unbounded.woff2" as="font" type="font/woff2" crossorigin>\n', '')
head = re.sub(r'"dateModified":"[0-9-]+"', '"dateModified":"2026-12-22"', head)
head = head.replace('<meta name="theme-color" content="#1238ff">', '<meta name="theme-color" content="#0b0c0f">')
extra = (f'<link rel="preload" as="image" href="assets/img/fg/hero-1600.webp" imagesrcset="assets/img/fg/hero-1600.webp 1600w, assets/img/fg/hero.webp 2560w" imagesizes="100vw" media="(min-aspect-ratio: 4/5)">\n'
         f'<link rel="preload" as="image" href="assets/img/fg/hero-ph-720.webp" imagesrcset="assets/img/fg/hero-ph-720.webp 720w, assets/img/fg/hero-ph.webp 1080w" imagesizes="100vw" media="(max-aspect-ratio: 4/5)">\n'
         f'<link rel="stylesheet" href="assets/fg.css?v={V}">\n'
         f'<script src="assets/fg-boot.js?v={V}"></script>\n'
         f'<script src="assets/clarity.js" async></script>\n'
         '</head>\n')
out = head + extra + body
out = out.replace('{{CARDS}}', cards).replace('{{SEED}}', seed).replace('{{FAQ}}', faq_html).replace('{{FAQN}}', str(len(faq))).replace('{{V}}', V)
assert '{{' not in out
assert out.count('<!--COUNT-->') == 1 and out.count('<!--CARDS-->') == 1 and out.count('id="seed"') == 1
open(f'{REPO}/index.html', 'w', encoding='utf8').write(out)
print('ok', len(out), 'faq', len(faq))
