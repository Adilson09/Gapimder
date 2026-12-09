"""Reference implementation of the ATB-1 host <-> board protocol (volume 08 §2.2, Revision B).

This is the executable specification the RP2350 firmware and the host library are tested against
(audit A11): versioned framing, CRC, bounds checks, stream resynchronisation, power sequencing,
timeouts and fault recovery. It is plain Python with no hardware dependency.

Frame (little-endian):  SOF 0xA5 | ver u8 | seq u8 | cmd u8 | len u16 | payload[len] | crc16 u16
CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) over ver..payload.
"""
from __future__ import annotations

import struct
from dataclasses import dataclass, field
from enum import IntEnum

SOF, VERSION, MAX_PAYLOAD = 0xA5, 1, 1024
HEADER = struct.Struct("<BBBBH")


class Cmd(IntEnum):
    PING = 0x01
    PWR_SET = 0x10
    PWR_OFF = 0x11
    CLK_SET = 0x12
    JTAG_SHIFT = 0x20
    MEM_WRITE = 0x30
    MEM_READ = 0x31
    EMU_CFG = 0x40
    RUN = 0x50
    TELEMETRY_STREAM = 0x60
    RESET = 0x7F


class Status(IntEnum):
    OK = 0
    BAD_STATE = 1
    BAD_ARGUMENT = 2
    OUT_OF_RANGE = 3
    FAULT = 4
    TIMEOUT = 5
    UNKNOWN_COMMAND = 6


class ProtocolError(Exception):
    pass


def crc16(data: bytes) -> int:
    crc = 0xFFFF
    for b in data:
        crc ^= b << 8
        for _ in range(8):
            crc = ((crc << 1) ^ 0x1021) & 0xFFFF if crc & 0x8000 else (crc << 1) & 0xFFFF
    return crc


def encode(cmd: int, payload: bytes = b"", seq: int = 0) -> bytes:
    if len(payload) > MAX_PAYLOAD:
        raise ProtocolError("payload too long")
    body = HEADER.pack(SOF, VERSION, seq & 0xFF, cmd, len(payload))[1:] + payload
    return bytes([SOF]) + body + struct.pack("<H", crc16(body))


@dataclass
class Frame:
    seq: int
    cmd: int
    payload: bytes


def decode(buf: bytes) -> Frame:
    if len(buf) < 8 or buf[0] != SOF:
        raise ProtocolError("bad start of frame")
    _, ver, seq, cmd, n = HEADER.unpack_from(buf)
    if ver != VERSION:
        raise ProtocolError(f"unsupported version {ver}")
    if n > MAX_PAYLOAD or len(buf) != 8 + n:
        raise ProtocolError("bad length")
    body = buf[1:6 + n]
    if struct.unpack_from("<H", buf, 6 + n)[0] != crc16(body):
        raise ProtocolError("crc mismatch")
    return Frame(seq, cmd, bytes(buf[6:6 + n]))


class StreamParser:
    """Accepts arbitrary byte chunks; yields valid frames, skipping garbage and corrupt frames."""

    def __init__(self) -> None:
        self.buf = bytearray()
        self.dropped = 0

    def feed(self, data: bytes) -> list[Frame]:
        self.buf += data
        out = []
        while True:
            i = self.buf.find(SOF)
            if i < 0:
                self.dropped += len(self.buf)
                self.buf.clear()
                return out
            if i:
                self.dropped += i
                del self.buf[:i]
            if len(self.buf) < 6:
                return out
            n = self.buf[4] | self.buf[5] << 8
            if self.buf[1] != VERSION or n > MAX_PAYLOAD:
                self.dropped += 1
                del self.buf[:1]
                continue
            if len(self.buf) < 8 + n:
                return out
            chunk = bytes(self.buf[:8 + n])
            try:
                out.append(decode(chunk))
                del self.buf[:8 + n]
            except ProtocolError:
                self.dropped += 1
                del self.buf[:1]


# ---------------------------------------------------------------- board model (firmware state machine)
RAILS = ("VDDIO", "VDD_U", "VDD_K")          # Revision B: one core rail per die
SEQUENCE = {"VDDIO": 0, "VDD_U": 1, "VDD_K": 2}
RAIL_MV = {"VDDIO": (3135, 3465), "VDD_U": (3135, 3465), "VDD_K": (2700, 3600)}
TRIP_MA = {"VDDIO": 300, "VDD_U": 300, "VDD_K": 300}
DUT_SRAM = (0x0000_0000, 0x0001_0000)       # window reachable by MEM_WRITE / MEM_READ
HOST_TIMEOUT_MS = 2000


