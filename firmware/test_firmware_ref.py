"""Run: python3 firmware/test_firmware_ref.py (or pytest firmware)."""
import struct
import atb_protocol as P
import dataflow_ref as D


def test_frame_roundtrip_and_crc():
    f = P.encode(P.Cmd.PING, b"hi", seq=7)
    d = P.decode(f)
    assert (d.seq, d.cmd, d.payload) == (7, P.Cmd.PING, b"hi")
    assert P.crc16(b"123456789") == 0x29B1          # CRC-16/CCITT-FALSE check value
    bad = bytearray(f); bad[-1] ^= 1
    for b in (bytes(bad), f[:-1], b"\x00" + f[1:]):
        try:
            P.decode(b)
        except P.ProtocolError:
            continue
        raise AssertionError("corrupt frame accepted")


def test_stream_resync():
    p = P.StreamParser()
    a, b = P.encode(P.Cmd.PING, b"1", 1), P.encode(P.Cmd.PING, b"2", 2)
    junk = b"\x00\xA5\xFF\x13"
    frames = p.feed(junk + a[:5]) + p.feed(a[5:] + b"\x99" + b)
    assert [f.payload for f in frames] == [b"1", b"2"] and p.dropped > 0


def _cmd(board, cmd, payload=b""):
    return board.handle(P.decode(P.encode(cmd, payload)))


def test_power_sequencing_bounds_and_fault():
    b = P.Board()
    assert _cmd(b, P.Cmd.PWR_SET, bytes([2]) + struct.pack("<H", 3300))[0] == P.Status.BAD_STATE   # core before IO
    assert _cmd(b, P.Cmd.PWR_SET, bytes([0]) + struct.pack("<H", 5000))[0] == P.Status.OUT_OF_RANGE
    for rail in range(3):
        assert _cmd(b, P.Cmd.PWR_SET, bytes([rail]) + struct.pack("<H", 3300))[0] == P.Status.OK
    assert b.state == "READY"
    assert _cmd(b, P.Cmd.MEM_WRITE, struct.pack("<IH", 0xFFFF, 4) + b"abcd")[0] == P.Status.OUT_OF_RANGE
    assert _cmd(b, P.Cmd.MEM_WRITE, struct.pack("<IH", 0x100, 4) + b"abcd")[0] == P.Status.OK
    assert _cmd(b, P.Cmd.MEM_READ, struct.pack("<IH", 0x100, 4)) == (P.Status.OK, b"abcd")
    assert _cmd(b, P.Cmd.RUN)[0] == P.Status.BAD_STATE                   # no clock yet
    _cmd(b, P.Cmd.CLK_SET, struct.pack("<I", 50_000_000))
    assert _cmd(b, P.Cmd.RUN)[0] == P.Status.OK and b.state == "RUNNING"
    b.tick(2500)                                                          # host silent > 2 s
    assert b.state == "READY"
    b.tick(1, {"VDD_K": 400})                                             # over-current
    assert b.state == "FAULT" and not any(b.rails.values())
    assert _cmd(b, P.Cmd.MEM_READ, struct.pack("<IH", 0, 1))[0] == P.Status.FAULT
    assert _cmd(b, P.Cmd.RESET)[0] == P.Status.OK and b.state == "OFF"
    assert _cmd(b, 0x42)[0] == P.Status.UNKNOWN_COMMAND


def test_isa_encoding_rev_b():
    w = D.encode("fma.bf16", "N", "r3", "r7", dst=("S", "local"), rd=5, imm=0x1234, pred=1, rep=4)
    d = D.decode(w)
    assert d == dict(op="fma.bf16", a="N", b="r3", c="r7", dst=["S", "local"], rd=5, imm=0x1234, pred=1, rep=4)
    for bad in (lambda: D.encode("fadd", rd=8), lambda: D.decode(w | 1 << 24), lambda: D.decode(0x07 << 42)):
        try:
            bad()
        except D.IllegalInstruction:
            continue
        raise AssertionError("illegal encoding accepted")


def test_worked_example_and_critical_path():
    g = D.worked_example()
    assert not D.liveness_violations(g)
    got, steps = g.run({s: [v] for s, v in zip("abcdef", [2, 3, 4, 5, 6, 7])}, ["z"])
    assert got["z"] == [(2 * 3 + 4 * 5) * (6 + 7)]
    assert steps == 4                     # source step + mul -> fma -> mul


def test_cycle_without_token_deadlocks_and_is_flagged():
    g = D.Graph()
    for n in ("src", "acc", "loop"):
        g.node(n, (lambda a, b: a + b) if n == "acc" else None)
    g.arc("src", "acc"); g.arc("acc", "loop"); g.arc("loop", "acc")       # feedback arc, no initial token
    assert D.liveness_violations(g)
    try:
        g.run({"src": [1, 2]}, ["loop"])
    except D.Deadlock:
        pass
    else:
        raise AssertionError("expected deadlock")
    g2 = D.Graph()
    for n in ("src", "acc", "loop"):
        g2.node(n, (lambda a, b: a + b) if n == "acc" else None)
    g2.arc("src", "acc"); g2.arc("acc", "loop"); g2.arc("loop", "acc", init=[0])   # one token: running sum
    assert not D.liveness_violations(g2)
    got, _ = g2.run({"src": [1, 2, 3]}, ["loop"])
    assert got["loop"] == [1, 3, 6]


def test_multicast_is_atomic():
    g = D.Graph()
    for n in ("s", "m", "x", "y"):
        g.node(n)
    g.arc("s", "m"); g.arc("m", "x", cap=1); g.arc("m", "y", cap=1, init=[9])   # y's arc already full
    n = g.nodes["m"]
    g.arcs[0].tokens.append(1)
    assert not g.ready(n)                 # would not send to x alone
    assert g.arcs[1].tokens == []


if __name__ == "__main__":
    for k, v in list(globals().items()):
        if k.startswith("test_"):
            v()
    print("firmware reference checks passed")
