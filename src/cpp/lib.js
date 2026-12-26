// C++'s numbers, memory and standard library, rebuilt so that results match a real compiler.
// Where real C++ would silently misbehave, such as reading past the end, this stops and says so.
let charge = () => {}
let print = () => {}
let input = x => x
export const takeInput = f => { input = f }
export function begin (hooks) { ({ charge, print } = hooks); out.reset(); err.reset(); $cin.open(hooks.typed); lastId = 0; ids = new WeakMap() }

// A crash can't be caught by the program. A thrown value can.
export class Crash extends Error {}
export class Thrown extends Error { constructor (value, key) { super(); this.value = value; this.key = key } }
const crash = m => { throw new Crash(m) }
export const $crash = crash

// ---- numbers. 64-bit values are plain numbers while they fit exactly, and BigInt beyond that.
const MAX = 9007199254740991
const tidy = b => b >= -9007199254740991n && b <= 9007199254740991n ? Number(b) : b
const S = b => tidy(BigInt.asIntN(64, b))
const U = b => tidy(BigInt.asUintN(64, b))
const small = r => r <= MAX && r >= -MAX
const slow = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b, '%': (a, b) => a % b, '&': (a, b) => a & b, '|': (a, b) => a | b, '^': (a, b) => a ^ b }
const zero = () => crash('division by zero')
const wide = (fix, op, a, b) => fix(slow[op](BigInt(a), BigInt(b)))
const both = (a, b) => typeof a === 'number' && typeof b === 'number'
export const $sadd = (a, b) => { let r; return both(a, b) && small(r = a + b) ? r : wide(S, '+', a, b) }
export const $ssub = (a, b) => { let r; return both(a, b) && small(r = a - b) ? r : wide(S, '-', a, b) }
export const $smul = (a, b) => { let r; return both(a, b) && small(r = a * b) ? r + 0 : wide(S, '*', a, b) }
export const $sdiv = (a, b) => b === 0 ? zero() : both(a, b) ? Math.trunc(a / b) + 0 : wide(S, '/', a, b)
export const $smod = (a, b) => b === 0 ? zero() : both(a, b) ? a % b + 0 : wide(S, '%', a, b)
export const $uadd = (a, b) => { let r; return both(a, b) && small(r = a + b) ? r : wide(U, '+', a, b) }
export const $usub = (a, b) => { let r; return both(a, b) && (r = a - b) >= 0 ? r : wide(U, '-', a, b) }
export const $umul = (a, b) => { let r; return both(a, b) && small(r = a * b) ? r : wide(U, '*', a, b) }
export const $udiv = $sdiv
export const $umod = $smod
const tiny = (a, b) => both(a, b) && a >= 0 && b >= 0 && a <= 2147483647 && b <= 2147483647
export const $sbit = (op, a, b) => tiny(a, b) ? (op === '&' ? a & b : op === '|' ? a | b : a ^ b) : wide(S, op, a, b)
export const $ubit = (op, a, b) => tiny(a, b) ? (op === '&' ? a & b : op === '|' ? a | b : a ^ b) : wide(U, op, a, b)
export const $sshl = (a, n) => S(BigInt(a) << BigInt(Number(n) & 63))
export const $ushl = (a, n) => U(BigInt(a) << BigInt(Number(n) & 63))
export const $shr = (a, n) => typeof a === 'number' && Math.abs(a) <= 2147483647 ? (Number(n) & 63) > 31 ? (a < 0 ? -1 : 0) : a >> Number(n) : tidy(BigInt(a) >> BigInt(Number(n) & 63))
export const $div = (a, b) => b === 0 ? zero() : (a / b) | 0
export const $mod = (a, b) => b === 0 ? zero() : (a % b) | 0
export const $divu = (a, b) => b === 0 ? zero() : (a / b) >>> 0
export const $modu = (a, b) => b === 0 ? zero() : a % b
export const $i32 = v => typeof v === 'number' ? v | 0 : Number(BigInt.asIntN(32, v))
export const $s64 = v => typeof v === 'number' ? v : S(v)
export const $u64 = v => typeof v === 'number' && v >= 0 ? v : U(BigInt(v))
export const $d2l = d => d !== d || Math.abs(d) >= 9223372036854775808 ? -9223372036854775808n : small(d) ? Math.trunc(d) + 0 : S(BigInt(d))
export const $d2i = d => d !== d || d >= 2147483648 || d <= -2147483649 ? -2147483648 : d | 0
export const $fr = Math.fround
export const $def = (v, name) => v === undefined ? crash(`'${name}' is read before it was given a value`) : v

// ---- pointers, references and iterators into arrays: an array and a place in it
const gone = 'this memory was already given back with delete'
const where = why => why ? `'${why}'` : 'The pointer'
export class At {
  constructor (a, i) { this.a = a; this.i = i }
  add (n) { return new At(this.a, this.i + Number(n)) }
}
export const $E = (a, i) => new At(a, i)
// One variable seen through a pointer or a reference.
class Cell { constructor (get, set, t) { this.get = get; this.set = set; this.t = t } get 0 () { return this.get() } set 0 (v) { this.set(v) } }
export const $vr = (get, set, t) => new At(new Cell(get, set, t), 0)
export const $new = (v, many) => { const a = many ? v : [v]; a.$heap = many ? 'many' : 'one'; if (!many) a.$s = typeof v !== 'object'; return new At(a, 0) }
const alive = (r, why) => {
  if (r === null || r === undefined) crash(r === null ? `${where(why)} is nullptr, so there is nothing to read` : `${where(why)} is a pointer that was never given a value`)
  const { a, i } = r
  if (a === null || a === undefined) crash('this iterator is at the end, so there is nothing to read')
  if (a.$dead) crash(gone)
  if (a.$old) crash('the vector grew and moved its items, so this reference or iterator points at old memory')
  if (Array.isArray(a) && (i < 0 || i >= a.length)) crash(i === a.length ? 'this position is one past the last item, so there is nothing to read' : `position ${i} is outside the array of ${a.length}`)
  return a
}
export const $g = (r, why) => { const v = alive(r, why)[r.i]; return v === undefined ? crash('this value was never set') : v }
export const $p = (r, v, why) => { alive(r, why)[r.i] = v; return v }
// A pointer to an object is the object itself, or a place in an array of objects.
export function $o (p, why) {
  if (p instanceof At || p instanceof Spot) p = $g(p, why)
  if (p === null || p === undefined) crash(p === null ? `${where(why)} is nullptr, so it has nothing inside` : `${where(why)} is a pointer that was never given a value`)
  if (p.$dead) crash(gone)
  return p
}
export const $same = (a, b) => a === b || (a instanceof At && b instanceof At ? a.i === b.i && a.a === b.a : a instanceof Spot && b instanceof Spot ? a.c === b.c && a.n === b.n : a instanceof Back && b instanceof Back ? $same(a.b, b.b) : a instanceof At && b && a.a[a.i] === b ? true : b instanceof At && a && b.a[b.i] === a)
export const $gap = (a, b) => a instanceof Back ? b.b.i - a.b.i : a.a !== b.a ? crash('these two positions belong to different arrays') : a.i - b.i
export const $step = (p, n) => p === null ? crash('this pointer is nullptr, so it can’t move') : p instanceof At || p.add ? p.add(n) : crash('this pointer is to a single object, so it can’t move')
export const $pi = (p, i, why) => $g($step(p ?? crash(`${where(why)} is ${p === null ? 'nullptr' : 'a pointer that was never given a value'}`), i))
export const $pr = (p, i, why) => { const r = $step(p ?? crash(`${where(why)} is ${p === null ? 'nullptr' : 'a pointer that was never given a value'}`), i); alive(r); return r }
let lastId = 0
let ids = new WeakMap()
const idOf = o => { if (o instanceof At) return idOf(o.a) + o.i * 8; if (o === null) return 0; if (!ids.has(o)) ids.set(o, ++lastId * 65536); return ids.get(o) }
export const $plt = (a, b) => a instanceof At && b instanceof At && a.a === b.a ? a.i < b.i : idOf(a) < idOf(b)
export function $del (p, many, scalar) {
  if (p === null) return
  if (p === undefined) crash('delete was used on a pointer that was never given a value')
  if (p instanceof At && !(p.a instanceof Cell)) {
    if (p.a.$dead) crash('this memory was already given back with delete')
    if (!p.a.$heap) crash('delete was used on memory that did not come from new')
    if ((p.a.$heap === 'many') !== many) crash(many ? 'delete[] was used on a single value made with new. Use delete' : 'delete was used on an array made with new[]. Use delete[]')
    if (many) for (const x of p.a) x?.$drop?.()
    p.a.$dead = true
    return
  }
  if (p instanceof At) crash('delete was used on memory that did not come from new')
  if (p.$dead) crash('this memory was already given back with delete')
  if (many) crash('delete[] was used on a single object made with new. Use delete')
  p.$drop?.()
  Object.defineProperty(p, '$dead', { value: true, configurable: true })
}

// ---- comparing and copying
export function $cmp (a, b) {
  if (a === null || b === null || typeof a !== 'object') return a < b ? -1 : a > b ? 1 : 0
  return a.$cmp ? a.$cmp(b) : a.$lt ? (a.$lt(b) ? -1 : b.$lt(a) ? 1 : 0) : $same(a, b) ? 0 : $plt(a, b) ? -1 : 1
}
export const $lt = (a, b) => $cmp(a, b) < 0
export const $gt = (a, b) => $cmp(a, b) > 0
export const $eq = (a, b) => a === b || (a !== null && b !== null && typeof a === 'object' && typeof b === 'object' && (a.$eq ? a.$eq(b) : a.$cmp ? a.$cmp(b) === 0 : $same(a, b)))
export const $cp = v => v !== null && typeof v === 'object' && v.$copy ? v.$copy() : v
// Taking everything out of a value that is no longer needed.
export const $mv = v => v !== null && typeof v === 'object' && v.$take ? v.$take() : v
const copies = a => { charge(a.length); const b = a.$s ? a.slice() : a.map(x => x === null || typeof x !== 'object' ? x : x.$val ? x.$copy() : x); if (a.$s) b.$s = true; return b }

// What a value looks like before the code fills it in.
export const $zero = t => t.make ? t.make() : t.n === 'bool' ? false : t.n === 'ptr' ? null : 0
const plainKinds = new Set(['int', 'char', 'double', 'float', 'bool'])
const row = (t, items = []) => { if (plainKinds.has(t.n)) items.$s = true; return items }

const range = (b, e) => {
  if (b instanceof At && e instanceof At) {
    if (b.a !== e.a) crash('the two ends of this range belong to different containers')
    if (b.i > e.i) crash('the start of this range is after its end')
    if (b.a.$old || b.a.$dead) alive(b)
    if (e.i > b.a.length) crash(`this range ends at ${e.i}, but there are only ${b.a.length} items`)
    return b.a.slice(b.i, e.i)
  }
  const out = []
  for (let it = b; !$same(it, e); it = it.add(1)) out.push($g(it))
  return out
}
const spots = (b, e) => { const out = []; for (let it = b; !$same(it, e); it = it.add(1)) { if (out.length > 5e6) crash('the end of this range is never reached'); out.push(it) } return out }
const write = (b, items) => { if (b instanceof At) { for (let k = 0; k < items.length; k++) $p(b.i + k < b.a.length ? new At(b.a, b.i + k) : crash('there is no room left to write here'), items[k]); return b.add(items.length) } for (const x of items) { $p(b, x); b = b.add(1) } return b }

