import json, sys
SRC = '/tmp/claude-0/s/770039394836/scratchpad/mi/'
OUT = '/tmp/claude-0/s/770039394836/scratchpad/tr/out/'
D = lambda d: 'https://doi.org/' + d
P = lambda n: 'https://patents.google.com/patent/' + n

def s(date, who, claim, url='', also=()):
    x = {'date': date, 'who': who, 'claim': claim, 'url': url}
    if also: x['alsoRead'] = [{'label': a, 'url': u} for a, u in also]
    return x

# Newest first. Each entry names what it needed from the one below it: read downward and the trail is the reverse of history.
steps = [
 s('2020', 'Charles Leiserson, Neil Thompson and colleagues · Science',
   'There’s Plenty of Room at the Top argues that once transistors stop getting cheaper, speed must come from software, algorithms and hardware architecture. It turns the question of the trail around: not what the switch can do, but how well the switches already made are used.',
   D('10.1126/science.aam9744')),
 s('2018', 'Julien Ryckaert and colleagues · imec, VLSI Symposium',
   'The complementary FET stacks the n-type and p-type transistor on top of each other, so a CMOS pair takes the footprint of one device. It needs the stacked nanosheet below it and the CMOS pairing of 1963.',
   D('10.1109/VLSIT.2018.8510618')),
 s('2017', 'Nicolas Loubet and colleagues · IBM, VLSI Symposium',
   'Stacked nanosheets wrap the gate around the channel on all four sides, the gate-all-around transistor that followed the FinFET into production. Full control of the channel is the answer to the leakage that ended Dennard scaling.',
   D('10.23919/VLSIT.2017.7998183'),
   [('Theis & Wong, The End of Moore’s Law (2017)', D('10.1109/MCSE.2017.29'))]),
 s('2012', 'Kelin Kuhn · Intel, IEEE Transactions on Electron Devices',
   'Considerations for Ultimate CMOS Scaling lists what is left to shrink and what resists shrinking: gate leakage, variability from a countable number of dopant atoms, contact resistance, and the wires.',
   D('10.1109/TED.2012.2193129')),
 s('2011', 'Hadi Esmaeilzadeh and colleagues · ISCA',
   'Dark Silicon and the End of Multicore Scaling computes that, with voltage no longer falling, much of a chip must stay switched off at any moment for power to stay within limits. This is the arithmetic behind specialised accelerators such as GPUs.',
   D('10.1145/2000064.2000108')),
 s('2011', 'Branimir Radisavljevic, Andras Kis and colleagues · Nature Nanotechnology',
   'Single-layer MoS₂ transistors show a working switch whose channel is three atoms thick. Two-dimensional semiconductors are one candidate for the channel after silicon.',
   D('10.1038/nnano.2010.279'),
   [('Ionescu & Riel, tunnel FETs (2011)', D('10.1038/nature10679')), ('Ferain, Pawlak & Colinge, multigate transistors (2011)', D('10.1038/nature10676'))]),
 s('2007', 'Kaizad Mistry and colleagues · Intel, IEDM',
   'A 45 nm technology with high-k dielectric and metal gate replaces the silicon dioxide that Atalla grew in 1959. The oxide had become a few atoms thick and electrons tunnelled through it.',
   D('10.1109/IEDM.2007.4418914'),
   [('Bohr, 30-year retrospective on Dennard scaling (2007)', D('10.1109/N-SSC.2007.4785534'))]),
 s('2004', 'Scott Thompson and colleagues · Intel, IEEE Transactions on Electron Devices',
   'A 90 nm logic technology uses strained silicon: stretching or squeezing the crystal makes carriers move faster. When geometry alone stopped paying, the material itself was engineered.',
   D('10.1109/TED.2004.836648')),
 s('2001', 'David Frank, Robert Dennard, Edward Nowak, Paul Solomon, Yuan Taur and H.-S. Philip Wong · Proceedings of the IEEE',
   'Device Scaling Limits of Si MOSFETs measures how far the 1974 scaling rules still hold and where tunnelling, thermal voltage and atomic graininess break them.',
   D('10.1109/5.915374')),
 s('2000', 'Digh Hisamoto, Chenming Hu and colleagues · IEEE Transactions on Electron Devices',
   'FinFET: a self-aligned double-gate MOSFET scalable to 20 nm. The channel becomes a vertical fin gated from both sides, the device that carried logic from 22 nm to 3 nm. It descends from Hisamoto’s DELTA transistor of 1989.',
   D('10.1109/16.887014'),
   [('Hisamoto et al., DELTA (IEDM 1989)', D('10.1109/IEDM.1989.74182'))]),
 s('1990', 'Carver Mead · Proceedings of the IEEE',
   'Neuromorphic Electronic Systems uses transistors below threshold, where current is exponential in voltage, to compute the way nerve cells do. The same physics that leaks in a digital switch becomes the computation.',
   D('10.1109/5.58356')),
 s('1988', 'Chih-Tang Sah · Proceedings of the IEEE',
   'Evolution of the MOS Transistor, from Conception to VLSI, is a participant’s history of the field-effect line, from Lilienfeld’s patents through Kahng and Atalla to very-large-scale integration.',
   D('10.1109/5.16328')),
 s('1987', 'Bing Sheu, Donald Scharfetter, Ping-Keung Ko and Min-Chie Jeng · IEEE Journal of Solid-State Circuits',
   'BSIM, the Berkeley short-channel IGFET model, gives circuit simulators equations for a transistor too short for the textbook square law. Every chip since is designed against a model in this family.',
   D('10.1109/JSSC.1987.1052773')),
 s('1980', 'Carver Mead and Lynn Conway · Addison-Wesley',
   'Introduction to VLSI Systems separates design from fabrication with simple geometric rules in units of λ, so that a programmer can lay out a chip. Scaling rules make the design portable from one process to the next.',
   ''),
 s('1976', 'Dawon Kahng, Jack Kilby and William Shockley · IEEE Transactions on Electron Devices, bicentennial issue',
   'Three inventors write their own histories: Kahng on the MOS transistor, Kilby on the integrated circuit, Shockley on the path to the junction transistor. Primary testimony, to be read against the papers below.',
   D('10.1109/T-ED.1976.18468'),
   [('Kilby, Invention of the integrated circuit', D('10.1109/T-ED.1976.18467')), ('Shockley, The path to the conception of the junction transistor', D('10.1109/T-ED.1976.18463'))]),
 s('1975', 'Gordon Moore · IEDM · and Robert Keyes · Proceedings of the IEEE',
   'Moore revises his forecast to a doubling every two years and splits the gain into smaller features, larger dies and cleverer layout. Keyes asks what physics will finally stop the switch: heat, noise and the energy of a single transition.',
   D('10.1109/N-SSC.2006.4804410'),
   [('Keyes, Physical limits in digital electronics', D('10.1109/PROC.1975.9825'))]),
 s('1974', 'Robert Dennard, Fritz Gaensslen, Hwa-Nien Yu, V. Leo Rideout, Ernest Bassous and Andre LeBlanc · IEEE JSSC',
   'Design of ion-implanted MOSFETs with very small physical dimensions. Shrink every length and the voltage by a factor κ and raise the doping by κ: the transistor is κ times faster, uses κ² less power, and power per area stays constant. This rule is what made Moore’s doubling free, until voltage could fall no further.',
   D('10.1109/JSSC.1974.1050511'),
   [('Hoeneisen & Mead, Fundamental limitations in microelectronics (1972)', D('10.1016/0038-1101(72)90103-7'))]),
 s('1966', 'H. C. Pao and Chih-Tang Sah · Solid-State Electronics',
   'The Pao–Sah model includes diffusion as well as drift current in the MOS channel and remains the exact long-channel reference from which compact models are simplified.',
   D('10.1016/0038-1101(66)90068-2')),
 s('1965', 'Gordon Moore · Electronics',
   'Cramming More Components onto Integrated Circuits observes that the number of components at minimum cost per component had doubled every year, and projects it ten years ahead. An economic observation, not a law of physics.',
   D('10.1109/JPROC.1998.658762')),
 s('1964', 'Hermann Gummel · IEEE Transactions on Electron Devices',
   'A self-consistent iterative scheme for transistor calculations solves the semiconductor equations numerically. Device simulation by computer begins here: transistors designing the next transistors.',
   D('10.1109/T-ED.1964.15364')),
 s('1963', 'Frank Wanlass and Chih-Tang Sah · Fairchild, ISSCC',
   'Nanowatt logic pairs an n-channel and a p-channel MOS transistor so that one is always off. The pair draws power only while switching. This is CMOS, and it is Shannon’s series–parallel duality built in silicon: the pull-down network is the series form, the pull-up the parallel form.',
   D('10.1109/ISSCC.1963.1157450'),
   [('Wanlass, US patent 3,356,858', P('US3356858A'))]),
 s('1961', 'Rolf Landauer · IBM Journal of Research and Development',
   'Irreversibility and Heat Generation in the Computing Process: erasing one bit must release at least kT ln 2 of heat. It sets a floor under the energy of a switch that no transistor design can pass while it computes irreversibly.',
   D('10.1147/rd.53.0183')),
 s('1960', 'Dawon Kahng and Mohamed Atalla · Bell Labs',
   'The first working metal–oxide–semiconductor field-effect transistor, reported at the 1960 Solid-State Device Research Conference. A voltage on the gate, insulated by grown oxide, opens or closes the channel: the switch of Shannon’s algebra, controlled without current.',
   P('US3102230A'),
   [('Kahng, historical perspective (1976)', D('10.1109/T-ED.1976.18468'))]),
 s('1960', 'Jean Hoerni · Fairchild, IEDM',
   'Planar Silicon Diodes and Transistors: diffuse junctions under a protective oxide and leave the surface flat. Flat surfaces can carry printed wiring, which is what made Noyce’s monolithic circuit possible.',
   D('10.1109/IEDM.1960.187178'),
   [('Hoerni, US patent 3,025,589', P('US3025589A'))]),
 s('1959', 'Robert Noyce · Fairchild',
   'The monolithic integrated circuit: planar transistors connected by aluminium deposited over the oxide, all on one piece of silicon.',
   P('US2981877A')),
 s('1959', 'Mohamed Atalla, E. Tannenbaum and E. J. Scheibner · Bell System Technical Journal',
   'Stabilization of Silicon Surfaces by Thermally Grown Oxides. A layer of silicon dioxide calms the surface states that had defeated every field-effect attempt since 1947. The MOSFET and the planar process both rest on it.',
   D('10.1002/j.1538-7305.1959.tb03907.x')),
 s('1958', 'Jack Kilby · Texas Instruments',
   'The first integrated circuit: transistor, resistors and capacitor formed in one bar of germanium, demonstrated in September 1958 and patented as miniaturized electronic circuits.',
   P('US3138743A'),
   [('Kilby, Invention of the integrated circuit (1976)', D('10.1109/T-ED.1976.18467'))]),
 s('1957', 'Chih-Tang Sah, Robert Noyce and William Shockley · Proceedings of the IRE',
   'Carrier generation and recombination in p–n junctions corrects the ideal diode law for real silicon, where carriers are created and lost in the depletion region.',
   D('10.1109/JRPROC.1957.278528')),
 s('1956', 'Edward Moore and Claude Shannon · Journal of the Franklin Institute',
   'Reliable Circuits Using Less Reliable Relays proves that series–parallel redundancy can make a network as reliable as wanted from parts that each fail. Shannon’s switching algebra meets his probability: the same question now asked of transistors at atomic scale.',
   D('10.1016/0016-0032(56)90559-2')),
 s('1955', 'George Mealy · Bell System Technical Journal',
   'A Method for Synthesizing Sequential Circuits: circuits with memory, whose outputs depend on state as well as input. With Huffman’s 1954 paper it extends Shannon’s algebra from combinations to machines.',
   D('10.1002/j.1538-7305.1955.tb03788.x'),
   [('Huffman, The synthesis of sequential switching circuits (1954)', D('10.1016/0016-0032(54)90574-8'))]),
 s('1953', 'Maurice Karnaugh · Transactions of the AIEE',
   'The Map Method for Synthesis of Combinational Logic Circuits arranges a truth table so that terms differing in one variable sit side by side, and a designer minimises by eye.',
   D('10.1109/TCE.1953.6371932')),
 s('1952', 'Willard Van Orman Quine · American Mathematical Monthly',
   'The Problem of Simplifying Truth Functions: how to find the shortest sum of products for a Boolean function. A logician’s problem, which Shannon’s thesis had turned into the problem of using the fewest contacts.',
   D('10.2307/2308219')),
 s('1952', 'William Shockley · Proceedings of the IRE',
   'A Unipolar “Field-Effect” Transistor gives the theory of the junction FET, where a field narrows a conducting channel. It is the field-effect idea Bell Labs had chased since 1945, made to work without a surface.',
   D('10.1109/JRPROC.1952.273964')),
 s('1951', 'William Shockley, Morgan Sparks and Gordon Teal · Physical Review',
   'p–n Junction Transistors reports working junction transistors grown from single crystals. Teal’s crystal growing made the device reproducible enough to manufacture.',
   D('10.1103/PhysRev.83.151'),
   [('Teal, Sparks & Buehler, Growth of germanium single crystals (1951)', D('10.1103/PhysRev.81.637'))]),
 s('1950', 'William Shockley · Electrons and Holes in Semiconductors',
   'The textbook that taught a generation the physics of the transistor: bands, holes, drift and diffusion, and p–n junctions.',
   D('10.1063/1.3066656')),
 s('1949', 'Claude Shannon · Bell System Technical Journal',
   'The Synthesis of Two-Terminal Switching Circuits counts Boolean functions and shows that almost all of them need about 2ⁿ/n switches, far more than any formula one could write down. The first lower bound in circuit complexity, and still the reason most functions are hard.',
   D('10.1002/j.1538-7305.1949.tb03624.x')),
 s('1949', 'William Shockley · Bell System Technical Journal',
   'The Theory of p–n Junctions in Semiconductors and p–n Junction Transistors. Shockley’s junction transistor, conceived in January 1948, injects carriers across a junction instead of a point contact. This is the device that could be manufactured.',
   D('10.1002/j.1538-7305.1949.tb03645.x'),
   [('Bardeen & Brattain, Physical principles involved in transistor action (1949)', D('10.1103/PhysRev.75.1208'))]),
 s('1948', 'John Bardeen and Walter Brattain · Physical Review',
   'The Transistor, A Semi-Conductor Triode. Two gold contacts on germanium, demonstrated on 23 December 1947: a small current at one controls a larger current at the other. An amplifier, and therefore a switch, made of a crystal.',
   D('10.1103/PhysRev.74.230'),
   [('Brattain & Bardeen, Nature of the forward current in germanium point contacts', D('10.1103/PhysRev.74.231')), ('Ross, The invention of the transistor (1998)', D('10.1109/5.658752'))]),
 s('1948', 'Claude Shannon · Bell System Technical Journal',
   'A Mathematical Theory of Communication defines information in bits, a unit the transistor would make cheap to store and move. The paper names the bit and credits the word to John Tukey.',
   D('10.1002/j.1538-7305.1948.tb01338.x')),
 s('1947', 'John Bardeen · Physical Review',
   'Surface States and Rectification at a Metal Semi-Conductor Contact explains why the field-effect amplifiers tried at Bell Labs failed: electrons trapped at the surface screen the field. Studying that failure led to the point-contact transistor.',
   D('10.1103/PhysRev.71.717')),
 s('1942', 'John Riordan and Claude Shannon · Journal of Mathematics and Physics',
   'The Number of Two-Terminal Series-Parallel Networks counts the circuits that series and parallel connection can build, the combinatorics behind Shannon’s switching algebra.',
   D('10.1002/sapm194221183')),
 s('1938', 'Claude Shannon · Transactions of the AIEE, from his MIT master’s thesis',
   'A Symbolic Analysis of Relay and Switching Circuits. Write 0 for a closed contact and 1 for an open one. Contacts in series then add, contacts in parallel multiply, and the circuit obeys Boole’s algebra of logic. Any circuit can be simplified with algebra, and any logical or arithmetic statement can be built from switches. Every transistor above is a faster switch for this algebra.',
   D('10.1109/T-AIEE.1938.5057767'),
   [('MIT thesis, DSpace', 'https://dspace.mit.edu/handle/1721.1/11173')]),
]

