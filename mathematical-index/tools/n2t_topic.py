# Appended to build.py: the NandtoTetris topic, listed in the index next to Transistors.
SITE = 'https://mathematical-index.ample.run/'
nsteps = [
 s('2026', 'This index · the NandtoTetris section',
   'Climbs from one NAND gate to a graphics processor: gate counts, die area and yield, a chronological index of GPU theory, designs run through the gpgpu-sim simulator, and a month-by-month company game. It needs every entry below.',
   SITE + 'nandtotetris/index.html',
   [('GPU theory index', SITE + 'nandtotetris/theory.html'), ('Index Manufacturing game', SITE + 'nandtotetris/game/game.html')]),
 s('2024', 'Shimon Schocken and Noam Nisan · ACM',
   'Nand to Tetris: Building a Modern Computer System from First Principles reviews two decades of the course: one primitive gate, twelve projects, and a working computer that runs a game at the end.',
   D('10.1145/3626513')),
 s('2021', 'Noam Nisan and Shimon Schocken · MIT Press, second edition',
   'The second edition of The Elements of Computing Systems keeps the climb (gates, ALU, memory, CPU, assembler, virtual machine, compiler, operating system) and rewrites the software half.',
   'https://www.nand2tetris.org/'),
 s('2019', 'John Hennessy and David Patterson · Communications of the ACM',
   'A New Golden Age for Computer Architecture: with Dennard scaling over, performance must come from domain-specific architectures such as GPUs and tensor processors. It is the reason this section climbs past the CPU to a GPU.',
   D('10.1145/3282307')),
 s('2009', 'Shimon Schocken, Noam Nisan and Michal Armoni · SIGCSE',
   'A Synthesis Course in Hardware Architecture, Compilers, and Software Engineering reports the course in the classroom: students build each layer themselves, tested against the layer above.',
   D('10.1145/1539024.1509021')),
 s('2005', 'Noam Nisan and Shimon Schocken · MIT Press',
   'The Elements of Computing Systems: Building a Modern Computer from First Principles. Begin with NAND as the only given, build every other gate, then the Hack computer and its software.',
   'https://www.nand2tetris.org/'),
 s('2004', 'Shimon Schocken and Noam Nisan · Frontiers in Education',
   'From NAND to Tetris in 12 Easy Steps, the first public account of the course and the source of its name.',
   D('10.1109/FIE.2004.1408798')),
 s('1980', 'Carver Mead and Lynn Conway · Addison-Wesley',
   'Introduction to VLSI Systems lets a designer lay out a whole chip from simple rules, so that the layers from gate to processor can be designed by one person or one class.',
   ''),
 s('1966', 'MIT Instrumentation Laboratory · Apollo Guidance Computer, Block II',
   'A flight computer built almost entirely from one kind of integrated circuit, a dual three-input NOR gate. NOR, like NAND, is enough for everything. Eldon Hall tells the story.',
   D('10.2514/4.868023')),
 s('1949', 'Claude Shannon · Bell System Technical Journal',
   'The Synthesis of Two-Terminal Switching Circuits shows that almost every Boolean function needs about 2ⁿ/n switches. A computer is possible because the functions we want are the rare cheap ones, built in layers.',
   D('10.1002/j.1538-7305.1949.tb03624.x')),
 s('1946', 'Arthur Burks, Herman Goldstine and John von Neumann · Institute for Advanced Study',
   'Preliminary Discussion of the Logical Design of an Electronic Computing Instrument specifies a binary, parallel, stored-program machine in enough detail to build. The Hack computer of Nand to Tetris is a small descendant.',
   D('10.1007/978-3-642-61812-3_32')),
 s('1945', 'John von Neumann · First Draft of a Report on the EDVAC',
   'Program and data share one memory, and the machine is described in idealised logical elements rather than tubes. Design by layers of abstraction starts here.',
   D('10.1109/85.238389')),
 s('1943', 'Warren McCulloch and Walter Pitts · Bulletin of Mathematical Biophysics',
   'A Logical Calculus of the Ideas Immanent in Nervous Activity models a neuron as a threshold gate and shows that nets of them compute logical expressions. Von Neumann borrowed their notation for the EDVAC.',
   D('10.1007/BF02478259')),
 s('1938', 'Claude Shannon · Transactions of the AIEE',
   'A Symbolic Analysis of Relay and Switching Circuits: circuits of switches obey Boole’s algebra, and any logical function can be built from switches. NAND is one such circuit.',
   D('10.1109/T-AIEE.1938.5057767'),
   [('Transistors · the full trail from Shannon', SITE + '#t-transistors')]),
 s('1936', 'Alan Turing · Proceedings of the London Mathematical Society',
   'On Computable Numbers defines the machine that every layer of the climb implements: a finite control reading and writing a memory. A universal machine can run any other, which is why the top of the stack is software.',
   D('10.1112/plms/s2-42.1.230')),
 s('1913', 'Henry Sheffer · Transactions of the American Mathematical Society',
   'A Set of Five Independent Postulates for Boolean Algebras shows that a single operation, “not both”, now written NAND and called the Sheffer stroke, is enough to define all of Boolean algebra. The first step of Nand to Tetris is this theorem.',
   D('10.2307/1988701')),
 s('1854', 'George Boole · An Investigation of the Laws of Thought',
   'Logic becomes algebra. A class is a symbol x, “and” is multiplication, and x·x = x holds because the only numbers obeying it are 0 and 1. The two values Shannon later gave to a closed and an open contact are already here.',
   D('10.5962/bhl.title.29413'),
   [('Cambridge reissue', D('10.1017/CBO9780511693090'))]),
 s('1847', 'Augustus De Morgan · Formal Logic, or the Calculus of Inference',
   'De Morgan states the laws that carry his name: the negation of “x and y” is “not x or not y”, and the negation of “x or y” is “not x and not y”. They are why NAND alone gives OR, and why CMOS can build the pull-up network as the dual of the pull-down. Boole’s Mathematical Analysis of Logic appeared the same year.',
   D('10.1017/CBO9781107280991')),
 s('1843', 'Ada Lovelace · notes to Menabrea’s Sketch of the Analytical Engine',
   'Lovelace’s notes give a full program for the Engine, computing Bernoulli numbers, and say the machine could act on any symbols whose relations can be expressed, music included. It is the first statement that a calculating machine is a general symbol machine.',
   D('10.1145/2809523.2809528')),
 s('1837', 'Charles Babbage · On the Mathematical Powers of the Calculating Engine',
   'The Analytical Engine: a store for numbers, a mill that operates on them, punched cards for the program taken from Jacquard’s loom, and the conditional jump. Memory, processor and program are separated for the first time, the layout of the Hack computer a century and a half later.',
   D('10.1007/978-3-642-61812-3_2'),
   [('Babbage, Passages from the Life of a Philosopher (1864)', D('10.1017/CBO9781139103671'))]),
 s('1822', 'Charles Babbage · the Difference Engine',
   'A machine to compute and print mathematical tables by the method of differences, so that a polynomial is evaluated with additions alone. Babbage reported the plan in a letter to Humphry Davy and in the Philosophical Magazine.',
   D('10.1080/14786442508628423')),
 s('1703', 'Gottfried Wilhelm Leibniz · Explication de l’arithmétique binaire',
   'Every number can be written with 0 and 1 alone, and arithmetic in base two needs only the simplest rules. The memoir appeared in the proceedings of the Paris Academy of Sciences.',
   D('10.1002/phbl.19700260603')),
 s('c. 100 BC', 'The Antikythera mechanism · read by Tony Freeth and colleagues in 2006',
   'A geared bronze calculator from a shipwreck off Antikythera. Its trains of wheels compute the positions of the Sun and Moon, the phase of the Moon and eclipse cycles. Arithmetic is embodied in a mechanism, the oldest surviving instance.',
   D('10.1038/nature05357')),
 s('c. 250 BC', 'Archimedes · On the Equilibrium of Planes and The Sand-Reckoner',
   'The law of the lever: magnitudes balance at distances inversely proportional to their weights. The balance becomes a theorem, proved from postulates. The Sand-Reckoner builds a system of orders of numbers large enough to count the grains of sand that would fill the universe. The balance with its two pans, at rest or tipped, is the symbol of this topic.',
   D('10.1017/CBO9780511695124')),
 s('c. 335 BC', 'Aristotle · Poetics',
   'Aristotle names the device and criticises it: the resolution of a plot should arise from the plot itself, not from the machine (apo mēchanēs). Logic, in his Prior Analytics, is also where the line from syllogism to Boole’s algebra begins.',
   D('10.4159/dlcl.aristotle-poetics.1995')),
 s('431 BC', 'Euripides · Medea, at the Theatre of Dionysus in Athens',
   'The source of this trail. At the end of the play Medea is lifted above the stage in the chariot of the Sun on the mēchanē, the theatre’s crane. A god, or a power like one, arrives by machine and settles what people could not: deus ex machina. Everything above it on this list is an attempt to put the machine inside the plot, so that the answer follows from rules anyone can check.',
   D('10.1017/CBO9780511806223'),
   [('Mastronarde, Actors on high: the skene roof, the crane and the gods in Attic drama (1990)', D('10.2307/25010931'))]),
]
ntopic = {
 'title': 'Arithmetica Universalis: from universal arithmetic to arithmetic processors',
 'aliases': ['NandtoTetris', 'Arithmetica Universalis', 'universal arithmetic', 'Universal Arithmetick', 'Isaac Newton', 'Newton', 'Herbert Simon', 'Simon', 'Allen Newell', 'Newell', 'J. C. Shaw', 'Logic Theory Machine', 'bounded rationality', 'Sciences of the Artificial', 'physical symbol system', 'Nand to Tetris', 'nand2tetris', 'NAND', 'NAND gate', 'Sheffer stroke', 'Hack computer', 'The Elements of Computing Systems', 'Nisan', 'Schocken',
             'computer architecture', 'from first principles', 'De Morgan', 'De Morgan\'s laws', 'Boole', 'Babbage', 'Charles Babbage', 'Analytical Engine', 'Difference Engine', 'Ada Lovelace', 'Lovelace', 'Leibniz', 'binary arithmetic', 'Antikythera', 'Archimedes', 'law of the lever', 'Aristotle', 'Euripides', 'deus ex machina', 'mechane', 'Libra', 'scales', 'balance', 'Justitia', 'GPU', 'graphics processor', 'ADAPT', 'CGPU', 'gpgpu-sim', 'Index Manufacturing'],
 'coverage': 'Arithmetica Universalis is Newton’s name for algebra as universal arithmetic: one set of rules that works for every quantity. This trail follows that idea to the processors that carry such rules out, and to a second idea: a single kind of gate is enough to build a whole computer. Nisan and Schocken’s course starts from NAND and climbs through the ALU, memory, CPU, assembler, virtual machine, compiler and operating system. This index’s NandtoTetris section continues the climb to a graphics processor and to the company that sells it. Read backwards, each entry names what it rests on, through Sheffer’s 1913 proof that “not both” defines the whole of Boolean algebra (Charles Peirce had found it in 1880 but did not publish), Herbert Simon and his colleagues on symbols, search and hierarchy, Boole and De Morgan’s algebra of logic, Babbage’s engines, Newton’s universal arithmetic, Leibniz’s binary arithmetic, the Antikythera gears and Archimedes’ balance. The source is the deus ex machina of Greek theatre, the god lowered by crane to settle what the plot could not. The symbol of the topic is a woman holding the scales: Libra, the balance, whose two pans are the first two-state device and whose equilibrium Archimedes made a theorem. The physical gate has its own trail, under Transistors.',
 'exhibits': [
   {'label': 'Open the NandtoTetris section', 'url': 'nandtotetris/index.html', 'note': 'One NAND gate to a GPU, with the engineering numbers and the simulator results.'},
   {'label': 'GPU theory index', 'url': 'nandtotetris/theory.html', 'note': 'The architecture papers, the ADAPT dataflow model and the CGPU layers.'},
   {'label': 'Index Manufacturing · the company game', 'url': 'nandtotetris/index.html#game', 'note': 'Run the firm that makes the chips, month by month, with full financial statements.'},
   {'label': 'Transistors · the switch under the gate', 'url': '#t-transistors', 'note': 'From Shannon’s switching algebra to the gate-all-around transistor.'},
 ],
 'steps': nsteps,
 'readings': [
   {'label': 'Nand to Tetris, course site and free materials', 'url': 'https://www.nand2tetris.org/'},
   {'label': 'Boole, An Investigation of the Laws of Thought (1854), Project Gutenberg', 'url': 'https://www.gutenberg.org/ebooks/15114'},
 ],
}
nexplain = {
 'figure': 'libra',
 'lead': 'Arithmetic made universal becomes a processor. From one NAND gate you can build every other gate, then the processor, then the software that runs on it.',
 'body': [
   'NAND outputs 0 only when both inputs are 1. Tie its two inputs together and it is NOT. Follow it with NOT and it is AND. Put NOT on both inputs and it is OR, by De Morgan’s law. Since AND, OR and NOT express every truth table, NAND does too. Sheffer proved this in 1913; the book’s chapter on algebraic systems explains how one operation can generate a whole algebra.',
   'The climb then repeats one move: take a layer as given, build the next from it, and test it before going on. Gates make an adder and an ALU, flip-flops make memory, and these make a CPU. An assembler, a virtual machine, a compiler and an operating system follow, until a game runs. Nothing is taken on trust except NAND itself.',
   'Newton called algebra universal arithmetic: rules that hold for any number, applied the same way every time. A processor is that idea in hardware. Herbert Simon and his colleagues took the next step: a machine that manipulates symbols by rules can solve problems, and complex systems can be built from nearly independent layers.',
   'Read to its end, the trail reaches the deus ex machina, the god a crane lowered onto the Greek stage to end a plot by decree. Aristotle objected that an answer should follow from what came before. Every entry above it is that objection carried out: Archimedes proves the balance instead of trusting it, Newton makes arithmetic universal, Babbage mechanises the table, Boole and De Morgan reduce reasoning to rules, and NAND reduces the rules to one gate. The woman with the scales stands for the same demand: weigh, do not decree.',
   'This index carries the climb one step further, to a graphics processor: thousands of simple cores that run the same instruction on different data. It then asks what such a chip costs to make and sell. Read the trail backwards and each layer reduces to the one below, the same direction as the rest of this index.'
 ],
 'method': 'Take one primitive as given, build each layer from the one below, and test it before climbing.',
 'book': [
   ['XX', 'how one operation generates an algebraic system'],
   ['XIV', 'the logical design of a computing machine, from elements to arithmetic'],
   ['I', 'abstraction as the step from one layer to the next, and the Greek origin of proof'],
 ],
}
A['topics'] = [t for t in A['topics'] if t['title'] != ntopic['title']] + [ntopic]
if ntopic['title'] not in A['order']: A['order'].append(ntopic['title'])
A['explain'][ntopic['title']] = nexplain
import re
yr = lambda d: -int(re.findall(r'\d+', d)[0]) if 'BC' in d else int(re.findall(r'\d+', d)[0])

