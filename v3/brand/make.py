"""Draws the Quinta mark, wordmark and app icon as outlines, and puts the mark in the app.
The mark is the circle of fifths reduced to two pieces: the ring, and one of its twelve
cells, lit and one step out. Run: python3 brand/make.py, then node brand/icons.mjs"""
import math, os, re
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
CREAM, INK, NOW, GO = '#f8edda', '#0d0a09', '#ff4b2b', '#2154f5'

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

# The icon is the mark, as large as it goes, on solid cobalt: the red piece on the blue
# field is Nu Amor's old pair, and the Q still reads at 29 pixels.
def icon(k=9.2):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="{GO}"/>'
            f'<g transform="translate({512 - 52 * k:.1f} {512 - 52 * k:.1f}) scale({k})">{mark(CREAM, NOW)}</g></svg>\n')

def write(path, text):
    with open(os.path.join(ROOT, path), 'w') as f: f.write(text)

box = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 6 92 92">'
write('brand/mark.svg', box + mark(CREAM, NOW) + '</svg>\n'); write('brand/mark-ink.svg', box + mark(INK, NOW) + '</svg>\n')
write('brand/mark-one-colour.svg', box + mark(INK, INK) + '</svg>\n')
write('brand/wordmark.svg', word(CREAM, NOW)); write('brand/wordmark-ink.svg', word(INK, NOW))
write('brand/icon.svg', icon()); write('brand/icon-maskable.svg', icon(7))
write('icons/icon.svg', icon().replace('height="1024" fill', 'height="1024" rx="230" fill'))
p = os.path.join(ROOT, 'index.html'); html = open(p).read()
html = re.sub(r'<!-- mark -->(<svg.*?</svg>)?', lambda m: '<!-- mark --><svg viewBox="8 8 84 84">' + mark('currentColor', 'var(--now)') + '</svg>', html, flags=re.S)
open(p, 'w').write(html)