topic = {
 'title': 'Transistors',
 'aliases': ['transistor', 'transistors', 'MOSFET', 'CMOS', 'FinFET', 'gate-all-around', 'nanosheet', 'integrated circuit', 'switching circuits', 'switching algebra',
             'Boolean algebra', 'logic gates', 'Claude Shannon', 'Shannon', 'Bardeen', 'Brattain', 'Shockley', 'Kilby', 'Noyce', 'Kahng', 'Atalla',
             'Moore\'s law', 'Dennard scaling', 'semiconductor', 'VLSI', 'dark silicon', 'circuit complexity', 'Bell Labs'],
 'coverage': 'This trail starts at the switch as an algebraic object, in Claude Shannon’s 1938 paper, and follows the physical switch that made the algebra fast: the point-contact and junction transistors at Bell Labs, the integrated circuit, the MOSFET, CMOS, the scaling rules of Moore and Dennard, and the FinFET and gate-all-around devices in today’s GPUs. It is read backwards. Each entry names what it needed from the entries beneath it, so reading down the list reduces a modern device to the smallest set of earlier results it depends on, the way reverse mathematics reduces a theorem to the axioms it needs. Shannon is the root chosen for this trail, not the beginning of the subject. Before him lie Boole’s algebra of logic (1854), Charles Peirce’s 1886 remark that logic could be done with electrical switches, Ferdinand Braun’s rectifying crystal contact (1874), Julius Lilienfeld’s field-effect patents (1925–1930) and Akira Nakashima’s switching theory, developed in Japan in the same years as Shannon’s. Patents are linked where the invention was first disclosed in a patent. The line before Shannon, from the deus ex machina through Archimedes, Babbage and De Morgan, is traced under Arithmetica Universalis.',
 'exhibits': [
   {'label': 'Nand to Tetris · every chip from one gate', 'url': 'nandtotetris/index.html#nand', 'note': 'Build NOT, AND, OR and the rest from NAND, the gate CMOS makes with four transistors.'},
   {'label': 'Gates and the engineering of a GPU', 'url': 'nandtotetris/index.html#gates', 'note': 'From the gate to the processor, with the figures for transistor count, die area and yield.'},
   {'label': 'GPU theory · the ADAPT and CGPU lineage', 'url': 'nandtotetris/theory.html', 'note': 'The architecture papers that put billions of these switches to work in parallel.'},
 ],
 'steps': steps,
 'readings': [
   {'label': 'Boole, An Investigation of the Laws of Thought (1854), Project Gutenberg', 'url': 'https://www.gutenberg.org/ebooks/15114'},
   {'label': 'Lilienfeld, US patent 1,745,175, method and apparatus for controlling electric currents (1930)', 'url': P('US1745175A')},
   {'label': 'Shannon, A Symbolic Analysis of Relay and Switching Circuits, MIT master’s thesis, DSpace', 'url': 'https://dspace.mit.edu/handle/1721.1/11173'},
   {'label': 'Computer History Museum, The Silicon Engine: a timeline of semiconductors in computers', 'url': 'https://www.computerhistory.org/siliconengine/'},
   {'label': 'Nisan & Schocken, The Elements of Computing Systems (Nand to Tetris)', 'url': 'https://www.nand2tetris.org/'},
 ],
}