nsteps += [
 s('1976', 'Allen Newell and Herbert Simon · Communications of the ACM, Turing Award lecture',
   'Computer Science as Empirical Inquiry: Symbols and Search states the physical symbol system hypothesis: a system that stores and transforms symbols has the necessary and sufficient means for general intelligent action. The gate, the processor and the program are one such system.',
   D('10.1145/360018.360022')),
 s('1969', 'Herbert Simon · The Sciences of the Artificial',
   'A science of designed things. An artifact is an interface between an inner environment and an outer one, and design is search among alternatives under bounded resources. This is the stance of the whole climb from NAND to a working machine.',
   D('10.7551/mitpress/12107.001.0001')),
 s('1962', 'Herbert Simon · The Architecture of Complexity',
   'Complex systems that evolve or are built are hierarchic and nearly decomposable: they are made of subsystems that interact strongly inside and weakly between. Simon’s parable of two watchmakers shows why assembly from stable sub-assemblies wins. It is the reason a computer can be built in layers at all.',
   D('10.1007/978-1-4899-0718-9_31')),
 s('1958', 'Allen Newell, J. C. Shaw and Herbert Simon · Psychological Review',
   'Elements of a Theory of Human Problem Solving proposes that a program is a theory: if a program solves a problem the way a person does, it explains how the person does it. The same group wrote on chess programs and on heuristic search in operations research, and Edward Feigenbaum’s EPAM, written with Simon, modelled memory.',
   D('10.1037/h0048495'),
   [('Newell, Shaw & Simon, Chess-playing programs (1958)', D('10.1147/rd.24.0320')), ('Simon & Newell, Heuristic problem solving (1958)', D('10.1287/opre.6.1.1')), ('Feigenbaum & Simon, EPAM reading task', D('10.1002/bs.3830080109'))]),
 s('1956', 'Allen Newell and Herbert Simon, with J. C. Shaw · IRE Transactions on Information Theory',
   'The Logic Theory Machine proves theorems of Whitehead and Russell’s Principia Mathematica by heuristic search, the first program to do mathematics. Boole’s algebra, run on a processor, reasons back about logic.',
   D('10.1109/TIT.1956.1056797'),
   [('Newell, Shaw & Simon, Empirical explorations of the logic theory machine (1957)', D('10.1145/1455567.1455605'))]),
 s('1955', 'Herbert Simon · Quarterly Journal of Economics',
   'A Behavioral Model of Rational Choice replaces the all-knowing optimiser with a chooser who has limited information and limited computation, and who stops at a good enough answer. Bounded rationality treats a mind, or a firm, as a processor with finite capacity.',
   D('10.2307/1884852')),
 s('1707', 'Isaac Newton · Arithmetica Universalis',
   'Newton’s Cambridge lectures on algebra, published by William Whiston in 1707 and in English as Universal Arithmetick in 1720. Algebra is arithmetic done with letters: the same rules of operation hold for any quantity, so one procedure serves every case. The book gives Newton’s identities for the sums of powers of the roots of an equation and his rule for counting imaginary roots. A rule that works the same for every input is what a processor carries out. Helena Pycior traces the book’s legacy.',
   D('10.1017/CBO9780511895470.008')),
]
nsteps.sort(key=lambda x: -yr(x['date']))
nd = [yr(x['date']) for x in nsteps]; assert nd == sorted(nd, reverse=True), nd
json.dump(A, open(OUT + 'data/additions.json', 'w'), ensure_ascii=False, indent=1)

FIG2 = r"""  libra(c, w, h) { const img = new Image(); img.onload = () => { const s = Math.min(w / 400, (h - 18) / 560), iw = 400 * s, ih = 560 * s; c.drawImage(img, (w - iw) / 2, 2, iw, ih); txt(c, 'weigh, do not decree', w / 2, h - 5, DIM, 10.5, 'center'); }; img.src = 'img/justitia.svg'; },
"""
js = open(OUT + 'index.js').read()
if 'libra(c, w, h)' not in js: js = js.replace('  // sda:fig-begin\n', FIG2 + '  // sda:fig-begin\n')
open(OUT + 'index.js', 'w').write(js)

H = open(SRC + 'index.html').read()
for a, b in [('Visitors search sixteen topic records', 'Visitors search eighteen topic records'), ('<h2>Sixteen topics, one record shape</h2>', '<h2>Eighteen topics, one record shape</h2>'),
             ('Ten are the original records, unchanged. Six are new.', 'Ten are the original records, unchanged. Eight are new, the latest Transistors and Arithmetica Universalis.')]:
    assert H.count(a) == 1, a; H = H.replace(a, b)
open(OUT + 'index.html', 'w').write(H)
print(len(nsteps), 'NandtoTetris steps;', A['order'][-3:])