// ---- vector, deque, array and plain arrays
export class Vec {
  constructor (t, a, fixed) { this.t = t; this.a = row(t, a); if (fixed) this.fixed = true }
  get $val () { return true }
  static of (t, n, v) {
    n = Number(n)
    if (n > 5e7 || n < 0) throw new Thrown(new Exc('length_error', 'vector'), 'x')
    charge(n)
    const a = []
    if (v === undefined) for (let i = 0; i < n; i++) a.push($zero(t))
    else if (v === null || typeof v !== 'object' || !v.$val) for (let i = 0; i < n; i++) a.push(v)
    else for (let i = 0; i < n; i++) a.push(v.$copy())
    return new Vec(t, a)
  }
  static raw (t, n, make) { const a = []; n = Number(n); if (n > 5e7 || n < 0) crash('this array is too big'); for (let i = 0; i < n; i++) a.push(make?.()); return new Vec(t, a, true) }
  $copy () { return new this.constructor(this.t, copies(this.a), this.fixed) }
  $take () { if (this.fixed) return this.$copy(); const v = new this.constructor(this.t, this.a); v.cap = this.cap; this.a = row(this.t); this.cap = 0; return v }
  $set (v) { if (this.fixed) { charge(v.a.length); for (let i = 0; i < v.a.length; i++) this.a[i] = v.a[i] } else { this.a = v.a; this.cap = v.cap } return this }
  $drop () { if (!this.a.$s) for (const x of this.a) if (x?.$val) x.$drop?.() }
  $cmp (o) { const n = Math.min(this.a.length, o.a.length); for (let i = 0; i < n; i++) { charge(1); const c = $cmp(this.a[i], o.a[i]); if (c) return c } return this.a.length - o.a.length }
  $eq (o) { if (this.a.length !== o.a.length) return false; charge(this.a.length); return this.a.every((x, i) => $eq(x, o.a[i])) }
  $fix () { this.fixed = true; return this }
  $spot (i) { if (!(i >= 0 && i < this.a.length)) this.$out(i); return new At(this.a, Number(i)) }
  $out (i) { const n = this.a.length; crash(`position ${i} is outside ${this.name}: ${n ? `it has ${n} ${n === 1 ? 'item, at position 0' : `items, at positions 0 to ${n - 1}`}` : 'it is empty'}`) }
  get name () { return this.fixed ? 'the array' : 'the vector' }
  $view () { return { items: this.a, t: this.t.n } }
  size () { return this.a.length }
  empty () { return this.a.length === 0 }
  grow () {
    const { a } = this
    if (this.cap === undefined) this.cap = a.length
    if (a.length < this.cap) return
    this.cap = Math.max(1, this.cap * 2)
    if (!a.length) return
    charge(a.length)
    const b = a.slice()
    if (a.$s) b.$s = true
    a.$old = true
    this.a = b
  }
  push_back (v) { this.grow(); this.a.push(v) }
  emplace_back (v) { this.grow(); this.a.push(v); return this.$spot(this.a.length - 1) }
  pop_back () { if (!this.a.length) crash(`pop_back was used on an empty ${this.kind}`); this.a.pop() }
  get kind () { return 'vector' }
  back () { return this.a.length ? new At(this.a, this.a.length - 1) : crash(`back() was used on an empty ${this.kind}`) }
  front () { return this.a.length ? new At(this.a, 0) : crash(`front() was used on an empty ${this.kind}`) }
  at (i) { return i >= 0 && i < this.a.length ? new At(this.a, Number(i)) : $throw('out_of_range', this.kind) }
  begin () { return new At(this.a, 0) }
  end () { return new At(this.a, this.a.length) }
  rbegin () { return new Back(this.end()) }
  rend () { return new Back(this.begin()) }
  data () { return new At(this.a, 0) }
  clear () { charge(this.a.$s ? 1 : this.a.length); this.cap = this.capacity(); this.a = row(this.t) }
  capacity () { return Math.max(this.cap ?? 0, this.a.length) }
  reserve (n) { n = Number(n); if (n > this.capacity()) { charge(this.a.length); const b = this.a.slice(); if (this.a.$s) b.$s = true; this.a.$old = true; this.a = b; this.cap = n } }
  resize (n, v) {
    n = Number(n)
    if (n > 5e7) $throw('length_error', 'vector')
    charge(Math.abs(n - this.a.length))
    if (n > this.capacity()) this.reserve(n)
    while (this.a.length > n) this.a.pop()
    while (this.a.length < n) this.a.push(v === undefined ? $zero(this.t) : $cp(v))
  }
  shift (i) { charge(this.a.length - i) }
  insert (it, v) { this.shift(it.i); if (this.a.length === this.capacity() && this.kind === 'vector') this.grow(); this.a.splice(it.i, 0, v); return new At(this.a, it.i) }
  insertN (it, n, v) { return this.insertAll(it, Array.from({ length: Number(n) }, () => $cp(v))) }
  insertR (it, b, e) { return this.insertAll(it, range(b, e).map($cp)) }
  insertL (it, v) { return this.insertAll(it, v.a) }
  insertAll (it, items) { charge(items.length); this.shift(it.i); const all = [...this.a.slice(0, it.i), ...items, ...this.a.slice(it.i)]; if (all.length > this.capacity()) { this.a.$old = true; this.a = row(this.t, all); this.cap = all.length } else { this.a.length = 0; for (const x of all) this.a.push(x) } return new At(this.a, it.i) }
  erase (it) { if (it.a !== this.a) alive(it); if (it.i >= this.a.length) crash('erase was given the end, which holds no item'); this.shift(it.i); this.a.splice(it.i, 1); return new At(this.a, it.i) }
  eraseR (b, e) { this.shift(b.i); this.a.splice(b.i, e.i - b.i); return new At(this.a, b.i) }
  assign (n, v) { charge(Number(n)); this.a = row(this.t, Array.from({ length: Number(n) }, () => $cp(v))); this.cap = undefined }
  assignR (b, e) { const items = range(b, e).map($cp); charge(items.length); this.a = row(this.t, items); this.cap = undefined }
  swap (o) { [this.a, o.a] = [o.a, this.a]; [this.cap, o.cap] = [o.cap, this.cap] }
  fill (v) { charge(this.a.length); for (let i = 0; i < this.a.length; i++) this.a[i] = $cp(v) }
  shrink_to_fit () { this.cap = this.a.length }
}
// Text always has a hidden \0 just after its last letter.
const need = (v, i) => { const x = v.a[i]; if (v instanceof Str && Number(i) === v.a.length) return 0; return x === undefined ? (i >= 0 && i < v.a.length ? crash(`position ${i} was never given a value`) : v.$out(i)) : x }
export const $ix = (v, i) => { const x = v.a[i]; return x === undefined ? need(v, i) : x }
export const $sx = (v, i, x) => { if (!(i >= 0 && i < v.a.length)) v.$out(i); v.a[i] = x; return x }
export const $rx = (v, i) => v.$spot(i)

export class Deq extends Vec {
  get kind () { return 'deque' }
  get name () { return 'the deque' }
  grow () {}
  push_front (v) { this.a.unshift(v) }
  emplace_front (v) { this.a.unshift(v); return new At(this.a, 0) }
  pop_front () { if (!this.a.length) crash('pop_front was used on an empty deque'); this.a.shift() }
}

// Going backwards.
class Back { constructor (b) { this.b = b } get a () { return alive(this.b.add(-1)) } get i () { return this.b.add(-1).i } add (n) { return new Back(this.b.add(-Number(n))) } base () { return this.b } }

// ---- string
const enc = new TextEncoder()
const dec = new TextDecoder()
const codes = s => { const a = []; for (const b of enc.encode(s)) a.push(b << 24 >> 24); a.$s = true; return a }
const text = a => { let s = ''; let plain = true; for (let i = 0; i < a.length; i++) { if (a[i] < 0) plain = false; s += String.fromCharCode(a[i] & 255) } return plain ? s : dec.decode(Uint8Array.from(a, x => x & 255)) }
const CHAR = { n: 'char' }
const NPOS = 18446744073709551615n
export class Str extends Vec {
  constructor (t, a) { super(CHAR, a || []) }
  get kind () { return 'string' }
  get name () { return 'the string' }
  $take () { const s = new Str(CHAR, this.a); this.a = row(CHAR); return s }
  $view () { return text(this.a) }
  toString () { return text(this.a) }
  $cmp (o) { const n = Math.min(this.a.length, o.a.length); for (let i = 0; i < n; i++) if (this.a[i] !== o.a[i]) { charge(i + 1); return (this.a[i] & 255) - (o.a[i] & 255) } charge(n + 1); return this.a.length - o.a.length }
  $eq (o) { return this.a.length === o.a.length && this.$cmp(o) === 0 }
  grow () {}
  add (o) { charge(o.a.length); const { a } = o; const n = a.length; for (let i = 0; i < n; i++) this.a.push(a[i]); return this }
  addC (c) { charge(1); this.a.push(c); return this }
  appendN (n, c) { charge(Number(n)); for (let i = 0; i < n; i++) this.a.push(c); return this }
  appendR (b, e) { return this.add({ a: range(b, e) }) }
  substr (i, n) { i = Number(i); if (i > this.a.length) $throw('out_of_range', 'basic_string'); const a = this.a.slice(i, n === undefined ? undefined : i + Number(n)); charge(a.length + 1); return new Str(CHAR, a) }
  at (i) { return i >= 0 && i < this.a.length ? new At(this.a, Number(i)) : $throw('out_of_range', 'basic_string') }
  find (s, from = 0) { from = Number(from); const { a } = s; for (let i = from; i + a.length <= this.a.length; i++) { let k = 0; while (k < a.length && this.a[i + k] === a[k]) k++; charge(k + 1); if (k === a.length) return i } return NPOS }
  findC (c, from = 0) { const i = this.a.indexOf(c, Number(from)); charge(i < 0 ? this.a.length : i + 1); return i < 0 ? NPOS : i }
  rfind (s) { charge(this.a.length); for (let i = this.a.length - s.a.length; i >= 0; i--) if (s.a.every((c, k) => this.a[i + k] === c)) return i; return NPOS }
  rfindC (c) { charge(this.a.length); const i = this.a.lastIndexOf(c); return i < 0 ? NPOS : i }
  oneOf (s, from = 0, want = true) { for (let i = Number(from); i < this.a.length; i++) { charge(1); if (s.a.includes(this.a[i]) === want) return i } return NPOS }
  noneOf (s, from) { return this.oneOf(s, from, false) }
  lastOf (s, want = true) { for (let i = this.a.length - 1; i >= 0; i--) if (s.a.includes(this.a[i]) === want) return i; return NPOS }
  lastNot (s) { return this.lastOf(s, false) }
  compare (o) { return Math.sign(this.$cmp(o)) }
  insertS (i, s) { i = Number(i); if (i > this.a.length) $throw('out_of_range', 'basic_string'); this.shift(i); charge(s.a.length); this.a.splice(i, 0, ...s.a); return this }
  insertC (i, n, c) { return this.insertS(i, { a: Array(Number(n)).fill(c) }) }
  eraseS (i = 0, n) { i = Number(i); if (i > this.a.length) $throw('out_of_range', 'basic_string'); this.shift(i); this.a.splice(i, n === undefined ? this.a.length : Number(n)); return this }
  replace (i, n, s) { i = Number(i); this.shift(i); this.a.splice(i, Number(n), ...s.a); return this }
  starts_with (s) { return s.a.every((c, i) => this.a[i] === c) }
  ends_with (s) { const d = this.a.length - s.a.length; return d >= 0 && s.a.every((c, i) => this.a[d + i] === c) }
  containsS (s) { return this.find(s) !== NPOS }
  containsC (c) { return this.a.includes(c) }
  c_str () { return $cs(text(this.a)) }
  resize (n, c = 0) { n = Number(n); charge(Math.abs(n - this.a.length)); while (this.a.length > n) this.a.pop(); while (this.a.length < n) this.a.push(c) }
}
export const $t = s => new Str(CHAR, typeof s === 'string' ? codes(s) : row(CHAR, s))
export const $tn = (n, c) => new Str(CHAR).appendN(n, c)
export const $tr = (b, e) => { const a = range(b, e).slice(); charge(a.length); return new Str(CHAR, a) }
export const $cat = (a, b) => { charge(a.a.length + b.a.length); return new Str(CHAR, a.a.concat(b.a)) }
export const $tc = c => new Str(CHAR, [c])
export const $cs = s => { const a = typeof s === 'string' ? codes(s) : row(CHAR, s.slice()); a.push(0); a.$text = true; return new At(a, 0) }
const upto0 = p => { const a = alive(p); const out = []; for (let i = p.i; ; i++) { if (i >= a.length) crash('this text has no ending \\0'); if (a[i] === 0) return out; out.push(a[i]) } }
export const $tp = p => { const a = upto0(p); charge(a.length); return new Str(CHAR, a) }
export const $strlen = p => { const n = upto0(p).length; charge(n); return n }

