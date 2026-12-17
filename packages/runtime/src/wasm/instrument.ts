/**
 * Rewrites a wasm32-wasip1 module (as produced by our clang build) to measure work deterministically
 * (ADR-004). Adds three exported mutable globals:
 * - `__ei_work` (i64): +1 at every function entry and every loop iteration, + len/16 at every
 *   `memory.copy` / `memory.fill` / `memory.init` (bulk operations are O(n) in a single instruction);
 * - `__ei_budget` (i64): the run traps with `unreachable` as soon as `__ei_work` exceeds it
 *   (set it before start; default: no limit);
 * - `__ei_depth` (i32) and `__ei_depth_limit` (i32): estimated native stack in use, in units. Before every
 *   `call` the callee's cost (its parameters + locals + FRAME_BASE) is added, and subtracted after it returns;
 *   `call_indirect` uses the largest cost among functions of that type. When the sum would exceed the limit,
 *   `__ei_depth_exceeded` (i32) is set to 1 and the run traps. Browser engines run wasm on their own native
 *   stacks, whose size and frame layout differ; a weighted limit set below them makes "stack overflow"
 *   deterministic (set it before start; default: no limit). See run.ts for the calibration.
 *   `__ei_depth_max` (i32) keeps the highest depth reached: recursion whose frames live only in wasm locals
 *   never touches the shadow stack, so this is how its memory becomes visible.
 * - `__ei_min_sp` (i32): lowest value ever written to the stack pointer, for peak stack size; stays
 *   0xFFFFFFFF if the stack pointer is never written (peak 0). Known error: leaf functions with frames of
 *   up to 128 bytes use memory below the stack pointer without moving it, so the peak can be up to
 *   128 bytes low.
 * The stack pointer is found through the module's `__stack_pointer` export (link with
 * `-Wl,--export=__stack_pointer`). Everything else is copied byte for byte: function, global and
 * local indices of the original code do not change.
 *
 * Invalid modules and unsupported features (SIMD, threads, GC) throw InstrumentError instead of producing
 * a module that measures wrongly; the input and the output are both checked with WebAssembly.validate.
 * Written without TypeScript-only runtime syntax so plain Node (type stripping) can run it.
 */

export class InstrumentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InstrumentError";
  }
}

export const WORK_EXPORT = "__ei_work";
export const BUDGET_EXPORT = "__ei_budget";
export const MIN_SP_EXPORT = "__ei_min_sp";
export const DEPTH_EXPORT = "__ei_depth";
export const DEPTH_LIMIT_EXPORT = "__ei_depth_limit";
export const DEPTH_EXCEEDED_EXPORT = "__ei_depth_exceeded";
export const DEPTH_MAX_EXPORT = "__ei_depth_max";
const OUR_EXPORTS = [WORK_EXPORT, BUDGET_EXPORT, MIN_SP_EXPORT, DEPTH_EXPORT, DEPTH_LIMIT_EXPORT, DEPTH_EXCEEDED_EXPORT, DEPTH_MAX_EXPORT];

const SECTION = { custom: 0, type: 1, import: 2, function: 3, global: 6, export: 7, code: 10 } as const;
// Order of known sections in a valid module; a new global section goes right after "memory"/"tag".
const ORDER = [1, 2, 3, 4, 5, 13, 6, 7, 8, 9, 12, 10, 11];

class Reader {
  private readonly bytes: Uint8Array;
  private readonly end: number;
  pos: number;

  constructor(bytes: Uint8Array, pos = 0, end = bytes.length) {
    if (end > bytes.length || pos > end) throw new InstrumentError("unexpected end of module");
    this.bytes = bytes;
    this.pos = pos;
    this.end = end;
  }
  get done() {
    return this.pos >= this.end;
  }
  byte(): number {
    if (this.pos >= this.end) throw new InstrumentError("unexpected end of module");
    return this.bytes[this.pos++]!;
  }
  u32(): number {
    let result = 0;
    for (let shift = 0; shift < 35; shift += 7) {
      const b = this.byte();
      result |= (b & 0x7f) << shift;
      if (!(b & 0x80)) return result >>> 0;
    }
    throw new InstrumentError("LEB128 too long");
  }
  /** Skips a signed or unsigned LEB128 of any width (immediates are copied verbatim). */
  skipLeb(maxBytes: number) {
    for (let i = 0; i < maxBytes; i++) if (!(this.byte() & 0x80)) return;
    throw new InstrumentError("LEB128 too long");
  }
  skip(n: number) {
    if (this.pos + n > this.end) throw new InstrumentError("unexpected end of module");
    this.pos += n;
  }
  name() {
    const length = this.u32();
    const start = this.pos;
    this.skip(length);
    return new TextDecoder().decode(this.bytes.subarray(start, this.pos));
  }
}