@dataclass
class Board:
    state: str = "OFF"
    rails: dict = field(default_factory=lambda: {r: 0 for r in RAILS})
    clk_hz: int = 0
    mem: dict = field(default_factory=dict)
    last_host_ms: int = 0
    now_ms: int = 0

    def tick(self, ms: int, currents_ma: dict | None = None) -> None:
        """Advance time; trip on over-current; abort a run whose host went silent."""
        self.now_ms += ms
        for r, i in (currents_ma or {}).items():
            if i > TRIP_MA[r] and self.state != "OFF":
                self._fault()
        if self.state == "RUNNING" and self.now_ms - self.last_host_ms > HOST_TIMEOUT_MS:
            self.state = "READY"

    def _fault(self) -> None:
        for r in reversed(RAILS):          # rails off in reverse order
            self.rails[r] = 0
        self.state = "FAULT"

    def handle(self, frame: Frame) -> tuple[Status, bytes]:
        self.last_host_ms = self.now_ms
        c, p = frame.cmd, frame.payload
        if self.state == "FAULT" and c not in (Cmd.RESET, Cmd.PING):
            return Status.FAULT, b""
        if c == Cmd.PING:
            return Status.OK, bytes([VERSION])
        if c == Cmd.RESET:
            self.__init__(now_ms=self.now_ms, last_host_ms=self.now_ms)
            return Status.OK, b""
        if c == Cmd.PWR_SET:
            if len(p) != 3:
                return Status.BAD_ARGUMENT, b""
            rail_i, mv = p[0], p[1] | p[2] << 8
            if rail_i >= len(RAILS):
                return Status.BAD_ARGUMENT, b""
            rail = RAILS[rail_i]
            lo, hi = RAIL_MV[rail]
            if not lo <= mv <= hi:
                return Status.OUT_OF_RANGE, b""
            if any(self.rails[r] == 0 for r in RAILS if SEQUENCE[r] < SEQUENCE[rail]):
                return Status.BAD_STATE, b""            # sequencing: VDDIO -> VDD_U -> VDD_K
            self.rails[rail] = mv
            if all(self.rails.values()):
                self.state = "READY"
            elif self.state == "OFF":
                self.state = "POWERING"
            return Status.OK, struct.pack("<H", mv)
        if c == Cmd.PWR_OFF:
            for r in reversed(RAILS):
                self.rails[r] = 0
            self.state = "OFF"
            return Status.OK, b""
        if c == Cmd.CLK_SET:
            if len(p) != 4:
                return Status.BAD_ARGUMENT, b""
            hz = struct.unpack("<I", p)[0]
            if not 1_000_000 <= hz <= 100_000_000:
                return Status.OUT_OF_RANGE, b""
            self.clk_hz = hz
            return Status.OK, p
        if c in (Cmd.MEM_WRITE, Cmd.MEM_READ):
            if self.state not in ("READY",):
                return Status.BAD_STATE, b""
            if len(p) < 6:
                return Status.BAD_ARGUMENT, b""
            addr, n = struct.unpack_from("<IH", p)
            data = p[6:]
            if c == Cmd.MEM_WRITE and len(data) != n:
                return Status.BAD_ARGUMENT, b""
            if addr < DUT_SRAM[0] or addr + n > DUT_SRAM[1] or n == 0 or n > MAX_PAYLOAD - 8:
                return Status.OUT_OF_RANGE, b""
            if c == Cmd.MEM_WRITE:
                for k, b in enumerate(data):
                    self.mem[addr + k] = b
                return Status.OK, b""
            return Status.OK, bytes(self.mem.get(addr + k, 0) for k in range(n))
        if c == Cmd.RUN:
            if self.state != "READY" or self.clk_hz == 0:
                return Status.BAD_STATE, b""
            self.state = "RUNNING"
            return Status.OK, b""
        if c == Cmd.TELEMETRY_STREAM:
            return Status.OK, b""
        return Status.UNKNOWN_COMMAND, b""