// ---- pair and tuple
export class Pair {
  constructor (first, second, t) { this.first = first; this.second = second; this.t = t }
  get $val () { return true }
  $copy () { return new Pair($cp1(this.first), $cp1(this.second), this.t) }
  $take () { return new Pair(this.first, this.second, this.t) }
  $set (o) { this.first = o.first; this.second = o.second; return this }
  $cmp (o) { return $cmp(this.first, o.first) || $cmp(this.second, o.second) }
  $eq (o) { return $eq(this.first, o.first) && $eq(this.second, o.second) }
  swap (o) { [this.first, this.second, o.first, o.second] = [o.first, o.second, this.first, this.second] }
  $view () { return { name: 'pair', fields: [['first', this.first, this.t[0]], ['second', this.second, this.t[1]]] } }
}
const $cp1 = v => v !== null && typeof v === 'object' && v.$val ? v.$copy() : v
export class Tup {
  constructor (v, t) { this.v = v; this.t = t }
  get $val () { return true }
  $copy () { return new Tup(this.v.map($cp1), this.t) }
  $take () { return new Tup(this.v, this.t) }
  $set (o) { this.v = o.v; return this }
  $cmp (o) { for (let i = 0; i < this.v.length; i++) { const c = $cmp(this.v[i], o.v[i]); if (c) return c } return 0 }
  $eq (o) { return this.v.every((x, i) => $eq(x, o.v[i])) }
  $view () { return { name: 'pair', fields: this.v.map((x, i) => [String(i), x, this.t[i]]) } }
}
export const $tie = refs => ({ $set (o) { const v = o.v || [o.first, o.second]; refs.forEach((r, i) => r && (v[i]?.$val ? $g(r).$set(v[i]) : $p(r, v[i]))) } })

// ---- iterators over anything that isn't an array
export class Spot {
  constructor (c, n) { this.c = c; this.n = n }
  get a () { if (this.n?.dead) crash('this iterator points at an item that was erased'); return this.n }
  get i () { return 'v' }
  add (k) { let { n } = this; if (n?.dead) crash('this iterator points at an item that was erased'); k = Number(k); for (; k > 0; k--) n = n === null ? crash('this iterator is already at the end') : this.c.$next(n); for (; k < 0; k++) n = this.c.$prev(n) || crash('this iterator is already at the start'); return new Spot(this.c, n) }
}

export class List {
  constructor (t, items = []) { this.t = t; this.head = this.tail = null; this.n = 0; for (const x of items) this.push_back(x) }
  get $val () { return true }
  * [Symbol.iterator] () { for (let n = this.head; n; n = n.next) yield n.v }
  $copy () { charge(this.n); return new List(this.t, [...this].map($cp1)) }
  $take () { const l = new List(this.t); Object.assign(l, { head: this.head, tail: this.tail, n: this.n }); this.head = this.tail = null; this.n = 0; return l }
  $set (o) { this.head = o.head; this.tail = o.tail; this.n = o.n; return this }
  $cmp (o) { return new Vec(this.t, [...this]).$cmp(new Vec(this.t, [...o])) }
  $view () { return { items: [...this], t: this.t.n } }
  $next (n) { return n.next }
  $prev (n) { return n === null ? this.tail : n.prev }
  put (v, before) { const n = { v, prev: before ? before.prev : this.tail, next: before }; if (n.prev) n.prev.next = n; else this.head = n; if (before) before.prev = n; else this.tail = n; this.n++; return n }
  cut (n) { if (n.prev) n.prev.next = n.next; else this.head = n.next; if (n.next) n.next.prev = n.prev; else this.tail = n.prev; this.n-- }
  size () { return this.n }
  empty () { return !this.n }
  push_back (v) { this.put(v, null) }
  push_front (v) { this.put(v, this.head) }
  emplace_back (v) { this.put(v, null); return new Spot(this, this.tail) }
  emplace_front (v) { this.put(v, this.head); return new Spot(this, this.head) }
  pop_back () { if (!this.n) crash('pop_back was used on an empty list'); const n = this.tail; this.cut(n); n.dead = true }
  pop_front () { if (!this.n) crash('pop_front was used on an empty list'); const n = this.head; this.cut(n); n.dead = true }
  front () { return this.n ? new Spot(this, this.head) : crash('front() was used on an empty list') }
  back () { return this.n ? new Spot(this, this.tail) : crash('back() was used on an empty list') }
  begin () { return new Spot(this, this.head) }
  end () { return new Spot(this, null) }
  rbegin () { return new Back(this.end()) }
  rend () { return new Back(this.begin()) }
  clear () { charge(this.n); for (let n = this.head; n; n = n.next) n.dead = true; this.head = this.tail = null; this.n = 0 }
  insert (it, v) { return new Spot(this, this.put(v, it.n)) }
  erase (it) { if (!it.n) crash('erase was given the end, which holds no item'); if (it.n.dead) crash('this iterator points at an item that was erased'); const { next } = it.n; this.cut(it.n); it.n.dead = true; return new Spot(this, next) }
  splice (it, other, from) { if (from) { if (from.n === it.n || from.n.next === it.n) return; other.cut(from.n); const n = from.n; n.prev = it.n ? it.n.prev : this.tail; n.next = it.n; if (n.prev) n.prev.next = n; else this.head = n; if (it.n) it.n.prev = n; else this.tail = n; this.n++ } else while (other.n) this.splice(it, other, other.begin()) }
  remove (v) { charge(this.n); let c = 0; for (let n = this.head; n; n = n.next) if ($eq(n.v, v)) { this.cut(n); n.dead = true; c++ } return c }
  remove_if (f) { let c = 0; for (let n = this.head; n; n = n.next) if (f(n.v)) { this.cut(n); n.dead = true; c++ } return c }
  redo (items) { this.head = this.tail = null; this.n = 0; for (const x of items) this.push_back(x) }
  reverse () { charge(this.n); this.redo([...this].reverse()) }
  sort (lt) { this.redo(order([...this], lt)) }
  unique () { charge(this.n); this.redo([...this].filter((x, i, a) => !i || !$eq(x, a[i - 1]))) }
}

// Sorted map and set. `pairs` says whether items are key and value; `many` allows repeats.
export class Sorted {
  constructor (t, lt, { pairs = false, many = false, kv, vt } = {}) { Object.assign(this, { t, lt, pairs, many, kv, vt, a: [] }) }
  get $val () { return true }
  key (n) { return this.pairs ? n.v.first : n.v }
  $fresh () { return new Sorted(this.t, this.lt, this) }
  $with (lt) { this.lt = lt; return this }
  $copy () { charge(this.a.length); const c = this.$fresh(); c.a = this.a.map(n => ({ v: $cp1(n.v) })); return c }
  $take () { const c = this.$fresh(); c.a = this.a; this.a = []; return c }
  $set (o) { this.a = o.a; this.lt = o.lt; return this }
  list () { return new Vec(this.t, this.a.map(n => n.v)) }
  $cmp (o) { return this.list().$cmp(o.list()) }
  $view () { return this.pairs ? { map: this.a.map(n => n.v) } : this.many ? { items: this.a.map(n => n.v), t: this.t.n } : { set: this.a.map(n => n.v), t: this.t.n } }
  low (k) { let lo = 0; let hi = this.a.length; while (lo < hi) { charge(1); const m = (lo + hi) >> 1; if (this.lt(this.key(this.a[m]), k)) lo = m + 1; else hi = m } return lo }
  high (k) { let lo = 0; let hi = this.a.length; while (lo < hi) { charge(1); const m = (lo + hi) >> 1; if (this.lt(k, this.key(this.a[m]))) hi = m; else lo = m + 1 } return lo }
  at_ (i) { const n = this.a[i] || null; if (n) n.i = i; return new Spot(this, n) }
  place (n) { if (this.a[n.i] === n) return n.i; let i = this.low(this.key(n)); while (i < this.a.length && this.a[i] !== n) i++; return (n.i = i) }
  $next (n) { return this.at_(this.place(n) + 1).n }
  $prev (n) { return this.at_(n === null ? this.a.length - 1 : this.place(n) - 1).n }
  hit (k) { const i = this.low(k); return i < this.a.length && !this.lt(k, this.key(this.a[i])) ? i : -1 }
  size () { return this.a.length }
  empty () { return !this.a.length }
  begin () { return this.at_(0) }
  end () { return new Spot(this, null) }
  rbegin () { return new Back(this.end()) }
  rend () { return new Back(this.begin()) }
  clear () { charge(this.a.length); for (const n of this.a) n.dead = true; this.a = [] }
  add_ (v) { const k = this.pairs ? v.first : v; const i = this.many ? this.high(k) : this.low(k); if (!this.many && i < this.a.length && !this.lt(k, this.key(this.a[i]))) return [this.at_(i), false]; this.a.splice(i, 0, { v, i }); return [this.at_(i), true] }
  insert (v) { const r = this.add_(v); return new Pair(r[0], r[1], ['it', 'bool']) }
  insert1 (v) { return this.add_(v)[0] }
  insertH (it, v) { return this.add_(v)[0] }
  insertR (b, e) { for (const x of range(b, e)) this.add_($cp1(x)) }
  insertL (v) { for (const x of v.a) this.add_(x) }
  put (k, v) { const r = this.add_(new Pair(k, v, this.kv)); if (!r[1]) r[0].n.v.second = v; return new Pair(r[0], r[1], ['it', 'bool']) }
  try_ (k, v) { return this.insert(new Pair(k, v, this.kv)) }
  $at (k) { const i = this.hit(k); return new At((i < 0 ? this.add_(new Pair($cp1(k), $zero(this.vt), this.kv))[0].n : this.a[i]).v, 'second') }
  at (k) { const i = this.hit(k); return i < 0 ? $throw('out_of_range', 'map::at: key not found') : new At(this.a[i].v, 'second') }
  find (k) { const i = this.hit(k); return i < 0 ? this.end() : this.at_(i) }
  count (k) { return this.many ? this.high(k) - this.low(k) : this.hit(k) < 0 ? 0 : 1 }
  contains (k) { return this.hit(k) >= 0 }
  lower_bound (k) { return this.at_(this.low(k)) }
  upper_bound (k) { return this.at_(this.high(k)) }
  equal_range (k) { return new Pair(this.lower_bound(k), this.upper_bound(k), ['it', 'it']) }
  eraseK (k) { const [i, j] = [this.low(k), this.high(k)]; for (const n of this.a.splice(i, j - i)) n.dead = true; return j - i }
  erase (it) { if (!it.n) crash('erase was given the end, which holds no item'); if (it.n.dead) crash('this iterator points at an item that was erased'); const i = this.place(it.n); this.a.splice(i, 1); it.n.dead = true; return this.at_(i) }
  eraseR (b, e) { let it = b; while (!$same(it, e)) it = this.erase(it); return it }
  swap (o) { [this.a, o.a] = [o.a, this.a] }
}