/** Growable byte buffer: avoids `push(...bytes)`, which overflows the call stack on large functions. */
class Writer {
  private buf = new Uint8Array(1 << 16);
  length = 0;

  private ensure(extra: number) {
    if (this.length + extra <= this.buf.length) return;
    let size = this.buf.length * 2;
    while (size < this.length + extra) size *= 2;
    const next = new Uint8Array(size);
    next.set(this.buf.subarray(0, this.length));
    this.buf = next;
  }
  bytes(data: ArrayLike<number>) {
    this.ensure(data.length);
    this.buf.set(data, this.length);
    this.length += data.length;
  }
  result(): Uint8Array<ArrayBuffer> {
    return this.buf.slice(0, this.length);
  }
}

/** Value types in type and local declarations are single bytes, except typed references (not supported). */
const valueType = (r: Reader) => {
  const t = r.byte();
  if (t === 0x63 || t === 0x64) throw new InstrumentError("typed function references are not supported");
};

/** Fixed part of a frame's cost in depth units (return address, frame header), on top of params + locals. */
export const FRAME_BASE = 8;

/** Signed LEB128 for i32.const operands. */
const sleb = (value: number): number[] => {
  const out: number[] = [];
  let v = value | 0;
  for (;;) {
    const b = v & 0x7f;
    v >>= 7;
    if ((v === 0 && !(b & 0x40)) || (v === -1 && b & 0x40)) return [...out, b];
    out.push(b | 0x80);
  }
};

const leb = (value: number): number[] => {
  const out: number[] = [];
  let v = value >>> 0;
  do {
    let b = v & 0x7f;
    v >>>= 7;
    if (v) b |= 0x80;
    out.push(b);
  } while (v);
  return out;
};
const name = (s: string) => {
  const bytes = new TextEncoder().encode(s);
  return [...leb(bytes.length), ...bytes];
};
const section = (id: number, body: ArrayLike<number> & { length: number }): Uint8Array<ArrayBuffer> => {
  const w = new Writer();
  w.bytes([id, ...leb(body.length)]);
  w.bytes(body);
  return w.result();
};

type Section = { id: number; start: number; end: number; headerStart: number };

const readSections = (wasm: Uint8Array): Section[] => {
  const magic = [0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00];
  if (wasm.length < 8 || magic.some((b, i) => wasm[i] !== b)) throw new InstrumentError("not a WebAssembly 1.0 module");
  const r = new Reader(wasm, 8);
  const sections: Section[] = [];
  while (!r.done) {
    const headerStart = r.pos;
    const id = r.byte();
    const size = r.u32();
    const start = r.pos;
    r.skip(size);
    sections.push({ id, start, end: r.pos, headerStart });
  }
  return sections;
};

const skipBlockType = (r: Reader) => {
  r.skipLeb(5); // s33: empty (0x40), a value type, or a type index
};

const skipLimits = (r: Reader) => {
  const flags = r.byte();
  r.u32();
  if (flags & 1) r.u32();
};

export type InstrumentOptions = {
  /** Work units added per `memory.copy` / `memory.fill` byte count: len >> shift. Default 4 (len/16). */
  bulkShift?: number;
};

