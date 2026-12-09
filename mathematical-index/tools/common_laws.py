"""Build common-laws/index.html and common-laws/ledger.json for the Mathematical Index.

Run after build.py. Also adds a link to the home-page nav (idempotent).
"""
import json, html, os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out') + '/'
D = lambda d: 'https://doi.org/' + d
TAOCP = 'https://cs.stanford.edu/~knuth/taocp.html'
E = html.escape

# ---------------------------------------------------------------- I. principles
# key, name, statement (categorical), condition (if/then), conclusion (therefore)
PRINCIPLES = [
 ('representation', 'Representation', 'Every computation acts on a representation, never on the thing itself.',
  'If two encodings hold the same information, then the better one is the one that makes the next operation cheap.',
  'Choose the encoding before the algorithm.'),
 ('state', 'State', 'A machine is fully described by its state and the rule that changes it.',
  'If the next step depends only on the current state, then the history can be forgotten and memory is bounded.',
  'Name the state; everything else is a transition.'),
 ('transformation', 'Transformation', 'A program is a finite sequence of transformations from input to output.',
  'If each step is definite and effective, then the whole is an algorithm and can be carried out by machine.',
  'Write the steps so a machine could follow them.'),
 ('recursion', 'Recursion', 'A large problem is solved by solving a smaller instance of itself.',
  'If the problem shrinks at each call and a base case exists, then the process terminates.',
  'Find the smaller self and the base case.'),
 ('complexity', 'Complexity', 'Cost grows with input size, and the growth rate decides feasibility.',
  'If one method grows as n log n and another as n², then for large n the first wins whatever the constants.',
  'Compare growth rates before tuning constants.'),
 ('probability', 'Probability', 'Typical inputs are random, so typical cost is an expectation.',
  'If inputs are drawn from a known distribution, then average cost can be computed exactly.',
  'Analyse the average case as well as the worst.'),
 ('optimization', 'Optimization', 'Among feasible choices, one minimises cost or maximises value.',
  'If resources are finite and demands compete, then allocation is an optimisation problem.',
  'State the objective and the constraints; then search.'),
 ('connectivity', 'Connectivity', 'Value and meaning flow along links between nodes.',
  'If a node is pointed to by important nodes, then it is important itself.',
  'Model the system as a graph and read its structure.'),
 ('utility', 'Utility', 'A rational choice maximises expected utility, not expected money.',
  'If outcomes are uncertain and utility is concave, then a sure amount can be worth more than a gamble with higher mean.',
  'Weigh outcomes by probability and by worth.'),
 ('verification', 'Verification', 'A program is correct only relative to a stated specification.',
  'If an invariant holds at entry and every step preserves it, then it holds at exit.',
  'State the invariant; then prove each step keeps it.'),
]
PNAME = {k: n for k, n, *_ in PRINCIPLES}

