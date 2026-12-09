"""Writes justitia.svg: a woman in a Greek chiton and himation, a laurel wreath on her head, holding golden scales."""
import math
OUT = '/tmp/claude-0/s/770039394836/scratchpad/tr/out/img/justitia.svg'
P = []
a = P.append

# --- laurel wreath: leaves along an arc around the head
def wreath():
    cx, cy, rx, ry = 171, 98, 35, 22
    out = []
    for i in range(15):
        th = math.radians(172 - i * (164 / 14))
        x, y = cx + rx * math.cos(th), cy - ry * math.sin(th)
        tang = math.degrees(math.atan2(-ry * math.cos(th), -rx * math.sin(th)))  # direction of travel, toward the front
        if th < math.pi / 2: tang += 180  # leaves on both sides point up to the brow centre
        for k, off in ((0, 28), (1, -28)):
            col = '#7d9c3f' if (i + k) % 2 else '#9dbb52'
            out.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="7" ry="2.8" fill="{col}" stroke="#4d6626" stroke-width=".6" transform="rotate({tang + off:.1f} {x:.1f} {y:.1f}) translate(5 0)"/>')
    out.append(f'<path d="M{cx-rx} {cy+3} Q{cx} {cy-2*ry} {cx+rx} {cy+3}" fill="none" stroke="#c9a227" stroke-width="1.4"/>')
    return '\n'.join(out)

# --- fold lines in the chiton
def folds():
    out = []
    for x0, x1, c in [(146, 128, 'M'), (158, 146, 'M'), (170, 168, 'M'), (183, 192, 'M'), (196, 214, 'M')]:
        out.append(f'<path d="M{x0} 276 C{x0-2} 360 {x1+4} 440 {x1} 532" fill="none" stroke="#c9c0ad" stroke-width="1.4" stroke-linecap="round"/>')
    for x in (150, 162, 176, 188):
        out.append(f'<path d="M{x} 182 q2 40 -1 78" fill="none" stroke="#d6cdb9" stroke-width="1.1"/>')
    return '\n'.join(out)

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 560" width="400" height="560" role="img" aria-labelledby="t d">
<title id="t">The woman with the scales</title>
<desc id="d">A woman in a Greek chiton and blue himation, a laurel wreath on her head, holds up golden scales. The left pan is marked 0 and the right pan 1.</desc>
<defs>
 <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe7a1"/><stop offset=".45" stop-color="#e0b84a"/><stop offset="1" stop-color="#a8781c"/></linearGradient>
 <linearGradient id="goldh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8862a"/><stop offset=".5" stop-color="#f7dc84"/><stop offset="1" stop-color="#b8862a"/></linearGradient>
 <linearGradient id="cloth" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9d1bf"/><stop offset=".35" stop-color="#f4efe3"/><stop offset=".7" stop-color="#ece5d4"/><stop offset="1" stop-color="#cbc2ae"/></linearGradient>
 <linearGradient id="mantle" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3d5fa8"/><stop offset="1" stop-color="#1f3670"/></linearGradient>
 <radialGradient id="skin" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#f1cfae"/><stop offset="1" stop-color="#d7a882"/></radialGradient>
</defs>

<!-- hair behind the neck -->
<path d="M140 104 C132 130 136 160 146 176 L196 176 C206 160 208 130 200 104 Z" fill="#3a2416"/>

<!-- laurel wreath, behind the head -->
{wreath()}

<!-- raised arm (behind the mantle at the shoulder) -->
<path d="M214 178 C238 168 262 156 284 150" fill="none" stroke="#b98663" stroke-width="22" stroke-linecap="round"/>
<path d="M214 178 C238 168 262 156 284 150" fill="none" stroke="url(#skin)" stroke-width="18" stroke-linecap="round"/>
<path d="M284 150 C292 126 298 104 300 82" fill="none" stroke="#b98663" stroke-width="19" stroke-linecap="round"/>
<path d="M284 150 C292 126 298 104 300 82" fill="none" stroke="url(#skin)" stroke-width="15" stroke-linecap="round"/>
<path d="M282 156 q6 -4 9 -12" fill="none" stroke="#c4936f" stroke-width="1.2"/>
<!-- sleeve of the chiton, fastened with a gold pin -->
<path d="M200 166 C214 160 232 160 244 166 C236 180 222 188 208 190 Z" fill="url(#cloth)" stroke="#bdb39e" stroke-width="1"/>
<circle cx="214" cy="168" r="2.4" fill="url(#gold)"/><circle cx="230" cy="166" r="2.4" fill="url(#gold)"/>