const plainKey = v => v instanceof Str ? 's' + text(v.a) : v
// The number GCC gives each key. Its order in a hash map follows from this.
const as64 = x => BigInt.asUintN(64, x)
const MUL = 0xc6a4a7935bd1e995n
const mix = v => v ^ (v >> 47n)
function hashBytes (bytes) {
  const n = bytes.length
  let h = 0xc70f6907n ^ as64(BigInt(n) * MUL)
  const load = (i, k) => { let v = 0n; for (let j = k - 1; j >= 0; j--) v = (v << 8n) | BigInt(bytes[i + j] & 255); return v }
  let i = 0
  for (; i + 8 <= n; i += 8) h = as64((h ^ as64(mix(as64(load(i, 8) * MUL)) * MUL)) * MUL)
  if (n % 8) h = as64((h ^ load(i, n % 8)) * MUL)
  return mix(as64(mix(h) * MUL))
}
let textCodes = new Map()
export function $h (k, kind) {
  if (k instanceof Str) {
    const s = text(k.a)
    if (!textCodes.has(s)) { if (textCodes.size > 20000) textCodes = new Map(); textCodes.set(s, tidy(hashBytes(codes(s)))) }
    return textCodes.get(s)
  }
  if (kind === 'double' || kind === 'float') { if (k === 0) return 0; const b = new DataView(new ArrayBuffer(8)); kind === 'float' ? b.setFloat32(0, k, true) : b.setFloat64(0, k, true); return tidy(hashBytes(new Uint8Array(b.buffer, 0, kind === 'float' ? 4 : 8))) }
  if (typeof k === 'boolean') return Number(k)
  if (typeof k === 'object') return idOf(k)
  return k < 0 ? $u64(k) : k
}
const PRIMES = [13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97, 103, 109, 113, 127, 137, 139, 149, 157, 167, 179, 193, 199, 211, 227, 241, 257, 277, 293, 313, 337, 359, 383, 409, 439, 467, 503, 541, 577, 619, 661, 709, 761, 823, 887, 953, 1031, 1109, 1193, 1289, 1381, 1493, 1613, 1741, 1879, 2029, 2179, 2357, 2549, 2753, 2971, 3209, 3469, 3739, 4027, 4349, 4703, 5087, 5503, 5953, 6427, 6949, 7517, 8123, 8783, 9497, 10273, 11113, 12011, 12983, 14033, 15173, 16411, 17749, 19183, 20753, 22447, 24281, 26267, 28411, 30727, 33223, 35933, 38873, 42043, 45481, 49201, 53201, 57557, 62233, 67307, 72817, 78779, 85229, 92203, 99733, 107897, 116731, 126271, 136607, 147793, 159871, 172933, 187091, 202409, 218971, 236897, 256279, 277261, 299951, 324503, 351061, 379787, 410857, 444487, 480881, 520241, 562841, 608903, 658753, 712697, 771049, 834181, 902483, 976369, 1056323, 1142821, 1236397, 1337629, 1447153, 1565659, 1693859, 1832561, 1982627, 2144977, 2320627, 2510653, 2716249, 2938679, 3179303]
const SMALL = [1, 2, 2, 3, 5, 5, 7, 7, 11, 11, 11, 11, 13, 13]
// Hash map and set. C++ promises no order, so this one follows GCC 14, the compiler most contest sites use:
// a bucket's newest item sits first in it, and a bucket that was empty goes to the front of the whole line.
export class Hashed {
  constructor (t, hash, { pairs = false, many = false, kv, vt } = {}) { Object.assign(this, { t, hash, pairs, many, kv, vt, m: new Map(), l: new List(t), b: 1, room: 0, first: new Map() }) }
  get $val () { return true }
  key (n) { return this.pairs ? n.v.first : n.v }
  slot (k) { if (k instanceof Str) charge(k.a.length); else charge(1); return this.hash ? this.hash(k) : plainKey(k) }
  $fresh () { return new Hashed(this.t, this.hash, this) }
  $hash (h) { this.hash = h; return this }
  $copy () { const c = this.$fresh(); charge(this.l.n); c.b = this.b; c.room = this.room; for (const n of this.nodes()) c.link(c.l.put($cp1(n.v), null), n.h, n.s); return c }
  $take () { const c = this.$fresh(); c.$set(this); Object.assign(this, { m: new Map(), l: new List(this.t), b: 1, room: 0, first: new Map() }); return c }
  $set (o) { this.m = o.m; this.l = o.l; this.b = o.b; this.room = o.room; this.first = o.first; return this }
  $eq (o) { return this.l.n === o.l.n && [...this.l].every(v => { const n = o.node(this.pairs ? v.first : v); return n && $eq(n.v, v) }) }
  $view () { return this.pairs ? { map: [...this.l] } : this.many ? { items: [...this.l], t: this.t.n } : { set: [...this.l], t: this.t.n } }
  node (k) { const b = this.m.get(this.slot(k)); return b ? b.find(n => !this.hash || $eq(this.key(n), k)) || null : null }
  nodes () { const a = []; for (let n = this.l.head; n; n = n.next) a.push(n); return a }
  $next (n) { return n.next }
  $prev (n) { return this.l.$prev(n) }
  bucket (h) { return typeof h === 'number' && h >= 0 ? h % this.b : Number(as64(BigInt(h)) % BigInt(this.b)) }
  link (n, h, s) { n.h = h; n.s = s; const at = this.bucket(h); if (!this.first.has(at)) this.first.set(at, n); const b = this.m.get(s); if (b) b.push(n); else this.m.set(s, [n]); return n }
  sized (n) { const b = n < 14 ? SMALL[n] : PRIMES.find(p => p >= n); if (n) this.room = b; return b }
  grow (extra) {
    if (this.l.n + extra <= this.room) return
    const want = Math.max(this.l.n + extra, this.room ? 0 : 11)
    if (want >= this.b) this.rehash(this.sized(Math.max(want + 1, this.b * 2)))
    else this.room = this.b
  }
  rehash (b) {
    const all = this.nodes()
    this.b = b
    this.first = new Map()
    this.l.head = this.l.tail = null
    this.l.n = 0
    let last = null
    let was = -1
    for (const n of all) {
      const at = this.bucket(n.h)
      const before = this.many && at === was ? last.next : this.first.get(at) || this.l.head
      n.prev = before ? before.prev : this.l.tail
      n.next = before
      if (n.prev) n.prev.next = n; else this.l.head = n
      if (before) before.prev = n; else this.l.tail = n
      this.l.n++
      if (!(this.many && at === was)) this.first.set(at, n)
      last = n
      was = at
    }
  }
  add_ (v) {
    const k = this.pairs ? v.first : v
    const old = this.node(k)
    if (old && !this.many) return [new Spot(this, old), false]
    const h = this.hash ? this.hash(k) : $h(k, this.pairs ? this.kv[0] : this.t.n)
    this.grow(1)
    const at = this.bucket(h)
    const same = old && this.m.get(this.slot(k)).reduce((a, n) => { if (this.hash && !$eq(this.key(n), k)) return a; for (let x = n; x; x = x.next) if (x === a) return n; return a }, old)
    const before = same || this.first.get(at) || this.l.head
    const n = this.l.put(v, before)
    if (!same || this.first.get(at) === same) this.first.set(at, n)
    return [new Spot(this, this.link(n, h, this.slot(k))), true]
  }
  drop_ (n) {
    const b = this.m.get(n.s).filter(x => x !== n)
    if (b.length) this.m.set(n.s, b); else this.m.delete(n.s)
    const at = this.bucket(n.h)
    if (this.first.get(at) === n) { if (n.next && this.bucket(n.next.h) === at) this.first.set(at, n.next); else this.first.delete(at) }
    this.l.cut(n)
    n.dead = true
  }
  insertR (b, e) { this.all(range(b, e).map($cp1)) }
  insertL (v) { this.all(v.a) }
  all (items) { if (this.many && items.length) { if (this.b === 1) this.rehash(this.sized(items.length)); else this.grow(items.length) } for (const x of items) this.add_(x) }
  size () { return this.l.n }
  empty () { return !this.l.n }
  begin () { return new Spot(this, this.l.head) }
  end () { return new Spot(this, null) }
  clear () { this.l.clear(); this.m = new Map(); this.first = new Map() }
  reserve (n) { const b = this.sized(Math.max(Number(n), this.l.n)); if (b !== this.b) this.rehash(b) }
  bucket_count () { return this.b }
  $at (k) { return new At((this.node(k) || this.add_(new Pair($cp1(k), $zero(this.vt), this.kv))[0].n).v, 'second') }
  at (k) { const n = this.node(k); return n ? new At(n.v, 'second') : $throw('out_of_range', 'unordered_map::at: key not found') }
  find (k) { return new Spot(this, this.node(k)) }
  count (k) { return this.many ? (this.m.get(this.slot(k)) || []).filter(n => !this.hash || $eq(this.key(n), k)).length : this.node(k) ? 1 : 0 }
  contains (k) { return !!this.node(k) }
  eraseK (k) { let c = 0; for (let n; (n = this.node(k)); c++) this.drop_(n); return c }
  erase (it) { if (!it.n) crash('erase was given the end, which holds no item'); if (it.n.dead) crash('this iterator points at an item that was erased'); const { next } = it.n; this.drop_(it.n); return new Spot(this, next) }
  swap (o) { const c = this.$take(); this.$set(o); o.$set(c) }
}
for (const m of ['insert', 'insert1', 'insertH', 'put', 'try_', 'eraseR']) Hashed.prototype[m] = Sorted.prototype[m]