# ---------------------------------------------------------------- ledger records
# id-key: (date sort, date label, citation, url, classification, statement, predecessors)
L = {
 'euclid':     (-300, 'c. 300 BC', 'Euclid, Elements, Book VII, Propositions 1–2', 'https://mathcs.clarku.edu/~djoyce/java/elements/bookVII/propVII2.html', 'Number theory', 'Repeated subtraction of the smaller from the larger yields the greatest common measure.', []),
 'fib1202':    (1202, '1202', 'Leonardo of Pisa, Liber Abaci (trans. L. E. Sigler, 2002)', D('10.1007/978-1-4613-0079-3'), 'Recurrences', 'The rabbit problem defines the sequence in which each term is the sum of the two before.', []),
 'bern1738':   (1738, '1738', 'D. Bernoulli, Specimen theoriae novae de mensura sortis (trans. Econometrica 1954)', D('10.2307/1909829'), 'Decision theory', 'The value of a gain is proportional to its logarithm, so a gamble is worth its expected utility.', []),
 'euler1740':  (1740, '1740', 'L. Euler, De progressionibus harmonicis observationes (E43)', D('10.1090/spec/098/23'), 'Analysis', 'The harmonic sum differs from the logarithm by a constant, now called γ.', []),
 'euler1741':  (1741, '1741', 'L. Euler, Solutio problematis ad geometriam situs pertinentis (E53)', 'https://scholarlycommons.pacific.edu/euler-works/53/', 'Graph theory', 'A walk crossing every bridge once exists only if at most two land masses touch an odd number of bridges.', []),
 'cayley1881': (1881, '1881', 'A. Cayley, On the Analytical Forms Called Trees, American Journal of Mathematics', D('10.2307/2369158'), 'Combinatorics', 'Trees are counted and classified as mathematical objects.', []),
 'turing1936': (1936, '1936', 'A. M. Turing, On Computable Numbers, Proc. London Math. Soc.', D('10.1112/plms/s2-42.1.230'), 'Computability', 'A machine with finite states and an unbounded tape can carry out any effective procedure.', ['euclid']),
 'vnm1944':    (1944, '1944', 'J. von Neumann and O. Morgenstern, Theory of Games and Economic Behavior', D('10.1515/9781400829460'), 'Decision theory', 'Preferences obeying four axioms can be represented by expected utility.', ['bern1738']),
 'edvac1945':  (1945, '1945', 'J. von Neumann, First Draft of a Report on the EDVAC (pub. 1993)', D('10.1109/85.238389'), 'Architecture', 'Program and data share one memory; a control unit fetches and executes instructions in sequence.', ['turing1936']),
 'turing1950': (1950, '1950', 'A. M. Turing, Computing Machinery and Intelligence, Mind', D('10.1093/mind/LIX.236.433'), 'Artificial intelligence', 'Whether a machine can think is replaced by whether it can pass the imitation game.', ['turing1936']),
 'wwg1951':    (1951, '1951', 'M. V. Wilkes, D. J. Wheeler and S. Gill, The Preparation of Programs for an Electronic Digital Computer (review)', D('10.2307/2002428'), 'Programming', 'A library of subroutines and an assembly system turn programming into composition.', ['edvac1945']),
 'kendall1953':(1953, '1953', 'D. G. Kendall, Stochastic Processes Occurring in the Theory of Queues, Ann. Math. Stat.', D('10.1214/aoms/1177728975'), 'Probability', 'Queues are classified by arrival and service distributions and analysed through an embedded Markov chain.', []),
 'nss1957':    (1957, '1957', 'A. Newell and J. C. Shaw, Programming the Logic Theory Machine', D('10.1145/1455567.1455606'), 'Information structures', 'Lists of linked cells let a program grow and reshape its data while it runs.', ['wwg1951']),
 'dijk1959':   (1959, '1959', 'E. W. Dijkstra, A Note on Two Problems in Connexion with Graphs, Numer. Math.', D('10.1007/BF01386390'), 'Graph algorithms', 'Shortest paths are found by settling the nearest unsettled node first.', ['euler1741']),
 'sb1960':     (1960, '1960', 'K. Samelson and F. L. Bauer, Sequential Formula Translation, CACM', D('10.1145/366959.366968'), 'Information structures', 'A last-in, first-out cellar translates nested formulas in one pass.', []),
 'mcc1960':    (1960, '1960', 'J. McCarthy, Recursive Functions of Symbolic Expressions, CACM', D('10.1145/367177.367199'), 'Recursion', 'Programs defined by recursive functions over lists can be evaluated by machine.', ['turing1936', 'nss1957']),
 'hoare1962':  (1962, '1962', 'C. A. R. Hoare, Quicksort, The Computer Journal', D('10.1093/comjnl/5.1.10'), 'Sorting', 'Partition about a pivot and sort each side; on random permutations the cost is about 2n ln n comparisons.', []),
 'knowl1965':  (1965, '1965', 'K. C. Knowlton, A Fast Storage Allocator, CACM', D('10.1145/365628.365655'), 'Memory management', 'Blocks of size 2ᵏ split and merge with their buddies.', []),
 'hs1965':     (1965, '1965', 'J. Hartmanis and R. E. Stearns, On the Computational Complexity of Algorithms, Trans. AMS', D('10.1090/S0002-9947-1965-0170805-7'), 'Complexity', 'Problems are classified by the time a multitape machine needs, as a function of input length.', ['turing1936']),
 'floyd1967':  (1967, '1967', 'R. W. Floyd, Assigning Meanings to Programs', D('10.1090/psapm/019/0235771'), 'Verification', 'Assertions attached to a flowchart, proved by induction along its paths, establish correctness.', []),
 'taocp1968':  (1968, '1968', 'D. E. Knuth, The Art of Computer Programming, Vol. 1: Fundamental Algorithms', TAOCP, 'Analysis of algorithms', 'Algorithms are defined, expressed for the MIX machine, and analysed with exact mathematics.', ['euclid', 'fib1202', 'euler1740', 'edvac1945', 'sb1960', 'nss1957', 'cayley1881', 'knowl1965']),
 'hoare1969':  (1969, '1969', 'C. A. R. Hoare, An Axiomatic Basis for Computer Programming, CACM', D('10.1145/363235.363259'), 'Verification', 'Triples {P} S {Q} and rules of inference make program proofs formal.', ['floyd1967']),
 'knuth1974':  (1974, '1974', 'D. E. Knuth, Computer Programming as an Art (Turing Award lecture), CACM', D('10.1145/361604.361612'), 'Method', 'Programming is an art as well as a science: a craft guided by taste.', ['taocp1968']),
 'salton1975': (1975, '1975', 'G. Salton, A. Wong and C. S. Yang, A Vector Space Model for Automatic Indexing, CACM', D('10.1145/361219.361220'), 'Information retrieval', 'Documents and queries become term vectors; relevance is the angle between them.', []),
 'km1975':     (1975, '1975', 'D. E. Knuth and R. W. Moore, An Analysis of Alpha-Beta Pruning, Artificial Intelligence', D('10.1016/0004-3702(75)90019-3'), 'Search', 'Pruning branches that cannot change the minimax value gives the same answer from far fewer positions.', ['turing1950', 'vnm1944']),
 'knuth1976':  (1976, '1976', 'D. E. Knuth, Big Omicron and Big Omega and Big Theta, SIGACT News', D('10.1145/1008328.1008329'), 'Complexity', 'O, Ω and Θ name upper, lower and tight bounds on growth.', ['hs1965', 'taocp1968']),
 'cm1989':     (1989, '1989', 'R. L. Graham, D. E. Knuth and O. Patashnik, Concrete Mathematics (review)', D('10.2307/2324448'), 'Discrete mathematics', 'Sums, recurrences and generating functions are the working tools of algorithm analysis.', ['taocp1968', 'euler1740']),
 'wilf1990':   (1990, '1990', 'H. S. Wilf, generatingfunctionology', D('10.1201/b10576'), 'Generating functions', 'A sequence is a clothesline on which to hang a power series.', ['cm1989']),
 'wilson1995': (1995, '1995', 'P. R. Wilson et al., Dynamic Storage Allocation: A Survey and Critical Review', D('10.1007/3-540-60368-9_19'), 'Memory management', 'Fragmentation depends on program behaviour; placement policy matters more than mechanism.', ['knowl1965', 'taocp1968']),
 'brin1998':   (1998, '1998', 'S. Brin and L. Page, The Anatomy of a Large-Scale Hypertextual Web Search Engine', D('10.1016/S0169-7552(98)00110-X'), 'Link analysis', 'A page’s rank is the stationary probability of a random surfer who follows links and sometimes jumps.', ['salton1975']),
 'klein1999':  (1999, '1999', 'J. M. Kleinberg, Authoritative Sources in a Hyperlinked Environment, JACM', D('10.1145/324133.324140'), 'Link analysis', 'Hubs point to good authorities; authorities are pointed to by good hubs.', ['salton1975']),
 'rest2002':   (2002, '2002', 'R. T. Fielding and R. N. Taylor, Principled Design of the Modern Web Architecture, ACM TOIT', D('10.1145/514183.514185'), 'Software architecture', 'Stateless requests on uniform resource interfaces let the web scale.', []),
 'pr2006':     (2006, '2006', 'A. N. Langville and C. D. Meyer, Google’s PageRank and Beyond', D('10.1515/9781400830329'), 'Link analysis', 'PageRank is the dominant eigenvector of a stochastic, primitive matrix, found by power iteration.', ['brin1998', 'klein1999']),
 'tesla2008':  (2008, '2008', 'E. Lindholm et al., NVIDIA Tesla: A Unified Graphics and Computing Architecture, IEEE Micro', D('10.1109/MM.2008.31'), 'Architecture', 'Graphics and general computing share arrays of scalar processors running threads in groups of 32.', ['edvac1945']),
 'cuda2008':   (2008, '2008', 'J. Nickolls et al., Scalable Parallel Programming with CUDA, ACM Queue', D('10.1145/1365490.1365500'), 'Parallel programming', 'A kernel runs over a grid of thread blocks; the hardware schedules the blocks.', ['tesla2008']),
 'hp2019':     (2019, '2019', 'J. L. Hennessy and D. A. Patterson, A New Golden Age for Computer Architecture, CACM', D('10.1145/3282307'), 'Architecture', 'With Dennard scaling ended, gains come from domain-specific architectures and languages.', ['edvac1945', 'tesla2008']),
 'gsc':        (2024, 'current', 'Google Search Central, SEO Starter Guide', 'https://developers.google.com/search/docs/fundamentals/seo-starter-guide', 'Information retrieval', 'Pages are found by crawling links and ranked on relevance and quality signals.', ['brin1998']),
 'f7':         (2025, '2025', 'D. E. Knuth, TAOCP Vol. 4, Fascicle 7: Constraint Satisfaction', TAOCP, 'Combinatorial algorithms', 'Constraint satisfaction opens Volume 4C.', ['taocp1968']),
}
order = sorted(L, key=lambda k: (L[k][0], k))
LID = {k: f'CL-{i + 1:03d}' for i, k in enumerate(order)}