<!-- chiton -->
<path d="M128 168 C140 160 200 160 214 168 C214 200 208 236 206 266 C222 340 236 440 250 532 Q176 546 100 532 C112 440 124 340 136 266 C134 236 128 200 128 168 Z" fill="url(#cloth)" stroke="#a99f8a" stroke-width="1.2"/>
{folds()}
<!-- neckline -->
<path d="M150 166 Q171 196 192 166" fill="#e6c2a0" stroke="#b8a98f" stroke-width="1.2"/>
<!-- belt -->
<path d="M136 262 Q171 274 206 262 L207 272 Q171 284 135 272 Z" fill="url(#goldh)" stroke="#8a611a" stroke-width=".8"/>
<path d="M150 268 h4 M168 271 h4 M186 269 h4" stroke="#8a611a" stroke-width="1.4"/>

<!-- himation: blue mantle over the left shoulder, wrapped across the body -->
<path d="M126 170 C120 200 118 240 122 300 C130 304 140 300 150 292 C176 330 206 350 236 356 C240 380 240 420 236 470 C226 476 214 474 206 466 C210 420 206 388 196 368 C168 360 140 338 124 318 C116 380 112 430 110 470 C100 472 94 468 92 462 C96 380 104 260 112 200 C114 184 120 174 126 170 Z" fill="url(#mantle)" stroke="#16295a" stroke-width="1.2"/>
<path d="M120 210 C118 260 118 290 124 312 M140 300 C166 330 196 348 226 354 M212 372 C220 400 222 430 220 466 M104 300 C102 360 100 410 100 460" fill="none" stroke="#5b7cc4" stroke-width="1.3" opacity=".8"/>
<path d="M128 330 C150 350 178 364 206 372" fill="none" stroke="#16295a" stroke-width="1.2" opacity=".7"/>
<path d="M207 466 q14 6 29 4 M93 462 q8 8 17 8" fill="none" stroke="#e0b84a" stroke-width="2.2"/>

<!-- lowered arm holding the mantle -->
<path d="M130 180 C114 210 108 240 110 272 C112 290 118 300 124 306" fill="none" stroke="#b98663" stroke-width="19" stroke-linecap="round"/>
<path d="M130 180 C114 210 108 240 110 272 C112 290 118 300 124 306" fill="none" stroke="url(#skin)" stroke-width="15" stroke-linecap="round"/>
<ellipse cx="128" cy="310" rx="9" ry="7" fill="url(#skin)" stroke="#b98663" stroke-width="1"/>
<path d="M121 310 q7 5 14 1" fill="none" stroke="#b98663" stroke-width="1"/>
<path d="M120 176 C126 168 136 166 142 168 L140 186 C132 190 124 188 120 176 Z" fill="url(#mantle)" stroke="#16295a" stroke-width="1"/>
<circle cx="132" cy="176" r="3" fill="url(#gold)" stroke="#8a611a" stroke-width=".6"/>

<!-- feet in sandals -->
<path d="M146 532 q-12 10 -22 10 q-6 0 -4 -5 q10 -5 20 -9 Z M198 532 q12 10 22 10 q6 0 4 -5 q-10 -5 -20 -9 Z" fill="url(#skin)" stroke="#b98663" stroke-width="1"/>
<path d="M128 540 l8 -6 M216 540 l-8 -6" stroke="#8a611a" stroke-width="1.4"/>

