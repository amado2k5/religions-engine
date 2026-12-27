#!/usr/bin/env python3
"""Colours have one home: the stylesheet of a museum. This writes them into its site/design.json and measures the contrast.
   python3 prototype-kit/colours.py <museum folder> …      (add --check to write nothing)"""
import json, re, sys
KEYS = {'ground': 'ground', 'ground2': 'ground2', 'leaf': 'leaf', 'band': 'band', 'onBand': 'on-band', 'ink': 'ink', 'ink2': 'ink2', 'rule': 'rule',
        'hairline': ('hair', 'soft'), 'link': 'link', 'visited': 'visited', 'accent': 'accent', 'onAccent': 'on-accent', 'focus': 'focus', 'mark': 'mark'}
def lum(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; c = [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]
def ratio(a, b):
    a, b = sorted((lum(a), lum(b)), reverse=True); return (a + .05) / (b + .05)
def theme(block):
    v = dict(re.findall(r'--([\w-]+):\s*(#[0-9A-Fa-f]{6})', block)); out = {}
    for k, names in KEYS.items():
        for n in (names if isinstance(names, tuple) else (names,)):
            if n in v: out[k] = v[n].upper()
    return out
def surfaces(c):
    words, marks = [c[k] for k in ('ink', 'ink2', 'link', 'visited')], [c[k] for k in ('rule', 'accent', 'focus')]
    s = [dict(name=n, ground=c[n], text=words, ui=marks) for n in ('ground', 'ground2', 'leaf') if n in c]
    s.append(dict(name='accent', ground=c['accent'], text=[c['onAccent']], ui=[c['onAccent']]))
    if 'band' in c: s.append(dict(name='band', ground=c['band'], text=[c['onBand']], ui=[c['onBand']]))
    s.append(dict(name='mark', ground=c['mark'], text=[c['ink']], ui=[c['ink']])); return s
bad = 0
for m in [a for a in sys.argv[1:] if a != '--check']:
    css = open(f'{m}/prototype/assets/site.css').read()
    light = re.search(r':root \{(.*?)\n\}', css, re.S)[1]; dark = re.findall(r':root(?:\[data-theme="dark"\]|:not\(\[data-theme="light"\]\)) \{(.*?)\}', css, re.S)
    assert len(dark) == 2 and theme(dark[0]) == theme(dark[1]), f'{m}: the two dark blocks differ'
    p = f'{m}/site/design.json'; d = json.load(open(p))
    for name, block in (('light', light), ('dark', dark[0])):
        c = theme(block); t = dict(ground=c['ground'], link=c['link'], surfaces=surfaces(c), colours=c); low = (99, '')
        for s in t['surfaces']:
            for kind, need in (('text', 4.5), ('ui', 3)):
                for x in s[kind]:
                    r = ratio(x, s['ground']); low = min(low, (r, f"{x} on {s['name']}")) if kind == 'text' else low
                    if r < need: bad += 1; print('TOO LOW', m, name, s['name'], kind, x, round(r, 2))
        print(m.rstrip('/').split('/')[-1], name, 'lowest text contrast', round(low[0], 2), low[1])
        if '--check' in sys.argv and d['themes'][name] != t: bad += 1; print('DIFFERS from design.json', m, name)
        d['themes'][name] = t
    if '--check' not in sys.argv: open(p, 'w').write(json.dumps(d, indent=1, ensure_ascii=False) + '\n')
sys.exit(1 if bad else 0)