explain = {
 'figure': 'switches',
 'lead': 'A transistor is a switch that another switch can open. Shannon showed in 1938 that switches obey an algebra, so a machine built from them can compute anything that can be written in logic.',
 'body': [
   'Shannon’s step was a translation. Two contacts in series conduct only if both are closed: that is AND. Two in parallel conduct if either is closed: that is OR. A contact that opens when a relay is energised is NOT. So any circuit can be written as a formula, simplified by Boole’s rules, and built again with fewer parts. The book’s chapter on electronic computing machines shows the same rules turning arithmetic into gates.',
   'The algebra did not care what the switch was made of. Relays switched in milliseconds and vacuum tubes in microseconds but burned out. The transistor of 1947, and then the MOSFET, made a switch that a voltage controls, that uses almost no power while it rests, and that can be printed by the billion. CMOS pairs two of them so that one is always off: the series half and the parallel half of Shannon’s algebra, built in silicon. Four transistors make a NAND, and NAND alone makes every other gate.',
   'Shannon also showed the limit of the algebra. In 1949 he counted the Boolean functions of n inputs against the circuits of a given size and found that almost every function needs about 2ⁿ/n switches. Cheaper switches did not make that number smaller; they made it affordable. Dennard’s rules said how to make each switch smaller and faster at constant power density, and Moore’s observation said how quickly the count would grow. The newest entries ask what comes when the switch stops shrinking.'
 ],
 'method': 'Translate the circuit into algebra, simplify the formula, and translate it back into fewer switches.',
 'book': [
   ['XIV', 'how a machine carries out arithmetic and logic with two-state elements'],
   ['XX', 'algebraic systems defined by their operations, of which Boolean algebra is one'],
   ['XI', 'probability, which Moore and Shannon used to build reliable circuits from unreliable switches'],
   ['I', 'how abstraction turns a physical arrangement into a mathematical object'],
 ],
}

