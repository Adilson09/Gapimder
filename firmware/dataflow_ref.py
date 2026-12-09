"""ADAPT static-dataflow reference interpreter and liveness checker (volume 03 §2, Revision B).

Audit A05 / A06: defines the Revision B instruction encoding exactly (machine-checkable) and
gives the compiler a graph-level liveness check, because link credits alone do not prove that a
graph with multicast, cycles or memory dependencies cannot deadlock.

Execution model: every arc is a bounded FIFO with `cap` slots. A node fires when every input arc
holds a token and every output arc has a free slot; a multicast firing reserves a slot on all of
its destinations atomically or not at all (no partial sends).
"""
from __future__ import annotations

from dataclasses import dataclass, field

# ---------------------------------------------------------------- Revision B encoding (48 bits)
OPCODES = {"nop": 0x00, "fma.bf16": 0x01, "fadd": 0x02, "fmul": 0x03, "fmax": 0x04, "fmin": 0x05, "fcvt": 0x06,
           "add": 0x08, "sub": 0x09, "and": 0x0A, "or": 0x0B, "xor": 0x0C, "shl": 0x0D, "shr": 0x0E, "slt": 0x0F,
           "sel": 0x10, "mm.load": 0x18, "mm.step": 0x19, "mm.drain": 0x1A, "isect.box": 0x20, "isect.tri": 0x21,
           "csr.next": 0x28, "merge": 0x29, "hash.ins": 0x2A, "hash.test": 0x2B, "stream.cfg": 0x30, "ld.ext": 0x31,
           "st.ext": 0x32, "gather": 0x33, "scatter": 0x34, "steer": 0x38, "merge.tok": 0x39, "sync": 0x3A, "halt": 0x3F}
SRC = {"N": 0, "E": 1, "S": 2, "W": 3, **{f"r{i}": 4 + i for i in range(8)}, "imm": 12, "spad": 13, "zero": 14, "idx": 15}
DST = {"N": 1, "E": 2, "S": 4, "W": 8, "local": 16}


class IllegalInstruction(Exception):
    pass


def encode(op: str, a: str = "zero", b: str = "zero", c: str = "zero", dst=(), rd: int = 0, imm: int = 0,
           pred: int = 0, rep: int = 1) -> int:
    if op not in OPCODES:
        raise IllegalInstruction(op)
    if not 0 <= rd <= 7:                      # A05: sources reach r0-r7 only, so rd is 3 bits
        raise IllegalInstruction("rd must be r0-r7")
    if not 1 <= rep <= 8 or not 0 <= pred <= 3 or not 0 <= imm <= 0xFFFF:
        raise IllegalInstruction("field out of range")
    mask = sum(DST[d] for d in dst)
    return (OPCODES[op] << 42 | SRC[a] << 38 | SRC[b] << 34 | SRC[c] << 30 | mask << 25
            | rd << 21 | imm << 5 | pred << 3 | (rep - 1))


def decode(word: int) -> dict:
    if word >> 48:
        raise IllegalInstruction("wider than 48 bits")
    if word >> 24 & 1:
        raise IllegalInstruction("bit 24 is reserved and must be 0")
    op = word >> 42 & 0x3F
    names = {v: k for k, v in OPCODES.items()}
    if op not in names:
        raise IllegalInstruction(f"undefined opcode {op:#x}")
    srcs = {v: k for k, v in SRC.items()}
    return dict(op=names[op], a=srcs[word >> 38 & 15], b=srcs[word >> 34 & 15], c=srcs[word >> 30 & 15],
                dst=[k for k, v in DST.items() if word >> 25 & 31 & v], rd=word >> 21 & 7,
                imm=word >> 5 & 0xFFFF, pred=word >> 3 & 3, rep=(word & 7) + 1)


# ---------------------------------------------------------------- graphs
@dataclass
class Arc:
    src: str
    dst: str
    cap: int = 2
    tokens: list = field(default_factory=list)


