"""Bake the wordmark, mask, jersey and Broadway art. Requires resvg-py and fonttools."""
from pathlib import Path
from math import pi, sin, cos
from random import Random
from fontTools.ttLib import TTFont
from resvg_py import svg_to_bytes

root = Path(__file__).resolve().parents[1]
out = root/'Unity/Assets/Resources'
font = root/'node_modules/@fontsource/barlow-condensed'
for style in ['normal','italic']:
    f = TTFont(font/f'files/barlow-condensed-latin-700-{style}.woff')
    f.flavor = None
    f.save(out/f'Barlow-{style}.ttf')
(out/'Barlow-License.txt').write_bytes((font/'LICENSE').read_bytes())
(out/'Wordmark.png').write_bytes(svg_to_bytes(svg_path=str(root/'public/silk.svg'),width=1710))

r=Random(211)
def plate(name,w,h,art):
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}"><rect width="100%" height="100%" fill="#100e21"/>{art}</svg>'
    (out/(name+'.png')).write_bytes(svg_to_bytes(svg_string=svg,skip_system_fonts=True,
        font_files=[str(out/'Barlow-italic.ttf'),str(out/'Barlow-normal.ttf')]))

def flecks(n,w,h):
    return ''.join(f'<path fill="#130828" opacity=".47" d="M{r.randrange(w)} {r.randrange(h)}l{r.random()**5*44+1:.1f} -4 -3 4Z"/>' for _ in range(n))

a='<defs><linearGradient id="eye" x2=".27" y2="1"><stop stop-color="#76d8ff"/><stop offset=".48" stop-color="#fffef7"/><stop offset="1" stop-color="#fcabc8"/></linearGradient></defs>'
for i in range(16):
    a+=f'<g transform="translate(768 381) rotate({i*22.5})" stroke="#77213c" fill="none" stroke-width="4"><path d="M0 0V960"/>'
    for j in range(1,13):
        b=j*79
        a+=f'<path d="M0 {b} Q{b*.16} {b*.82} {b*sin(pi/8)} {b*cos(pi/8)}"/>'
    a+='</g>'
for s in [-1,1]:
    a+=f'''<g transform="translate(768 378) scale({s} 1)">
      <path fill="#fc0036" stroke="#08091a" stroke-width="18" d="M14 37 Q61 -92 275 -176 C243 -79 285 122 123 152 Q-5 158 14 37"/>
      <path fill="url(#eye)" stroke="#230e28" stroke-width="11" d="M39 46 Q84 -52 230 -116 C217 -43 242 82 125 118 Q39 124 39 46"/>
      <path fill="#fff" d="M50 47L213 -61 205 -32 63 54ZM100 61L206 -2 200 21Z"/>
      <path fill="#ff9c58" d="M28 15Q101 -99 254 -157L120 -84Z"/>
    </g>'''
plate("Visor",1536,768,a+flecks(370,1536,768))

art=''
for s in [-1,1]:
    art+=f'''<g transform="translate(768 0) scale({s} 1)">
    <path fill="#f70933" d="M172 0H595L548 180 477 154 402 355 364 169 224 312 295 104Z"/>
    <path fill="#8e1235" d="M208 452L383 280 494 481 367 391 220 722 292 493Z"/>
    <path fill="#324675" d="M202 701L379 553 220 811 256 733 99 784Z"/>
    </g>'''
for x in (0,768,1536):
    art+=f'<g transform="translate({x} 342)" fill="#ff062e">'
    for i in range(34):
        art+=f'<circle cx="{r.uniform(-6,6)}" cy="{r.uniform(-7,7)}" r="{r.uniform(153,178)}" stroke="#ff062e" stroke-dasharray="{r.randrange(30,410)} 310" stroke-width="{r.uniform(.5,7)}" fill="none" transform="rotate({r.randrange(360)})"/>'
    for s in [-1,1]:
        art+=f'''<g transform="scale({s} 1)"><path d="M-2 -43L82 -95 123 -168 101 -68 16 -12 121 -54 215 -136 128 -23 11 5 132 7 177 144 107 34 4 24 84 62 65 206 54 85 0 40Z"/>
        <path d="M0 -42L24 -59 33 -6 25 12 44 46 0 112Z"/></g>'''
    for i in range(430):
        t=r.random()*2*pi
        d=r.uniform(127,222)
        art+=f'<circle cx="{cos(t)*d}" cy="{sin(t)*d}" r="{r.random()**4*4+.6}"/>'
    for i in range(10):
        dx=r.randrange(-132,133)
        art+=f'<path d="M{dx} {(164**2-dx**2)**.5-4}l5 -2 -4 {r.randrange(23,95)}Z"/>'
    art+='</g>'
plate("Jersey",1536,1024,art+flecks(2400,1536,1024))

posters=''
for i,(name,tag,bg,c) in enumerate([('ORBIT','MIDTOWN   /   24 HRS','f03b24','ffcf52'),('ECHO','LIVE ON BROADWAY','311166','e73db8'),('WAVE','93.7   FM','10349c','11eceb'),('HUSH','AFTER HOURS','17102b','fa1547'),('VELO','RUN THE CITY','dc1152','2a103c'),('PULSE','STEREO   /   NYC','241246','ad62ff'),('SOL','SUMMER NIGHTS','ff6a43','ffdf78'),('INDEX','FALL COLLECTION','0a142a','19639c')]):
    posters+=f'<svg x="{i%4*512}" y="{i//4*512}" width="512" height="512"><rect width="512" height="512" fill="#{bg}"/>'
    for k in range(15):
        if i%2:
            posters+=f'<path fill="#{c}" d="M{39*k-231} 512l{200+k*7} -512h{4+2*k}Z"/>'
        else:
            posters+=f'<circle cx="{130+i*28}" cy="109" r="{400-k*24}" fill="none" stroke="#{c}" stroke-width="{3+k}"/>'
    posters+=f'''<path fill="#180f30" d="M-18 209L535 114 512 325 -8 379Z"/>
    <g transform="rotate(-7 256 255)" text-anchor="middle" font-family="Barlow Condensed" font-weight="700">
    <text x="262" y="307" fill="#{c}" font-size="164" font-style="italic">{name}</text>
    <text x="256" y="300" fill="#fff8dc" font-size="164" font-style="italic">{name}</text>
    <text x="256" y="413" fill="white" stroke="#100e21" paint-order="stroke" stroke-width="7" font-size="38" letter-spacing="3">{tag}</text></g>{flecks(380,512,512)}</svg>'''
plate('Broadway',2048,1024,posters)