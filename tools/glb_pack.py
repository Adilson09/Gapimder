"""Shrink a GLB for the web without a decoder: KHR_mesh_quantization plus 16-bit indices.

    python tools/glb_pack.py in.glb out.glb

For every mesh primitive that has only POSITION and NORMAL (what blender/sim_export.py writes):
  * triangles are cut into chunks of at most 65,535 vertices, so every index fits in 16 bits;
  * positions become normalized int16 in the primitive's mesh box; a child node carries the
    box offset and scale, so world positions are unchanged (error <= box / 65,534 per axis);
  * normals become normalized int8 (about 0.5 degree).
three.js GLTFLoader reads KHR_mesh_quantization natively, so the page needs no extra decoder.
Typically 12 bytes per triangle instead of 24 to 30. Pure numpy; node names, extras and
materials are kept, so code that finds nodes by name still works.
"""
import json, struct, sys
import numpy as np

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def read_glb(path):
    b = open(path, "rb").read()
    magic, ver, total = struct.unpack_from("<III", b, 0)
    assert magic == 0x46546C67, "not a GLB"
    off, js, bin_ = 12, None, b""
    while off < total:
        ln, typ = struct.unpack_from("<II", b, off); off += 8
        chunk = b[off:off + ln]; off += ln
        if typ == 0x4E4F534A:
            js = json.loads(chunk)
        elif typ == 0x004E4942:
            bin_ = chunk
    return js, bin_


def accessor(js, bin_, i):
    a = js["accessors"][i]; bv = js["bufferViews"][a["bufferView"]]
    dt = np.dtype(CT[a["componentType"]]); n = NC[a["type"]]
    start = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
    stride = bv.get("byteStride", 0) or dt.itemsize * n
    raw = np.frombuffer(bin_, np.uint8, count=stride * (a["count"] - 1) + dt.itemsize * n, offset=start)
    rows = np.lib.stride_tricks.as_strided(raw, (a["count"], dt.itemsize * n), (stride, 1))
    return np.ascontiguousarray(rows).view(dt).reshape(a["count"], n)


def fast_chunks(tri, limit=65535):
    """Vectorised version of chunks(): grow windows by doubling, check unique count."""
    out, start, n = [], 0, len(tri)
    while start < n:
        lo, hi = start + 1, min(n, start + limit // 3 + 1)   # limit//3 triangles always fits
        if len(np.unique(tri[start:hi])) <= limit:
            lo = hi
            step = limit // 3
            while hi < n:
                nhi = min(n, hi + step)
                if len(np.unique(tri[start:nhi])) <= limit:
                    hi = lo = nhi; step *= 2
                else:
                    break
            # binary search between lo (fits) and nhi (does not)
            if hi < n:
                a, b = lo, min(n, hi + step)
                while b - a > 1:
                    m = (a + b) // 2
                    if len(np.unique(tri[start:m])) <= limit:
                        a = m
                    else:
                        b = m
                lo = a
        out.append((start, lo)); start = lo
    return out


def pack(src, dst):
    js, bin_ = read_glb(src)
    out = bytearray(); views = []; accs = []

    def add_view(arr, target):
        nonlocal out
        while len(out) % 4:
            out += b"\0"
        views.append({"buffer": 0, "byteOffset": len(out), "byteLength": arr.nbytes, "target": target})
        out += arr.tobytes()
        return len(views) - 1

    def add_acc(arr, ctype, typ, normalized=False, mm=None, count=None):
        v = add_view(arr, 34963 if typ == "SCALAR" else 34962)
        a = {"bufferView": v, "componentType": ctype, "count": count if count is not None else len(arr), "type": typ}
        if normalized:
            a["normalized"] = True
        if mm is not None:
            a["min"], a["max"] = [int(x) for x in mm[0]], [int(x) for x in mm[1]]
        accs.append(a); return len(accs) - 1

    new_meshes, mesh_box = [], {}
    stats = dict(tris=0, prims_in=0, prims_out=0)
    for mi, mesh in enumerate(js["meshes"]):
        P_all = [accessor(js, bin_, p["attributes"]["POSITION"]) for p in mesh["primitives"]]
        allp = np.concatenate(P_all)
        lo, hi = allp.min(0), allp.max(0)
        c = (lo + hi) / 2; s = np.maximum((hi - lo) / 2, 1e-6)
        mesh_box[mi] = (c, s)
        prims = []
        for p, P in zip(mesh["primitives"], P_all):
            stats["prims_in"] += 1
            N = accessor(js, bin_, p["attributes"]["NORMAL"]).astype(np.float32)
            idx = accessor(js, bin_, p["indices"]).reshape(-1, 3).astype(np.int64) if "indices" in p \
                else np.arange(len(P)).reshape(-1, 3)
            stats["tris"] += len(idx)
            for a, b in fast_chunks(idx):
                t = idx[a:b]
                used, inv = np.unique(t, return_inverse=True)
                q = np.round((P[used] - c) / s * 32767).clip(-32767, 32767).astype(np.int16)
                q4 = np.zeros((len(q), 4), np.int16); q4[:, :3] = q
                n = N[used]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
                n4 = np.zeros((len(n), 4), np.int8); n4[:, :3] = np.round(n * 127).clip(-127, 127)
                ia = add_acc(inv.astype(np.uint16).reshape(-1), 5123, "SCALAR")
                pa = add_acc(q4, 5122, "VEC3", True, (q.min(0), q.max(0)), count=len(q))   # raw int16 bounds, per the spec
                views[accs[pa]["bufferView"]]["byteStride"] = 8
                na = add_acc(n4, 5120, "VEC3", True, count=len(n))
                views[accs[na]["bufferView"]]["byteStride"] = 4
                np_ = {"attributes": {"POSITION": pa, "NORMAL": na}, "indices": ia, "mode": 4}
                if "material" in p:
                    np_["material"] = p["material"]
                prims.append(np_); stats["prims_out"] += 1
        m2 = {k: v for k, v in mesh.items() if k != "primitives"}; m2["primitives"] = prims
        new_meshes.append(m2)

    # each mesh-bearing node: keep the node (name, TRS, extras); its mesh moves to a child that dequantizes
    nodes = js["nodes"]; extra_nodes = []
    for i, nd in enumerate(list(nodes)):
        if "mesh" not in nd:
            continue
        c, s = mesh_box[nd["mesh"]]
        child = {"name": nd.get("name", "mesh") + "_q", "mesh": nd.pop("mesh"),
                 "translation": [float(x) for x in c], "scale": [float(x) for x in s]}
        extra_nodes.append(child)
        nd.setdefault("children", []).append(len(nodes) + len(extra_nodes) - 1)
    nodes += extra_nodes

    js["meshes"] = new_meshes; js["accessors"] = accs; js["bufferViews"] = views
    while len(out) % 4:
        out += b"\0"
    js["buffers"] = [{"byteLength": len(out)}]
    for k in ("extensionsUsed", "extensionsRequired"):
        js[k] = sorted(set(js.get(k, [])) | {"KHR_mesh_quantization"})
    jb = json.dumps(js, separators=(",", ":")).encode()
    jb += b" " * (-len(jb) % 4)
    total = 12 + 8 + len(jb) + 8 + len(out)
    with open(dst, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(jb), 0x4E4F534A)); f.write(jb)
        f.write(struct.pack("<II", len(out), 0x004E4942)); f.write(out)
    stats["bytes"] = total
    return stats


if __name__ == "__main__":
    print(pack(sys.argv[1], sys.argv[2]))