// ---- stack, queue, priority_queue
class Holder {
  constructor (t, a = []) { this.t = t; this.a = a }
  get $val () { return true }
  $copy () { charge(this.a.length); const c = new this.constructor(this.t, this.a.map($cp1)); c.lt = this.lt; return c }
  $take () { const c = new this.constructor(this.t, this.a); c.lt = this.lt; this.a = []; return c }
  $set (o) { this.a = o.a; if (o.lt) this.lt = o.lt; return this }
  $view () { return { items: this.a, t: this.t.n } }
  size () { return this.a.length }
  empty () { return !this.a.length }
  swap (o) { [this.a, o.a] = [o.a, this.a] }
  push (v) { this.a.push(v) }
}
export class Stack extends Holder {
  top () { return this.a.length ? new At(this.a, this.a.length - 1) : crash('top() was used on an empty stack') }
  pop () { if (!this.a.length) crash('pop() was used on an empty stack'); this.a.pop() }
}
export class Queue extends Holder {
  front () { return this.a.length ? new At(this.a, 0) : crash('front() was used on an empty queue') }
  back () { return this.a.length ? new At(this.a, this.a.length - 1) : crash('back() was used on an empty queue') }
  pop () { if (!this.a.length) crash('pop() was used on an empty queue'); this.a.shift() }
}
const up = (a, i, v, lt) => { while (i > 0) { const p = (i - 1) >> 1; charge(1); if (!lt(a[p], v)) break; a[i] = a[p]; i = p } a[i] = v }
const down = (a, n, v, lt, i = 0) => {
  const top = i
  for (let c; (c = 2 * i + 2) <= n; i = c) { if (c === n || lt(a[c], a[c - 1])) c--; charge(1); a[i] = a[c] }
  while (i > top) { const p = (i - 1) >> 1; if (!lt(a[p], v)) break; a[i] = a[p]; i = p }
  a[i] = v
}
const heapify = (a, lt) => { for (let i = (a.length >> 1) - 1; i >= 0; i--) down(a, a.length, a[i], lt, i) }
export class Heap extends Holder {
  static of (t, lt, items = []) { const h = new Heap(t, items); h.lt = lt; heapify(h.a, lt); return h }
  push (v) { up(this.a, this.a.length, v, this.lt) }
  top () { return this.a.length ? new At(this.a, 0) : crash('top() was used on an empty priority_queue') }
  pop () { if (!this.a.length) crash('pop() was used on an empty priority_queue'); const v = this.a.pop(); if (this.a.length) down(this.a, this.a.length, v, this.lt) }
}
export const $itemsOf = (b, e) => { const r = range(b, e).map($cp1); charge(r.length); return r }

export class Bits extends Vec {
  constructor (t, a) { super({ n: 'bool' }, a, true) }
  static make (n, v = 0) { const a = []; for (let i = 0n; i < n; i++) a.push((BigInt(v) >> i & 1n) === 1n); return new Bits(null, a) }
  static text (n, s) { const a = Array(n).fill(false); s.a.forEach((c, i) => { a[s.a.length - 1 - i] = c === 49 }); return new Bits(null, a) }
  $copy () { return new Bits(null, this.a.slice()) }
  count () { charge(1); return this.a.filter(Boolean).length }
  any () { return this.a.includes(true) }
  none () { return !this.any() }
  all () { return !this.a.includes(false) }
  test (i) { return $ix(this, i) }
  set (i, v = true) { if (i === undefined) this.a.fill(true); else $sx(this, i, v); return this }
  reset (i) { if (i === undefined) this.a.fill(false); else $sx(this, i, false); return this }
  flip (i) { if (i === undefined) this.a.forEach((x, k) => { this.a[k] = !x }); else $sx(this, i, !$ix(this, i)); return this }
  to_string () { return $t([...this.a].reverse().map(x => x ? '1' : '0').join('')) }
  to_ulong () { return U(BigInt('0b' + [...this.a].reverse().map(x => x ? '1' : '0').join(''))) }
  op (k, o) { return new Bits(null, this.a.map((x, i) => k === '&' ? x && o.a[i] : k === '|' ? x || o.a[i] : x !== o.a[i])) }
  shl (n) { return new Bits(null, this.a.map((x, i) => i >= n ? this.a[i - Number(n)] : false)) }
  shr (n) { return new Bits(null, this.a.map((x, i) => this.a[i + Number(n)] || false)) }
}

// ---- errors a program can throw and catch
const UP = { runtime_error: 'exception', logic_error: 'exception', bad_alloc: 'exception', invalid_argument: 'logic_error', out_of_range: 'logic_error', domain_error: 'logic_error', length_error: 'logic_error', bad_optional_access: 'exception', overflow_error: 'runtime_error', underflow_error: 'runtime_error', range_error: 'runtime_error', exception: null }
export class Exc {
  constructor (n, m) { this.n = n; this.m = m }
  get $val () { return true }
  $copy () { return new Exc(this.n, this.m) }
  $set (o) { this.n = o.n; this.m = o.m; return this }
  $view () { return { name: this.n, fields: [['what', $t(this.what_()), 'x']] } }
  what_ () { return this.m === undefined ? this.n === 'bad_optional_access' ? this.n : `std::${this.n}` : String(this.m) }
  what () { return $cs(this.what_()) }
}
export const $isa = (v, n) => { let k = v?.$exc ? v.$exc() : v instanceof Exc ? v.n : null; while (k) { if (k === n) return true; k = UP[k] } return false }
export const $throw = (n, m) => { throw new Thrown(new Exc(n, m), 'x') }
export const $th = (v, key) => { throw new Thrown(v, key) }
export function $caught (e) {
  if (e instanceof Thrown) return e
  throw e
}
export function $said (e) {
  if (e instanceof RangeError && /stack/i.test(e.message)) return 'the calls went too deep'
  if (!(e instanceof Thrown)) return e?.message ?? String(e)
  const v = e.value
  if (v?.$exc) return `${v.constructor.$name}: ${text(upto0(v.$what()))}`
  if (v instanceof Exc) return `${v.n}: ${v.what_()}`
  return `the code threw ${v instanceof Str ? JSON.stringify(text(v.a)) : e.key === 'char*' ? JSON.stringify(text(upto0(v))) : v?.constructor?.$name ? `a ${v.constructor.$name}` : e.key === 'char' ? `'${String.fromCharCode(v)}'` : v} and nothing caught it`
}

// Every struct and class written in the code builds on this.
const asObject = {
  $copy () { const o = new this.constructor(); for (const k of this.constructor.$names) o[k] = $cp1(this[k]); return o },
  $take () { const o = new this.constructor(); for (const k of this.constructor.$names) { const v = this[k]; o[k] = v !== null && typeof v === 'object' && v.$val && v.$take && this.constructor.$own.includes(k) ? v.$take() : v } return o },
  $set (o) { for (const k of this.constructor.$names) this[k] = o[k]; return this },
  $view () { const { $names, $tags, $name } = this.constructor; return { name: $name, fields: $names.map((k, i) => [k.replace(/\$\d*$/, ''), this[k], $tags[i]]) } },
  $parts () { const v = this.constructor.$names.map(k => this[k]); return [v.length, v] }
}
export class Obj {}
export class ObjX extends Exc {}
for (const C of [Obj, ObjX]) Object.assign(C.prototype, asObject)
Object.defineProperty(Obj.prototype, '$val', { value: true })
Exc.prototype.$what = Exc.prototype.what
export const $quit = e => !(e instanceof Thrown)
export const $again = e => { throw e }
export const $free = p => { if (p !== null) $del(p, false) }
export const $drops = (v, f) => { for (const x of v instanceof List ? v : [...v.a].reverse()) if (x !== null && x !== undefined) f(x) }
// A class with several parents extends the first one and borrows the methods of the others.
export const $kin = (v, C) => v instanceof C || !!v?.constructor?.$ups?.has(C)
export function $mix (C, others, twins, ups) {
  if (others.length) C.$ups = new Set(ups)
  for (const o of others) for (let p = o.prototype; p && p !== Obj.prototype && p !== ObjX.prototype; p = Object.getPrototypeOf(p)) for (const k of Object.getOwnPropertyNames(p)) {
    if (k === 'constructor' || k[0] === '$') continue
    // The version from the class further down wins, wherever it sits.
    const D = p.$from?.get(k) || p.constructor
    let H = C.prototype
    while (H && !Object.hasOwn(H, k)) H = Object.getPrototypeOf(H)
    const owner = H && (H.$from?.get(k) || H.constructor)
    if (owner === C || (owner && !$kin(D.prototype, owner))) continue
    Object.defineProperty(C.prototype, k, { value: p[k], configurable: true, writable: true })
    if (!Object.hasOwn(C.prototype, '$from')) Object.defineProperty(C.prototype, '$from', { value: new Map() })
    C.prototype.$from.set(k, D)
  }
  for (const [from, to] of twins) Object.defineProperty(C.prototype, from, { value: C.prototype[to], configurable: true, writable: true })
}
// A shared (virtual) parent is set up once, by the outermost class.
export function $once (o, name) { if (!o.$shared) Object.defineProperty(o, '$shared', { value: new Set(), enumerable: false }); if (o.$shared.has(name)) return false; o.$shared.add(name); return true }
export const $dyn = (p, C) => p !== null && $kin($o(p), C) ? p : null
export const $dynr = (v, C) => $kin(v, C) ? v : $throw('exception', 'std::bad_cast')
export const $swap = (a, b) => { const t = a.$take(); a.$set(b.$take()); b.$set(t) }
export const $agg = (o, vals) => { o.constructor.$names.forEach((k, i) => { if (i < vals.length) o[k] = vals[i] }); return o }