# ---------------------------------------------------------------- II. subjects
# key, title, principle, problem (categorical), method (if/then), application (therefore), refs (ledger keys), demo, TAOCP section
S = [
 ('algorithms', 'Algorithms', 'transformation', 'A task is computable when a finite, definite procedure completes it.', 'If the procedure is definite, effective and finite, then it is an algorithm; Euclid’s is the first in TAOCP.', 'Every program, from payroll to graphics, is an algorithm made concrete.', ['euclid', 'turing1936', 'taocp1968'], 'euclid', 'Vol. 1, §1.1'),
 ('induction', 'Mathematical induction', 'verification', 'A statement about every n is proved by a base case and a step.', 'If P(1) holds and P(n) implies P(n+1), then P holds for all n; applied to a loop, this proves the loop correct.', 'Loop invariants and test oracles are induction in practice.', ['floyd1967', 'hoare1969', 'taocp1968'], 'induction', 'Vol. 1, §1.2.1'),
 ('recursion', 'Recursion', 'recursion', 'A procedure may call itself on a smaller input.', 'If each call shrinks the input and a base case exists, then the recursion terminates.', 'Parsers, tree walks, divide-and-conquer sorting.', ['mcc1960', 'taocp1968'], None, 'Vol. 1, §2.3'),
 ('permutations', 'Permutations', 'probability', 'n distinct items can be arranged in n! orders.', 'If every order is equally likely, then the expected number of inversions is n(n−1)/4 and sorting costs follow from it.', 'Shuffling, test generation and the average case of every comparison sort.', ['hoare1962', 'taocp1968'], 'perm', 'Vol. 1, §1.2.5; Vol. 3, §5.1'),
 ('harmonic', 'Harmonic numbers', 'complexity', 'Hₙ = 1 + 1/2 + … + 1/n grows like ln n.', 'If a cost is a sum of 1/k terms, then it is Hₙ ≈ ln n + γ + 1/(2n).', 'The average cost of Quicksort, of finding a maximum, and of coupon collecting.', ['euler1740', 'taocp1968'], 'harmonic', 'Vol. 1, §1.2.7'),
 ('fibonacci', 'Fibonacci numbers', 'recursion', 'Fₙ = Fₙ₋₁ + Fₙ₋₂ with F₀ = 0, F₁ = 1.', 'If a recurrence is linear with constant coefficients, then its solution is a sum of powers: Fₙ = (φⁿ − ψⁿ)/√5.', 'Fibonacci heaps, Fibonacci search, and the worst case of Euclid’s algorithm.', ['fib1202', 'taocp1968'], 'fib', 'Vol. 1, §1.2.8'),
 ('genfun', 'Generating functions', 'representation', 'A sequence is encoded as the coefficients of a power series.', 'If a recurrence holds term by term, then it becomes an algebraic equation for the series, e.g. z/(1 − z − z²) for Fibonacci.', 'Counting structures and solving cost recurrences exactly.', ['wilf1990', 'cm1989', 'taocp1968'], None, 'Vol. 1, §1.2.9'),
 ('complexity', 'Computational complexity', 'complexity', 'Problems are ranked by the resources their best algorithms need.', 'If cost is bounded by c·f(n) for large n, then it is O(f(n)); Θ when the bound is tight.', 'Capacity planning: an O(n²) step fails first as data grows.', ['hs1965', 'knuth1976'], 'complexity', 'Vol. 1, §1.2.11'),
 ('mix', 'MIX architecture', 'state', 'MIX is Knuth’s idealised computer: registers, memory, and an instruction set.', 'If algorithms are written for a concrete machine, then their running time can be counted exactly.', 'Precise cost models; MMIX (2005) is the 64-bit successor.', ['edvac1945', 'taocp1968'], 'mix', 'Vol. 1, §1.3'),
 ('assembly', 'Assembly language', 'transformation', 'Assembly gives each machine instruction a name and each address a symbol.', 'If programs are assembled from symbolic code and subroutines, then they are readable and reusable while still exact.', 'Compilers, firmware, and performance-critical kernels.', ['wwg1951', 'taocp1968'], None, 'Vol. 1, §1.3.2'),
 ('infostruct', 'Information structures', 'representation', 'Data has shape: sequence, nesting, sharing.', 'If the structure matches the access pattern, then each operation is cheap.', 'Database pages, DOM trees, the ledger on this page.', ['nss1957', 'taocp1968'], None, 'Vol. 1, ch. 2'),
 ('stacks', 'Stacks', 'state', 'A stack adds and removes at one end: last in, first out.', 'If work is nested, then a stack holds the unfinished parts in the right order.', 'Call stacks, expression evaluation, undo.', ['sb1960', 'taocp1968'], 'stackqueue', 'Vol. 1, §2.2.1'),
 ('queues', 'Queues', 'probability', 'A queue adds at one end and removes at the other: first in, first out.', 'If arrivals and service are random, then waiting time follows from their distributions.', 'Job schedulers, network buffers, customer service lines.', ['kendall1953', 'taocp1968'], 'stackqueue', 'Vol. 1, §2.2.1'),
 ('lists', 'Linked lists', 'connectivity', 'Each node holds a pointer to the next.', 'If items are inserted and removed in the middle, then links avoid moving the rest.', 'Free lists, LRU caches, adjacency lists.', ['nss1957', 'taocp1968'], None, 'Vol. 1, §2.2.3'),
 ('trees', 'Trees', 'recursion', 'A tree is a root with subtrees, each itself a tree.', 'If keys are kept in a search tree, then lookup follows one path from the root.', 'File systems, indexes, syntax trees.', ['cayley1881', 'taocp1968'], 'bst', 'Vol. 1, §2.3'),
 ('graphs', 'Graphs', 'connectivity', 'A graph is a set of nodes joined by edges.', 'If edges carry costs, then the cheapest path is found by settling nearest nodes first.', 'Routing, dependency resolution, social and link networks.', ['euler1741', 'dijk1959'], None, 'Vol. 1, §2.3.4'),
 ('memory', 'Memory allocation', 'optimization', 'A program asks for and returns blocks of memory at run time.', 'If holes are chosen by first fit or best fit, then fragmentation differs; buddy systems trade waste for speed.', 'Allocators in every language runtime, and GPU memory pools.', ['knowl1965', 'wilson1995', 'taocp1968'], 'alloc', 'Vol. 1, §2.5'),
 ('pagerank', 'PageRank', 'connectivity', 'A page is important if important pages link to it.', 'If a surfer follows links with probability d and jumps at random otherwise, then the visit frequencies converge to PageRank.', 'Search ranking, citation analysis, ranking in any network.', ['brin1998', 'klein1999', 'pr2006'], 'pagerank', None),
 ('utility', 'Utility theory', 'utility', 'Choices under risk are ranked by expected utility.', 'If utility is logarithmic, then a gamble is worth its certainty equivalent, below its mean.', 'Pricing, insurance, portfolio and product decisions.', ['bern1738', 'vnm1944'], 'utility', None),
 ('gpu', 'GPU computing', 'optimization', 'A GPU runs thousands of threads in lockstep groups.', 'If threads in a warp branch differently, then both paths run serially and lanes sit idle.', 'Graphics, scientific simulation, and training neural networks.', ['tesla2008', 'cuda2008', 'hp2019'], 'gpu', None),
 ('ai', 'Artificial intelligence', 'utility', 'An agent chooses actions that maximise expected value.', 'If the opponent minimises what you maximise, then alpha–beta search finds the minimax move while skipping branches.', 'Game playing, planning and decision support.', ['turing1950', 'km1975'], 'alphabeta', 'Vol. 4 (search)'),
 ('seo', 'SEO', 'representation', 'A page is found only as it is represented to a crawler: text, links and structure.', 'If content is crawlable, relevant and linked from trusted pages, then it can rank.', 'Publishing this index so readers find each record.', ['salton1975', 'brin1998', 'gsc'], None, None),
 ('fullstack', 'Full-stack development', 'verification', 'A web application is client, server and data store joined by a protocol.', 'If each layer has a stated contract and is tested against it, then the whole is correct by composition.', 'Every product on this site, from the simulators to the ledger.', ['rest2002', 'hoare1969'], None, None),
]
SUB = {s[0]: s for s in S}

GROUPS = [
 ('foundations', '04', 'Mathematical Foundations', 'Knuth’s Volume 1 opens with the mathematics needed to analyse algorithms, then the structures they act on.',
  ['algorithms', 'induction', 'recursion', 'permutations', 'harmonic', 'fibonacci', 'genfun', 'complexity', '|Information structures', 'infostruct', 'stacks', 'queues', 'lists', 'trees', 'graphs']),
 ('pagerank', '05', 'PageRank and Beyond', 'Link analysis turns a graph of pages into a ranking, and ranking decides what is found.', ['pagerank', 'seo']),
 ('utility', '06', 'Addy 3:16 — Utility Theory', 'From Bernoulli’s logarithm to von Neumann and Morgenstern’s axioms: how to choose when outcomes are uncertain.', ['utility']),
 ('architecture', '07', 'CPU and GPU Architecture', 'From the EDVAC report’s stored program to arrays of thousands of lanes.', ['mix', 'assembly', 'memory', 'gpu']),
 ('ai', '08', 'Artificial Intelligence', 'From the imitation game to search that prunes what cannot matter.', ['ai']),
 ('fullstack', '09', 'Full Stack Development', 'A system is correct when every layer keeps its contract.', ['fullstack']),
]

NAV = [('laws', 'The Common Laws of Artificial Systems'), ('knuth', 'Donald Knuth — All Volumes'), ('ledger', 'The Recursive Bibliographic Ledger'),
       ('foundations', 'Mathematical Foundations'), ('pagerank', 'PageRank and Beyond'), ('utility', 'Addy 3:16 — Utility Theory'),
       ('architecture', 'CPU and GPU Architecture'), ('ai', 'Artificial Intelligence'), ('fullstack', 'Full Stack Development'),
       ('enterprise', 'Enterprise Services and Prospective Clients'), ('chronology', 'Chronological Scientific Index'), ('cited', 'Works Cited')]