export const instrument = (wasm: Uint8Array, options: InstrumentOptions = {}): Uint8Array<ArrayBuffer> => {
  const bulkShift = options.bulkShift ?? 4;
  if (!Number.isInteger(bulkShift) || bulkShift < 0 || bulkShift > 32) throw new InstrumentError("bulkShift must be an integer 0..32");
  if (!WebAssembly.validate(wasm as Uint8Array<ArrayBuffer>)) throw new InstrumentError("not a valid WebAssembly module");
  const sections = readSections(wasm);
  const find = (id: number) => sections.find((s) => s.id === id);

  // Function types: parameter counts (locals of a function start after its parameters).
  const typeParams: number[] = [];
  const typeSection = find(SECTION.type);
  if (typeSection) {
    const r = new Reader(wasm, typeSection.start, typeSection.end);
    for (let n = r.u32(); n > 0; n--) {
      const form = r.byte();
      if (form !== 0x60) throw new InstrumentError(`unsupported type form 0x${form.toString(16)} (GC types)`);
      const params = r.u32();
      for (let i = 0; i < params; i++) valueType(r);
      typeParams.push(params);
      for (let results = r.u32(); results > 0; results--) valueType(r);
    }
  }

  // Imports: imported functions and globals come before defined ones in the index spaces.
  let importedFunctions = 0;
  let importedGlobals = 0;
  const importSection = find(SECTION.import);
  if (importSection) {
    const r = new Reader(wasm, importSection.start, importSection.end);
    for (let n = r.u32(); n > 0; n--) {
      r.name();
      r.name();
      const kind = r.byte();
      if (kind === 0x00) {
        r.u32();
        importedFunctions++;
      } else if (kind === 0x01) {
        r.byte();
        skipLimits(r);
      } else if (kind === 0x02) {
        skipLimits(r);
      } else if (kind === 0x03) {
        r.byte();
        r.byte();
        importedGlobals++;
      } else if (kind === 0x04) {
        r.byte();
        r.u32();
      } else throw new InstrumentError(`unknown import kind ${kind}`);
    }
  }

  const functionTypes: number[] = [];
  const functionSection = find(SECTION.function);
  if (functionSection) {
    const r = new Reader(wasm, functionSection.start, functionSection.end);
    for (let n = r.u32(); n > 0; n--) functionTypes.push(r.u32());
  }

  // Globals: count defined ones; new globals are appended so existing indices stay valid.
  const globalSection = find(SECTION.global);
  let definedGlobals = 0;
  let globalEntries: Uint8Array = new Uint8Array();
  if (globalSection) {
    const r = new Reader(wasm, globalSection.start, globalSection.end);
    definedGlobals = r.u32();
    globalEntries = wasm.subarray(r.pos, globalSection.end);
  }
  const WORK = importedGlobals + definedGlobals;
  const BUDGET = WORK + 1;
  const MIN_SP = WORK + 2;
  const DEPTH = WORK + 3;
  const DEPTH_LIMIT = WORK + 4;
  const DEPTH_EXCEEDED = WORK + 5;
  const DEPTH_MAX = WORK + 6;

  // Exports: locate the stack pointer and reject a module that already has our names.
  const exportSection = find(SECTION.export);
  let exportCount = 0;
  let exportEntries: Uint8Array = new Uint8Array();
  let stackPointer: number | undefined;
  if (exportSection) {
    const r = new Reader(wasm, exportSection.start, exportSection.end);
    exportCount = r.u32();
    const entriesStart = r.pos;
    for (let i = 0; i < exportCount; i++) {
      const exportName = r.name();
      const kind = r.byte();
      const index = r.u32();
      if (exportName === "__stack_pointer" && kind === 0x03) stackPointer = index;
      if (OUR_EXPORTS.includes(exportName)) throw new InstrumentError("module is already instrumented");
    }
    exportEntries = wasm.subarray(entriesStart, exportSection.end);
  }
  if (stackPointer === undefined) throw new InstrumentError("module does not export __stack_pointer");
  const SP = stackPointer;

  const globalsBody = new Writer();
  globalsBody.bytes(leb(definedGlobals + 7));
  globalsBody.bytes(globalEntries);
  globalsBody.bytes([
    0x7e, 0x01, 0x42, 0x00, 0x0b, // __ei_work: mut i64 = 0
    0x7e, 0x01, 0x42, 0x7f, 0x0b, // __ei_budget: mut i64 = -1 (unsigned max: no limit)
    0x7f, 0x01, 0x41, 0x7f, 0x0b, // __ei_min_sp: mut i32 = -1 (unsigned max)
    0x7f, 0x01, 0x41, 0x00, 0x0b, // __ei_depth: mut i32 = 0
    0x7f, 0x01, 0x41, 0x7f, 0x0b, // __ei_depth_limit: mut i32 = -1 (unsigned max: no limit)
    0x7f, 0x01, 0x41, 0x00, 0x0b, // __ei_depth_exceeded: mut i32 = 0
    0x7f, 0x01, 0x41, 0x00, 0x0b, // __ei_depth_max: mut i32 = 0
  ]);
  const newGlobals = section(SECTION.global, globalsBody.result());
  const exportsBody = new Writer();
  exportsBody.bytes(leb(exportCount + 7));
  exportsBody.bytes(exportEntries);
  exportsBody.bytes([
    ...name(WORK_EXPORT), 0x03, ...leb(WORK),
    ...name(BUDGET_EXPORT), 0x03, ...leb(BUDGET),
    ...name(MIN_SP_EXPORT), 0x03, ...leb(MIN_SP),
    ...name(DEPTH_EXPORT), 0x03, ...leb(DEPTH),
    ...name(DEPTH_LIMIT_EXPORT), 0x03, ...leb(DEPTH_LIMIT),
    ...name(DEPTH_EXCEEDED_EXPORT), 0x03, ...leb(DEPTH_EXCEEDED),
    ...name(DEPTH_MAX_EXPORT), 0x03, ...leb(DEPTH_MAX),
  ]);
  const newExports = section(SECTION.export, exportsBody.result());

  // work += 1; if (work > budget) unreachable
  const tick = [
    0x23, ...leb(WORK), 0x42, 0x01, 0x7c, 0x24, ...leb(WORK),
    0x23, ...leb(WORK), 0x23, ...leb(BUDGET), 0x56, 0x04, 0x40, 0x00, 0x0b,
  ];
  // after `global.set SP`: if (sp < min_sp) min_sp = sp   (unsigned)
  const trackSp = [0x23, ...leb(SP), 0x23, ...leb(MIN_SP), 0x49, 0x04, 0x40, 0x23, ...leb(SP), 0x24, ...leb(MIN_SP), 0x0b];
  // Frame cost of every function: params + locals + FRAME_BASE (imports: FRAME_BASE). One extra pass over bodies.
  const costs: number[] = Array(importedFunctions).fill(FRAME_BASE);
  const indirectCost = new Map<number, number>();
  const codeForCosts = find(SECTION.code);
  if (codeForCosts) {
    const r = new Reader(wasm, codeForCosts.start, codeForCosts.end);
    const bodies = r.u32();
    for (let f = 0; f < bodies && f < functionTypes.length; f++) {
      const size = r.u32();
      const end = r.pos + size;
      if (end > codeForCosts.end) throw new InstrumentError("function body runs past the code section");
      const body = new Reader(wasm, r.pos, end);
      let locals = 0;
      for (let d = body.u32(); d > 0; d--) {
        locals += body.u32();
        valueType(body);
      }
      const type = functionTypes[f]!;
      const cost = (typeParams[type] ?? 0) + locals + FRAME_BASE;
      costs.push(cost);
      indirectCost.set(type, Math.max(indirectCost.get(type) ?? FRAME_BASE, cost));
      r.pos = end;
    }
  }
  // before a call (arguments stay on the stack):
  // depth += cost; if (depth > limit) { exceeded = 1; unreachable } if (depth > max) max = depth
  const enter = (cost: number) => [
    0x23, ...leb(DEPTH), 0x41, ...sleb(cost), 0x6a, 0x24, ...leb(DEPTH),
    0x23, ...leb(DEPTH), 0x23, ...leb(DEPTH_LIMIT), 0x4b, 0x04, 0x40, 0x41, 0x01, 0x24, ...leb(DEPTH_EXCEEDED), 0x00, 0x0b,
    0x23, ...leb(DEPTH), 0x23, ...leb(DEPTH_MAX), 0x4b, 0x04, 0x40, 0x23, ...leb(DEPTH), 0x24, ...leb(DEPTH_MAX), 0x0b,
  ];
  // after the call returns (results stay on the stack): depth -= cost
  const leave = (cost: number) => [0x23, ...leb(DEPTH), 0x41, ...sleb(cost), 0x6b, 0x24, ...leb(DEPTH)];
  const callCost = (func: number) => costs[func] ?? FRAME_BASE;
  const typeCost = (type: number) => indirectCost.get(type) ?? FRAME_BASE;
  // before memory.copy/fill/init, with len on top of the stack: work += len >> shift (len stays on the stack)
  const bulk = (tmp: number) => [
    0x22, ...leb(tmp),
    0x23, ...leb(WORK), 0x20, ...leb(tmp), 0xad, 0x42, ...leb(bulkShift), 0x88, 0x7c, 0x24, ...leb(WORK),
    0x23, ...leb(WORK), 0x23, ...leb(BUDGET), 0x56, 0x04, 0x40, 0x00, 0x0b,
  ];

  const codeSection = find(SECTION.code);
  const newCode = new Writer();
  if (codeSection) {
    const r = new Reader(wasm, codeSection.start, codeSection.end);
    const bodies = r.u32();
    if (bodies !== functionTypes.length) throw new InstrumentError("function and code section sizes differ");
    newCode.bytes(leb(bodies));
    for (let f = 0; f < bodies; f++) {
      const size = r.u32();
      const bodyEnd = r.pos + size;
      if (bodyEnd > codeSection.end) throw new InstrumentError("function body runs past the code section");
      const body = new Reader(wasm, r.pos, bodyEnd);
      const declarations = body.u32();
      const declarationsStart = body.pos;
      let locals = 0;
      for (let i = 0; i < declarations; i++) {
        locals += body.u32();
        valueType(body);
      }
      const params = typeParams[functionTypes[f]!];
      if (params === undefined) throw new InstrumentError(`function ${importedFunctions + f} has an unknown type`);
      const tmp = params + locals; // one extra i32 local, declared last
      const out = new Writer();
      out.bytes(leb(declarations + 1));
      out.bytes(wasm.subarray(declarationsStart, body.pos));
      out.bytes([...leb(1), 0x7f, ...tick]);
      rewriteExpression(wasm, body, out, { tick, trackSp, bulk: bulk(tmp), enter, leave, callCost, typeCost, sp: SP });
      if (body.pos !== bodyEnd) throw new InstrumentError("function body has trailing bytes");
      newCode.bytes(leb(out.length));
      newCode.bytes(out.result());
      r.pos = bodyEnd;
    }
  }

  // Reassemble: replace global, export and code sections; insert a global section if there was none.
  const result = new Writer();
  result.bytes(wasm.subarray(0, 8));
  let globalsWritten = false;
  const rank = (id: number) => ORDER.indexOf(id);
  for (const s of sections) {
    if (!globalsWritten && s.id !== SECTION.custom && rank(s.id) > rank(SECTION.global)) {
      result.bytes(newGlobals);
      globalsWritten = true;
    }
    if (s.id === SECTION.global) {
      result.bytes(newGlobals);
      globalsWritten = true;
    } else if (s.id === SECTION.export) result.bytes(newExports);
    else if (s.id === SECTION.code) result.bytes(section(SECTION.code, newCode.result()));
    else result.bytes(wasm.subarray(s.headerStart, s.end));
  }
  if (!globalsWritten) result.bytes(newGlobals);

  const instrumented = result.result();
  if (!WebAssembly.validate(instrumented)) throw new InstrumentError("internal error: instrumented module is invalid");
  return instrumented;
};

