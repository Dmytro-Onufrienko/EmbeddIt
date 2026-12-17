/**
 * Hidden support code linked into every wasm program (ADR-004), under the reserved folder `__embeddit/`.
 * It talks to the host through imports of module "embeddit" and exports for the host to call.
 * Valid as C89 and as C++; the compiler step builds it once with fixed flags (not the user's).
 *
 * Imports (provided by the run worker):
 * - ub(kind, file, line, column): undefined behavior; `kind` indexes UNDEFINED_BEHAVIOR_KINDS, `file` is a
 *   NUL-terminated string in wasm memory (0 when unknown: heap errors carry no location). The program traps right after.
 * - memory_limit(): an allocation would exceed the heap limit, or the real allocator ran out of memory.
 *   The program traps right after, so a task gets a deterministic MLE instead of a NULL.
 * - heap_limit(): the heap limit in bytes, asked once at the first allocation (0xFFFFFFFF: no limit).
 *   Coming from the host, it cannot be changed by the program (see __embeddit_keep_imports). It is a wasm32 size_t: the host clamps
 *   larger limits to 0xFFFFFFFF.
 * - region(phase): 0 at embeddit_measure_begin(), 1 at embeddit_measure_end(). The measured region runs from the
 *   first begin to the last end: user code can call these too, and an early end must not shorten the
 *   measurement (later begins are ignored, every end updates the result). The host applies the same rule to
 *   work and stack, and uses regions only for function tasks.
 *
 * Exports:
 * - __embeddit_heap_peak(): peak live heap bytes of the whole run (includes libc startup allocations, e.g. argv).
 * - __embeddit_region_heap_peak(): peak live heap bytes from the first begin to the last end, above the level at
 *   the first begin.
 * - __embeddit_check_heap(): verifies the canaries of all live blocks; reports heap-buffer-overflow and traps on
 *   damage. It is instrumented code: the host snapshots work and lifts the budget before calling it.
 *
 * Heap accounting counts the bytes the program asked for, not allocator overhead; realloc counts as if the
 * block grew in place. libc's own startup allocations (argv, stdio buffers) count against the limit too.
 * Only requests within a few dozen bytes of SIZE_MAX return NULL with errno = ENOMEM; any other request that
 * exceeds the limit or the memory actually available is MLE.
 *
 * Limits of the wasm target: clang has no `-fsanitize=function` for wasm (a call through a wrong function
 * type still traps in `call_indirect`, reported as a crash). Alignment is not checked when the address of a
 * named array (local or global) is cast and dereferenced in the same expression; it is checked once the
 * pointer is stored in a variable or passed to a function, and for heap pointers and struct member access.
 */
import { UNDEFINED_BEHAVIOR_KINDS, type SourceFile } from "../types.ts";

export const SUPPORT_DIR = "__embeddit";

const ubDefines = UNDEFINED_BEHAVIOR_KINDS.map((kind, i) => `#define UB_${kind.toUpperCase().replaceAll("-", "_")} ${i}`).join("\n");

const HEADER = String.raw`#ifndef CLEARN_H
#define CLEARN_H
#ifdef __cplusplus
extern "C" {
#endif

/* Function tasks: the hidden harness marks the call it measures. Work, peak heap and peak stack are
   then reported for this region only; limits still apply to the whole run.
   Include it as <embeddit.h>: a user file named embeddit.h cannot shadow the angle-bracket form. */
void embeddit_measure_begin(void);
void embeddit_measure_end(void);

#ifdef __cplusplus
}
#endif
#endif
`;