VOLUMES = [
 ('Vol. 1', 'Fundamental Algorithms', '1968; 3rd ed. 1997', 'Basic concepts, MIX, information structures'),
 ('Vol. 1, Fascicle 1', 'MMIX: A RISC Computer for the New Millennium', '2005', 'The 64-bit machine that replaces MIX'),
 ('Vol. 2', 'Seminumerical Algorithms', '1969; 3rd ed. 1997', 'Random numbers and arithmetic'),
 ('Vol. 3', 'Sorting and Searching', '1973; 2nd ed. 1998', 'Sorting, searching, hashing, trees'),
 ('Vol. 4A', 'Combinatorial Algorithms, Part 1', '2011', 'Boolean functions, generating all tuples, permutations, combinations, partitions, trees'),
 ('Vol. 4B', 'Combinatorial Algorithms, Part 2', '2022', 'Backtracking, dancing links, satisfiability'),
 ('Vol. 4, Fascicle 7', 'Constraint Satisfaction', '2025', 'The start of Volume 4C'),
 ('Vol. 5', 'Syntactic Algorithms', 'in preparation', 'Lexical scanning and parsing (planned)'),
]

DEMO = {
 'euclid': '''<div class="demo" data-demo="euclid"><label>m <input type="number" value="1769" min="1"></label> <label>n <input type="number" value="551" min="1"></label> <button>Run E1–E3</button><pre></pre></div>''',
 'induction': '''<div class="demo" data-demo="induction"><label>n <input type="range" min="1" max="30" value="10"><output></output></label><pre></pre></div>''',
 'perm': '''<div class="demo" data-demo="perm"><label>n <input type="range" min="2" max="12" value="8"><output></output></label> <button>Shuffle</button><pre></pre></div>''',
 'harmonic': '''<div class="demo" data-demo="harmonic"><label>n <input type="range" min="1" max="6" step="0.1" value="3"><output></output></label><pre></pre></div>''',
 'fib': '''<div class="demo" data-demo="fib"><label>n <input type="range" min="0" max="70" value="20"><output></output></label><pre></pre></div>''',
 'complexity': '''<div class="demo" data-demo="complexity"><label>n <input type="range" min="2" max="4000" value="500"><output></output></label> <button>Sort random data</button><pre></pre></div>''',
 'mix': '''<div class="demo" data-demo="mix"><p class="note">A toy accumulator machine in the spirit of MIX (not MIX itself), summing 1…n.</p><label>n <input type="number" value="5" min="0" max="50"></label> <button>Step</button> <button data-run>Run</button> <button data-reset>Reset</button><pre></pre></div>''',
 'stackqueue': '''<div class="demo" data-demo="stackqueue"><button data-a="push">Add item</button> <button data-a="pop">Stack: pop</button> <button data-a="deq">Queue: dequeue</button><pre></pre></div>''',
 'bst': '''<div class="demo" data-demo="bst"><label>key <input type="number" value="42"></label> <button>Insert</button> <button data-rand>Insert 5 random</button> <button data-reset>Reset</button><pre></pre></div>''',
 'alloc': '''<div class="demo" data-demo="alloc"><label>policy <select><option>first fit</option><option>best fit</option></select></label> <button>Run 40 requests</button><div class="mem"></div><pre></pre></div>''',
 'pagerank': '''<div class="demo" data-demo="pagerank"><label>damping d <input type="range" min="0" max="0.99" step="0.01" value="0.85"><output></output></label><svg viewBox="0 0 320 200" role="img" aria-label="Five-page link graph"></svg><pre></pre></div>''',
 'utility': '''<div class="demo" data-demo="utility"><label>wealth <input type="range" min="100" max="10000" step="100" value="1000"><output></output></label><label>gamble: 50% win <input type="range" min="100" max="10000" step="100" value="1000"><output></output></label><pre></pre></div>''',
 'gpu': '''<div class="demo" data-demo="gpu"><label>share of lanes taking the branch <input type="range" min="0" max="32" value="8"><output></output></label><div class="lanes"></div><pre></pre></div>''',
 'alphabeta': '''<div class="demo" data-demo="alphabeta"><label>depth <input type="range" min="2" max="8" value="6"><output></output></label> <label>branching <input type="range" min="2" max="6" value="4"><output></output></label> <button>New random tree</button><pre></pre></div>''',
}


def refs(keys):
    return '<ul class="refs">' + ''.join(f'<li><a href="#{LID[k]}">{LID[k]}</a> <a href="{E(L[k][3])}">{E(L[k][2])}</a> ({L[k][1]})</li>' for k in keys) + '</ul>'


def card(k):
    key, title, p, prob, meth, app, rk, demo, sec = SUB[k]
    tag = f'<span class="chip p-{p}">{PNAME[p]}</span>' + (f' <span class="chip">TAOCP {E(sec)}</span>' if sec else '')
    return f'''<article class="subj" id="s-{key}"><h3>{E(title)}</h3><p class="tags">{tag}</p>
<p class="stmt"><span class="lab">Problem</span>{E(prob)}</p>
<p class="cond"><span class="lab">Method</span>{E(meth)}</p>
<p class="therefore"><b>{E(app)}</b></p>
{DEMO.get(demo, '') if demo else ''}{refs(rk)}</article>'''


def group(g):
    gid, num, name, lede, keys = g
    out = [f'<section id="{gid}"><p class="eyebrow">{num}</p><h2>{E(name)}</h2><p class="lede">{E(lede)}</p>']
    for k in keys:
        out.append(f'<h3 class="sub">{E(k[1:])} <span class="note">(TAOCP Vol. 1, ch. 2)</span></h3>' if k.startswith('|') else card(k))
    return '\n'.join(out) + '</section>'


princ = '\n'.join(f'''<article class="law p-{k}" id="law-{k}"><p class="eyebrow">Law {i + 1}</p><h3>{n}</h3>
<p class="stmt">{E(st)}</p><p class="cond">{E(c)}</p><p class="therefore"><b>{E(t)}</b></p>
<p class="gov">Governs: {', '.join(f'<a href="#s-{s[0]}">{E(s[1])}</a>' for s in S if s[2] == k)}</p></article>''' for i, (k, n, st, c, t) in enumerate(PRINCIPLES))

vols = ''.join(f'<tr><td>{E(a)}</td><td>{E(b)}</td><td>{E(c)}</td><td>{E(d)}</td></tr>' for a, b, c, d in VOLUMES)
chron = ''.join(f'<tr id="{LID[k]}"><td class="n">{LID[k]}</td><td>{L[k][1]}</td><td><a href="{E(L[k][3])}">{E(L[k][2])}</a></td><td>{E(L[k][4])}</td><td>{E(L[k][5])}</td><td>{" ".join(f"<a href=#{LID[p]}>{LID[p]}</a>" for p in L[k][6]) or "—"}</td></tr>' for k in order)
cited = ''.join(f'<li><a href="{E(L[k][3])}">{E(L[k][2])}</a>, {L[k][1]}.</li>' for k in sorted(L, key=lambda k: L[k][2].lower()))
cited += f'<li><a href="{TAOCP}">D. E. Knuth, The Art of Computer Programming: the series page</a>, Stanford University.</li>'

ledger = [{'id': LID[k], 'date': L[k][1], 'citation': L[k][2], 'url': L[k][3], 'classification': L[k][4], 'statement': L[k][5],
           'predecessors': [LID[p] for p in L[k][6]],
           'subjects': [s[1] for s in S if k in s[6]], 'principles': sorted({PNAME[s[2]] for s in S if k in s[6]})} for k in order]

nav = ''.join(f'<li><a href="#{a}">{E(b)}</a></li>' for a, b in NAV)