A = json.load(open(SRC + 'additions.json'))
A['topics'] = [t for t in A['topics'] if t['title'] != 'Transistors'] + [topic]
if 'Transistors' not in A['order']: A['order'].append('Transistors')
A['explain']['Transistors'] = explain
for st in steps:
    assert int(st['date']) >= 1938
dates = [int(x['date']) for x in steps]; assert dates == sorted(dates, reverse=True), dates
import os; os.makedirs(OUT + 'data', exist_ok=True)
json.dump(A, open(OUT + 'data/additions.json', 'w'), ensure_ascii=False, indent=1)

FIG = r"""  switches(c, w, h) { const g = Math.min(w / 2, h - 40), y0 = 26, sw = (x1, y, x2, closed, col) => { dot(c, x1, y, 3, col); dot(c, x2, y, 3, col); L(c, [[x1, y], closed ? [x2, y] : [x1 + Math.min(30, (x2 - x1) * .55), y - 13]], col, 2.2); };
    const S = w * .06, E = w * .44, m = (S + E) / 2, ys = y0 + g * .32; L(c, [[S - 10, ys], [S, ys]], DIM, 1.4); sw(S, ys, m - 6, true, BRASS); L(c, [[m - 6, ys], [m + 6, ys]], DIM, 1.4); sw(m + 6, ys, E, true, BRASS); L(c, [[E, ys], [E + 10, ys]], DIM, 1.4);
    txt(c, 'x', (S + m) / 2, ys - 14, INK, 11, 'center'); txt(c, 'y', (m + E) / 2, ys - 14, INK, 11, 'center'); txt(c, 'series · x AND y', (S + E) / 2, ys + 26, STEEL, 11, 'center');
    const S2 = w * .56, E2 = w * .94, a = y0 + g * .12, b = y0 + g * .52, mid = (a + b) / 2; L(c, [[S2 - 10, mid], [S2, mid], [S2, a]], DIM, 1.4); L(c, [[S2, mid], [S2, b]], DIM, 1.4); L(c, [[E2, a], [E2, b]], DIM, 1.4); L(c, [[E2, mid], [E2 + 10, mid]], DIM, 1.4);
    sw(S2, a, E2, false, BRASS); sw(S2, b, E2, true, BRASS); txt(c, 'x', (S2 + E2) / 2, a - 10, INK, 11, 'center'); txt(c, 'y', (S2 + E2) / 2, b - 10, INK, 11, 'center'); txt(c, 'parallel · x OR y', (S2 + E2) / 2, b + 24, STEEL, 11, 'center');
    const yb = h - 42; [['relay 1938', RUBY], ['transistor 1947', BRASS], ['MOSFET 1960', BRASS], ['CMOS 1963', BRASS], ['GAA 2017', STEEL]].forEach(([s, col], i, arr) => { const x = w * (.1 + .8 * i / (arr.length - 1)); dot(c, x, yb, 4, col); if (i) L(c, [[w * (.1 + .8 * (i - 1) / (arr.length - 1)) + 6, yb], [x - 6, yb]], DIM, 1); txt(c, s, x, yb + (i % 2 ? 30 : 17), INK, 9.5, 'center'); });
    txt(c, 'same algebra, faster switch', w / 2, yb - 12, DIM, 10, 'center'); },
"""
js = open(SRC + 'index.js').read()
anchor = '  // sda:fig-begin\n'
assert js.count(anchor) == 1
if 'switches(c, w, h)' not in js: js = js.replace(anchor, FIG + anchor)
open(OUT + 'index.js', 'w').write(js)
print(len(steps), 'steps;', len(A['order']), 'topics')

exec(open('/tmp/claude-0/s/770039394836/scratchpad/tr/n2t_topic.py').read())
exec(open('/tmp/claude-0/s/770039394836/scratchpad/tr/taocp_build.py').read())