const SUPPORT = String.raw`/* EmbeddIt support code: heap accounting, canaries, sanitizer handlers, measured regions. */
#include <stddef.h>
#include <stdint.h>
#include <string.h>
#include <errno.h>
#include "embeddit.h"

#pragma clang attribute push (__attribute__((no_sanitize("undefined"))), apply_to = function)

#ifdef __cplusplus
extern "C" {
#endif

#define IMPORT(name) __attribute__((import_module("embeddit"), import_name(#name)))
#define EXPORT(name) __attribute__((export_name(#name)))

/* The asm labels keep these out of the C namespace. A program could still spell a label with __asm__ and define
   a replacement; __embeddit_keep_imports below keeps all four imports referenced, and the compiler rejects any
   module in which one of them is missing (a replaced import means a disabled limit or report). */
IMPORT(ub) void embeddit_host_ub(int kind, const char *file, unsigned line, unsigned column) __asm__("__embeddit.host.ub");
IMPORT(memory_limit) void embeddit_host_memory_limit(void) __asm__("__embeddit.host.memory_limit");
IMPORT(heap_limit) size_t embeddit_host_heap_limit(void) __asm__("__embeddit.host.heap_limit");
IMPORT(region) void embeddit_host_region(int phase) __asm__("__embeddit.host.region");

${ubDefines}

/* ---------- undefined behavior ---------- */

struct embeddit_loc { const char *file; unsigned line; unsigned column; };
typedef uintptr_t V;

__attribute__((noreturn)) static void report(int kind, const struct embeddit_loc *loc) {
  embeddit_host_ub(kind, loc ? loc->file : 0, loc ? loc->line : 0, loc ? loc->column : 0);
  __builtin_trap();
}

/* Programs are compiled with -fno-sanitize-recover=all, so only the _abort handlers are referenced,
   except for the always-fatal unreachable and missing-return checks.
   Exact parameter lists matter: a wasm signature mismatch would turn a handler into a silent trap. */
#define H2(name, kind) void __ubsan_handle_##name##_abort(struct embeddit_loc *d, V a) { (void)a; report(kind, d); }
#define H3(name, kind) void __ubsan_handle_##name##_abort(struct embeddit_loc *d, V a, V b) { (void)a; (void)b; report(kind, d); }

H3(add_overflow, UB_SIGNED_INTEGER_OVERFLOW)
H3(sub_overflow, UB_SIGNED_INTEGER_OVERFLOW)
H3(mul_overflow, UB_SIGNED_INTEGER_OVERFLOW)
H2(negate_overflow, UB_SIGNED_INTEGER_OVERFLOW)
H3(divrem_overflow, UB_DIVISION_OVERFLOW)
H3(shift_out_of_bounds, UB_SHIFT_OUT_OF_BOUNDS)
H2(out_of_bounds, UB_ARRAY_INDEX_OUT_OF_BOUNDS)
H3(pointer_overflow, UB_POINTER_OVERFLOW)
H2(load_invalid_value, UB_INVALID_VALUE)
H2(vla_bound_not_positive, UB_VLA_BOUND_NOT_POSITIVE)
H2(float_cast_overflow, UB_FLOAT_CAST_OVERFLOW)

void __ubsan_handle_builtin_unreachable(struct embeddit_loc *d) { report(UB_BUILTIN_UNREACHABLE_REACHED, d); }
void __ubsan_handle_missing_return(struct embeddit_loc *d) { report(UB_MISSING_RETURN, d); }
void __ubsan_handle_nonnull_arg_abort(struct embeddit_loc *d) { report(UB_NULL_ARGUMENT, d); }
void __ubsan_handle_invalid_builtin_abort(struct embeddit_loc *d) { report(UB_INVALID_BUILTIN_USE, d); }

/* The location of a null return is the second argument, not the first field of the data. */
void __ubsan_handle_nonnull_return_v1_abort(void *d, struct embeddit_loc *loc) { (void)d; report(UB_NULL_RETURN, loc); }

void __ubsan_handle_alignment_assumption_abort(struct embeddit_loc *d, V p, V a, V o) {
  (void)p; (void)a; (void)o;
  report(UB_ALIGNMENT_ASSUMPTION, d);
}

/* One check, three different mistakes: null pointer, misaligned pointer, or an object too small for the
   accessed type (object-size check, i.e. a buffer overflow). */
struct embeddit_type_mismatch { struct embeddit_loc loc; const void *type; unsigned char log_alignment; unsigned char check_kind; };
void __ubsan_handle_type_mismatch_v1_abort(struct embeddit_type_mismatch *d, V p) {
  int kind = UB_ACCESS_OUTSIDE_OBJECT;
  if (!p) kind = UB_NULL_POINTER_ACCESS;
  else if (d->log_alignment && (p & (((V)1 << d->log_alignment) - 1))) kind = UB_MISALIGNED_ACCESS;
  report(kind, &d->loc);
}

/* ---------- heap accounting ---------- */

void *__real_malloc(size_t);
void __real_free(void *);

#define ALLOCATED 0xC1EA0A11u
#define FREED 0xC1EAF4EEu
#define CANARY_SIZE 8
#define CANARY_BYTE 0xCA
#define PAD_SIZE 12

/* 32 bytes, so 16-byte aligned user pointers stay aligned; the pad right before the user block is a canary too.
   Field order matters: a write just before the block hits the pad, then magic, and never base. After free,
   dlmalloc reuses the first 24 bytes of the chunk (prev..magic), so the freed mark is kept in pad[4..7]. */
struct block {
  struct block *prev, *next;
  size_t size;
  void *base;
  uint32_t magic;
  unsigned char pad[PAD_SIZE];
};
#define FREED_MARK(b) ((uint32_t *)((b)->pad + 4))
typedef char embeddit_block_is_32_bytes[sizeof(struct block) == 32 ? 1 : -1];

static struct block *blocks;
static size_t live, peak, limit;
static int limit_known, in_region;
static size_t region_base, region_peak;

static void out_of_memory(void) {
  embeddit_host_memory_limit();
  __builtin_trap();
}

static void account(size_t freed, size_t added) {
  if (!limit_known) {
    limit = embeddit_host_heap_limit();
    limit_known = 1;
  }
  if (added > freed && added - freed > limit - (live < limit ? live : limit)) out_of_memory();
  live = live - freed + added;
  if (live > peak) peak = live;
  if (in_region && live > region_peak) region_peak = live;
}

/* Larger than the address space can ever hold: a plain NULL (with ENOMEM), not an MLE. */
static int too_big(size_t size, size_t align) {
  if (size <= SIZE_MAX - sizeof(struct block) - CANARY_SIZE - align) return 0;
  errno = ENOMEM;
  return 1;
}

/* A new block, linked and guarded but not accounted. align is a power of two, at least 16. */
static void *new_block(size_t size, size_t align) {
  size_t slack = align > 16 ? align : 0;
  unsigned char *base;
  uintptr_t user;
  struct block *b;
  base = (unsigned char *)__real_malloc(size + sizeof(struct block) + CANARY_SIZE + slack);
  if (!base) out_of_memory();
  user = ((uintptr_t)base + sizeof(struct block) + align - 1) & ~(uintptr_t)(align - 1);
  b = (struct block *)(user - sizeof(struct block));
  b->size = size;
  b->magic = ALLOCATED;
  b->base = base;
  b->prev = 0;
  b->next = blocks;
  if (blocks) blocks->prev = b;
  blocks = b;
  memset(b->pad, CANARY_BYTE, PAD_SIZE);
  memset((unsigned char *)user + size, CANARY_BYTE, CANARY_SIZE);
  return (void *)user;
}

static int canary_intact(const struct block *b) {
  const unsigned char *after = (const unsigned char *)(b + 1) + b->size;
  int i;
  for (i = 0; i < PAD_SIZE; i++) if (b->pad[i] != CANARY_BYTE) return 0;
  for (i = 0; i < CANARY_SIZE; i++) if (after[i] != CANARY_BYTE) return 0;
  return 1;
}

static struct block *owner(void *p) {
  struct block *b;
  /* Every block we hand out is 16-byte aligned, above its 32-byte header and inside wasm memory. */
  if ((uintptr_t)p < 64 || (uintptr_t)p % 16 || (uintptr_t)p > __builtin_wasm_memory_size(0) * 65536 - CANARY_SIZE) {
    report(UB_INVALID_FREE, 0);
  }
  b = (struct block *)p - 1;
  if (*FREED_MARK(b) == FREED) report(UB_DOUBLE_FREE, 0);
  if (b->magic != ALLOCATED) report(UB_INVALID_FREE, 0);
  if (!canary_intact(b)) report(UB_HEAP_BUFFER_OVERFLOW, 0);
  return b;
}

static void drop_block(struct block *b) {
  if (b->prev) b->prev->next = b->next; else blocks = b->next;
  if (b->next) b->next->prev = b->prev;
  b->magic = FREED;
  *FREED_MARK(b) = FREED;
  __real_free(b->base);
}

static void *allocate(size_t size, size_t align) {
  void *p;
  if (too_big(size, align)) return 0;
  /* Allocate first: a real out-of-memory trap must not count the failed request in the peak. */
  p = new_block(size, align);
  account(0, size);
  return p;
}

void *__wrap_malloc(size_t size) { return allocate(size, 16); }

void __wrap_free(void *p) {
  struct block *b;
  if (!p) return;
  b = owner(p);
  account(b->size, 0);
  drop_block(b);
}

void *__wrap_calloc(size_t count, size_t size) {
  void *p;
  if (size && count > SIZE_MAX / size) {
    errno = ENOMEM;
    return 0;
  }
  p = allocate(count * size, 16);
  if (p) memset(p, 0, count * size);
  return p;
}

void *__wrap_realloc(void *p, size_t size) {
  struct block *old;
  void *q;
  if (!p) return allocate(size, 16);
  old = owner(p);
  if (too_big(size, 16)) return 0;
  q = new_block(size, 16);
  /* Accounted as if the block grew or shrank in place. */
  account(old->size, size);
  memcpy(q, p, old->size < size ? old->size : size);
  drop_block(old);
  return q;
}

void *__wrap_aligned_alloc(size_t align, size_t size) {
  if (!align || (align & (align - 1))) {
    errno = EINVAL;
    return 0;
  }
  return allocate(size, align < 16 ? 16 : align);
}

int __wrap_posix_memalign(void **out, size_t align, size_t size) {
  void *p;
  if (!align || (align & (align - 1)) || align % sizeof(void *)) return EINVAL;
  p = allocate(size, align < 16 ? 16 : align);
  if (!p) return ENOMEM;
  *out = p;
  return 0;
}

size_t __wrap_malloc_usable_size(void *p) { return p ? owner(p)->size : 0; }

EXPORT(__embeddit_heap_peak) size_t embeddit_heap_peak(void) { return peak; }
EXPORT(__embeddit_region_heap_peak) size_t embeddit_region_heap_peak(void) { return in_region ? region_peak - region_base : 0; }

EXPORT(__embeddit_check_heap) int embeddit_check_heap(void) {
  struct block *b;
  for (b = blocks; b; b = b->next) if (!canary_intact(b)) report(UB_HEAP_BUFFER_OVERFLOW, 0);
  return 0;
}

/* Never called: it keeps every host import referenced so the linker cannot drop one, which makes a
   replacement by the program visible as a missing import (checked after linking). */
EXPORT(__embeddit_keep_imports) void embeddit_keep_imports(int never) {
  if (never == 0x7ea1) {
    embeddit_host_ub(0, 0, 0, 0);
    embeddit_host_memory_limit();
    (void)embeddit_host_heap_limit();
    embeddit_host_region(0);
  }
}

/* ---------- measured region ---------- */

/* From the first begin on, the region stays open: an early end (from user code) cannot hide later allocations. */
void embeddit_measure_begin(void) {
  if (!in_region) {
    region_base = region_peak = live;
    in_region = 1;
  }
  embeddit_host_region(0);
}

void embeddit_measure_end(void) { embeddit_host_region(1); }

#ifdef __cplusplus
}
#endif

#pragma clang attribute pop
`;

export const supportFiles = (): SourceFile[] => {
  return [
    { path: `${SUPPORT_DIR}/embeddit.h`, content: HEADER },
    { path: `${SUPPORT_DIR}/support.c`, content: SUPPORT },
  ];
};

/** Compile flags every program needs for the support code to work. */
export const SUPPORT_COMPILE_FLAGS = ["-fsanitize=undefined", "-fno-sanitize-recover=all", `-I${SUPPORT_DIR}`];

/** Link flags: route allocation through the accounting wrappers. */
export const SUPPORT_LINK_FLAGS = ["malloc", "free", "calloc", "realloc", "aligned_alloc", "posix_memalign", "malloc_usable_size"].map((f) => `-Wl,--wrap=${f}`);
