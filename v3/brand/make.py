"""Draws the Quinta mark, wordmark and app icon as outlines, and puts the mark in the app.
The mark is the circle of fifths reduced to two pieces: the ring, and one of its twelve
cells, lit and one step out. Run: python3 brand/make.py, then node brand/icons.mjs"""
import math, os, re
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
CREAM, INK, NOW = '#f6eddf', '#131010', '#f5573b'

def pt(r, d):
    a = math.radians(d - 90); return f'{50 + r * math.cos(a):.2f} {50 + r * math.sin(a):.2f}'

def cell(r0, r1, a, b, c):
    """A piece of ring from a to b degrees with soft corners: the app draws its chords like this."""
    o, i, big = math.degrees(c / r1), math.degrees(c / r0), int(b - a > 180)
    return (f'M{pt(r1, a + o)}A{r1} {r1} 0 {big} 1 {pt(r1, b - o)}Q{pt(r1, b)} {pt(r1 - c, b)}L{pt(r0 + c, b)}'
            f'Q{pt(r0, b)} {pt(r0, b - i)}A{r0} {r0} 0 {big} 0 {pt(r0, a + i)}Q{pt(r0, a)} {pt(r0 + c, a)}L{pt(r1 - c, a)}Q{pt(r1, a)} {pt(r1, a + o)}Z')

RING, LIT = cell(26, 42, 154, 476, 1.6), cell(26, 56, 120, 150, 2.6)      # 30 degrees lit, 4 of air on each side
mark = lambda a, b: f'<path d="{RING}" fill="{a}"/><path d="{LIT}" fill="{b}"/>'

def word(ink, lit):
    """The mark is the Q: its ring weighs the same as the stems of the letters after it."""
    font = TTFont(os.path.join(ROOT, 'fonts/dm-serif-display.woff2')); gs, cmap = font.getGlyphSet(), font.getBestCmap()
    k, x, out = 140 / font['head'].unitsPerEm, 112, []
    for ch in 'uinta':
        g = cmap[ord(ch)]; pen = SVGPathPen(gs, lambda v: f'{v:.2f}'.rstrip('0').rstrip('.'))
        gs[g].draw(TransformPen(pen, (k, 0, 0, -k, x, 104))); out.append(pen.getCommands()); x += gs[g].width * k - 2.4
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {x + 1:.0f} 116"><title>Quinta</title>'
            f'<g transform="translate(-9.4 -5.6) scale(1.22)">{mark(ink, lit)}</g><path d="{"".join(out)}" fill="{ink}"/></svg>\n')

# The icon is the app seen from above: the black record with the light behind it. The lit
# cell falls on the cobalt side, where it reads best.
LIGHT = '''<defs><radialGradient id="r" gradientUnits="userSpaceOnUse" cx="130" cy="90" r="800"><stop offset="0" stop-color="#ff6549"/><stop offset=".35" stop-color="#d93d22"/><stop offset=".8" stop-color="#5a190d" stop-opacity=".5"/><stop offset="1" stop-color="#131010" stop-opacity="0"/></radialGradient><radialGradient id="b" gradientUnits="userSpaceOnUse" cx="930" cy="960" r="760"><stop offset="0" stop-color="#4a7dff"/><stop offset=".38" stop-color="#2f63ee"/><stop offset=".82" stop-color="#132a6b" stop-opacity=".5"/><stop offset="1" stop-color="#131010" stop-opacity="0"/></radialGradient><radialGradient id="d" cx=".5" cy=".36" r=".68"><stop offset="0" stop-color="#2a2326"/><stop offset=".6" stop-color="#151113"/><stop offset="1" stop-color="#0c0a0b"/></radialGradient><linearGradient id="e" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".5" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#fff" stop-opacity=".34"/></linearGradient></defs>'''
def icon(disc=424, k=6.5):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">{LIGHT}<rect width="1024" height="1024" fill="{INK}"/>'
            f'<rect width="1024" height="1024" fill="url(#r)"/><rect width="1024" height="1024" fill="url(#b)"/><circle cx="512" cy="512" r="{disc}" fill="url(#d)" stroke="url(#e)" stroke-width="5"/>'
            f'<g transform="translate({512 - 51.5 * k:.1f} {512 - 51.5 * k:.1f}) scale({k})">{mark(CREAM, "#ff6549")}</g></svg>\n')

def write(path, text):
    with open(os.path.join(ROOT, path), 'w') as f: f.write(text)

box = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 6 92 92">'
write('brand/mark.svg', box + mark(CREAM, NOW) + '</svg>\n'); write('brand/mark-ink.svg', box + mark(INK, NOW) + '</svg>\n')
write('brand/mark-one-colour.svg', box + mark(INK, INK) + '</svg>\n')
write('brand/wordmark.svg', word(CREAM, NOW)); write('brand/wordmark-ink.svg', word(INK, NOW))
write('brand/icon.svg', icon()); write('brand/icon-maskable.svg', icon(372, 5.7))
write('icons/icon.svg', re.sub(r'<rect width="1024" height="1024" fill="#131010"/>', '<clipPath id="c"><rect width="1024" height="1024" rx="230"/></clipPath><g clip-path="url(#c)"><rect width="1024" height="1024" fill="#131010"/>', icon(448, 7.2)).replace('</svg>', '</g></svg>'))
p = os.path.join(ROOT, 'index.html'); html = open(p).read()
html = re.sub(r'<!-- mark -->(<svg.*?</svg>)?', lambda m: '<!-- mark --><svg viewBox="8 8 84 84">' + mark('currentColor', 'var(--now)') + '</svg>', html, flags=re.S)
open(p, 'w').write(html)