@dataclass
class Node:
    name: str
    fn: object                     # callable(*inputs) -> value
    ins: list = field(default_factory=list)
    outs: list = field(default_factory=list)


class Deadlock(Exception):
    pass


class Graph:
    def __init__(self) -> None:
        self.nodes: dict[str, Node] = {}
        self.arcs: list[Arc] = []

    def node(self, name: str, fn=None) -> None:
        self.nodes[name] = Node(name, fn or (lambda *x: x[0] if x else None))

    def arc(self, src: str, dst: str, cap: int = 2, init=()) -> Arc:
        a = Arc(src, dst, cap, list(init))
        if len(a.tokens) > cap:
            raise ValueError("initial tokens exceed capacity")
        self.arcs.append(a)
        self.nodes[src].outs.append(a)
        self.nodes[dst].ins.append(a)
        return a

    def ready(self, n: Node) -> bool:
        return all(a.tokens for a in n.ins) and all(len(a.tokens) < a.cap for a in n.outs)

    def run(self, sources: dict[str, list], sinks: list[str], max_steps: int = 100_000) -> tuple[dict, int]:
        """Feed source nodes, fire until every sink has received len(source stream) tokens.
        Returns (sink values, number of parallel steps). Raises Deadlock if nothing can fire."""
        feed = {k: list(v) for k, v in sources.items()}
        want = max(len(v) for v in sources.values())
        got: dict[str, list] = {s: [] for s in sinks}
        steps = 0
        while any(len(got[s]) < want for s in sinks):
            fire = [n for n in self.nodes.values() if
                    (n.name in feed and feed[n.name] and all(len(a.tokens) < a.cap for a in n.outs))
                    or (n.name not in feed and n.ins and self.ready(n))]
            if not fire:
                blocked = sorted(n.name for n in self.nodes.values() if n.ins and not self.ready(n))
                raise Deadlock(f"no node can fire; blocked: {blocked}")
            vals = {}
            for n in fire:                  # read phase (simultaneous firing, one parallel step)
                vals[n.name] = feed[n.name].pop(0) if n.name in feed else n.fn(*[a.tokens.pop(0) for a in n.ins])
            for n in fire:                  # write phase: atomic multicast to every output
                for a in n.outs:
                    a.tokens.append(vals[n.name])
                if n.name in got:
                    got[n.name].append(vals[n.name])
            steps += 1
            if steps > max_steps:
                raise Deadlock("step limit")
        return got, steps


def liveness_violations(g: Graph) -> list[list[str]]:
    """Static check for bounded marked graphs: every cycle in the graph augmented with reverse
    'space' arcs (cap - tokens) must carry at least one token. Returns token-free cycles found."""
    zero = {n: [] for n in g.nodes}
    for a in g.arcs:
        if not a.tokens:
            zero[a.src].append(a.dst)
        if a.cap - len(a.tokens) == 0:
            zero[a.dst].append(a.src)
    bad, colour, stack = [], {n: 0 for n in g.nodes}, []

    def dfs(u):
        colour[u] = 1
        stack.append(u)
        for v in zero[u]:
            if colour[v] == 1:
                bad.append(stack[stack.index(v):] + [v])
            elif colour[v] == 0:
                dfs(v)
        stack.pop()
        colour[u] = 2

    for n in g.nodes:
        if colour[n] == 0:
            dfs(n)
    return bad


def worked_example() -> Graph:
    """z = (ab + cd)(e + f): mul -> fma -> mul critical path (volume 03 §2.3)."""
    g = Graph()
    for s in "abcdef":
        g.node(s)
    g.node("ab", lambda a, b: a * b)
    g.node("fma", lambda c, d, ab: c * d + ab)
    g.node("ef", lambda e, f: e + f)
    g.node("z", lambda s, t: s * t)
    for x, y in [("a", "ab"), ("b", "ab"), ("c", "fma"), ("d", "fma"), ("ab", "fma"), ("e", "ef"), ("f", "ef"),
                 ("fma", "z"), ("ef", "z")]:
        g.arc(x, y)
    return g