<!-- neck and head -->
<path d="M160 138 L159 166 Q171 172 183 166 L182 138 Z" fill="url(#skin)" stroke="#b98663" stroke-width="1"/>
<ellipse cx="171" cy="112" rx="25" ry="31" fill="url(#skin)" stroke="#b98663" stroke-width="1.1"/>
<!-- face -->
<path d="M156 104 q6 -4 12 -1 M175 103 q6 -3 12 1" fill="none" stroke="#5b3a24" stroke-width="1.5" stroke-linecap="round"/>
<path d="M157 111 q5 3 10 0 M176 111 q5 3 10 0" fill="none" stroke="#3a2416" stroke-width="1.6" stroke-linecap="round"/>
<path d="M159 113 q3 1 6 0 M178 113 q3 1 6 0" fill="none" stroke="#3a2416" stroke-width=".8"/>
<path d="M171 108 L169 124 Q171 127 175 125" fill="none" stroke="#b07f5e" stroke-width="1.3" stroke-linecap="round"/>
<path d="M164 132 Q171 129 178 132 Q171 137 164 132 Z" fill="#b5574f"/>
<path d="M164 132 Q171 133.5 178 132" fill="none" stroke="#83372f" stroke-width=".8"/>
<ellipse cx="160" cy="124" rx="5" ry="3" fill="#e9a58e" opacity=".35"/><ellipse cx="183" cy="124" rx="5" ry="3" fill="#e9a58e" opacity=".35"/>
<!-- hair: centre parting, waves drawn back, a knot behind -->
<circle cx="171" cy="76" r="13" fill="#3a2416"/>
<path d="M171 82 C150 80 141 96 145 116 C147 104 154 96 171 92 C188 96 195 104 197 116 C201 96 192 80 171 82 Z" fill="#4a2e1c"/>
<path d="M171 84 C158 86 151 94 149 106 M171 84 C184 86 191 94 193 106 M162 86 C154 92 151 100 151 110 M180 86 C188 92 191 100 191 110" fill="none" stroke="#6b4428" stroke-width="1.2"/>
<path d="M145 116 C142 130 144 146 150 156 M197 116 C200 130 198 146 192 156" fill="none" stroke="#3a2416" stroke-width="5" stroke-linecap="round"/>
<path d="M146 120 q-4 12 1 22 M196 120 q4 12 -1 22" fill="none" stroke="#6b4428" stroke-width="1.1"/>


<!-- golden scales -->
<rect x="298" y="40" width="4" height="40" rx="2" fill="url(#goldh)"/>
<circle cx="300" cy="34" r="6" fill="none" stroke="url(#gold)" stroke-width="3"/>
<rect x="230" y="49.5" width="140" height="5" rx="2.5" fill="url(#gold)" stroke="#8a611a" stroke-width=".6"/>
<path d="M290 52 L300 44 L310 52" fill="url(#gold)" stroke="#8a611a" stroke-width=".8"/>
<circle cx="232" cy="52" r="4" fill="url(#gold)" stroke="#8a611a" stroke-width=".8"/><circle cx="368" cy="52" r="4" fill="url(#gold)" stroke="#8a611a" stroke-width=".8"/>
<path d="M300 56 l-4 10 h8 Z" fill="#8a611a"/>
<g stroke="#d4a838" stroke-width="1.2" fill="none">
 <path d="M232 56 L206 128 M232 56 L232 124 M232 56 L258 128"/>
 <path d="M368 56 L342 128 M368 56 L368 124 M368 56 L394 128"/>
</g>
<path d="M204 128 Q232 150 260 128 Z" fill="url(#gold)" stroke="#8a611a" stroke-width="1"/>
<path d="M340 128 Q368 150 396 128 Z" fill="url(#gold)" stroke="#8a611a" stroke-width="1"/>
<ellipse cx="232" cy="128" rx="28" ry="3.5" fill="#fbe7a1" stroke="#8a611a" stroke-width=".8"/>
<ellipse cx="368" cy="128" rx="28" ry="3.5" fill="#fbe7a1" stroke="#8a611a" stroke-width=".8"/>
<text x="232" y="143" text-anchor="middle" font-family="Georgia, serif" font-size="12" fill="#5a3d0c">0</text>
<text x="368" y="143" text-anchor="middle" font-family="Georgia, serif" font-size="12" fill="#5a3d0c">1</text>

<!-- hand closed on the handle -->
<ellipse cx="300" cy="80" rx="9" ry="10" fill="url(#skin)" stroke="#b98663" stroke-width="1"/>
<path d="M292 76 q8 -3 16 0 M292 81 q8 -3 16 0 M293 86 q7 -3 14 0" fill="none" stroke="#b98663" stroke-width="1"/>
</svg>
'''
import os; os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, 'w').write(svg)
print('wrote', OUT, len(svg))