PAGE = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Serious Computerists and the Common Laws of Artificial Systems · Mathematical Index</title>
<meta name="description" content="Ten organising principles and twenty-three subjects of computing, each stated as problem, method and application, with verified references, a recursive bibliographic ledger and interactive demonstrations.">
<link rel="stylesheet" href="../type.css">
<style>
:root{{--ink:#151a24;--muted:#56606e;--brass:#1f3a8a;--cobalt:#1f3fbf;--ruby:#c2384d;--teal:#138477;--line:rgba(31,58,138,.3);--plate:#fff;color-scheme:light}}
*{{box-sizing:border-box}}
body{{margin:0;background:#f7f8fc;color:var(--ink);font:16.5px/1.6 var(--sans)}}
a{{color:var(--cobalt);text-underline-offset:4px}}
nav.top{{display:flex;gap:6px 20px;align-items:center;flex-wrap:wrap;padding:12px max(16px,5vw);border-bottom:1px solid var(--line);background:#fff;position:sticky;top:0;z-index:5}}
nav.top a{{color:var(--ink);text-decoration:none;font-size:14.5px}} nav.top a:hover{{color:var(--brass)}}
nav.top .brand{{font:600 21px/1.1 var(--serif);margin-right:auto}}
main{{max-width:1040px;margin:0 auto;padding:24px 16px 80px;display:grid;gap:22px}}
main>*{{min-width:0}} p,li,td{{overflow-wrap:anywhere}}
main>section,main>header{{background:var(--plate);border:1px solid var(--line);border-radius:5px;padding:clamp(18px,3.4vw,38px);box-shadow:0 10px 34px rgba(30,40,80,.06)}}
h1,h2,h3{{font-family:var(--serif);font-weight:600;margin:0 0 .4em;line-height:1.12}}
h1{{font-size:clamp(32px,5.4vw,54px)}} h2{{font-size:clamp(26px,3.6vw,38px)}} h3{{font-size:23px}}
h3.sub{{margin-top:26px;border-top:1px solid var(--line);padding-top:18px}}
p{{max-width:72ch;margin:0 0 .9em}}
.eyebrow{{font-family:'IBM Plex Mono',ui-monospace,monospace;font-weight:500;font-size:12px;line-height:1.4;letter-spacing:.14em;text-transform:uppercase;color:var(--brass);margin:0 0 10px}}
.lede{{font-size:19px;color:var(--muted)}}
.stmt{{font:600 20px/1.35 var(--serif);margin:.2em 0 .5em}}
.cond{{color:var(--muted)}}
.lab{{display:inline-block;min-width:74px;font:500 11px/1 'IBM Plex Mono',ui-monospace,monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--brass);vertical-align:3px}}
.therefore{{display:flex;gap:12px;align-items:baseline;border-left:4px solid var(--ruby);background:#fbf3f4;padding:10px 16px;margin:12px 0 6px;border-radius:0 4px 4px 0;max-width:72ch}}
.therefore::before{{content:"∴";font:600 24px/1 var(--serif);color:var(--ruby)}}
.therefore b{{font:600 18px/1.35 var(--serif);color:var(--brass)}}
.toc{{columns:2 260px;gap:24px;padding-left:1.4em;margin:8px 0 0}} .toc li{{break-inside:avoid;margin:0 0 6px}}
.laws{{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:14px;margin-top:14px}}
.law{{border:1px solid var(--line);border-radius:5px;padding:16px;border-top:4px solid var(--brass)}}
.law .stmt{{font-size:18px}} .gov{{font-size:14px;color:var(--muted);margin:8px 0 0}}
.subj{{border:1px solid var(--line);border-radius:5px;padding:18px;margin:14px 0}}
.tags{{margin:0 0 6px}}
.chip{{display:inline-block;font:500 11.5px/1 'IBM Plex Mono',ui-monospace,monospace;letter-spacing:.06em;padding:5px 8px;border-radius:12px;background:#eef1fa;color:var(--brass);margin:0 4px 4px 0}}
.refs{{font-size:14px;margin:10px 0 0;padding-left:1.2em}} .refs li{{margin:2px 0}}
table{{border-collapse:collapse;width:100%;font-size:14.5px;margin:10px 0 14px}}
th,td{{text-align:left;padding:6px 8px;border-bottom:1px solid rgba(31,58,138,.15);vertical-align:top}}
td.n{{font-family:'IBM Plex Mono',ui-monospace,monospace;white-space:nowrap}}
thead th{{font:500 12px 'IBM Plex Mono',ui-monospace,monospace;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}}
tr:target{{background:#fff7d6}}
.scroll{{overflow-x:auto}}
.demo{{background:#f2f4fb;border-radius:4px;padding:12px;margin:12px 0;font-size:14.5px}}
.demo label{{display:inline-flex;gap:6px;align-items:center;margin:0 12px 6px 0}}
.demo input[type=number]{{width:90px;font:inherit;padding:3px 6px}} .demo input[type=range]{{accent-color:var(--teal);width:170px}}
.demo output{{font-family:'IBM Plex Mono',ui-monospace,monospace;font-weight:600;min-width:3ch}}
.demo pre{{margin:8px 0 0;white-space:pre-wrap;font:13px/1.5 'IBM Plex Mono',ui-monospace,monospace;color:var(--ink);max-height:300px;overflow:auto}}
.demo svg{{display:block;width:100%;max-width:420px;height:auto;margin:6px 0}}
button{{font:600 14px var(--sans);padding:6px 12px;border:1px solid var(--brass);background:#fff;color:var(--brass);border-radius:3px;cursor:pointer}}
button:hover{{background:var(--brass);color:#fff}}
select{{font:inherit;max-width:100%;min-width:0}}
.demo label:has(select){{display:flex;max-width:100%}}
.mem{{display:flex;height:26px;border:1px solid var(--line);border-radius:3px;overflow:hidden;margin-top:6px;background:#fff}}
.mem span{{height:100%;border-right:2px solid #fff}}
.lanes{{display:grid;grid-template-columns:repeat(32,1fr);gap:2px;margin-top:6px;max-width:520px}}
.lanes span{{height:22px;border-radius:2px;background:#d7dcea}}
.lanes span.a{{background:var(--teal)}} .lanes span.b{{background:var(--brass)}}
.schema{{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin:12px 0}}
.schema div{{border:1px solid var(--line);border-radius:4px;padding:8px 10px;font-size:14px}}
.schema b{{display:block;font:500 11.5px 'IBM Plex Mono',ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--brass)}}
.tree{{font:13px/1.55 'IBM Plex Mono',ui-monospace,monospace;white-space:pre-wrap;background:#f2f4fb;padding:12px;border-radius:4px;max-height:380px;overflow:auto}}
.note{{font-size:13px;color:var(--muted)}}
.cited{{columns:2 340px;gap:28px;font-size:14.5px;padding-left:1.2em}} .cited li{{break-inside:avoid;margin:3px 0}}
@media print{{nav.top,button,.demo{{display:none}}body{{background:#fff}}main>section{{box-shadow:none}}}}
</style>
</head>
<body>
<nav class="top" aria-label="Common Laws">
<a class="brand" href="#top">Common Laws of Artificial Systems</a>
<a href="../index.html">← Mathematical Index</a>
<a href="../index.html#t-the-art-of-computer-programming">TAOCP topic</a>
<a href="#ledger">Ledger</a><a href="#cited">Works cited</a>
</nav>
<main id="top">
<header>
<p class="eyebrow">Addy 3:16 · Mathematics, Computer Science and Full Stack Development</p>
<h1>Serious Computerists and the Common Laws of Artificial Systems</h1>
<p class="lede">Ten organising principles and twenty-three subjects of computing. Each subject is filed in one pigeonhole and stated three ways: the problem as a sentence, the method as a condition, the application as a conclusion.</p>
<p class="therefore"><b>The aim: Knuth’s rigour, made legible by short statements, working demonstrations and engineering examples.</b></p>
<p class="note">The ten laws are proposed organising principles, not claims of newly established scientific laws. Every reference below was checked against its publisher’s record or Crossref.</p>
<ol class="toc">{nav}</ol>
</header>

<section id="laws"><p class="eyebrow">01</p><h2>The Common Laws of Artificial Systems</h2>
<p class="lede">Each law is a categorical statement, a condition under which it acts, and the rule of practice it yields.</p>
<div class="laws">{princ}</div></section>

<section id="knuth"><p class="eyebrow">02</p><h2>Donald Knuth — All Volumes</h2>
<p class="lede">The Art of Computer Programming, published by Addison-Wesley. The books are under copyright and are not hosted here: read them from the publisher, a bookshop or a library.</p>
<div class="scroll"><table><thead><tr><th>Volume</th><th>Title</th><th>Published</th><th>Contents</th></tr></thead><tbody>{vols}</tbody></table></div>
<p><a href="{TAOCP}">Knuth’s series page</a> lists current printings, errata and the fascicles in progress. <a href="../index.html#t-the-art-of-computer-programming">The TAOCP topic</a> on this site files 84 works across the series by pigeonhole.</p></section>

<section id="ledger"><p class="eyebrow">03</p><h2>The Recursive Bibliographic Ledger</h2>
<p class="stmt">Every record cites the works it builds on, so the whole ledger is a graph that can be walked back to its sources.</p>
<p class="cond">If each record carries a permanent identifier, a verified citation, a date, a classification, a one-sentence statement and links to its predecessors, then any idea can be traced recursively to its origins, and any new record inherits a verified ancestry.</p>
<p class="therefore"><b>A knowledge base built this way audits itself: an unverified link shows as a gap.</b></p>
<div class="schema"><div><b>id</b>permanent, e.g. CL-021</div><div><b>citation</b>verified against the publisher or Crossref</div><div><b>date</b>year of publication</div><div><b>classification</b>field, principle and subject</div><div><b>statement</b>problem and method in one sentence</div><div><b>predecessors</b>ids of the records it builds on</div></div>
<p>Walk the ledger: choose a record and the engine lists its ancestry, depth first.</p>
<div class="demo" data-demo="engine"><label>record <select></select></label><div class="tree" aria-live="polite"></div></div>
<p>The same shape serves banking (transactions and their audit trail), scientific research (claims and their evidence), accounting (entries and their source documents), industrial engineering (specifications and the standards they derive from), software development (commits and their dependencies) and enterprise knowledge management (decisions and their reasons). <a href="ledger.json" download>Download the ledger as JSON</a> ({len(ledger)} records).</p></section>

{chr(10).join(group(g) for g in GROUPS)}

<section id="enterprise"><p class="eyebrow">10</p><h2>Enterprise Services and Prospective Clients</h2>
<p class="stmt">An organisation’s records are trustworthy when each can be traced to its source.</p>
<p class="cond">If records are kept in the ledger’s shape, then audits, reviews and onboarding become traversals rather than searches.</p>
<div class="scroll"><table><thead><tr><th>Sector</th><th>Record</th><th>Predecessor link</th><th>Governing law</th></tr></thead><tbody>
<tr><td>Banking</td><td>Transaction</td><td>Account, authorisation, prior balance</td><td><a href="#law-verification">Verification</a></td></tr>
<tr><td>Scientific research</td><td>Claim</td><td>Data, method, prior publications</td><td><a href="#law-connectivity">Connectivity</a></td></tr>
<tr><td>Accounting</td><td>Journal entry</td><td>Source document, ledger account</td><td><a href="#law-state">State</a></td></tr>
<tr><td>Industrial engineering</td><td>Specification</td><td>Standards, test results, revisions</td><td><a href="#law-optimization">Optimization</a></td></tr>
<tr><td>Software development</td><td>Commit or release</td><td>Parent commits, issues, dependencies</td><td><a href="#law-transformation">Transformation</a></td></tr>
<tr><td>Knowledge management</td><td>Decision</td><td>Evidence, options weighed, owner</td><td><a href="#law-utility">Utility</a></td></tr>
</tbody></table></div>
<p class="therefore"><b>Prospective clients: write through the <a href="../index.html#support">Mathematical Index support page</a>.</b></p>
<p class="note">No clients are listed; this section describes what the engine is designed to do.</p></section>

<section id="chronology"><p class="eyebrow">11</p><h2>Chronological Scientific Index</h2>
<p class="lede">The ledger in date order. Predecessor ids link back up the table.</p>
<div class="scroll"><table><thead><tr><th>Id</th><th>Date</th><th>Work</th><th>Field</th><th>Statement</th><th>Builds on</th></tr></thead><tbody>{chron}</tbody></table></div></section>

<section id="cited"><p class="eyebrow">12</p><h2>Works Cited</h2><ol class="cited">{cited}</ol></section>
</main>
<script>const LEDGER={json.dumps(ledger, ensure_ascii=False)};</script>
<script src="demos.js"></script>
</body>
</html>
'''

JS = r'''
const $ = (r, s) => r.querySelector(s), $$ = (r, s) => [...r.querySelectorAll(s)];
const fmt = (x, d = 4) => Number(x).toFixed(d);
const D = {};

D.euclid = el => { const [m, n] = $$(el, 'input'), pre = $(el, 'pre');
  const run = () => { let a = Math.max(1, +m.value | 0), b = Math.max(1, +n.value | 0), out = [], k = 0;
    while (true) { const r = a % b; out.push(`E1 ${a} mod ${b} = ${r}`); k++; if (r === 0) { out.push(`E2 r = 0: gcd = ${b} after ${k} divisions`); break; } out.push(`E3 m ← ${b}, n ← ${r}`); a = b; b = r; }
    pre.textContent = out.join('\n'); };
  $(el, 'button').onclick = run; run(); };

D.induction = el => { const r = $(el, 'input'), o = $(el, 'output'), pre = $(el, 'pre');
  const run = () => { const n = +r.value; o.value = n; let s = 0, lines = [];
    for (let k = 1; k <= n; k++) { s += 2 * k - 1; lines.push(`n=${k}: 1+3+…+${2 * k - 1} = ${s}  ${s === k * k ? '= n² ✓' : '✗'}`); }
    pre.textContent = 'Claim P(n): the first n odd numbers sum to n².\nBase P(1) holds; step: n² + (2n+1) = (n+1)².\n\n' + lines.join('\n'); };
  r.oninput = run; run(); };

D.perm = el => { const r = $(el, 'input'), o = $(el, 'output'), pre = $(el, 'pre');
  const run = () => { const n = +r.value; o.value = n; const p = [...Array(n)].map((_, i) => i + 1);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    let inv = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (p[i] > p[j]) inv++;
    let f = 1; for (let i = 2; i <= n; i++) f *= i;
    pre.textContent = `n! = ${f.toLocaleString()} orders\nrandom permutation (Fisher–Yates): ${p.join(' ')}\ninversions: ${inv}   expected n(n−1)/4 = ${n * (n - 1) / 4}`; };
  r.oninput = run; $(el, 'button').onclick = run; run(); };

D.harmonic = el => { const r = $(el, 'input'), o = $(el, 'output'), pre = $(el, 'pre'), g = 0.5772156649015329;
  const run = () => { const n = Math.round(10 ** +r.value); o.value = n.toLocaleString(); let h = 0; for (let k = 1; k <= n; k++) h += 1 / k;
    const a = Math.log(n) + g, b = a + 1 / (2 * n);
    pre.textContent = `Hₙ           = ${fmt(h, 10)}\nln n + γ     = ${fmt(a, 10)}   error ${(h - a).toExponential(2)}\n + 1/(2n)    = ${fmt(b, 10)}   error ${(h - b).toExponential(2)}`; };
  r.oninput = run; run(); };

D.fib = el => { const r = $(el, 'input'), o = $(el, 'output'), pre = $(el, 'pre');
  const run = () => { const n = +r.value; o.value = n; let a = 0n, b = 1n; for (let i = 0; i < n; i++) [a, b] = [b, a + b];
    const phi = (1 + Math.sqrt(5)) / 2, binet = Math.round(phi ** n / Math.sqrt(5));
    const c = [0n, 1n]; for (let i = 2; i <= 10; i++) c.push(c[i - 1] + c[i - 2]);
    pre.textContent = `recurrence  F${n} = ${a}\nBinet       round(φⁿ/√5) = ${binet.toLocaleString('en', {useGrouping: false})}${n > 70 ? '' : ''}\n\ngenerating function z/(1 − z − z²) = ${c.slice(1).map((x, i) => `${x}z${i + 1 > 1 ? '^' + (i + 1) : ''}`).join(' + ')} + …`; };
  r.oninput = run; run(); };

D.complexity = el => { const r = $(el, 'input'), o = $(el, 'output'), pre = $(el, 'pre');
  const run = () => { const n = +r.value; o.value = n; const a = [...Array(n)].map(() => Math.random());
    let ci = 0; const x = a.slice(); for (let i = 1; i < n; i++) { const v = x[i]; let j = i - 1; while (j >= 0 && (ci++, x[j] > v)) { x[j + 1] = x[j]; j--; } x[j + 1] = v; }
    let cm = 0; const ms = v => { if (v.length < 2) return v; const m = v.length >> 1, L = ms(v.slice(0, m)), R = ms(v.slice(m)), out = []; let i = 0, j = 0;
      while (i < L.length && j < R.length) { cm++; out.push(L[i] <= R[j] ? L[i++] : R[j++]); } return out.concat(L.slice(i), R.slice(j)); }; ms(a);
    pre.textContent = `insertion sort  ${ci.toLocaleString()} comparisons   (n²/4 = ${Math.round(n * n / 4).toLocaleString()})\nmerge sort      ${cm.toLocaleString()} comparisons   (n log₂ n = ${Math.round(n * Math.log2(n)).toLocaleString()})\nratio           ${(ci / cm).toFixed(1)}×`; };
  r.oninput = run; $(el, 'button').onclick = run; run(); };

D.mix = el => { const inp = $(el, 'input'), pre = $(el, 'pre'), [step, , ] = $$(el, 'button');
  const prog = [['LDA', 'N'], ['JAZ', 7], ['ADD', 'S'], ['STA', 'S'], ['LDA', 'N'], ['DEC', 1], ['STA', 'N', 'JMP1']];
  const src = ['1 LDA N     A ← N', '2 JAZ 8     if A = 0 go to 8', '3 ADD S     A ← A + S', '4 STA S     S ← A', '5 LDA N     A ← N', '6 DEC 1     A ← A − 1', '7 STA N; JMP 1', '8 HLT'];
  let st; const reset = () => { st = {pc: 0, A: 0, N: Math.max(0, Math.min(50, +inp.value | 0)), S: 0, t: 0, halt: false}; show(); };
  const show = () => pre.textContent = src.map((s, i) => (i === st.pc ? '▶ ' : '  ') + s).join('\n') + `\n\nA=${st.A}  N=${st.N}  S=${st.S}  steps=${st.t}${st.halt ? `  HALT: S = n(n+1)/2 = ${st.S}` : ''}`;
  const one = () => { if (st.halt) return; const [op, x] = prog[st.pc] || ['HLT']; st.t++;
    switch (op) { case 'LDA': st.A = st[x]; st.pc++; break; case 'JAZ': st.pc = st.A === 0 ? x : st.pc + 1; break; case 'ADD': st.A += st[x]; st.pc++; break;
      case 'STA': st[x] = st.A; st.pc = prog[st.pc][2] ? 0 : st.pc + 1; break; case 'DEC': st.A -= x; st.pc++; break; default: st.halt = true; }
    if (st.pc === 7) st.halt = true; show(); };
  step.onclick = one; $(el, '[data-run]').onclick = () => { let g = 0; while (!st.halt && g++ < 2000) one(); }; $(el, '[data-reset]').onclick = reset; inp.onchange = reset; reset(); };

D.stackqueue = el => { const pre = $(el, 'pre'); let s = [], q = [], c = 0;
  const show = msg => pre.textContent = `stack (top at right): [${s.join(', ')}]\nqueue (front at left): [${q.join(', ')}]${msg ? '\n' + msg : ''}`;
  $$(el, 'button').forEach(b => b.onclick = () => { const a = b.dataset.a;
    if (a === 'push') { c++; s.push(c); q.push(c); show(`added ${c} to both`); }
    if (a === 'pop') show(s.length ? `pop → ${s.pop()} (last in, first out)` : 'stack empty');
    if (a === 'deq') show(q.length ? `dequeue → ${q.shift()} (first in, first out)` : 'queue empty'); });
  show('Add items, then take them out of each.'); };

D.bst = el => { const inp = $(el, 'input'), pre = $(el, 'pre'); let root = null, cmp = 0, n = 0;
  const ins = k => { let p = root, d = 1; if (!p) { root = {k}; return 1; } while (true) { d++; cmp++; if (k === p.k) return -1; const s = k < p.k ? 'l' : 'r'; if (!p[s]) { p[s] = {k}; return d; } p = p[s]; } };
  const draw = (t, pre = '', last = true, out = []) => { if (!t) return out; out.push(pre + (pre ? (last ? '└─ ' : '├─ ') : '') + t.k); const kids = [t.l, t.r].filter(Boolean); kids.forEach((c, i) => draw(c, pre + (pre ? (last ? '   ' : '│  ') : ' '), i === kids.length - 1, out)); return out; };
  const inord = t => t ? [...inord(t.l), t.k, ...inord(t.r)] : [];
  const height = t => t ? 1 + Math.max(height(t.l), height(t.r)) : 0;
  const show = m => pre.textContent = (m ? m + '\n\n' : '') + (root ? draw(root).join('\n') + `\n\nin-order: ${inord(root).join(' ')}\nnodes ${n}, height ${height(root)}, ⌈log₂(n+1)⌉ = ${Math.ceil(Math.log2(n + 1))}` : 'empty tree');
  const add = k => { const d = ins(k); if (d > 0) n++; return d; };
  $(el, 'button').onclick = () => { const d = add(+inp.value); show(d < 0 ? `${inp.value} already present` : `inserted ${inp.value} at depth ${d}`); };
  $(el, '[data-rand]').onclick = () => { for (let i = 0; i < 5; i++) add(Math.floor(Math.random() * 100)); show('inserted 5 random keys'); };
  $(el, '[data-reset]').onclick = () => { root = null; n = 0; show(); };
  [50, 30, 70, 20, 40, 60, 80].forEach(add); show(); };

D.alloc = el => { const sel = $(el, 'select'), mem = $(el, '.mem'), pre = $(el, 'pre'), SIZE = 256;
  const run = () => { let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let holes = [[0, SIZE]], live = [], fail = 0, id = 0;
    const free = b => { holes.push([b[0], b[1]]); holes.sort((a, c) => a[0] - c[0]); const h = []; for (const x of holes) { const l = h[h.length - 1]; if (l && l[0] + l[1] === x[0]) l[1] += x[1]; else h.push(x.slice()); } holes = h; };
    for (let t = 0; t < 40; t++) { if (live.length && rnd() < 0.4) { free(live.splice(Math.floor(rnd() * live.length), 1)[0]); continue; }
      const sz = 4 + Math.floor(rnd() * 28); let pick = -1;
      holes.forEach((h, i) => { if (h[1] >= sz && (pick < 0 || (sel.value === 'best fit' ? h[1] < holes[pick][1] : false))) pick = i; });
      if (pick < 0) { fail++; continue; } const h = holes[pick]; live.push([h[0], sz, id++]); h[0] += sz; h[1] -= sz; if (!h[1]) holes.splice(pick, 1); }
    const used = live.reduce((a, b) => a + b[1], 0), big = Math.max(0, ...holes.map(h => h[1]));
    const segs = [...live.map(b => [b[0], b[1], 1]), ...holes.map(h => [h[0], h[1], 0])].sort((a, b) => a[0] - b[0]);
    mem.innerHTML = segs.map(s => `<span style="flex:${s[1]};background:${s[2] ? 'var(--teal)' : 'transparent'}" title="${s[2] ? 'used' : 'free'} ${s[1]}"></span>`).join('');
    pre.textContent = `${sel.value}: ${live.length} live blocks, ${used}/${SIZE} words used\nfree ${SIZE - used} in ${holes.length} holes; largest hole ${big}\nfailed requests ${fail}   (same request sequence for both policies)`; };
  $(el, 'button').onclick = run; sel.onchange = run; run(); };

D.pagerank = el => { const r = $(el, 'input'), o = $(el, 'output'), pre = $(el, 'pre'), svg = $(el, 'svg');
  const N = ['A', 'B', 'C', 'D', 'E'], E = [[0, 1], [0, 2], [1, 2], [2, 0], [3, 2], [4, 2], [4, 0], [1, 3]], P = [[60, 50], [170, 30], [160, 130], [270, 90], [50, 160]];
  const run = () => { const d = +r.value; o.value = d.toFixed(2); const out = N.map((_, i) => E.filter(e => e[0] === i).map(e => e[1]));
    let x = N.map(() => 1 / N.length), it = 0, delta = 1;
    while (delta > 1e-10 && it < 1000) { const y = N.map(() => (1 - d) / N.length); x.forEach((v, i) => out[i].length ? out[i].forEach(j => y[j] += d * v / out[i].length) : y.forEach((_, j) => y[j] += d * v / N.length));
      delta = y.reduce((a, v, i) => a + Math.abs(v - x[i]), 0); x = y; it++; }
    svg.innerHTML = '<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0L10,5L0,10z" fill="#56606e"/></marker></defs>' +
      E.map(([a, b]) => { const [x1, y1] = P[a], [x2, y2] = P[b], L = Math.hypot(x2 - x1, y2 - y1), rr = 10 + 40 * x[b]; return `<line x1="${x1}" y1="${y1}" x2="${x2 - (x2 - x1) * rr / L}" y2="${y2 - (y2 - y1) * rr / L}" stroke="#56606e" stroke-width="1.5" marker-end="url(#ar)"/>`; }).join('') +
      N.map((n, i) => `<circle cx="${P[i][0]}" cy="${P[i][1]}" r="${10 + 40 * x[i]}" fill="#1f3a8a" opacity=".85" stroke="#fff" stroke-width="2"/><text x="${P[i][0]}" y="${P[i][1] + 5}" text-anchor="middle" fill="#fff" font-size="14" font-weight="600">${n}</text>`).join('');
    pre.textContent = N.map((n, i) => `${n} ${x[i].toFixed(4)}`).join('   ') + `\nconverged in ${it} power iterations (Σ = ${x.reduce((a, b) => a + b, 0).toFixed(4)})`; };
  r.oninput = run; run(); };

D.utility = el => { const [w, g] = $$(el, 'input'), [ow, og] = $$(el, 'output'), pre = $(el, 'pre');
  const run = () => { const W = +w.value, G = +g.value; ow.value = '$' + W; og.value = '$' + G;
    const eu = 0.5 * Math.log(W + G) + 0.5 * Math.log(W), ce = Math.exp(eu) - W;
    pre.textContent = `Gamble: 50% win $${G}, 50% nothing. Expected money $${(G / 2).toFixed(0)}.\nWith u(x) = ln x and wealth $${W}: certainty equivalent $${ce.toFixed(2)}.\n∴ ${ce < G / 2 ? `a sure $${Math.ceil(ce)} or more beats the gamble for this person; the richer they are, the closer the two values.` : 'indifferent'}`; };
  w.oninput = g.oninput = run; run(); };

D.gpu = el => { const r = $(el, 'input'), o = $(el, 'output'), lanes = $(el, '.lanes'), pre = $(el, 'pre');
  const run = () => { const k = +r.value; o.value = `${k}/32`; lanes.innerHTML = [...Array(32)].map((_, i) => `<span class="${i < k ? 'a' : 'b'}"></span>`).join('');
    const passes = (k > 0) + (k < 32), eff = 32 / (32 * passes);
    pre.textContent = `if (cond) A else B, both paths 100 cycles\n${passes === 1 ? 'no divergence: one pass' : 'divergent warp: path A, then path B, each with the other lanes masked'}\ncycles ${passes * 100}; lane utilisation ${(eff * 100).toFixed(0)}%`; };
  r.oninput = run; run(); };

D.alphabeta = el => { const [dr, br] = $$(el, 'input'), [od, ob] = $$(el, 'output'), pre = $(el, 'pre'); let seed = 1;
  const run = (fresh) => { if (fresh) seed = Math.floor(Math.random() * 1e9); const D = +dr.value, B = +br.value; od.value = D; ob.value = B;
    let s = seed; const leaf = () => (s = (s * 48271) % 2147483647) % 100;
    const gen = d => d === 0 ? leaf() : [...Array(B)].map(() => gen(d - 1));
    const tree = gen(D); let mm = 0, ab = 0;
    const minimax = (t, max) => { mm++; if (typeof t === 'number') return t; const v = t.map(c => minimax(c, !max)); return max ? Math.max(...v) : Math.min(...v); };
    const alpha = (t, a, b, max) => { ab++; if (typeof t === 'number') return t; let v = max ? -Infinity : Infinity;
      for (const c of t) { const x = alpha(c, a, b, !max); if (max) { v = Math.max(v, x); a = Math.max(a, v); } else { v = Math.min(v, x); b = Math.min(b, v); } if (a >= b) break; } return v; };
    const v1 = minimax(tree, true), v2 = alpha(tree, -Infinity, Infinity, true);
    pre.textContent = `minimax value ${v1}, visiting ${mm.toLocaleString()} nodes\nalpha–beta value ${v2}, visiting ${ab.toLocaleString()} nodes (${(100 * ab / mm).toFixed(1)}%)\nbest case ≈ b^⌈d/2⌉ + b^⌊d/2⌋ − 1 = ${(B ** Math.ceil(D / 2) + B ** Math.floor(D / 2) - 1).toLocaleString()} leaves (Knuth & Moore 1975)`; };
  dr.oninput = br.oninput = () => run(false); $(el, 'button').onclick = () => run(true); run(false); };

D.engine = el => { const sel = $(el, 'select'), box = $(el, '.tree'), by = Object.fromEntries(LEDGER.map(r => [r.id, r]));
  LEDGER.slice().reverse().forEach(r => sel.add(new Option(`${r.id} · ${r.date} · ${r.citation.slice(0, 60)}`, r.id)));
  const walk = (id, depth, seen, out) => { const r = by[id]; out.push(`${'   '.repeat(depth)}${depth ? '└─ ' : ''}${r.id} (${r.date}) ${r.citation}${seen.has(id) ? '  [already listed]' : ''}`);
    if (seen.has(id)) return; seen.add(id); r.predecessors.forEach(p => walk(p, depth + 1, seen, out)); };
  const run = () => { const out = [], seen = new Set(); walk(sel.value, 0, seen, out);
    const roots = [...seen].filter(i => !by[i].predecessors.length).map(i => by[i].id);
    box.textContent = out.join('\n') + `\n\n${seen.size} records in the ancestry; sources with no predecessor: ${roots.join(', ')}`; };
  sel.onchange = run; sel.value = LEDGER.find(r => r.citation.includes('Vol. 4, Fascicle 7')).id; run(); };

document.querySelectorAll('.demo').forEach(el => { try { D[el.dataset.demo](el); } catch (e) { console.error(el.dataset.demo, e); } });
'''

os.makedirs(OUT + 'common-laws', exist_ok=True)
open(OUT + 'common-laws/index.html', 'w').write(PAGE)
open(OUT + 'common-laws/demos.js', 'w').write(JS.lstrip())
json.dump(ledger, open(OUT + 'common-laws/ledger.json', 'w'), ensure_ascii=False, indent=1)

H = open(OUT + 'index.html').read()
LINK = '<a href="common-laws/index.html">Common Laws</a>\n'
if 'common-laws/index.html' not in H:
    H = H.replace('<a href="#nandtotetris">NandtoTetris</a>\n', '<a href="#nandtotetris">NandtoTetris</a>\n' + LINK, 1)
    assert 'common-laws/index.html' in H
    open(OUT + 'index.html', 'w').write(H)
print('records', len(ledger), 'subjects', len(S), 'principles', len(PRINCIPLES))

# A topic named in the address (#t-… or ?topic=) is opened and scrolled into view.
J = open(OUT + 'index.js').read()
old_boot = "  trace(fromAddress() || library[0].title, true);"
old_hash = "if (q && norm(q) !== norm($('query').value)) trace(q, true); });"
if old_boot in J:
    J = J.replace(old_boot, "  { const asked = fromAddress(); trace(asked || library[0].title, !asked); }", 1)
    J = J.replace(old_hash, "if (q && norm(q) !== norm($('query').value)) trace(q); });", 1)
    assert 'const asked = fromAddress()' in J and 'trace(q); });' in J
    open(OUT + 'index.js', 'w').write(J)