// ---- printing
const tie = (v, f) => { const x = Math.abs(v) * 10 ** f; return x < 2 ** 52 && x % 1 === 0.5 && Math.floor(x) % 2 === 0 }
export const fixed = (v, f) => {
  if (!Number.isFinite(v)) return v !== v ? 'nan' : v < 0 ? '-inf' : 'inf'
  let s = Math.abs(v) >= 1e21 ? BigInt(v).toString() + (f ? '.' + '0'.repeat(f) : '') : v.toFixed(Math.min(100, f))
  if (Math.abs(v) < 1e21 && f <= 3 && tie(v, f) && Number.isInteger(v * 2 ** 20)) s = (Math.sign(v) * Math.floor(Math.abs(v) * 10 ** f) / 10 ** f).toFixed(f)
  return Object.is(v, -0) || (v < 0 && s[0] !== '-') ? '-' + s.replace('-', '') : s
}
const expo = (v, f) => { const [m, e] = v.toExponential(f).split('e'); return `${m}e${e[0]}${e.slice(1).padStart(2, '0')}` }
export const general = (v, p, keep) => {
  if (!Number.isFinite(v)) return v !== v ? 'nan' : v < 0 ? '-inf' : 'inf'
  if (v === 0) return Object.is(v, -0) ? '-0' : '0'
  p = p || 1
  const e = Number(v.toExponential(p - 1).split('e')[1])
  const s = e < -4 || e >= p ? expo(v, p - 1) : fixed(v, p - 1 - e)
  return keep ? s : s.includes('e') ? s.replace(/\.?0+e/, 'e') : s.includes('.') ? s.replace(/\.?0+$/, '') : s
}
class Stream {
  constructor (sink) { this.sink = sink; this.reset() }
  reset () { this.p = 6; this.mode = ''; this.w = 0; this.c = ' '; this.b = false; this.base = 10; this.left = false; this.plus = false; this.line = '' }
  put (s) {
    if (this.w > s.length) s = this.left ? s.padEnd(this.w, this.c) : s.padStart(this.w, this.c)
    this.w = 0
    this.sink(s, this)
    return this
  }
}
const toLines = (s, me) => { charge(1); me.line += s; for (let k; (k = me.line.indexOf('\n')) >= 0;) { print([{ text: me.line.slice(0, k) }]); me.line = me.line.slice(k + 1) } }
export const out = new Stream(toLines)
export const err = new Stream(toLines)
export const $flush = () => { for (const s of [out, err]) if (s.line) { print([{ text: s.line }]); s.line = '' } }
export const $cout = out
export const $cerr = err
export const $w = (s, kind, v) => {
  switch (kind) {
    case 'char': return s.put(String.fromCharCode(v & 255))
    case 'bool': return s.put(s.b ? String(v) : v ? '1' : '0')
    case 'float': case 'double': { const t = s.mode === 'fixed' ? fixed(v, s.p) : s.mode === 'sci' ? expo(v, s.p) : general(v, s.p); return s.put(s.plus && v >= 0 ? '+' + t : t) }
    case 'text': return s.put(text(v.a))
    case 'cstr': return s.put(v === null ? crash('nullptr can’t be printed as text') : text(upto0(v)))
    case 'ptr': return s.put(v === null ? '0x0' : '0x' + (0x600000000000 + idOf(v)).toString(16))
    case 'bits': return s.put(String(v.to_string()))
  }
  return s.put(s.base === 10 ? (s.plus && v >= 0 ? '+' : '') + v : (v < 0 ? BigInt.asUintN(kind === 'll' ? 64 : 32, BigInt(v)) : v).toString(s.base))
}
export const $m = {
  endl: s => { const { w } = s; s.w = 0; s.sink('\n', s); s.w = w; return s },
  flush: s => s,
  fixed: s => { s.mode = 'fixed'; return s },
  scientific: s => { s.mode = 'sci'; return s },
  defaultfloat: s => { s.mode = ''; return s },
  boolalpha: s => { s.b = true; return s },
  noboolalpha: s => { s.b = false; return s },
  left: s => { s.left = true; return s },
  right: s => { s.left = false; return s },
  showpos: s => { s.plus = true; return s },
  hex: s => { s.base = 16; return s },
  oct: s => { s.base = 8; return s },
  dec: s => { s.base = 10; return s },
  setprecision: n => s => { s.p = n; return s },
  setw: n => s => { s.w = n; return s },
  setfill: c => s => { s.c = String.fromCharCode(c); return s }
}
export function $printf (f, args) {
  const from = text(upto0(f))
  let k = 0
  return from.replace(/%([-+ 0#]*)(\*|\d+)?(?:\.(\*|\d+))?(hh|h|ll|l|z|j|t|L)?([a-zA-Z%])/g, (all, flags, w, p, len, c) => {
    if (c === '%') return '%'
    if (w === '*') w = args[k++].v
    if (p === '*') p = args[k++].v
    if (k >= args.length) crash('printf has more % signs than values')
    const { v, t } = args[k++]
    const real = t === 'double' || t === 'float'
    if (('dicuxXo'.includes(c) && (real || typeof v === 'object')) || ('feEgG'.includes(c) && !real) || (c === 's' && t !== 'cstr')) crash(`printf was told %${len || ''}${c}, but the value is ${t === 'text' ? 'a string. Use .c_str()' : `of type ${t}`}`)
    let s
    if ('di'.includes(c)) s = String(len === 'll' || len === 'l' || len === 'z' ? v : $i32(typeof v === 'boolean' ? Number(v) : v))
    else if (c === 'u') s = String(len?.[0] === 'l' || len === 'z' ? $u64(v) : $i32(v) >>> 0)
    else if ('xXo'.includes(c)) { s = (len?.[0] === 'l' ? BigInt($u64(v)) : $i32(v) >>> 0).toString(c === 'o' ? 8 : 16); if (c === 'X') s = s.toUpperCase() } else if (c === 'c') s = String.fromCharCode(v & 255)
    else if (c === 's') { s = text(upto0(v)); if (p !== undefined) s = s.slice(0, p) } else if (c === 'f') s = fixed(v, Number(p ?? 6))
    else if (c === 'e') s = expo(v, Number(p ?? 6))
    else if (c === 'g') s = general(v, Number(p ?? 6))
    else if (c === 'p') s = v === null ? '0x0' : '0x' + (0x600000000000 + idOf(v)).toString(16)
    else crash(`DOSA doesn’t know %${c} in printf`)
    if ('dife'.includes(c) && flags.includes('+') && s[0] !== '-') s = '+' + s
    if (w > s.length) s = flags.includes('-') ? s.padEnd(w) : flags.includes('0') && c !== 's' ? (/^[-+]/.test(s) ? s[0] + s.slice(1).padStart(w - 1, '0') : s.padStart(w, '0')) : s.padStart(w)
    return s
  })
}
export const $print = (f, args) => { const s = $printf(f, args); out.sink(s, out); return s.length }

// ---- text streams
export class SS extends Stream {
  constructor (s) { super((x, me) => { charge(x.length); me.text += x }); this.text = s ? text(s.a) : ''; this.at = 0; this.fail = this.end = false }
  get $val () { return true }
  $view () { return this.text.slice(this.at) }
  str () { return $t(this.text) }
  strSet (s) { this.text = text(s.a); this.at = 0; this.end = false }
  clear () { this.fail = this.end = false }
  eof () { return this.end }
  wait () {}
  // A failed read. If the code never checks for it, the page says what went wrong.
  miss (kind) { this.fail = true; if (this.at >= this.text.length) this.end = true; void kind }
  get () { this.wait(); if (!this.fail && this.at < this.text.length) return this.text.charCodeAt(this.at++); this.miss(); return -1 }
  peek () { this.wait(); if (!this.fail && this.at < this.text.length) return this.text.charCodeAt(this.at); this.end = true; return -1 }
  ignore (n = 1, stop = -1) { this.wait(); for (let i = 0; i < n && this.at < this.text.length; i++) if (this.text.charCodeAt(this.at++) === stop) break; return this }
  skip () { this.wait(); while (/\s/.test(this.text[this.at] || '')) this.at++; return this }
}
// cin: the same stream, fed by what the user types.
class Keys extends SS {
  open (typed) { this.typed = typed; this.fail = this.end = false }
  get text () { return this.typed?.text ?? '' }
  set text (s) {}
  get at () { return this.typed?.at ?? 0 }
  set at (i) { if (this.typed) this.typed.at = i }
  wait () { this.typed.ask() }
  miss (kind) { super.miss(); this.typed.missed++; this.typed.trouble ||= this.end ? { short: true } : { bad: this.text.slice(this.at).trim().split(/\s+/)[0], kind } }
}
export const $cin = new Keys()
export const $ok = s => { if (s.fail && s.typed) s.typed.trouble = null; return !s.fail }
export function $scanf (f, args) {
  const from = text(upto0(f))
  const s = $cin
  s.wait()
  let done = 0
  let k = 0
  const parts = from.match(/%\*?\d*(?:ll|l|h)?[a-zA-Z%]|\s+|[^%\s]/g) || []
  for (const p of parts) {
    if (/^\s/.test(p)) { s.skip(); continue }
    if (p[0] !== '%') { s.skip(); if (s.text[s.at] !== p) return done; s.at++; continue }
    const [, drop, wide, len, c] = /^%(\*?)(\d*)(ll|l|h)?([a-zA-Z%])$/.exec(p)
    if (c !== 'c') s.skip()
    if (s.at >= s.text.length) { s.end = true; s.typed.missed++; return done || -1 }
    const m = (c === 'c' ? /^[^]/ : c === 's' ? /^\S+/ : 'di'.includes(c) || c === 'u' ? /^[-+]?\d+/ : 'feg'.includes(c) ? /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?/ : crash(`DOSA doesn’t know %${c} in scanf`)).exec(s.text.slice(s.at, s.at + (Number(wide) || 100000)))
    if (!m) { s.typed.trouble = { bad: s.text.slice(s.at).split(/\s/)[0], kind: c }; return done }
    s.at += m[0].length
    charge(c === 's' ? m[0].length : 1)
    if (drop) continue
    if (k >= args.length) crash('scanf has more % signs than places to put the values')
    const { v, t } = args[k++]
    const need_ = c === 's' || c === 'c' ? ['char'] : 'feg'.includes(c) ? [len === 'l' ? 'double' : 'float'] : len === 'll' || len === 'l' ? ['ll', 'ull'] : ['int', 'uint', 'short']
    if (!need_.includes(t)) crash(`scanf was told %${len || ''}${c}, but the place it should fill is of type ${t}`)
    if (c === 's') $cpy(v, $t(m[0]))
    else $p(v, c === 'c' ? m[0].charCodeAt(0) : 'feg'.includes(c) ? (t === 'float' ? Math.fround(Number(m[0])) : Number(m[0])) : t === 'int' ? $i32(Number(m[0])) : S(BigInt(m[0])))
    done++
  }
  return done
}
export function $rd (s, kind, old) {
  s.wait()
  while (/\s/.test(s.text[s.at] || '')) s.at++
  const find = kind === 'text' ? /\S+/y : kind === 'char' ? /\S/y : kind === 'double' || kind === 'float' ? /[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?/y : /[-+]?\d+/y
  find.lastIndex = s.at
  const m = s.fail ? null : find.exec(s.text)
  // At the very end nothing is written, so the variable keeps its old value.
  if (!m) { const over = s.at >= s.text.length; s.miss(kind); return over && old === undefined ? undefined : kind === 'text' || kind === 'char' ? old : old === null ? undefined : 0 }
  charge(kind === 'text' ? m[0].length : 1)
  s.at += m[0].length
  if (kind !== 'char' && s.at >= s.text.length) s.end = true
  return kind === 'text' ? $t(m[0]) : kind === 'char' ? m[0].charCodeAt(0) : kind === 'double' || kind === 'float' ? Number(m[0]) : fits(s, kind, BigInt(m[0]))
}
// A number too big for its type becomes the biggest one that fits, and the read counts as failed.
const RANGE = { int: [-(2n ** 31n), 2n ** 31n - 1n], short: [-32768n, 32767n], ll: [-(2n ** 63n), 2n ** 63n - 1n] }
function fits (s, kind, v) {
  const [low, high] = RANGE[kind] || [v, v]
  if (v >= low && v <= high) return S(v)
  s.miss(kind)
  return S(v < low ? low : high)
}
export function $line (s, to, by = 10) {
  s.wait()
  if (s.at >= s.text.length || s.fail) { s.miss('text'); to.a = row(CHAR); return s }
  const end = s.text.indexOf(String.fromCharCode(by), s.at)
  const part = s.text.slice(s.at, end < 0 ? undefined : end)
  charge(part.length)
  if (end < 0) s.end = true
  s.at = end < 0 ? s.text.length : end + 1
  to.a = codes(part)
  return s
}
export function $num (s, how, name) {
  const t = text(s.a)
  const m = (how === 'double' ? /^\s*[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?/ : /^\s*[-+]?\d+/).exec(t)
  if (!m) $throw('invalid_argument', `${name}: no conversion`)
  charge(m[0].length)
  if (how === 'double') return Number(m[0])
  const v = BigInt(m[0].trim())
  const bits = how === 'int' ? 32 : 64
  if (BigInt.asIntN(bits, v) !== v) $throw('out_of_range', `${name}: out of range`)
  return tidy(v)
}
export const $base = (s, base, name) => { const v = parseInt(text(s.a), base); return v !== v ? $throw('invalid_argument', `${name}: no conversion`) : v }
export const $toS = (kind, v) => $t(kind === 'double' || kind === 'float' ? fixed(v, 6) : String(typeof v === 'boolean' ? Number(v) : v))

// ---- algorithms
const order = (a, lt) => { charge(Math.ceil(a.length * Math.log2(Math.max(2, a.length)))); return a.sort((x, y) => lt(x, y) ? -1 : lt(y, x) ? 1 : 0) }
const bound = (b, e, ok) => { let n = b instanceof At ? e.i - b.i : spots(b, e).length; if (n < 0) crash('the start of this range is after its end'); let at = b; while (n > 0) { const h = n >> 1; const m = at.add(h); charge(1); if (ok($g(m))) { at = m.add(1); n -= h + 1 } else n = h } return at }
const each = (b, e, f) => { for (let it = b; !$same(it, e); it = it.add(1)) { charge(1); if (f($g(it), it)) return it } return e }
export const $a = {
  sort: (b, e, lt) => { write(b, order(range(b, e), lt)) },
  partial_sort: (b, m, e, lt) => { write(b, order(range(b, e), lt)) },
  nth_element: (b, m, e, lt) => { const a = range(b, e); charge(a.length - Math.ceil(a.length * Math.log2(Math.max(2, a.length)))); write(b, order(a, lt)) },
  is_sorted: (b, e, lt) => { const a = range(b, e); charge(a.length); return a.every((x, i) => !i || !lt(x, a[i - 1])) },
  reverse: (b, e) => { const a = range(b, e); charge(a.length); write(b, a.reverse()) },
  rotate: (b, m, e) => { const a = [...range(m, e), ...range(b, m)]; charge(a.length); write(b, a); return b.add(range(m, e).length) },
  max_element: (b, e, lt) => { let best = b; each(b, e, (x, it) => { if (lt($g(best), x)) best = it }); return best },
  min_element: (b, e, lt) => { let best = b; each(b, e, (x, it) => { if (lt(x, $g(best))) best = it }); return best },
  minmax_element: (b, e, lt) => new Pair($a.min_element(b, e, lt), $a.max_element(b, e, lt), ['it', 'it']),
  find: (b, e, v) => each(b, e, x => $eq(x, v)),
  find_if: (b, e, f) => each(b, e, x => f(x)),
  find_if_not: (b, e, f) => each(b, e, x => !f(x)),
  count: (b, e, v) => { let n = 0; each(b, e, x => { if ($eq(x, v)) n++ }); return n },
  count_if: (b, e, f) => { let n = 0; each(b, e, x => { if (f(x)) n++ }); return n },
  all_of: (b, e, f) => $same(each(b, e, x => !f(x)), e),
  any_of: (b, e, f) => !$same(each(b, e, x => f(x)), e),
  none_of: (b, e, f) => $same(each(b, e, x => f(x)), e),
  for_each: (b, e, f, ref) => { each(b, e, (x, it) => { f(ref ? it : x) }); return f },
  lower_bound: (b, e, v, lt) => bound(b, e, x => lt(x, v)),
  upper_bound: (b, e, v, lt) => bound(b, e, x => !lt(v, x)),
  equal_range: (b, e, v, lt) => new Pair($a.lower_bound(b, e, v, lt), $a.upper_bound(b, e, v, lt), ['it', 'it']),
  binary_search: (b, e, v, lt) => { const it = $a.lower_bound(b, e, v, lt); return !$same(it, e) && !lt(v, $g(it)) },
  accumulate: (b, e, v, f) => { each(b, e, x => { v = f(v, x) }); return v },
  partial_sum: (b, e, o, f) => { let v; const r = []; each(b, e, x => { v = v === undefined ? x : f(v, x); r.push(v) }); return $a.put(r, o) },
  inner_product: (b, e, c, v, f) => { each(b, e, x => { v = f(v, x, $g(c)); c = c.add(1) }); return v },
  iota: (b, e, v, next) => { each(b, e, (x, it) => { $p(it, v); v = next(v) }) },
  fill: (b, e, v) => { charge(e.i - b.i || 0); for (const s of spots(b, e)) s.a[s.i] = $cp1(v) },
  fill_n: (b, n, v) => { charge(Number(n)); $a.fill(b, b.add(n), v) },
  unique: (b, e, eq) => { const a = range(b, e); charge(a.length); const u = a.filter((x, i) => !i || !(eq || $eq)(a[i - 1], x)); write(b, u); return b.add(u.length) },
  remove: (b, e, v) => $a.remove_if(b, e, x => $eq(x, v)),
  remove_if: (b, e, f) => { const a = range(b, e); charge(a.length); const u = a.filter(x => !f(x)); write(b, u); return b.add(u.length) },
  replace: (b, e, v, w) => { each(b, e, (x, it) => { if ($eq(x, v)) $p(it, $cp1(w)) }) },
  partition: (b, e, f) => { const a = range(b, e); charge(a.length); const y = a.filter(x => f(x)); write(b, [...y, ...a.filter(x => !y.includes(x) || !f(x))]); return b.add(y.length) },
  put: (items, o) => o.push ? (o.push(items), o) : write(o, items),
  copy: (b, e, o) => { const a = range(b, e).map($cp1); charge(a.length); return $a.put(a, o) },
  copy_if: (b, e, o, f) => { const a = range(b, e); charge(a.length); return $a.put(a.filter(x => f(x)).map($cp1), o) },
  transform: (b, e, o, f) => { const a = range(b, e); charge(a.length); return $a.put(a.map(x => f(x)), o) },
  transform2: (b, e, c, o, f) => { const a = range(b, e); charge(a.length); return $a.put(a.map(x => { const r = f(x, $g(c)); c = c.add(1); return r }), o) },
  merge: (b, e, c, d, o, lt) => $a.put(order([...range(b, e), ...range(c, d)], lt), o),
  set_union: (b, e, c, d, o, lt) => { const y = range(c, d); const x = range(b, e); charge(x.length + y.length); return $a.put(order([...x, ...y.filter(v => !x.some(w => $eq(v, w)))], lt), o) },
  set_intersection: (b, e, c, d, o, lt) => { const y = range(c, d); const x = range(b, e); charge(x.length + y.length); return $a.put(x.filter(v => y.some(w => $eq(v, w))), o) },
  set_difference: (b, e, c, d, o, lt) => { const y = range(c, d); const x = range(b, e); charge(x.length + y.length); return $a.put(x.filter(v => !y.some(w => $eq(v, w))), o) },
  equal: (b, e, c) => { let ok = true; each(b, e, x => { ok = $eq(x, $g(c)); c = c.add(1); return !ok }); return ok },
  next_permutation: (b, e, lt) => { const a = range(b, e); charge(1); let i = a.length - 2; while (i >= 0 && !lt(a[i], a[i + 1])) i--; if (i < 0) { write(b, a.reverse()); return false } let j = a.length - 1; while (!lt(a[i], a[j])) j--; [a[i], a[j]] = [a[j], a[i]]; write(b, [...a.slice(0, i + 1), ...a.slice(i + 1).reverse()]); return true },
  prev_permutation: (b, e, lt) => $a.next_permutation(b, e, (x, y) => lt(y, x)),
  make_heap: (b, e, lt) => { const a = range(b, e); heapify(a, lt); write(b, a) },
  push_heap: (b, e, lt) => { const a = range(b, e); up(a, a.length - 1, a.at(-1), lt); write(b, a) },
  pop_heap: (b, e, lt) => { const a = range(b, e); const top = a[0]; const v = a.pop(); if (a.length) down(a, a.length, v, lt); write(b, [...a, top]) },
  distance: (b, e) => b instanceof At ? $gap(e, b) : spots(b, e).length,
  back: (c, how) => ({ push: items => { for (const x of items) c[how](x) } }),
  iter_swap: (a, b) => { const t = $g(a); $p(a, $g(b)); $p(b, t) },
  swap_ranges: (b, e, c) => { for (const s of spots(b, e)) { $a.iter_swap(s, c); c = c.add(1) } }
}
export const $gcd = (a, b) => { if (typeof a === 'bigint' || typeof b === 'bigint') { a = BigInt(a); b = BigInt(b); while (b) { charge(1);[a, b] = [b, a % b] } return tidy(a < 0n ? -a : a) } while (b) { charge(1);[a, b] = [b, a % b] } return Math.abs(a) }
export const $abs = a => a < 0 ? $ssub(0, a) : a
export const $max = (a, b, lt) => lt(a, b) ? b : a
export const $min = (a, b, lt) => lt(b, a) ? b : a
export const $maxn = (a, b) => a < b ? b : a
export const $minn = (a, b) => b < a ? b : a
export const $pow = (a, b) => a === 1 || (a === -1 && !Number.isFinite(b)) ? 1 : Number.isInteger(a) && Number.isInteger(b) && b >= 0 && b < 1100 ? Number(BigInt(a) ** BigInt(b)) : a ** b
export const $round = x => { const r = Math.sign(x) * Math.floor(Math.abs(x)); return Math.abs(x - r) >= 0.5 ? r + Math.sign(x) : r }
export const $inf = x => x === Infinity || x === -Infinity
export const $ctz = v => { v = BigInt(v); if (!v) return 32; let n = 0; while (!(v & 1n)) { v >>= 1n; n++ } return n }
export const $clz = v => 64 - (v ? BigInt(v).toString(2).length : 0)
export const $assert = (ok, what) => { if (!ok) crash(`assert(${what}) failed`) }
export const $cpy = (p, s) => { const a = alive(p); if (p.i + s.a.length >= a.length) crash('this text doesn’t fit in the array'); s.a.forEach((c, k) => { a[p.i + k] = c }); a[p.i + s.a.length] = 0; return p }
export const $ei = (a, i) => { if (a.$old || a.$dead || i >= a.length) crash('the container changed size while the loop was walking through it'); const x = a[i]; return x === undefined ? crash(`position ${i} was never given a value`) : x }
export const $in = (s, kind, f) => { const v = $rd(s, kind); if (v !== undefined) f(v); return s }
const between = (c, a, b) => c >= a.charCodeAt(0) && c <= b.charCodeAt(0)
const yes = f => c => f(c) ? 1 : 0
const [upper, lower, digit] = [c => between(c, 'A', 'Z'), c => between(c, 'a', 'z'), c => between(c, '0', '9')]
export const $is = { alpha: yes(c => upper(c) || lower(c)), digit: yes(digit), alnum: yes(c => upper(c) || lower(c) || digit(c)), space: yes(c => c === 32 || (c >= 9 && c <= 13)), upper: yes(upper), lower: yes(lower), punct: yes(c => c > 32 && c < 127 && !upper(c) && !lower(c) && !digit(c)), xdigit: yes(c => digit(c) || between(c, 'a', 'f') || between(c, 'A', 'F')), toUpper: c => lower(c) ? c - 32 : c, toLower: c => upper(c) ? c + 32 : c }
export const $pop = v => { v = BigInt.asUintN(64, BigInt(v)); let n = 0; while (v) { n++; v &= v - 1n } return n }
export const $call = (f, name) => f || crash(`${name} is an empty function`)
export const $memset = (p, v, n, size) => { const a = alive(p); charge(Number(n) / size); const go = (a, from, count) => { for (let i = from; i < Math.min(a.length, from + count); i++) { if (a[i] instanceof Vec) go(a[i].a, 0, a[i].a.length); else a[i] = typeof a[i] === 'boolean' ? !!v : v } }; go(a, p.i, a[0] instanceof Vec ? a.length : Number(n) / size); return p }
// The generator every C++ compiler shares.
export class Twister {
  constructor (seed = 5489) { this.s = [seed >>> 0]; for (let i = 1; i < 624; i++) { const x = this.s[i - 1] ^ (this.s[i - 1] >>> 30); this.s[i] = (Math.imul(1812433253, x) + i) >>> 0 } this.i = 624 }
  get $val () { return true }
  $view () { return { name: 'random', fields: [] } }
  next () {
    if (this.i === 624) { for (let k = 0; k < 624; k++) { const y = (this.s[k] & 0x80000000) | (this.s[(k + 1) % 624] & 0x7fffffff); this.s[k] = (this.s[(k + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0)) >>> 0 } this.i = 0 }
    let y = this.s[this.i++]
    y ^= y >>> 11; y ^= (y << 7) & 0x9d2c5680; y ^= (y << 15) & 0xefc60000; y ^= y >>> 18
    return y >>> 0
  }
}
let seed = 1
export const $rand = () => (seed = Number(BigInt(seed) * 16807n % 2147483647n))
export const $srand = s => { seed = Number(s) || 1 }

// ---- what the page draws
const char = c => ({ p: `'${{ 0: '\\0', 10: '\\n', 9: '\\t' }[c] || (c < 0 ? '?' : String.fromCharCode(c))}'`, t: 'char' })
class Shown { constructor (v, t) { this.v = v; this.t = t } }
export const $bx = (t, v) => v === undefined || v === null || !['char', 'double', 'float', 'ptr', 'it', 'arr'].includes(t) ? v : new Shown(v, t)
const box = (t, v) => v === undefined ? { p: '?', t: 'unset' } : $bx(t, v)
const some = (items, t) => { const a = items.length > 61 ? items.slice(0, 60) : items; const out = Array.from(a, x => box(t, x)); if (items.length > 61) out.full = items.length; return out }
export function view (v) {
  if (typeof v === 'bigint') return { p: String(v), t: 'number' }
  if (typeof v === 'function') return { p: 'function' }
  if (typeof v !== 'object' || v === null) return v
  if (v instanceof Shown) {
    if (v.t === 'char') return char(v.v)
    if (v.t === 'double' || v.t === 'float') { const s = String(v.v); return { p: /^-?\d+$/.test(s) ? s + '.0' : s === 'Infinity' ? 'inf' : s === '-Infinity' ? '-inf' : s === 'NaN' ? 'nan' : s, t: 'number' } }
    return view(v.v)
  }
  if (v instanceof At) {
    const { a, i } = v
    if (a.$dead || a.$old) return { p: a.$dead ? 'deleted memory' : 'old memory' }
    if (a instanceof Cell) { const x = a[0]; return x === undefined ? { p: '→ ?' } : { p: '→ ' + brief($bx(a.t, x)) } }
    if (!Array.isArray(a)) return { p: '→ ' + brief(a[i]) }
    if (a.$text) return text(a.slice(i, -1))
    if (i === 0 && a.length > 1) return some(a, a[0]?.t?.n)
    return { p: i >= a.length ? '→ the end' : `→ position ${i}: ${brief(a[i])}` }
  }
  if (v instanceof Spot) return { p: v.n === null ? '→ the end' : v.n?.dead ? '→ erased' : '→ ' + brief(v.n.v) }
  if (v instanceof Back) return { p: 'going backwards' }
  if (v.$dead) return { p: 'deleted memory' }
  const w = v.$view?.()
  if (w === undefined || typeof w === 'string') return w === undefined ? v : w
  if (w.p !== undefined) return w
  if (w.only) return view(box(...w.only))
  if (w.items) return some(w.items, w.t)
  if (w.set) return new Set([...w.set].slice(0, 61).map(x => box(w.t, x)))
  if (w.map) return new Map(w.map.slice(0, 61).map(p => [box(p.t[0], p.first), box(p.t[1], p.second)]))
  return { name: w.name, fields: w.fields.map(([k, x, t]) => [k, box(t, x)]) }
}
function brief (x) {
  const w = view(x)
  if (w === null) return 'nullptr'
  if (typeof w === 'string') return JSON.stringify(w)
  if (typeof w !== 'object') return String(w)
  if (w.p !== undefined) return w.p
  if (Array.isArray(w)) return `[${w.length} items]`
  if (w.fields) return `{${w.fields.slice(0, 3).map(([, y]) => { const z = view(y); return z !== null && typeof z === 'object' && z.p === undefined ? '…' : brief(y) }).join(', ')}}`
  return 'object'
}
export function parts (v) {
  if (Array.isArray(v)) return v.$dead ? [0, []] : v.$s ? [v.length, []] : null
  if (v instanceof At) return [0, [v.a instanceof Cell || !v.a ? null : v.a]]
  if (v instanceof Bits) return [1, []]
  if (v instanceof Vec) return [0, [v.a]]
  if (v instanceof Pair) return [2, [v.first, v.second]]
  if (v instanceof Tup) return [v.v.length, v.v]
  if (v instanceof List) return [v.n, [...v]]
  if (v instanceof Sorted) return [v.a.length, v.a.map(n => n.v)]
  if (v instanceof Hashed) return [v.l.n, [...v.l]]
  if (v instanceof Holder) return [v.a.length, v.a]
  if (v instanceof SS) return [v.text.length, []]
  if (v instanceof Spot || v instanceof Back || v instanceof Stream || v instanceof Exc || v instanceof Shown || v instanceof Twister) return [0, []]
  if (v.$dead) return [0, []]
  return v.$parts ? v.$parts() : null
}
export function alike (a, b, depth = 0) {
  if (a === b) return true
  ;[a, b] = [view(a), view(b)]
  if (typeof a === 'number' && typeof b === 'number') return a === b || Math.abs(a - b) < 1e-9
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || depth > 3000) return a === b
  if ('p' in a || 'p' in b) return a.p === b.p || (a.t === 'number' && b.t === 'number' && Math.abs(a.p - b.p) <= 1e-5 * Math.max(1, Math.abs(b.p)))
  if (Array.isArray(a) && Array.isArray(b)) return (a.full || a.length) === (b.full || b.length) && a.every((x, i) => alike(x, b[i], depth + 1))
  if (a instanceof Set && b instanceof Set) return a.size === b.size && [...a].every(x => [...b].some(y => alike(x, y, depth + 1)))
  if (a instanceof Map && b instanceof Map) return a.size === b.size && [...a].every(([k, v]) => [...b].some(([j, w]) => alike(k, j, depth + 1) && alike(v, w, depth + 1)))
  return !!a.fields && !!b.fields && a.fields.length === b.fields.length && a.fields.every(([k, x], i) => k === b.fields[i][0] && alike(x, b.fields[i][1], depth + 1))
}

// Turns simple input such as [3, 8] or linked([1, 2]) into the C++ value the code asks for.
export function $lit (v, t) {
  // Making the input isn't part of the code's own work.
  const kept = charge
  charge = () => {}
  try { return fit(v, t) } finally { charge = kept }
}
function fit (v, t) {
  const wrong = () => { throw new Crash('this input doesn’t fit the type the function asks for') }
  if (v instanceof Str && t.n !== 'string' && t.n !== 'chars') v = text(v.a)
  switch (t.n) {
    case 'bool': return typeof v === 'boolean' ? v : typeof v === 'number' ? v !== 0 : wrong()
    case 'char': return typeof v === 'string' && v.length === 1 ? v.charCodeAt(0) : typeof v === 'number' ? (v >= 0 && v <= 9 ? 48 + v : v) : wrong()
    case 'int': return typeof v === 'number' && Number.isInteger(v) ? v : typeof v === 'bigint' || typeof v === 'boolean' ? Number(v) : typeof v === 'string' && v.length === 1 ? v.charCodeAt(0) : wrong()
    case 'double': case 'float': return typeof v === 'number' ? v : wrong()
    case 'string': { if (v instanceof Str) return v; if (typeof v !== 'string') return wrong(); const s = $t(v); input(s.a); return input(s) }
    case 'chars': { if (v instanceof Str) v = text(v.a); if (typeof v !== 'string') return wrong(); const p = $cs(v); input(p.a); return p }
    case 'pair': return Array.isArray(v) && v.length === 2 ? input(new Pair($lit(v[0], t.of[0]), $lit(v[1], t.of[1]), t.t)) : wrong()
    case 'ptr': {
      if (v === null || (t.c && Array.isArray(v) && !v.length)) return null
      if (Array.isArray(v) && t.of) { const a = v.map(x => $lit(x, t.of)); if (plainKinds.has(t.of.n)) a.$s = true; input(a); return new At(a, 0) }
      if (typeof v !== 'object' || !t.c) return wrong()
      return nodes(v, t.c())
    }
  }
  if (t.c && t.c().$opt) { const o = t.make(); if (v !== null && v !== undefined && !(Array.isArray(v) && !v.length)) { o.on = true; o.kept = $lit(v, t.c().$opt()) } return o }
  if (v === null || v === undefined) return wrong()
  if (t.c && Array.isArray(v) && !v.length) return t.make()
  if (t.c) return typeof v === 'object' && !Array.isArray(v) ? nodes(v, t.c()) : wrong()
  if (typeof v === 'string' && t.of?.n === 'char') v = v.split('')
  if (!Array.isArray(v)) return wrong()
  const items = v.map(x => $lit(x, t.of))
  const made = t.build(items)
  if (Array.isArray(made.a)) input(made.a)
  return input(made)
}
// linked() and tree() make plain nodes, which are copied into the code's own node type.
function nodes (v, C) {
  const names = C.$names
  const links = names.filter(k => C.$links.includes(k))
  const value = names.find(k => !C.$links.includes(k))
  const [next] = [links.find(k => /next/i.test(k)) || links[0]]
  const [left, right] = [links.find(k => /^l/i.test(k)) || links[0], links.find(k => /^r/i.test(k)) || links[1]]
  const make = x => { const n = new C(); for (const k of names) if (C.$links.includes(k)) n[k] = null; n[value] = x; return input(n) }
  if (!('next' in v) && !('left' in v)) throw new Crash('this input doesn’t fit the type the function asks for')
  const root = make(v.val)
  const todo = [[v, root]]
  while (todo.length) {
    const [from, to] = todo.pop()
    for (const [a, b] of 'next' in from ? [['next', next]] : [['left', left], ['right', right]]) {
      if (from[a]) { to[b] = make(from[a].val); if (links.includes('prev') && a === 'next') to[b].prev = to; todo.push([from[a], to[b]]) }
    }
  }
  return root
}

export const types = { $Vec: Vec, $Deq: Deq, $Str: Str, $List: List, $Sorted: Sorted, $Hashed: Hashed, $Stack: Stack, $Queue: Queue, $Heap: Heap, $Bits: Bits, $Pair: Pair, $Tup: Tup, $SS: SS, $Exc: Exc, $Twister: Twister, $Obj: Obj, $ObjX: ObjX }