type Snippets = {
  tick: number[];
  trackSp: number[];
  bulk: number[];
  enter: (cost: number) => number[];
  leave: (cost: number) => number[];
  callCost: (func: number) => number;
  typeCost: (type: number) => number;
  sp: number;
};

/** Copies one function body expression, inserting snippets at loop headers, SP writes and bulk ops. */
const rewriteExpression = (wasm: Uint8Array, r: Reader, out: Writer, s: Snippets) => {
  let depth = 1;
  while (depth > 0) {
    const start = r.pos;
    const op = r.byte();
    let before: number[] | null = null;
    let after: number[] | null = null;
    switch (op) {
      case 0x02: // block
      case 0x04: // if
      case 0x06: // try (legacy exceptions)
        skipBlockType(r);
        depth++;
        break;
      case 0x03: // loop: count every iteration
        skipBlockType(r);
        depth++;
        after = s.tick;
        break;
      case 0x1f: {
        // try_table blocktype vec(catch)
        skipBlockType(r);
        for (let n = r.u32(); n > 0; n--) {
          const kind = r.byte();
          if (kind === 0x00 || kind === 0x01) r.u32(); // catch / catch_ref: tag
          r.u32(); // label
        }
        depth++;
        break;
      }
      case 0x0b: // end
        depth--;
        break;
      case 0x18: // delegate (ends a try)
        r.u32();
        depth--;
        break;
      case 0x00: case 0x01: case 0x05: case 0x0f: case 0x19: case 0x0a: case 0x1a: case 0x1b: case 0xd1:
        break; // unreachable nop else return catch_all throw_ref drop select ref.is_null
      case 0x10: {
        // call
        const cost = s.callCost(r.u32());
        before = s.enter(cost);
        after = s.leave(cost);
        break;
      }
      case 0x11: {
        // call_indirect: type, table
        const cost = s.typeCost(r.u32());
        r.u32();
        before = s.enter(cost);
        after = s.leave(cost);
        break;
      }
      case 0x07: case 0x08: case 0x09: // catch tag, throw tag, rethrow label
      case 0x0c: case 0x0d: // br, br_if
      case 0x12: // return_call (tail call: replaces the frame, depth unchanged)
      case 0x20: case 0x21: case 0x22: case 0x23: // local.get/set/tee, global.get
      case 0x25: case 0x26: // table.get, table.set
      case 0xd2: // ref.func
        r.u32();
        break;
      case 0x24: // global.set
        if (r.u32() === s.sp) after = s.trackSp;
        break;
      case 0x0e: // br_table vec(label) label
        for (let n = r.u32() + 1; n > 0; n--) r.u32();
        break;
      case 0x13: // return_call_indirect: type, table
        r.u32();
        r.u32();
        break;
      case 0x1c: // select with types
        for (let n = r.u32(); n > 0; n--) r.byte();
        break;
      case 0x3f: case 0x40: // memory.size, memory.grow: memory index
        r.u32();
        break;
      case 0x41: r.skipLeb(5); break; // i32.const
      case 0x42: r.skipLeb(10); break; // i64.const
      case 0x43: r.skip(4); break; // f32.const
      case 0x44: r.skip(8); break; // f64.const
      case 0xd0: r.byte(); break; // ref.null reftype
      case 0xfc: {
        const sub = r.u32();
        if (sub <= 7) break; // saturating truncations
        if (sub === 8) { r.u32(); r.u32(); before = s.bulk; } // memory.init data, mem
        else if (sub === 9) r.u32(); // data.drop
        else if (sub === 10) { r.u32(); r.u32(); before = s.bulk; } // memory.copy
        else if (sub === 11) { r.u32(); before = s.bulk; } // memory.fill
        else if (sub === 12 || sub === 14) { r.u32(); r.u32(); } // table.init, table.copy
        else if (sub === 13 || (sub >= 15 && sub <= 17)) r.u32(); // elem.drop, table.grow/size/fill
        else throw new InstrumentError(`unsupported instruction 0xfc ${sub}`);
        break;
      }
      case 0xfd:
        throw new InstrumentError("SIMD instructions are not supported");
      case 0xfe:
        throw new InstrumentError("atomic (threads) instructions are not supported");
      case 0xfb:
        throw new InstrumentError("GC instructions are not supported");
      default:
        if (op >= 0x28 && op <= 0x3e) {
          // loads and stores: memarg (align, [memory index if bit 6], offset)
          const align = r.u32();
          if (align & 0x40) r.u32();
          r.skipLeb(10);
        } else if (op >= 0x45 && op <= 0xc4) {
          // numeric instructions without immediates
        } else throw new InstrumentError(`unknown opcode 0x${op.toString(16)}`);
    }
    if (before) out.bytes(before);
    out.bytes(wasm.subarray(start, r.pos));
    if (after) out.bytes(after);
  }
};
