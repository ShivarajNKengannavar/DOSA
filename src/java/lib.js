// Java's library, rebuilt so that order, hashing, overflow and printing match the real thing.
import { ERRORS } from './sigs.js'

let charge = () => {}
let print = () => {}
let nextHash = 1
let seed = 7n
export function begin (hooks) { ({ charge, print } = hooks); $typed.on = new Keys(hooks.typed); nextHash = 1; seed = 7n; hashes = new WeakMap() }
let hashes = new WeakMap()

// ---- values that need to remember their type once they leave a typed variable
export class Char { constructor (c) { this.c = c } }
export class Dbl { constructor (v, f) { this.v = v; this.f = f } }
const chars = []
export const $c = c => (chars[c] ||= new Char(c))
export const $d = v => new Dbl(v, false)
export const $f = v => new Dbl(v, true)

export class Throwable extends Error {
  constructor () { super(); this.msg = null; this.cause = null }
  $i () { return this }
  $i_said (m, c) { this.msg = m; this.cause = c || null; return this }
  $i_caused (c) { this.cause = c; this.msg = c ? $str(c) : null; return this }
  get message () { return String(this) }
  getMessage () { return this.msg }
  getCause () { return this.cause }
  printStackTrace () { print([{ text: $str(this) }]) }
  toString () { const m = this.getMessage(); return (this.constructor.$path || this.constructor.name) + (m === null ? '' : ': ' + m) }
}
const PLACE = { ConcurrentModificationException: 'java.util.', NoSuchElementException: 'java.util.', InputMismatchException: 'java.util.', EmptyStackException: 'java.util.', IOException: 'java.io.' }
export const errors = { Throwable }
for (const [name, up] of ERRORS) if (up) errors[name] = { [name]: class extends errors[up] {} }[name]
const fail = (name, m) => { const e = new errors[name](); if (m !== undefined) e.msg = m; throw e }
export const $err = fail
export function $wrap (e) {
  if (e instanceof Throwable) return e
  if (e?.halt) throw e
  if (e instanceof RangeError && /stack/i.test(e.message)) return new errors.StackOverflowError()
  if (e instanceof RangeError && /array|string/i.test(e.message)) return new errors.OutOfMemoryError()
  if (e instanceof TypeError && /null/.test(e.message)) return new errors.NullPointerException()
  return e
}
export const $nn = (v, why) => v === null || v === undefined ? fail('NullPointerException', why) : v
export const $def = (v, name) => v === undefined ? fail('IllegalStateException', `variable ${name} might not have been initialized`) : v

// ---- numbers
const L = x => BigInt.asIntN(64, x)
export const $L = L
export const $div = (a, b) => b === 0 ? fail('ArithmeticException', '/ by zero') : (a / b) | 0
export const $mod = (a, b) => b === 0 ? fail('ArithmeticException', '/ by zero') : (a % b) | 0
export const $divL = (a, b) => b === 0n ? fail('ArithmeticException', '/ by zero') : L(a / b)
export const $modL = (a, b) => b === 0n ? fail('ArithmeticException', '/ by zero') : a % b
export const $shrL = (a, b) => L(BigInt.asUintN(64, a) >> b)
export const $toInt = d => d !== d ? 0 : d >= 2147483647 ? 2147483647 : d <= -2147483648 ? -2147483648 : d | 0
export const $toLong = d => d !== d ? 0n : d >= 9223372036854775807 ? 9223372036854775807n : d <= -9223372036854775808 ? -9223372036854775808n : BigInt(Math.trunc(d))
const typeName = v => typeof v === 'number' ? 'Integer' : typeof v === 'bigint' ? 'Long' : typeof v === 'string' ? 'String' : typeof v === 'boolean' ? 'Boolean' : v instanceof Char ? 'Character' : v instanceof Dbl ? (v.f ? 'Float' : 'Double') : Array.isArray(v) ? 'array' : typeof v === 'function' ? 'lambda' : v.constructor.name
const badCast = (v, to) => fail('ClassCastException', `class ${typeName(v)} cannot be cast to class ${to}`)
export function $un (v, to) {
  if (v === null || v === undefined) fail('NullPointerException', 'the value is null, so it can’t become ' + (to === 'int' ? 'an ' : 'a ') + to)
  if (to === 'boolean') return typeof v === 'boolean' ? v : badCast(v, 'Boolean')
  if (to === 'char') return v instanceof Char ? v.c : badCast(v, 'Character')
  const n = v instanceof Char ? v.c : v instanceof Dbl ? v.v : v
  if (typeof n === 'number') {
    if (to === 'int' || to === 'short' || to === 'byte') return v instanceof Dbl ? badCast(v, 'Integer') : n
    if (to === 'long') return v instanceof Dbl ? badCast(v, 'Long') : BigInt(n)
    return n
  }
  if (typeof n === 'bigint') return to === 'long' ? n : to === 'double' || to === 'float' ? Number(n) : badCast(v, 'Integer')
  return badCast(v, to)
}
// Puts a plain value back into the shape its type needs. Used when a value's type is only known by its tag.
export const $box = (t, v) => t === 'char' ? $c(v) : t === 'double' ? $d(v) : t === 'float' ? $f(v) : v

const digits = v => {
  const [m, e] = v.toExponential().split('e')
  return [m.replace('.', ''), Number(e)]
}
function floatText (v) { for (let p = 1; p < 10; p++) { const t = Number(v.toPrecision(p)); if (Math.fround(t) === v) return t } return v }
export function $num (v, single) {
  if (v !== v) return 'NaN'
  if (v === Infinity || v === -Infinity) return v < 0 ? '-Infinity' : 'Infinity'
  if (v === 0) return Object.is(v, -0) ? '-0.0' : '0.0'
  const a = Math.abs(single ? floatText(v) : v)
  const sign = v < 0 ? '-' : ''
  if (a >= 1e-3 && a < 1e7) { const t = String(a); return sign + (t.includes('.') ? t : t + '.0') }
  const [d, e] = digits(a)
  return `${sign}${d[0]}.${d.slice(1) || '0'}E${e}`
}

// ---- text, equality, hashing and order for any value
export function $str (v) {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'string') return v
  if (v instanceof Char) return String.fromCharCode(v.c)
  if (v instanceof Dbl) return $num(v.v, v.f)
  if (v instanceof Throwable) { const t = v.toString(); const n = v.constructor.name; return n in errors ? (PLACE[n] || 'java.lang.') + t : t }
  if (typeof v !== 'object') return typeof v === 'function' ? 'Main$$Lambda@1b28cdfa' : String(v)
  if (Array.isArray(v)) return ({ int: '[I', long: '[J', double: '[D', char: '[C', boolean: '[Z' }[v.$] || '[Ljava.lang.Object;') + '@' + idHash(v).toString(16)
  return v.toString === Object.prototype.toString ? `${v.constructor.$path || v.constructor.name}@${($hash(v) >>> 0).toString(16)}` : v.toString()
}
const idHash = v => { if (!hashes.has(v)) hashes.set(v, (Math.imul(nextHash++, 0x2f6b41d5) ^ 0x1b6d3586) >>> 1); return hashes.get(v) }
export function $eq (a, b) {
  if (a === b) return true
  if (a === null || b === null || a === undefined || b === undefined) return false
  if (a instanceof Dbl) return b instanceof Dbl && Object.is(a.v, b.v)
  return typeof a === 'object' && !Array.isArray(a) && a.equals ? a.equals(b) : false
}
const textHash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h }
const longHash = v => Number(BigInt.asIntN(32, v ^ (BigInt.asUintN(64, v) >> 32n)))
const buffer = new DataView(new ArrayBuffer(8))
export function $hash (v) {
  if (v === null || v === undefined) return 0
  if (typeof v === 'number') return v
  if (typeof v === 'string') return textHash(v)
  if (v instanceof Char) return v.c
  if (typeof v === 'boolean') return v ? 1231 : 1237
  if (typeof v === 'bigint') return longHash(v)
  if (v instanceof Dbl) { if (v.f) { buffer.setFloat32(0, v.v); return buffer.getInt32(0) } buffer.setFloat64(0, v.v); return buffer.getInt32(0) ^ buffer.getInt32(4) }
  return v.hashCode ? v.hashCode() : idHash(v)
}
const order = (a, b) => a < b ? -1 : a > b ? 1 : 0
const byText = (a, b) => { const n = Math.min(a.length, b.length); for (let i = 0; i < n; i++) { const d = a.charCodeAt(i) - b.charCodeAt(i); if (d) return d } return a.length - b.length }
const byDouble = (a, b) => a < b ? -1 : a > b ? 1 : Object.is(a, b) ? 0 : a !== a ? (b !== b ? 0 : 1) : b !== b ? -1 : Object.is(a, -0) ? -1 : 1
export function $cmp (a, b) {
  if (a === null || b === null || a === undefined || b === undefined) fail('NullPointerException', 'can’t compare with null')
  if (typeof a === 'string' && typeof b === 'string') return byText(a, b)
  if (a instanceof Char && b instanceof Char) return a.c - b.c
  if (a instanceof Dbl && b instanceof Dbl) return byDouble(a.v, b.v)
  if (typeof a === typeof b && typeof a !== 'object') return order(a, b)
  if (a.compareTo) return a.compareTo(b)
  return typeof a === 'object' ? fail('ClassCastException', `class ${typeName(a)} cannot be cast to class java.lang.Comparable`) : badCast(b, typeName(a))
}
export const $anyCase = (a, b) => byText(a.toLowerCase(), b.toLowerCase())
// A lambda, or an object whose class provides the one method the library needs.
const METHODS = ['compare', 'apply', 'accept', 'test', 'get', 'applyAsInt', 'applyAsLong', 'applyAsDouble', 'run', 'call']
export function $fn (f) {
  if (typeof f === 'function' || f === null || f === undefined) return f
  const m = METHODS.find(x => typeof f[x] === 'function')
  return m ? (...a) => f[m](...a) : badCast(f, 'a function')
}
const comparator = f => f ? $fn(f) : $cmp

// ---- arrays
const ZERO = { int: 0, short: 0, byte: 0, char: 0, double: 0, float: 0, long: 0n, boolean: false }
export function $arr (type, sizes, k = 0) {
  const n = sizes[k]
  if (n < 0) fail('NegativeArraySizeException', String(n))
  if (n > 2e7) fail('OutOfMemoryError', 'Java heap space')
  const leaf = k === sizes.length - 1
  const a = []
  a.$ = leaf ? type : 'ref'
  const zero = leaf ? type in ZERO ? ZERO[type] : null : null
  for (let i = 0; i < n; i++) a[i] = leaf ? zero : $arr(type, sizes, k + 1)
  return a
}
export const $of = (type, a) => { a.$ = type; return a }
const outside = (a, i) => fail('ArrayIndexOutOfBoundsException', `Index ${i} out of bounds for length ${a.length}`)
export function $at (a, i, why) { if (a === null) fail('NullPointerException', why); return i >= 0 && i < a.length ? a[i] : outside(a, i) }
export function $set (a, i, v, why) { if (a === null) fail('NullPointerException', why); return i >= 0 && i < a.length ? (a[i] = v) : outside(a, i) }
// Arrays whose item type is only known while running.
const plainItem = (a, v) => a.$ in ZERO ? $un(v, a.$) : v
export const $atAny = (a, i, why) => $box($nn(a, why).$, $at(a, i, why))
export const $setAny = (a, i, v, why) => { $set($nn(a, why), i, plainItem(a, v), why); return v }
export const $upAny = (a, i, f, post, why) => { const old = $atAny(a, i, why); const now = f(old); a[i] = plainItem(a, now); return post ? old : now }
export function $up (a, i, f, post, why) { const old = $at(a, i, why); const now = f(old); a[i] = now; return post ? old : now }
export function $upf (o, k, f, post, why) { const old = $nn(o, why)[k]; const now = f(old); o[k] = now; return post ? old : now }

// ---- collections
const listed = (c, f) => { let s = '['; let first = true; for (const x of c.$all()) { s += (first ? '' : ', ') + (x === c ? '(this Collection)' : f(x)); first = false } return s + ']' }
export class Collection {
  $i () { return this }
  $i_sized (n) { if (n < 0) fail('IllegalArgumentException', 'Illegal Capacity: ' + n); return this.$i() }
  $i_from (c) { this.$i(); this.addAll(c); return this }
  isEmpty () { return this.size() === 0 }
  contains (x) { let n = 0; for (const y of this.$all()) { n++; if ($eq(x, y)) { charge(n); return true } } charge(n); return false }
  containsAll (c) { for (const x of $each(c)) if (!this.contains(x)) return false; return true }
  addAll (c) { let any = false; const all = [...$each(c)]; charge(all.length); for (const x of all) any = this.add(x) || any; return any }
  removeAll (c) { return this.removeIf(x => c.contains(x)) }
  retainAll (c) { return this.removeIf(x => !c.contains(x)) }
  removeIf (f) { f = $fn(f); const all = [...this.$all()]; charge(all.length); const out = all.filter(x => f(x)); for (const x of out) this.remove(x); return out.length > 0 }
  forEach (f) { f = $fn(f); for (const x of this[Symbol.iterator]()) f(x) }
  stream () { return new Stream([...this.$all()]) }
  toObjects () { charge(this.size()); return $of('ref', [...this.$all()]) }
  toArray () { return this.toObjects() }
  toArrayBy () { return this.toObjects() }
  iterator () { return new Iterator(this[Symbol.iterator](), x => this.remove(x)) }
  [Symbol.iterator] () { return this.$all() }
  toString () { charge(this.size()); return listed(this, $str) }
}
export class Iterator {
  constructor (it, drop) { this.it = it; this.drop = drop; this.now = undefined; this.ahead = null }
  peek () { return (this.ahead ||= this.it.next()) }
  hasNext () { return !this.peek().done }
  next () { const { done, value } = this.peek(); if (done) fail('NoSuchElementException'); this.ahead = null; this.now = value; return value }
  remove () { if (this.now === undefined) fail('IllegalStateException'); this.drop(this.now, this); this.now = undefined }
  $view () { return { p: 'iterator' } }
}
// Any Iterable, whether it is DOSA's or the user's own class.
export function $each (c) {
  if (c === null || c === undefined) fail('NullPointerException', 'can’t loop over null')
  if (c[Symbol.iterator]) return c
  const it = typeof c === 'function' ? c() : c.iterator()
  return { * [Symbol.iterator] () { while (it.hasNext()) yield it.next() } }
}

export class List extends Collection {
  constructor () { super(); this.a = []; this.mod = 0 }
  $at (i, n = this.a.length) { if (i < 0 || i >= n) fail('IndexOutOfBoundsException', `Index ${i} out of bounds for length ${n}`) }
  $grow () { this.mod++; if (this.fixed) fail('UnsupportedOperationException') }
  $all () { return this.a[Symbol.iterator]() }
  * [Symbol.iterator] () {
    const mod = this.mod
    for (let i = 0; i !== this.a.length; i++) { if (this.mod !== mod) fail('ConcurrentModificationException'); yield this.a[i] }
  }
  iterator () {
    const list = this
    let i = 0
    let last = -1
    let mod = this.mod
    const check = () => { if (list.mod !== mod) fail('ConcurrentModificationException') }
    return Object.assign(new Iterator(), {
      hasNext: () => i !== list.a.length,
      next: () => { check(); if (i >= list.a.length) fail('NoSuchElementException'); last = i; return list.a[i++] },
      remove: () => { if (last < 0) fail('IllegalStateException'); check(); list.removeAt(last); i = last; last = -1; mod = list.mod }
    })
  }
  size () { return this.a.length }
  add (x) { this.$grow(); this.a.push(x); return true }
  insert (i, x) { this.$grow(); if (i < 0 || i > this.a.length) fail('IndexOutOfBoundsException', `Index: ${i}, Size: ${this.a.length}`); charge(this.$shift(i)); this.a.splice(i, 0, x) }
  insertAll (i, c) { this.$grow(); const all = [...$each(c)]; charge(all.length + this.a.length - i); this.a.splice(i, 0, ...all); return all.length > 0 }
  $shift (i) { return this.a.length - i }
  $walk () {}
  get (i) { this.$at(i); this.$walk(i); return this.a[i] }
  set (i, x) { if (this.sealed) fail('UnsupportedOperationException'); this.$at(i); this.$walk(i); const old = this.a[i]; this.a[i] = x; return old }
  removeAt (i) { this.$grow(); this.$at(i); charge(this.$shift(i)); return this.a.splice(i, 1)[0] }
  remove (x) { if (this.fixed) this.$grow(); const i = this.indexOf(x); if (i < 0) return false; this.removeAt(i); return true }
  removeIf (f) { f = $fn(f); const n = this.a.length; charge(n); this.a = this.a.filter(x => !f(x)); if (this.a.length !== n) this.$grow(); return this.a.length !== n }
  clear () { this.$grow(); this.a.length = 0 }
  contains (x) { return this.indexOf(x) >= 0 }
  indexOf (x) { const i = this.a.findIndex(y => $eq(x, y)); charge(i < 0 ? this.a.length : i + 1); return i }
  lastIndexOf (x) { const i = this.a.findLastIndex(y => $eq(x, y)); charge(this.a.length - Math.max(0, i)); return i }
  subList (from, to) { if (from < 0) fail('IndexOutOfBoundsException', 'fromIndex = ' + from); if (to > this.a.length) fail('IndexOutOfBoundsException', 'toIndex = ' + to); if (from > to) fail('IllegalArgumentException', `fromIndex(${from}) > toIndex(${to})`); return new SubList(this, from, to) }
  sort (f) { if (this.sealed) fail('UnsupportedOperationException'); this.mod++; sortArray(this.a, f) }
  replaceAll (f) { f = $fn(f); charge(this.a.length); this.a = this.a.map(x => f(x)) }
  $some () { if (!this.a.length) fail('NoSuchElementException') }
  getFirst () { this.$some(); return this.a[0] }
  getLast () { this.$some(); return this.a.at(-1) }
  removeFirst () { this.$some(); return this.removeAt(0) }
  removeLast () { this.$some(); this.$grow(); return this.a.pop() }
  addFirst (x) { this.insert(0, x) }
  addLast (x) { this.add(x) }
  reversed () { charge(this.a.length); return $list([...this.a].reverse()) }
  ensureCapacity () {}
  trimToSize () {}
  hashCode () { return this.a.reduce((h, x) => (Math.imul(h, 31) + $hash(x)) | 0, 1) }
  equals (o) { if (!(o instanceof List)) return false; charge(this.a.length); return this.a.length === o.a.length && this.a.every((x, i) => $eq(x, o.a[i])) }
  $view () { return this.a }
}
// Changes made through a sublist also land in the list it came from.
class SubList extends List {
  constructor (base, from, to) { super(); this.base = base; this.from = from; this.a = base.a.slice(from, to) }
  $sync (was = this.a.length) { this.base.a.splice(this.from, was, ...this.a); this.base.$sync?.() }
}
for (const m of ['add', 'insert', 'insertAll', 'set', 'removeAt', 'removeIf', 'clear', 'sort', 'replaceAll', 'removeLast']) {
  SubList.prototype[m] = function (...args) { const was = this.a.length; const r = List.prototype[m].apply(this, args); this.$sync(was); return r }
}
export const $list = (a, fixed, sealed) => { const l = new ArrayList(); l.a = a; l.fixed = fixed; l.sealed = sealed; return l }
export class ArrayList extends List {}
export class Vector extends List {}
export class Stack extends Vector {
  push (x) { this.add(x); return x }
  pop () { if (!this.a.length) fail('EmptyStackException'); this.mod++; return this.a.pop() }
  peek () { if (!this.a.length) fail('EmptyStackException'); return this.a.at(-1) }
  search (x) { const i = this.lastIndexOf(x); return i < 0 ? -1 : this.a.length - i }
}
const DEQUE = {
  offer (x) { return this.add(x) },
  offerLast (x) { return this.add(x) },
  offerFirst (x) { this.addFirst(x); return true },
  addFirst (x) { this.$put(x); this.mod++; this.a.unshift(x) },
  push (x) { this.addFirst(x) },
  pollFirst () { if (!this.a.length) return null; this.mod++; return this.a.shift() },
  poll () { return this.pollFirst() },
  pollLast () { if (!this.a.length) return null; this.mod++; return this.a.pop() },
  peekFirst () { return this.a.length ? this.a[0] : null },
  peek () { return this.peekFirst() },
  peekLast () { return this.a.length ? this.a.at(-1) : null },
  removeFirst () { this.$some(); return this.pollFirst() },
  removeHead () { return this.removeFirst() },
  pop () { return this.removeFirst() },
  removeLast () { this.$some(); return this.pollLast() },
  element () { return this.getFirst() },
  descendingIterator () { return $list([...this.a].reverse()).iterator() },
  $put () {}
}
export class LinkedList extends List {
  $shift (i) { return Math.min(i, this.a.length - i) + 1 }
  $walk (i) { charge(Math.min(i, this.a.length - i)) }
}
Object.assign(LinkedList.prototype, DEQUE)
export class ArrayDeque extends List {}
Object.assign(ArrayDeque.prototype, DEQUE, {
  $put (x) { if (x === null) fail('NullPointerException') },
  add (x) { this.$put(x); this.mod++; this.a.push(x); return true },
  equals (o) { return this === o },
  hashCode () { return idHash(this) }
})

export class PriorityQueue extends Collection {
  constructor () { super(); this.a = []; this.f = $cmp; this.mod = 0 }
  $i_by (f) { this.f = comparator(f); return this }
  $i_sizedBy (n, f) { return this.$i_by(f) }
  $i_from (c) { if (c instanceof PriorityQueue) this.f = c.f; this.a = [...$each(c)]; charge(this.a.length); for (let i = (this.a.length >>> 1) - 1; i >= 0; i--) this.$down(i, this.a[i]); return this }
  $all () { return this.a[Symbol.iterator]() }
  size () { return this.a.length }
  $up (k, x) { while (k > 0) { const p = (k - 1) >>> 1; charge(1); if (this.f(x, this.a[p]) >= 0) break; this.a[k] = this.a[p]; k = p } this.a[k] = x }
  $down (k, x) {
    const n = this.a.length
    while (k < n >>> 1) {
      let c = 2 * k + 1
      charge(1)
      if (c + 1 < n && this.f(this.a[c], this.a[c + 1]) > 0) c++
      if (this.f(x, this.a[c]) <= 0) break
      this.a[k] = this.a[c]
      k = c
    }
    this.a[k] = x
  }
  add (x) { if (x === null) fail('NullPointerException'); if (!this.a.length) this.f(x, x); this.a.push(x); this.$up(this.a.length - 1, x); return true }
  offer (x) { return this.add(x) }
  peek () { return this.a.length ? this.a[0] : null }
  element () { if (!this.a.length) fail('NoSuchElementException'); return this.a[0] }
  poll () { if (!this.a.length) return null; const top = this.a[0]; const x = this.a.pop(); if (this.a.length) this.$down(0, x); return top }
  removeHead () { if (!this.a.length) fail('NoSuchElementException'); return this.poll() }
  remove (x) {
    const i = this.a.findIndex(y => $eq(x, y))
    charge(i < 0 ? this.a.length : i + 1)
    if (i < 0) return false
    const last = this.a.pop()
    if (i < this.a.length) { this.$down(i, last); if (this.a[i] === last) this.$up(i, last) }
    return true
  }
  clear () { this.a.length = 0 }
  $view () { return this.a }
}

export class Entry {
  constructor (k, v, h) { this.k = k; this.v = v; this.h = h; this.next = null }
  getKey () { return this.k }
  getValue () { return this.v }
  setValue (v) { const old = this.v; this.v = v; return old }
  hashCode () { return $hash(this.k) ^ $hash(this.v) }
  equals (o) { return o instanceof Entry && $eq(this.k, o.k) && $eq(this.v, o.v) }
  toString () { return `${$str(this.k)}=${$str(this.v)}` }
  $view () { return { fields: [['key', this.k], ['value', this.v]] } }
  $parts () { return [0, [this.k, this.v]] }
}
class View extends Collection {
  constructor (map, pick, has, drop) { super(); Object.assign(this, { map, pick, has, drop }) }
  * $all () { for (const e of this.map.$entries()) yield this.pick(e) }
  * [Symbol.iterator] () { const { mod } = this.map; for (const e of this.map.$entries()) { if (this.map.mod !== mod) fail('ConcurrentModificationException'); yield this.pick(e) } }
  iterator () {
    const { map, pick } = this
    const all = [...map.$entries()]
    let i = 0
    let { mod } = map
    return Object.assign(new Iterator(), {
      hasNext: () => i < all.length,
      next: () => { if (map.mod !== mod) fail('ConcurrentModificationException'); if (i >= all.length) fail('NoSuchElementException'); return pick(all[i++]) },
      remove: () => { map.remove(all[i - 1].k); mod = map.mod }
    })
  }
  size () { return this.map.size() }
  contains (x) { return this.has ? this.has(x) : super.contains(x) }
  remove (x) { return this.drop(x) }
  removeIf (f) { f = $fn(f); const out = [...this.map.$entries()].filter(e => f(this.pick(e))); for (const e of out) this.map.remove(e.k); return out.length > 0 }
  add () { fail('UnsupportedOperationException') }
  clear () { this.map.clear() }
  equals (o) { return sameSet(this, o) }
  hashCode () { let h = 0; for (const x of this.$all()) h = (h + $hash(x)) | 0; return h }
  $view () { return this.values ? [...this.$all()] : new Set(this.$all()) }
  $parts () { return [0, []] }
}
const sameSet = (a, o) => (o instanceof HashSet || o instanceof View) && o.size() === a.size() && a.containsAll(o)

export class Map_ {
  constructor () { this.mod = 0 }
  $i () { return this }
  $i_sized (n) { if (n < 0) fail('IllegalArgumentException', 'Illegal initial capacity: ' + n); return this.$i() }
  $i_from (m) { this.$i(); this.putAll(m); return this }
  $guard () { if (this.sealed) fail('UnsupportedOperationException') }
  isEmpty () { return this.size() === 0 }
  get (k) { const e = this.$find(k); return e ? e.v : null }
  getOrDefault (k, d) { const e = this.$find(k); return e ? e.v : d }
  containsKey (k) { return !!this.$find(k) }
  containsValue (v) { let n = 0; for (const e of this.$entries()) { n++; if ($eq(v, e.v)) { charge(n); return true } } charge(n); return false }
  putIfAbsent (k, v) { const e = this.$find(k); if (e && e.v !== null) return e.v; this.put(k, v); return null }
  computeIfAbsent (k, f) { const e = this.$find(k); if (e && e.v !== null) return e.v; const mod = this.mod; const v = $fn(f)(k); if (this.mod !== mod) fail('ConcurrentModificationException'); if (v !== null) this.put(k, v); return v }
  computeIfPresent (k, f) { const e = this.$find(k); if (!e || e.v === null) return null; return this.$keep(k, $fn(f)(k, e.v)) }
  compute (k, f) { return this.$keep(k, $fn(f)(k, this.get(k))) }
  merge (k, v, f) { const e = this.$find(k); return this.$keep(k, e && e.v !== null ? $fn(f)(e.v, v) : v) }
  $keep (k, v) { if (v === null) this.remove(k); else this.put(k, v); return v }
  replace (k, v) { return this.containsKey(k) ? this.put(k, v) : null }
  putAll (m) { charge(m.size()); for (const e of m.$entries()) this.put(e.k, e.v) }
  forEach (f) { f = $fn(f); const { mod } = this; for (const e of this.$entries()) { f(e.k, e.v); if (this.mod !== mod) fail('ConcurrentModificationException') } }
  replaceAll (f) { f = $fn(f); for (const e of this.$entries()) e.v = f(e.k, e.v) }
  keySet () { return new View(this, e => e.k, k => this.containsKey(k), k => { const had = this.containsKey(k); this.remove(k); return had }) }
  values () { return Object.assign(new View(this, e => e.v, null, v => { for (const e of this.$entries()) if ($eq(e.v, v)) { this.remove(e.k); return true } return false }), { values: true, equals (o) { return this === o } }) }
  entrySet () { return new View(this, e => e, x => { const e = this.$find(x.k); return !!e && $eq(e.v, x.v) }, x => { const had = this.containsKey(x.k); this.remove(x.k); return had }) }
  equals (o) { return o instanceof Map_ && o.size() === this.size() && [...this.$entries()].every(e => { const x = o.$find(e.k); return x && $eq(x.v, e.v) }) }
  hashCode () { let h = 0; for (const e of this.$entries()) h = (h + e.hashCode()) | 0; return h }
  toString () { charge(this.size()); return '{' + [...this.$entries()].map(e => `${e.k === this ? '(this Map)' : $str(e.k)}=${e.v === this ? '(this Map)' : $str(e.v)}`).join(', ') + '}' }
  $view () { return new Map([...this.$entries()].map(e => [e.k, e.v])) }
}
const spread = k => { const h = $hash(k); return h ^ (h >>> 16) }
export class HashMap extends Map_ {
  constructor () { super(); this.cap = 16; this.t = []; this.n = 0 }
  $i_sized (n) { super.$i_sized(n); let c = 1; while (c < n) c *= 2; this.cap = c; return this }
  $i_from (m) { this.$i_sized(Math.floor(m.size() / 0.75 + 1)); this.putAll(m); return this }
  $find (k) { const h = spread(k); let e = this.t[h & (this.cap - 1)]; while (e) { if (e.h === h && $eq(e.k, k)) return e; e = e.next } return null }
  put (k, v) {
    this.$guard()
    const old = this.$find(k)
    if (old) { const was = old.v; old.v = v; this.$touch(old); return was }
    const h = spread(k)
    const e = new Entry(k, v, h)
    this.$link(e)
    this.$drop(this.t, h & (this.cap - 1), e)
    this.mod++
    if (++this.n > this.cap * 0.75) {
      const t = []
      const all = this.t
      this.cap *= 2
      for (let i = 0; i < all.length; i++) for (let x = all[i]; x;) { const { next } = x; x.next = null; this.$drop(t, x.h & (this.cap - 1), x); x = next }
      this.t = t
    }
    this.$added?.(e)
    return null
  }
  $drop (t, i, e) { while (t.length < i) t.push(null); if (!t[i]) { t[i] = e; return } let x = t[i]; while (x.next) x = x.next; x.next = e }
  $link () {}
  $touch () {}
  $cut () {}
  remove (k) {
    this.$guard()
    const h = spread(k)
    const i = h & (this.cap - 1)
    let before = null
    for (let e = this.t[i]; e; before = e, e = e.next) {
      if (e.h !== h || !$eq(e.k, k)) continue
      if (before) before.next = e.next
      else this.t[i] = e.next
      this.n--
      this.mod++
      this.$cut(e)
      return e.v
    }
    return null
  }
  size () { return this.n }
  clear () { this.$guard(); this.mod++; this.t = []; this.n = 0 }
  * $entries () { const { t } = this; for (let i = 0; i < t.length; i++) for (let e = t[i]; e; e = e.next) yield e }
}
export class Hashtable extends HashMap {}
export class ConcurrentHashMap extends HashMap {}
export class IdentityHashMap extends HashMap {}
export class LinkedHashMap extends HashMap {
  constructor () { super(); this.line = new Set(); this.byUse = false }
  $i_ordered (n, load, byUse) { this.$i_sized(n); this.byUse = byUse; return this }
  $link (e) { this.line.add(e) }
  $cut (e) { this.line.delete(e) }
  $touch (e) { if (this.byUse) { this.mod++; this.line.delete(e); this.line.add(e) } }
  $added () { const [first] = this.line; if (this.removeEldestEntry(first)) this.remove(first.k) }
  removeEldestEntry () { return false }
  get (k) { const e = this.$find(k); if (!e) return null; this.$touch(e); return e.v }
  getOrDefault (k, d) { const e = this.$find(k); if (!e) return d; this.$touch(e); return e.v }
  clear () { super.clear(); this.line.clear() }
  $entries () { return this.line[Symbol.iterator]() }
}
export class TreeMap extends Map_ {
  constructor () { super(); this.a = []; this.f = $cmp }
  $i_by (f) { this.f = comparator(f); return this }
  $i_from (m) { if (m instanceof TreeMap) this.f = m.f; this.putAll(m); return this }
  // First position whose key is >= k, or > k when `after`.
  $spot (k, after) { let lo = 0; let hi = this.a.length; while (lo < hi) { const m = (lo + hi) >> 1; charge(1); const c = this.f(this.a[m].k, k); if (after ? c <= 0 : c < 0) lo = m + 1; else hi = m } return lo }
  $find (k) { if (!this.a.length) { if (k === null) $cmp(k, k); return null } const e = this.a[this.$spot(k)]; return e && this.f(e.k, k) === 0 ? e : null }
  put (k, v) {
    this.$guard()
    if (!this.a.length) this.f(k, k)
    const i = this.$spot(k)
    const e = this.a[i]
    if (e && this.f(e.k, k) === 0) { const old = e.v; e.v = v; return old }
    this.mod++
    this.a.splice(i, 0, new Entry(k, v, 0))
    return null
  }
  remove (k) { const e = this.$find(k); if (!e) return null; this.mod++; this.a.splice(this.a.indexOf(e), 1); return e.v }
  size () { return this.a.length }
  clear () { this.mod++; this.a = [] }
  $entries () { return this.a[Symbol.iterator]() }
  $key (e) { return e ? e.k : null }
  $must (e) { return e ? e.k : fail('NoSuchElementException') }
  firstKey () { return this.$must(this.a[0]) }
  lastKey () { return this.$must(this.a.at(-1)) }
  firstEntry () { return this.a[0] || null }
  lastEntry () { return this.a.at(-1) || null }
  pollFirstEntry () { this.mod++; return this.a.shift() || null }
  pollLastEntry () { this.mod++; return this.a.pop() || null }
  floorEntry (k) { return this.a[this.$spot(k, true) - 1] || null }
  lowerEntry (k) { return this.a[this.$spot(k) - 1] || null }
  ceilingEntry (k) { return this.a[this.$spot(k)] || null }
  higherEntry (k) { return this.a[this.$spot(k, true)] || null }
  floorKey (k) { return this.$key(this.floorEntry(k)) }
  lowerKey (k) { return this.$key(this.lowerEntry(k)) }
  ceilingKey (k) { return this.$key(this.ceilingEntry(k)) }
  higherKey (k) { return this.$key(this.higherEntry(k)) }
  $part (a, f = this.f) { const m = new TreeMap(); m.f = f; m.a = a; charge(a.length); return m }
  descendingMap () { return this.$part([...this.a].reverse(), (x, y) => this.f(y, x)) }
  headMap (k, inclusive = false) { return this.$part(this.a.slice(0, this.$spot(k, inclusive))) }
  tailMap (k, inclusive = true) { return this.$part(this.a.slice(this.$spot(k, !inclusive))) }
  subMap (x, y) { return this.subMapBounds(x, true, y, false) }
  subMapBounds (x, a, y, b) { return this.$part(this.a.slice(this.$spot(x, !a), this.$spot(y, b))) }
  $keys (m) { const s = new TreeSet(); s.m = m; return s }
  navigableKeySet () { return this.$keys(this) }
  descendingKeySet () { return this.$keys(this.descendingMap()) }
}
export class HashSet extends Collection {
  constructor () { super(); this.m = this.$map() }
  $map () { return new HashMap() }
  $i_sized (n) { this.m.$i_sized(n); return this }
  $i_from (c) { this.m.$i_sized?.(Math.max(Math.floor(c.size() / 0.75) + 1, 16)); this.addAll(c); return this }
  * $all () { for (const e of this.m.$entries()) yield e.k }
  [Symbol.iterator] () { return this.m.keySet()[Symbol.iterator]() }
  iterator () { return this.m.keySet().iterator() }
  size () { return this.m.size() }
  contains (x) { return this.m.containsKey(x) }
  add (x) { const n = this.m.size(); const had = this.m.$find(x); if (!had) this.m.put(x, true); else this.m.$guard(); return this.m.size() > n }
  remove (x) { const had = this.m.containsKey(x); this.m.remove(x); return had }
  clear () { this.m.clear() }
  equals (o) { return sameSet(this, o) }
  hashCode () { let h = 0; for (const x of this.$all()) h = (h + $hash(x)) | 0; return h }
  $view () { return new Set(this.$all()) }
}
export class LinkedHashSet extends HashSet { $map () { return new LinkedHashMap() } }
export class TreeSet extends HashSet {
  $map () { return new TreeMap() }
  $i_by (f) { this.m.f = comparator(f); return this }
  $i_from (c) { if (c instanceof TreeSet) this.m.f = c.m.f; this.addAll(c); return this }
  $set (m) { const s = new TreeSet(); s.m = m; return s }
  first () { return this.m.firstKey() }
  last () { return this.m.lastKey() }
  floor (k) { return this.m.floorKey(k) }
  lower (k) { return this.m.lowerKey(k) }
  ceiling (k) { return this.m.ceilingKey(k) }
  higher (k) { return this.m.higherKey(k) }
  pollFirst () { return this.m.$key(this.m.pollFirstEntry()) }
  pollLast () { return this.m.$key(this.m.pollLastEntry()) }
  descendingSet () { return this.$set(this.m.descendingMap()) }
  descendingIterator () { return this.descendingSet().iterator() }
  headSet (k, i = false) { return this.$set(this.m.headMap(k, i)) }
  tailSet (k, i = true) { return this.$set(this.m.tailMap(k, i)) }
  subSet (x, y) { return this.$set(this.m.subMap(x, y)) }
  subSetBounds (x, a, y, b) { return this.$set(this.m.subMapBounds(x, a, y, b)) }
}

// ---- text
const bad = (i, n, what = 'index') => fail('StringIndexOutOfBoundsException', `${what === 'index' ? 'Index' : what} ${i} out of bounds for length ${n}`)
const slice = (s, a, b) => { if (a < 0 || b > s.length || a > b) fail('StringIndexOutOfBoundsException', `Range [${a}, ${b}) out of bounds for length ${s.length}`); charge(b - a); return s.slice(a, b) }
const regex = (r, flags = 'g') => { try { return new RegExp(r, flags) } catch { return fail('IllegalArgumentException', 'DOSA can’t read the pattern ' + r) } }
const swapIn = b => b.replace(/\\\$/g, '$$$$').replace(/\$0/g, '$$&')
const found = (s, i) => { charge(i < 0 ? s.length : i + 1); return i }
export const $S = {
  length: s => s.length,
  charAt: (s, i) => i >= 0 && i < s.length ? s.charCodeAt(i) : bad(i, s.length),
  codePointAt: (s, i) => $S.charAt(s, i),
  isEmpty: s => s.length === 0,
  isBlank: s => !s.trim(),
  substring: (s, a, b = s.length) => slice(s, a, b),
  indexOf: (s, x, from = 0) => found(s, s.indexOf(x, from)),
  indexOfChar: (s, c, from = 0) => found(s, s.indexOf(String.fromCharCode(c), from)),
  lastIndexOf: (s, x) => { charge(s.length); return s.lastIndexOf(x) },
  lastIndexOfChar: (s, c) => { charge(s.length); return s.lastIndexOf(String.fromCharCode(c)) },
  contains: (s, x) => { x = $str($nn(x)); return found(s, s.indexOf(x)) >= 0 },
  startsWith: (s, x, from = 0) => s.startsWith(x, from),
  endsWith: (s, x) => s.endsWith(x),
  toCharArray: s => { charge(s.length); const a = []; a.$ = 'char'; for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a },
  split: (s, r, limit = 0) => {
    charge(s.length)
    if (s === '') return $of('ref', [''])
    const re = regex(r)
    const out = []
    let last = 0
    for (const m of s.matchAll(re)) {
      if (limit > 0 && out.length === limit - 1) break
      if (m.index + m[0].length === 0 || (m[0] === '' && m.index >= s.length)) continue
      out.push(s.slice(last, m.index))
      last = m.index + m[0].length
    }
    out.push(s.slice(last))
    if (limit === 0) while (out.length > 1 && out.at(-1) === '') out.pop()
    return $of('ref', limit === 0 && out.length === 1 && out[0] === '' && last ? [] : out)
  },
  trim: s => { charge(s.length); return s.replace(/^[\0-\x20]+|[\0-\x20]+$/g, '') }, // eslint-disable-line no-control-regex
  strip: s => s.trim(),
  stripLeading: s => s.trimStart(),
  stripTrailing: s => s.trimEnd(),
  toLowerCase: s => { charge(s.length); return s.toLowerCase() },
  toUpperCase: s => { charge(s.length); return s.toUpperCase() },
  replaceChar: (s, a, b) => { charge(s.length); return s.replaceAll(String.fromCharCode(a), () => String.fromCharCode(b)) },
  replace: (s, a, b) => { charge(s.length); return s.replaceAll($str(a), () => $str(b)) },
  replaceAll: (s, r, b) => { charge(s.length); return s.replace(regex(r), swapIn(b)) },
  replaceFirst: (s, r, b) => { charge(s.length); return s.replace(regex(r, ''), swapIn(b)) },
  equalsIgnoreCase: (a, b) => b !== null && a.toLowerCase() === b.toLowerCase(),
  compareToIgnoreCase: (a, b) => byText(a.toLowerCase(), b.toLowerCase()),
  concat: (a, b) => { charge(a.length + b.length); return a + b },
  repeat: (s, n) => { if (n < 0) fail('IllegalArgumentException', 'count is negative: ' + n); charge(s.length * n); return s.repeat(n) },
  chars: s => new Stream($S.toCharArray(s), 'int'),
  matches: (s, r) => regex(`^(?:${r})$`, '').test(s),
  intern: s => s,
  formatted: (s, a) => format(s, a),
  lines: s => new Stream(s.split('\n')),
  // String.xxx
  of: v => $str(v),
  ofChar: c => String.fromCharCode(c),
  ofDouble: d => $num(d),
  ofChars: a => { charge(a.length); return $chars(a) },
  ofPart: (a, i, n) => { charge(n); return $chars(a.slice(i, i + n)) },
  join: (by, c) => { const all = [...$each(c)].map($str); charge(all.length); return all.join($str(by)) },
  joinAll: (by, c) => { charge(c.length); return c.map($str).join($str(by)) },
  format: (s, a) => format(s, a)
}
const $chars = a => { let s = ''; for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return s }
export const $cat = (a, b) => { const s = a + b; charge(s.length); return s }
const group = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
function decimal (v, places) {
  if (!Number.isFinite(v)) return v !== v ? 'NaN' : 'Infinity'
  // Java rounds halves up on the shortest decimal text, not on the binary value.
  let [whole, part = ''] = (() => { const [m, e] = digits(Math.abs(v)); const s = m; return e >= 0 ? [s.slice(0, e + 1).padEnd(e + 1, '0'), s.slice(e + 1)] : ['0', '0'.repeat(-e - 1) + s] })()
  if (part.length > places) {
    const up = part[places] >= '5'
    let n = BigInt(whole + part.slice(0, places))
    if (up) n++
    const s = String(n).padStart(places + 1, '0')
    whole = s.slice(0, s.length - places)
    part = places ? s.slice(-places) : ''
  }
  return whole + (places ? '.' + part.padEnd(places, '0') : '')
}
function format (text, args) {
  let k = 0
  return text.replace(/%(?:(\d+)\$)?([-+ 0,(#]*)(\d+)?(?:\.(\d+))?([a-zA-Z%])/g, (m, pos, flags, width, prec, kind) => {
    let s
    if (kind === 'n') return '\n'
    if (kind === '%') s = '%'
    else {
      const i = pos ? pos - 1 : k++
      if (i >= args.length) fail('IllegalArgumentException', `Format specifier '${m}'`)
      const v = args[i]
      const wrong = () => fail('IllegalArgumentException', `${kind} != java.lang.${typeName(v)}`)
      if (kind === 'd') {
        if (v !== null && !['number', 'bigint'].includes(typeof v)) wrong()
        s = v === null ? 'null' : String(v).replace('-', '')
        if (flags.includes(',')) s = group(s)
        s = (v < 0 ? '-' : flags.includes('+') ? '+' : flags.includes(' ') ? ' ' : '') + (flags.includes('0') && width ? s.padStart(width - (v < 0 ? 1 : 0), '0') : s)
      } else if (kind === 'f' || kind === 'e') {
        if (!(v instanceof Dbl)) wrong()
        s = kind === 'f' ? decimal(v.v, Number(prec ?? 6)) : Math.abs(v.v).toExponential(Number(prec ?? 6)).replace(/e([+-])(\d)$/, 'e$10$2')
        if (flags.includes(',')) s = s.replace(/^\d+/, group)
        const neg = v.v < 0 || Object.is(v.v, -0)
        s = (neg ? '-' : flags.includes('+') ? '+' : '') + (flags.includes('0') && width ? s.padStart(width - (neg ? 1 : 0), '0') : s)
      } else if (kind === 'x' || kind === 'X' || kind === 'o') {
        s = (typeof v === 'bigint' ? BigInt.asUintN(64, v) : v >>> 0).toString(kind === 'o' ? 8 : 16)
        if (flags.includes('0') && width) s = s.padStart(width, '0')
      } else if (kind === 'c') s = v instanceof Char ? $str(v) : typeof v === 'number' ? String.fromCharCode(v) : wrong()
      else if (/[sSb]/.test(kind)) { s = kind === 'b' ? String(typeof v === 'boolean' ? v : v !== null) : $str(v); if (prec !== undefined) s = s.slice(0, prec) } else fail('IllegalArgumentException', `Conversion = '${kind}'`)
      if (/[A-Z]/.test(kind)) s = s.toUpperCase()
    }
    return width ? flags.includes('-') ? s.padEnd(width) : s.padStart(width) : s
  })
}

export class StringBuilder {
  constructor () { this.a = [] }
  $i () { return this }
  $i_sized () { return this }
  $i_from (s) { return this.append(s) }
  $text (s) { charge(s.length); for (let i = 0; i < s.length; i++) this.a.push(s[i]); return this }
  append (v) { return this.$text($str(v)) }
  appendChar (c) { this.a.push(String.fromCharCode(c)); return this }
  appendDouble (d) { return this.$text($num(d)) }
  appendFloat (d) { return this.$text($num(d, true)) }
  appendChars (a) { return this.$text($chars(a)) }
  appendPart (s, a, b) { return this.$text($str(s).slice(a, b)) }
  length () { return this.a.length }
  isEmpty () { return !this.a.length }
  capacity () { return Math.max(16, this.a.length) }
  charAt (i) { return i >= 0 && i < this.a.length ? this.a[i].charCodeAt(0) : fail('StringIndexOutOfBoundsException', `Index ${i} out of bounds for length ${this.a.length}`) }
  setCharAt (i, c) { this.charAt(i); this.a[i] = String.fromCharCode(c) }
  setLength (n) { while (this.a.length < n) this.a.push('\0'); this.a.length = n }
  reverse () { charge(this.a.length); this.a.reverse(); return this }
  insert (i, v) { if (i < 0 || i > this.a.length) fail('StringIndexOutOfBoundsException', `offset ${i}, length ${this.a.length}`); const s = $str(v); charge(this.a.length - i + s.length); this.a.splice(i, 0, ...s.split('')); return this }
  insertChar (i, c) { return this.insert(i, String.fromCharCode(c)) }
  deleteCharAt (i) { if (i < 0 || i >= this.a.length) fail('StringIndexOutOfBoundsException', `Index ${i} out of bounds for length ${this.a.length}`); charge(this.a.length - i); this.a.splice(i, 1); return this }
  delete (a, b) { if (a < 0 || a > this.a.length || a > b) fail('StringIndexOutOfBoundsException', `start ${a}, end ${b}, length ${this.a.length}`); charge(this.a.length - a); this.a.splice(a, b - a); return this }
  replace (a, b, s) { this.a.splice(a, Math.min(b, this.a.length) - a, ...s.split('')); return this }
  indexOf (x) { return $S.indexOf(this.a.join(''), x) }
  substring (a, b = this.a.length) { return slice(this.a.join(''), a, b) }
  subSequence (a, b) { return this.substring(a, b) }
  chars () { return $S.chars(this.a.join('')) }
  compareTo (o) { return byText(this.a.join(''), o.a.join('')) }
  toString () { charge(this.a.length); return this.a.join('') }
  $view () { return { p: JSON.stringify(this.a.join('').slice(0, 60)) } }
  $parts () { return [this.a.length, []] }
}
export class StringBuffer extends StringBuilder {}

export class Random {
  $i () { return this.$i_seeded((seed = seed * 6364136223846793005n + 1n)) }
  $i_seeded (s) { this.s = (s ^ 0x5DEECE66Dn) & ((1n << 48n) - 1n); return this }
  $next (bits) { this.s = (this.s * 0x5DEECE66Dn + 0xBn) & ((1n << 48n) - 1n); return Number(BigInt.asIntN(32, this.s >> BigInt(48 - bits))) }
  nextInt (a, b) {
    if (a === undefined) return this.$next(32)
    if (b !== undefined) return a + this.nextInt(b - a)
    if (a <= 0) fail('IllegalArgumentException', 'bound must be positive')
    let r = this.$next(31)
    if ((a & (a - 1)) === 0) return Number((BigInt(a) * BigInt(r)) >> 31n)
    for (let u = r; ; u = this.$next(31)) { r = u % a; if (((u - r + (a - 1)) | 0) >= 0) return r }
  }
  nextLong () { return L((BigInt(this.$next(32)) << 32n) + BigInt(this.$next(32))) }
  nextBoolean () { return this.$next(1) !== 0 }
  nextDouble () { return (this.$next(26) * 2 ** 27 + this.$next(27)) / 2 ** 53 }
  $view () { return { p: 'random numbers' } }
}

let partial = ''
const out = s => { partial += s }
const line = s => { print([{ text: partial + s }]); partial = '' }
export const $flush = () => { if (partial) line(''); partial = '' }
export const $out = {
  println: (v) => line(v === undefined ? '' : $str(v)),
  printlnChar: c => line(String.fromCharCode(c)),
  printlnChars: a => line($chars(a)),
  printlnDouble: d => line($num(d)),
  printlnFloat: d => line($num(d, true)),
  print: v => out($str(v)),
  printChar: c => out(String.fromCharCode(c)),
  printDouble: d => out($num(d)),
  flush () {},
  close () {},
  printf: (s, a) => { const parts = format(s, a).split('\n'); parts.forEach((p, i) => i < parts.length - 1 ? line(p) : out(p)) }
}

// ---- typed input
export class Base {
  equals (o) { return this === o }
  hashCode () { return idHash(this) }
  toString () { return `${this.constructor.$path || this.constructor.name}@${($hash(this) >>> 0).toString(16)}` }
}
// Reads from what the user types, or from a text given to a Scanner.
class Keys {
  constructor (typed) { this.typed = typed; this.live = typeof typed !== 'string' }
  get text () { return this.live ? this.typed.text : this.typed }
  get at () { return this.live ? this.typed.at : this.here || 0 }
  set at (i) { if (this.live) this.typed.at = i; else this.here = i }
  wait () { if (this.live) this.typed.ask() }
  over () { if (this.live) this.typed.missed++ }
  // The next word, without taking it.
  word () { this.wait(); const m = /\s*(\S+)/y; m.lastIndex = this.at; const hit = m.exec(this.text); if (!hit) { this.over(); return null } return { s: hit[1], end: m.lastIndex } }
  line () { this.wait(); if (this.at >= this.text.length) { this.over(); return null } let end = this.text.indexOf('\n', this.at); if (end < 0) end = this.text.length; const s = this.text.slice(this.at, end); this.at = end + 1; charge(1); return s }
  read () { this.wait(); if (this.at >= this.text.length) { this.over(); return -1 } return this.text.charCodeAt(this.at++) }
}
// Things that only pass values along are drawn as one small label.
class Label extends Base { $view () { return { p: this.label } } $parts () { return [0, []] } close () {} }
class InputStream extends Label { get label () { return 'typed input' } read () { return this.on.read() } }
export const $typed = new InputStream()
class Reader extends Label {
  get label () { return 'reader' }
  $i (from) { this.on = $nn(from).on; return this }
  read () { return this.on.read() }
  readLine () { return this.on.line() }
  ready () { this.on.wait(); return this.on.at < this.on.text.length }
  lines () { const a = []; for (let s; (s = this.on.line()) !== null;) a.push(s); return new Stream(a) }
}
class Scanner extends Label {
  get label () { return 'scanner' }
  $i (from) { this.on = $nn(from).on; return this }
  $i_over (from) { return this.$i(from) }
  $i_text (s) { this.on = new Keys($nn(s)); return this }
  $open () { if (this.shut) fail('IllegalStateException', 'Scanner closed') }
  close () { this.shut = true }
  $take (test, make) {
    this.$open()
    const w = this.on.word()
    if (!w) { this.on.at = this.on.text.length; fail('NoSuchElementException') }
    if (!test.test(w.s)) fail('InputMismatchException')
    const v = make(w.s)
    if (v === undefined) fail('InputMismatchException', `For input string: "${w.s}"`)
    this.on.at = w.end
    charge(1)
    return v
  }
  $peek (test, make) { this.$open(); const w = this.on.word(); return !!w && test.test(w.s) && make(w.s) !== undefined }
  next () { return this.$take(/./, s => { charge(s.length); return s }) }
  nextInt () { return this.$take(WHOLE, asInt) }
  nextLong () { return this.$take(WHOLE, asLong) }
  nextDouble () { return this.$take(REAL, Number) }
  nextBoolean () { return this.$take(/^(true|false)$/i, s => s.toLowerCase() === 'true') }
  nextLine () { this.$open(); const s = this.on.line(); return s === null ? fail('NoSuchElementException', 'No line found') : s }
  hasNext () { this.$open(); return !!this.on.word() }
  hasNextInt () { return this.$peek(WHOLE, asInt) }
  hasNextLong () { return this.$peek(WHOLE, asLong) }
  hasNextDouble () { return this.$peek(REAL, Number) }
  hasNextLine () { this.$open(); this.on.wait(); const more = this.on.at < this.on.text.length; if (!more) this.on.over(); return more }
}
const WHOLE = /^[-+]?\d+$/
const REAL = /^[-+]?(\d+\.?\d*|\.\d+)$/
const asInt = s => Number(s) === (Number(s) | 0) ? Number(s) | 0 : undefined
const asLong = s => BigInt.asIntN(64, BigInt(s.replace('+', ''))) === BigInt(s.replace('+', '')) ? BigInt(s.replace('+', '')) : undefined
class StringTokenizer extends Base {
  $i (s, by = ' \t\n\r\f') { this.s = $nn(s); this.by = by; this.at = 0; return this }
  $skip () { while (this.at < this.s.length && this.by.includes(this.s[this.at])) this.at++ }
  hasMoreTokens () { this.$skip(); return this.at < this.s.length }
  nextToken (by) { if (by !== undefined) this.by = by; this.$skip(); if (this.at >= this.s.length) fail('NoSuchElementException'); const from = this.at; while (this.at < this.s.length && !this.by.includes(this.s[this.at])) this.at++; charge(this.at - from); return this.s.slice(from, this.at) }
  countTokens () { const keep = this.at; let c = 0; for (; this.hasMoreTokens(); c++) this.nextToken(); this.at = keep; return c }
  $view () { return { p: `words left: ${JSON.stringify(this.s.slice(this.at, this.at + 40))}` } }
  $parts () { return [this.s.length, []] }
}
// Writers keep their text until flush or close, just like the real ones.
class Writer extends Label {
  constructor () { super(); this.kept = [] }
  get label () { return this.kept.length ? 'writer holding text' : 'writer' }
  $i () { return this }
  write (s) { this.kept.push(() => out($nn(s))) }
  writeChar (c) { this.write(String.fromCharCode(c)) }
  append (s) { this.write($str(s)); return this }
  newLine () { this.kept.push(() => line('')) }
  flush () { for (const f of this.kept.splice(0)) f() }
  close () { this.flush() }
}
class PrintWriter extends Writer {
  $i_auto (_, auto) { this.auto = auto; return this }
  $i_over () { return this }
  $i_overAuto (_, auto) { return this.$i_auto(_, auto) }
}
for (const m of Object.keys($out)) if (!['flush', 'close'].includes(m)) PrintWriter.prototype[m] = function (...a) { this.kept.push(() => $out[m](...a)); if (this.auto && /ln|printf/.test(m)) this.flush() }

// ---- streams and optionals
export class Optional {
  constructor (v, prim) { this.v = v; this.prim = prim }
  isPresent () { return this.v !== null }
  isEmpty () { return this.v === null }
  get () { return this.v === null ? fail('NoSuchElementException', 'No value present') : this.v }
  getPrim () { const v = this.get(); return v }
  orElse (d) { return this.v === null ? d : this.v }
  orPrim (d) { return this.orElse(d) }
  orElseGet (f) { return this.v === null ? $fn(f)() : this.v }
  ifPresent (f) { if (this.v !== null) $fn(f)(this.v) }
  map (f) { return new Optional(this.v === null ? null : $fn(f)(this.v)) }
  toString () { const n = { int: 'OptionalInt', double: 'OptionalDouble', long: 'OptionalLong' }[this.prim] || 'Optional'; return this.v === null ? n + '.empty' : `${n}[${this.prim === 'double' ? $num(this.v) : $str(this.v)}]` }
  $view () { return { p: this.toString() } }
}
export class Stream {
  constructor (a, prim) { this.a = a; this.prim = prim }
  $to (a, prim = this.prim) { charge(this.a.length); return new Stream(a, prim) }
  $run (f, how) { f = $fn(f); return this.a[how](x => f(x)) }
  map (f) { return this.$to(this.$run(f, 'map'), undefined) }
  mapPrim (f) { return this.$to(this.$run(f, 'map')) }
  mapToBoxed (f) { return this.map(f) }
  mapToInt (f) { return this.$to(this.$run(f, 'map'), 'int') }
  mapToLong (f) { return this.$to(this.$run(f, 'map'), 'long') }
  mapToDouble (f) { return this.$to(this.$run(f, 'map'), 'double') }
  asLong (f) { return this.mapToLong(f) }
  asDouble (f) { return this.mapToDouble(f) }
  asLongStream () { return this.$to(this.a.map(BigInt), 'long') }
  asDoubleStream () { return this.$to(this.a, 'double') }
  boxed () { return new Stream(this.a.map(x => $box(this.prim, x))) }
  filter (f) { return this.$to(this.$run(f, 'filter')) }
  filterPrim (f) { return this.filter(f) }
  forEach (f) { charge(this.a.length); f = $fn(f); for (const x of this.a) f(x) }
  eachPrim (f) { this.forEach(f) }
  peek (f) { this.forEach(f); return this }
  collect (c) { charge(this.a.length); return c(this.a) }
  toList () { charge(this.a.length); return $list([...this.a], true, true) }
  count () { return BigInt(this.a.length) }
  sorted (f) { const a = [...this.a]; if (this.prim) { charge(log2(a.length)); a.sort(order) } else sortArray(a, f); return new Stream(a, this.prim) }
  distinct () { const s = new LinkedHashSet(); for (const x of this.a) s.add(x); return this.$to([...s.$all()]) }
  limit (n) { return new Stream(this.a.slice(0, Number(n)), this.prim) }
  skip (n) { return new Stream(this.a.slice(Number(n)), this.prim) }
  reduce (x, f) { charge(this.a.length); f = $fn(f); for (const y of this.a) x = f(x, y); return x }
  reducePrim (x, f) { return this.reduce(x, f) }
  fold (f) { if (!this.a.length) return new Optional(null); const [first, ...rest] = this.a; return new Optional(new Stream(rest).reduce(first, f)) }
  anyMatch (f) { charge(this.a.length); return this.$run(f, 'some') }
  allMatch (f) { charge(this.a.length); return this.$run(f, 'every') }
  noneMatch (f) { return !this.anyMatch(f) }
  anyPrim (f) { return this.anyMatch(f) }
  allPrim (f) { return this.allMatch(f) }
  nonePrim (f) { return this.noneMatch(f) }
  findFirst () { return new Optional(this.a.length ? this.a[0] : null, this.prim) }
  $best (f) { charge(this.a.length); return new Optional(this.a.length ? this.a.reduce((x, y) => f(x, y) ? y : x) : null, this.prim) }
  max (f) { f = this.prim ? order : comparator(f); return this.$best((x, y) => f(y, x) >= 0) }
  min (f) { f = this.prim ? order : comparator(f); return this.$best((x, y) => f(y, x) < 0) }
  sum () { charge(this.a.length); return this.prim === 'long' ? this.a.reduce((x, y) => L(x + y), 0n) : this.prim === 'int' ? this.a.reduce((x, y) => (x + y) | 0, 0) : this.a.reduce((x, y) => x + y, 0) }
  average () { return new Optional(this.a.length ? this.a.reduce((x, y) => x + Number(y), 0) / this.a.length : null, 'double') }
  flatMap (f) { return this.$to(this.$run(f, 'map').flatMap(s => s.a), undefined) }
  toObjects () { charge(this.a.length); return $of('ref', [...this.a]) }
  toArrayBy () { return this.toObjects() }
  toPrims () { charge(this.a.length); return $of(this.prim, [...this.a]) }
  iterator () { return new Iterator(this.a[Symbol.iterator](), () => fail('UnsupportedOperationException')) }
  $view () { return this.a.map(x => $box(this.prim, x)) }
}
const gather = (a, c) => { for (const x of a) c.add(x); return c }
const Collectors = {
  toList: () => a => $list([...a]),
  toSet: () => a => gather(a, new HashSet()),
  toCollection: f => a => gather(a, $fn(f)()),
  joining: (by = '', pre = '', post = '') => a => $str(pre) + a.map($str).join($str(by)) + $str(post),
  counting: () => a => BigInt(a.length),
  mapping: (f, c) => a => c(a.map(x => $fn(f)(x))),
  summingInt: f => a => a.reduce((s, x) => (s + $fn(f)(x)) | 0, 0),
  averagingInt: f => a => $d(a.length ? a.reduce((s, x) => s + $fn(f)(x), 0) / a.length : 0),
  groupingInto: (f, make, c) => a => {
    f = $fn(f)
    const groups = new LinkedHashMap()
    for (const x of a) groups.computeIfAbsent(f(x), () => []).push(x)
    const m = $fn(make)()
    for (const e of groups.$entries()) m.put(e.k, c(e.v))
    return m
  },
  groupingBy: (f, c = Collectors.toList()) => Collectors.groupingInto(f, () => new HashMap(), c),
  partitioningBy: f => a => { const m = new LinkedHashMap(); for (const want of [false, true]) m.put(want, $list(a.filter(x => $fn(f)(x) === want))); return m },
  toMap: (k, v, both, make) => a => {
    const m = make ? $fn(make)() : new HashMap()
    for (const x of a) {
      const key = $fn(k)(x)
      const value = $fn(v)(x)
      if (!both && m.containsKey(key)) fail('IllegalStateException', `Duplicate key ${$str(key)} (attempted merging values ${$str(m.get(key))} and ${$str(value)})`)
      if (both) m.merge(key, value, both)
      else m.put(key, value)
    }
    return m
  }
}

// ---- Math, Arrays, Collections and friends
const log2 = n => Math.ceil(n * Math.log2(Math.max(2, n)))
function sortArray (a, f) { charge(log2(a.length)); const tag = a.$; if (f) { f = $fn(f); a.sort((x, y) => f(x, y)) } else if (a.length === 1) $cmp(a[0], a[0]); else a.sort($cmp); if (tag) a.$ = tag }
const exact = (v, m = 'integer overflow') => v > 2147483647 || v < -2147483648 ? fail('ArithmeticException', m) : v
const parse = (s, radix, lo, hi) => {
  if (s === null) fail('NumberFormatException', 'Cannot parse null string: null')
  const ok = /^[+-]?[0-9a-z]+$/i.test(s) && [...s.toLowerCase().replace(/^[+-]/, '')].every(c => parseInt(c, 36) < radix)
  let v = 0n
  if (ok) for (const c of s.replace(/^[+-]/, '')) v = v * BigInt(radix) + BigInt(parseInt(c, 36))
  if (s[0] === '-') v = -v
  if (!ok || v < lo || v > hi) fail('NumberFormatException', `For input string: "${s}"${ok && radix !== 10 ? ` under radix ${radix}` : ''}`)
  return v
}
const bits = v => { let n = 0; for (v >>>= 0; v; v &= v - 1) n++; return n }
const letter = c => /\p{L}/u.test(String.fromCharCode(c))
const inspect = a => a === null ? 'null' : (charge(a.length), '[' + Array.from(a, x => a.$ in ZERO ? $str($box(a.$, x)) : $str(x)).join(', ') + ']')
const inspectDeep = a => Array.isArray(a) && !(a.$ in ZERO) ? (charge(a.length), '[' + Array.from(a, inspectDeep).join(', ') + ']') : Array.isArray(a) ? inspect(a) : $str(a)
const sameArray = (a, b, f) => a === b || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && (charge(a.length), a.every((x, i) => f(x, b[i]))))
const deepEq = (a, b) => Array.isArray(a) ? sameArray(a, b, deepEq) : $eq(a, b)
const range = (a, from, to) => { if (from > to) fail('IllegalArgumentException', `fromIndex(${from}) > toIndex(${to})`); if (from < 0 || to > a.length) fail('ArrayIndexOutOfBoundsException', `Array index out of range: ${from < 0 ? from : to}`) }
const seek = (n, f) => { let lo = 0; let hi = n - 1; while (lo <= hi) { charge(1); const m = (lo + hi) >>> 1; const c = f(m); if (c < 0) lo = m + 1; else if (c > 0) hi = m - 1; else return m } return -(lo + 1) }
const toComparator = f => { f = $fn(f); return (a, b) => $cmp(f(a), f(b)) }
const numeric = f => { f = $fn(f); return (a, b) => order(f(a), f(b)) }
const same = x => x
const M = Math
export const statics = {
  Math: {
    max: (a, b) => a !== a || b !== b ? NaN : a > b ? a : b === a && typeof a === 'number' ? M.max(a, b) : b,
    min: (a, b) => a !== a || b !== b ? NaN : a < b ? a : b === a && typeof a === 'number' ? M.min(a, b) : b,
    absInt: a => M.abs(a) | 0, absLong: a => L(a < 0n ? -a : a), abs: M.abs, sqrt: M.sqrt, cbrt: M.cbrt, pow: (a, b) => M.pow(a, b), floor: M.floor, ceil: M.ceil,
    round: d => $toLong(M.floor(d + 0.5)), floorMod: (a, b) => { const m = $mod(a, b); return m !== 0 && (m < 0) !== (b < 0) ? m + b : m }, floorDiv: (a, b) => b === 0 ? $div(a, b) : M.floor(a / b) | 0, ceilDiv: (a, b) => b === 0 ? $div(a, b) : M.ceil(a / b) | 0,
    floorModLong: (a, b) => { const m = $modL(a, b); return m !== 0n && (m < 0n) !== (b < 0n) ? m + b : m }, floorDivLong: (a, b) => { const q = $divL(a, b); return a % b !== 0n && (a < 0n) !== (b < 0n) ? q - 1n : q },
    log: M.log, log10: M.log10, exp: M.exp, sin: M.sin, cos: M.cos, tan: M.tan, atan: M.atan, atan2: M.atan2, hypot: M.hypot, signum: M.sign, random: () => new Random().$i().nextDouble(),
    addExact: (a, b) => exact(a + b), subtractExact: (a, b) => exact(a - b), multiplyExact: (a, b) => exact(a * b), toIntExact: v => Number(exact(v)), toRadians: d => d / 180 * M.PI, toDegrees: r => r * 180 / M.PI, clamp: (v, a, b) => v < a ? a : v > b ? b : Number(v)
  },
  Integer: {
    parseInt: (s, r = 10) => Number(parse(s, r, -2147483648n, 2147483647n)), same, str: String, radix: (v, r) => v.toString(r), toBinaryString: v => (v >>> 0).toString(2), toHexString: v => (v >>> 0).toString(16), toOctalString: v => (v >>> 0).toString(8),
    compare: order, max: M.max, min: M.min, sum: (a, b) => (a + b) | 0, bitCount: bits, signum: M.sign, reverse: v => { let r = 0; for (let i = 0; i < 32; i++) { r = (r << 1) | (v & 1); v >>>= 1 } return r },
    highestOneBit: v => v ? (1 << (31 - M.clz32(v))) | 0 : 0, lowestOneBit: v => v & -v, numberOfLeadingZeros: M.clz32, numberOfTrailingZeros: v => v ? 31 - M.clz32(v & -v) : 32
  },
  Long: { parseLong: s => parse(s, 10, -(2n ** 63n), 2n ** 63n - 1n), same, str: String, compare: order, max: (a, b) => a > b ? a : b, min: (a, b) => a < b ? a : b, sum: (a, b) => L(a + b), bitCount: v => [...BigInt.asUintN(64, v).toString(2)].filter(c => c === '1').length, toBinaryString: v => BigInt.asUintN(64, v).toString(2), signum: v => v > 0n ? 1 : v < 0n ? -1 : 0, numberOfTrailingZeros: v => { if (!v) return 64; let n = 0; while (!(v & 1n)) { v >>= 1n; n++ } return n }, hashCode: longHash },
  Double: { parseDouble: s => { if (s === null) fail('NullPointerException'); const t = s.trim(); return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?[dDfF]?$/i.test(t) ? parseFloat(t) : /^[+-]?(Infinity|NaN)$/.test(t) ? Number(t) : fail('NumberFormatException', t ? `For input string: "${s}"` : 'empty String') }, same, str: d => $num(d), compare: byDouble, isNaN: d => d !== d, isInfinite: d => M.abs(d) === Infinity, max: M.max, min: M.min, sum: (a, b) => a + b },
  Boolean: { parseBoolean: s => s !== null && s.toLowerCase() === 'true', same, str: String, compare: (a, b) => a === b ? 0 : a ? 1 : -1, logicalXor: (a, b) => a !== b },
  Character: { isDigit: c => c >= 48 && c <= 57, isLetter: letter, isLetterOrDigit: c => (c >= 48 && c <= 57) || letter(c), isUpperCase: c => /\p{Lu}/u.test(String.fromCharCode(c)), isLowerCase: c => /\p{Ll}/u.test(String.fromCharCode(c)), isWhitespace: c => (c >= 9 && c <= 13) || (c >= 28 && c <= 32), toUpperCase: c => String.fromCharCode(c).toUpperCase().charCodeAt(0), toLowerCase: c => String.fromCharCode(c).toLowerCase().charCodeAt(0), forDigit: (d, r) => d >= 0 && d < r ? d.toString(36).charCodeAt(0) : 0, getNumericValue: c => { const v = parseInt(String.fromCharCode(c), 36); return v !== v ? -1 : v }, same, str: c => String.fromCharCode(c), compare: (a, b) => a - b, toChars: c => $of('char', [c]) },
  String: $S,
  Arrays: {
    sort: a => { const t = a.$; if (t in ZERO) { charge(log2(a.length)); a.sort(t === 'double' ? byDouble : order) } else sortArray(a) }, sortBy: sortArray,
    sortRange: (a, x, y) => { range(a, x, y); const p = $of(a.$, a.slice(x, y)); statics.Arrays.sort(p); for (let i = 0; i < p.length; i++) a[x + i] = p[i] },
    toString: inspect, deepToString: inspectDeep, fill: (a, v) => { charge($nn(a).length); a.fill(v) }, fillRange: (a, x, y, v) => { range(a, x, y); charge(y - x); a.fill(v, x, y) }, asList: a => { const l = $list(a, true); return l },
    stream: a => { charge(a.length); return new Stream([...a], a.$ in ZERO ? a.$ : undefined) }, streamRange: (a, x, y) => new Stream(a.slice(x, y), a.$),
    copyOf: (a, n) => { if (n < 0) fail('NegativeArraySizeException', String(n)); return statics.Arrays.copyOfRange(a, 0, n) },
    copyOfRange: (a, x, y) => { if (x > y) fail('IllegalArgumentException', `${x} > ${y}`); if (x < 0 || x > a.length) outside(a, x); charge(y - x); const b = $of(a.$, a.slice(x, y)); while (b.length < y - x) b.push(a.$ in ZERO ? ZERO[a.$] : null); return b },
    equals: (a, b) => sameArray(a, b, $eq), deepEquals: deepEq, hashCode: a => a === null ? 0 : a.reduce((h, x) => (M.imul(h, 31) + $hash($box(a.$, x))) | 0, 1),
    binarySearchRange: (a, from, to, x) => { const i = seek(to - from, k => $cmp(a[from + k], x)); return i < 0 ? i - from : i + from },
    sortRangeBy: (a, from, to, c) => { const part = $of(a.$, a.slice(from, to)); statics.Arrays.sortBy(part, c); for (let i = 0; i < part.length; i++) a[from + i] = part[i] },
    setAllAny: (a, f) => { charge(a.length); f = $fn(f); for (let i = 0; i < a.length; i++) a[i] = f(i) },
    binarySearch: (a, x) => seek(a.length, i => order(a[i], x)), binarySearchBoxed: (a, x) => seek(a.length, i => $cmp(a[i], x)), setAll: (a, f) => { charge(a.length); f = $fn(f); for (let i = 0; i < a.length; i++) a[i] = f(i) }
  },
  Collections: {
    sort: (l, f) => l.sort(f), reverse: l => { charge(l.size()); l.a.reverse(); l.$sync?.() }, swap: (l, i, j) => { l.set(i, l.set(j, l.get(i))) },
    max: (c, f) => { f = comparator(f); const a = [...$each(c)]; if (!a.length) fail('NoSuchElementException'); charge(a.length); return a.reduce((x, y) => f(y, x) > 0 ? y : x) }, min: (c, f) => { f = comparator(f); const a = [...$each(c)]; if (!a.length) fail('NoSuchElementException'); charge(a.length); return a.reduce((x, y) => f(y, x) < 0 ? y : x) },
    reverseOrder: f => { f = comparator(f); return (a, b) => f(b, a) }, emptyList: () => $list([], true, true), emptyMap: () => Object.assign(new HashMap(), { sealed: true }), emptySet: () => sealedSet([]), singletonList: x => $list([x], true, true), singleton: x => sealedSet([x]), nCopies: (n, x) => { charge(n); return $list(Array(n).fill(x), true, true) },
    frequency: (c, x) => { charge(c.size()); return [...$each(c)].filter(y => $eq(x, y)).length }, addAll: (c, a) => { let any = false; for (const x of a) any = c.add(x) || any; return any }, unmodifiableList: l => { const v = $list(l.a, true, true); return v }, same,
    shuffle: (l, r = new Random().$i()) => { for (let i = l.size(); i > 1; i--) statics.Collections.swap(l, i - 1, r.nextInt(i)) }, binarySearch: (l, x) => seek(l.size(), i => $cmp(l.get(i), x)), setFromMap: m => { const s = new HashSet(); s.m = m; return s }
  },
  List: { of: a => { a.forEach(x => $nn(x)); return $list([...a], true, true) }, copyOf: c => $list([...$each(c)], true, true) },
  Set: { of: a => { const s = sealedSet(a); if (s.size() < a.length) fail('IllegalArgumentException', 'duplicate element: ' + $str(a.find((x, i) => a.some((y, j) => j < i && $eq(x, y))))); return s }, copyOf: c => sealedSet([...$each(c)]) },
  Map: { of: a => { const m = new HashMap(); for (let i = 0; i < a.length; i += 2) m.put(a[i], a[i + 1]); m.sealed = true; return m }, ofEntries: a => { const m = new HashMap(); for (const e of a) m.put(e.k, e.v); m.sealed = true; return m }, entry: (k, v) => new Entry(k, v, 0), copyOf: x => Object.assign(new HashMap().$i_from(x), { sealed: true }) },
  Entry: { comparingByKey: f => { f = comparator(f); return (a, b) => f(a.getKey(), b.getKey()) }, comparingByValue: f => { f = comparator(f); return (a, b) => f(a.getValue(), b.getValue()) } },
  Objects: { equals: $eq, hash: a => a.reduce((h, x) => (M.imul(h, 31) + $hash(x)) | 0, 1), hashCode: $hash, toString: $str, isNull: x => x === null, nonNull: x => x !== null, requireNonNull: x => $nn(x), requireNonNullElse: (x, y) => x === null ? y : x },
  Comparator: { comparing: (f, g) => { if (!g) return toComparator(f); f = $fn(f); g = $fn(g); return (a, b) => g(f(a), f(b)) }, comparingInt: numeric, comparingLong: numeric, comparingDouble: numeric, naturalOrder: () => $cmp, reverseOrder: () => (a, b) => $cmp(b, a) },
  Optional: { of: v => new Optional($nn(v)), ofNullable: v => new Optional(v), empty: () => new Optional(null) },
  IntStream: { range: (a, b) => { const r = []; for (let i = a; i < b; i++) r.push(i); charge(r.length); return new Stream(r, 'int') }, rangeClosed: (a, b) => statics.IntStream.range(a, b + 1), of: a => new Stream([...a], 'int'), iterate: (x, f) => Lazy(x, f, 'int') },
  Stream: { of: a => new Stream([...a]), iterate: (x, f) => Lazy(x, f), empty: () => new Stream([]), concat: (a, b) => new Stream([...a.a, ...b.a]) },
  Function: { identity: () => same },
  Collectors,
  System: { arraycopy: (a, i, b, j, n) => { if (i < 0 || j < 0 || n < 0 || i + n > a.length || j + n > b.length) fail('ArrayIndexOutOfBoundsException', `arraycopy: last ${i + n > a.length ? 'source' : 'destination'} index ${i + n > a.length ? i + n : j + n} out of bounds for length ${i + n > a.length ? a.length : b.length}`); charge(n); const part = a.slice(i, i + n); for (let k = 0; k < n; k++) b[j + k] = part[k] }, currentTimeMillis: () => BigInt(Date.now()), nanoTime: () => BigInt(M.round(performance.now() * 1e6)), identityHashCode: idHash, lineSeparator: () => '\n' },
  ThreadLocalRandom: { current: () => new Random().$i() }
}
const sealedSet = a => { const s = new HashSet(); for (const x of a) s.add(x); s.m.sealed = true; return s }
// Endless streams only support the usual .limit(n) straight after a few steps.
function Lazy (x, f, prim) {
  f = $fn(f)
  const chain = steps => ({
    map: g => chain([...steps, ['map', g]]), mapPrim: g => chain([...steps, ['map', g]]), filter: g => chain([...steps, ['filter', g]]), filterPrim: g => chain([...steps, ['filter', g]]),
    limit: n => {
      const out = []
      let v = x
      while (out.length < Number(n)) {
        charge(1)
        let y = v
        if (steps.every(([how, g]) => how === 'map' ? ((y = $fn(g)(y)), true) : $fn(g)(y))) out.push(y)
        v = f(v)
      }
      return new Stream(out, prim)
    }
  })
  return chain([])
}

const FUNCTIONS = {
  reversed: f => (a, b) => $fn(f)(b, a), negate: f => (...a) => !$fn(f)(...a), and: (f, g) => (...a) => $fn(f)(...a) && $fn(g)(...a), or: (f, g) => (...a) => $fn(f)(...a) || $fn(g)(...a),
  andThen: (f, g) => (...a) => $fn(g)($fn(f)(...a)), compose: (f, g) => a => $fn(f)($fn(g)(a)),
  thenComparing: (f, g) => (a, b) => $fn(f)(a, b) || $fn(g)(a, b), thenKey: (f, g) => (a, b) => $fn(f)(a, b) || toComparator(g)(a, b), thenBoth: (f, g, h) => (a, b) => $fn(f)(a, b) || statics.Comparator.comparing(g, h)(a, b), thenInt: (f, g) => (a, b) => $fn(f)(a, b) || numeric(g)(a, b)
}
const NUMBER = { intValue: v => typeof v === 'number' ? v : typeof v === 'bigint' ? Number(BigInt.asIntN(32, v)) : $toInt(v.v), longValue: v => typeof v === 'bigint' ? v : typeof v === 'number' ? BigInt(v) : $toLong(v.v), doubleValue: v => v instanceof Dbl ? v.v : Number(v), isNaN: v => v.v !== v.v, isInfinite: v => M.abs(v.v) === Infinity, charValue: v => v.c, booleanValue: v => v }
class Class { constructor (n) { this.n = n } getSimpleName () { return this.n } getName () { return this.n } equals (o) { return o instanceof Class && o.n === this.n } hashCode () { return textHash(this.n) } toString () { return 'class ' + this.n } $view () { return { p: this.toString() } } }
export const $class = n => new Class(n)
// Calls a library method on a value whose exact type is only known while running.
export function $call (v, name, ...args) {
  if (v === null || v === undefined) fail('NullPointerException', `Cannot invoke "${name}()" because the value is null`)
  if (name === 'equals') return $eq(v, args[0])
  if (name === 'hashCode') return $hash(v)
  if (name === 'toString') return $str(v)
  if (name === 'compareTo') return $cmp(v, args[0])
  if (name === 'getClass') return new Class(typeName(v))
  if (typeof v === 'string') return $S[name](v, ...args)
  if (typeof v === 'function') return name in FUNCTIONS ? FUNCTIONS[name](v, ...args) : v(...args)
  if (typeof v !== 'object' || v instanceof Dbl || v instanceof Char) return NUMBER[name] ? NUMBER[name](v) : fail('ClassCastException', `${typeName(v)} has no method ${name}`)
  if (typeof v[name] === 'function') return v[name](...args)
  if (name in FUNCTIONS) return FUNCTIONS[name](v, ...args)
  return fail('ClassCastException', `${typeName(v)} has no method ${name}`)
}
// Arithmetic on values whose type is only known while running.
const plain = v => v instanceof Char ? v.c : v instanceof Dbl ? v.v : v === null ? fail('NullPointerException') : v
export function $dyn (op, a, b) {
  if (op === '+' && (typeof a === 'string' || typeof b === 'string')) return $cat($str(a), $str(b))
  const real = a instanceof Dbl || b instanceof Dbl
  const long = !real && (typeof a === 'bigint' || typeof b === 'bigint')
  let [x, y] = [plain(a), plain(b)]
  if (typeof x === 'boolean') return { '&': x && y, '|': x || y, '^': x !== y }[op]
  if (long) { x = BigInt(x); y = BigInt(y) } else { x = Number(x); y = Number(y) }
  switch (op) {
    case '<': return x < y
    case '>': return x > y
    case '<=': return x <= y
    case '>=': return x >= y
  }
  const r = { '+': () => x + y, '-': () => x - y, '*': () => long || real ? x * y : M.imul(x, y), '/': () => real ? x / y : long ? $divL(x, y) : $div(x, y), '%': () => real ? x % y : long ? $modL(x, y) : $mod(x, y), '&': () => x & y, '|': () => x | y, '^': () => x ^ y }[op]()
  return real ? $d(r) : long ? L(r) : r | 0
}
export const $same = (a, b) => a === b || (typeof a === 'number' || typeof b === 'number' || a instanceof Char || b instanceof Char ? a !== null && b !== null && plain(a) === plain(b) : false)
// == on two boxed numbers compares objects. Java only shares the objects from -128 to 127.
export const $ref = (a, b) => typeof a === 'number' || typeof a === 'bigint' ? a === b && a >= -128 && a <= 127 : a instanceof Char && a.c > 127 ? false : a === b

export function $is (v, name, type) {
  if (v === null || v === undefined) return false
  if (type) return v instanceof type
  if (name === 'Object') return true
  const n = typeName(v)
  if (n === name || (name === 'Number' && /^(Integer|Long|Double|Float)$/.test(n))) return true
  if (name === 'CharSequence') return n === 'String' || v instanceof StringBuilder
  if (name === 'Comparable') return typeof v !== 'object' || v instanceof Char || v instanceof Dbl || !!v.compareTo
  const kinds = { Collection, Iterable: Collection, Map: Map_, SortedMap: TreeMap, NavigableMap: TreeMap, Set: HashSet, SortedSet: TreeSet, NavigableSet: TreeSet, Queue: null, Deque: null, List }
  if (name === 'List') return v instanceof List && !(v instanceof ArrayDeque)
  if (name === 'Queue' || name === 'Deque') return v instanceof LinkedList || v instanceof ArrayDeque || (name === 'Queue' && v instanceof PriorityQueue)
  const c = classes[name] || kinds[name] || errors[name]
  return c ? v instanceof c : false
}
export const $cast = (v, name, type) => v === null || $is(v, name, type) ? v : badCast(v, name)

export class Record extends Base {
  equals (o) { return o !== null && typeof o === 'object' && o.constructor === this.constructor && this.$keys().every(([k, t]) => $eq($box(t, this[k]), $box(t, o[k]))) }
  hashCode () { return this.$keys().reduce((h, [k, t]) => (M.imul(h, 31) + $hash($box(t, this[k]))) | 0, 0) }
  toString () { return `${this.constructor.name}[${this.$keys().map(([k, t, label]) => `${label}=${$str($box(t, this[k]))}`).join(', ')}]` }
}
export class Enum extends Base {
  constructor () { super(); this.$n = ''; this.$k = 0 }
  name () { return this.$n }
  ordinal () { return this.$k }
  compareTo (o) { return this.$k - o.$k }
  toString () { return this.$n }
  getDeclaringClass () { return new Class(this.constructor.name) }
  $view () { return { p: this.$n } }
  $parts () { return [0, []] }
}
export const $enumOf = (all, name, type) => all.find(x => x.$n === name) || fail('IllegalArgumentException', `No enum constant ${type}.${name}`)
class ObjectClass extends Base { $i () { return this } $view () { return { p: 'object' } } }
Object.defineProperty(ObjectClass, 'name', { value: 'Object' })
const Text = { $i_blank: () => '', $i_chars: a => $S.ofChars(a), $i_part: (a, i, n) => { charge(n); return $chars(a.slice(i, i + n)) }, $i_copy: s => s, $i_text: s => $str(s) }
export const classes = { Object: ObjectClass, ArrayList, LinkedList, Vector, Stack, ArrayDeque, PriorityQueue, HashSet, LinkedHashSet, TreeSet, HashMap, Hashtable, ConcurrentHashMap, IdentityHashMap, LinkedHashMap, TreeMap, StringBuilder, StringBuffer, Random, Scanner, InputStreamReader: Reader, BufferedReader: Reader, StringTokenizer, PrintWriter, OutputStreamWriter: Writer, BufferedWriter: Writer, ...errors }
export const $new = name => name === 'String' ? Text : new classes[name]()

// What the drawings show for a Java value, and what the memory count should follow.
export function view (v) {
  if (typeof v === 'bigint') return { p: String(v), t: 'number' }
  if (typeof v !== 'object' || v === null) return v
  if (v instanceof Char) return { p: `'${{ 0: '\\0', 10: '\\n', 9: '\\t' }[v.c] || String.fromCharCode(v.c)}'`, t: 'char' }
  if (v instanceof Dbl) return { p: $num(v.v, v.f), t: 'number' }
  if (Array.isArray(v) && ['char', 'double', 'float', 'long'].includes(v.$)) return v.slice(0, 61).length === v.length ? v.map(x => $box(v.$, x)) : Object.assign(v.slice(0, 60).map(x => $box(v.$, x)), { full: v.length })
  if (v.$view) return v.$view()
  if (v instanceof Throwable) return { p: $str(v) }
  return v
}
export function parts (v) {
  if (v.$parts) return v.$parts()
  if (v instanceof Char || v instanceof Dbl || v instanceof Throwable) return [0, []]
  if (v instanceof List || v instanceof PriorityQueue) return [v.a.length, v.a]
  if (v instanceof HashSet) return [v.size(), [...v.$all()]]
  if (v instanceof Map_) return [v.size(), [...v.$entries()].map(e => e.v)]
  return null
}

// ---- helpers the translated code calls
let input = x => x
export const takeInput = f => { input = f }
export const $bx = (t, v) => v === undefined ? v : $box(t, v)
export const $fr = Math.fround
export const $imul = Math.imul
export const $has = (v, face) => v !== null && typeof v === 'object' && (v instanceof face || !!v.constructor.$faces?.has(face))
export const $clone = a => { charge($nn(a).length); return $of(a.$, a.slice()) }
export const $hide = (o, outer) => Object.defineProperty(o, '$o', { value: outer, enumerable: false })
export function $id (o, name, k) { for (const [key, v] of [['$n', name], ['$k', k]]) Object.defineProperty(o, key, { value: v, enumerable: false }); return o }
export function $anon (type, make, init) { const o = make(type); if (init) o[init](); return o }
export function $lam (face, method, f) { const o = new face(null); Object.defineProperty(o, method, { value: f, enumerable: false }); return o } // eslint-disable-line new-cap
// Gives a class the default methods of its interfaces.
export function $mix (type, faces) {
  const all = new Set(type.$faces || Object.getPrototypeOf(type).$faces || [])
  for (const face of faces) {
    for (const f of [face, ...(face.$faces || [])]) {
      all.add(f)
      for (const k of Object.getOwnPropertyNames(f.prototype)) if (k !== 'constructor' && !(k in type.prototype && !(k in Base.prototype))) Object.defineProperty(type.prototype, k, { value: f.prototype[k], configurable: true, writable: true })
    }
  }
  Object.defineProperty(type, '$faces', { value: all, enumerable: false })
}
Object.defineProperty(Base.prototype, '$view', { value () { const t = this.constructor.$types; return t ? { name: this.constructor.name, fields: Object.keys(this).map(k => [t[k]?.[0] ?? k, $box(t[k]?.[1].n, this[k])]) } : { p: 'object' } } })
Object.defineProperty(Enum.prototype, '$view', { value () { return { p: this.$n } } })
Object.defineProperty(ObjectClass.prototype, '$view', { value () { return { p: 'object' } } })

// Turns [1, 2, 3], linked(5) and friends into whatever type the method asks for.
export function $lit (v, t) {
  if (v === null || v === undefined) return null
  const wrong = () => fail('IllegalArgumentException', 'this input doesn’t fit the type the method asks for')
  const number = () => v instanceof Dbl ? v.v : v instanceof Char ? v.c : ['number', 'bigint'].includes(typeof v) ? Number(v) : wrong()
  switch (t.n) {
    case '[]': {
      const items = typeof v === 'string' ? v.split('') : Array.isArray(v) ? v : v instanceof List ? v.a : wrong()
      const a = []
      a.$ = ['int', 'long', 'double', 'float', 'char', 'boolean', 'short', 'byte'].includes(t.of.n) ? t.of.n : 'ref'
      for (const x of items) a.push($lit(x, t.of))
      return input(a)
    }
    case 'int': case 'Integer': case 'short': case 'byte': return Number.isInteger(number()) ? number() : wrong()
    case 'long': case 'Long': return BigInt(number())
    case 'double': case 'float': return number()
    case 'Double': return $d(number())
    case 'char': return v instanceof Char ? v.c : typeof v === 'string' && v.length === 1 ? v.charCodeAt(0) : typeof v === 'number' && v >= 0 && v <= 9 ? 48 + v : wrong()
    case 'Character': return $c($lit(v, { n: 'char' }))
    case 'boolean': case 'Boolean': return typeof v === 'boolean' ? v : typeof v === 'number' ? v !== 0 : wrong()
    case 'String': return typeof v === 'object' && !(v instanceof Char) ? wrong() : $str(v)
  }
  if (t.c) return node(v, t.c)
  if (Array.isArray(v)) {
    const name = ['List', 'Collection', 'Iterable', 'Object', '?', 'AbstractList', 'SequencedCollection'].includes(t.n) ? 'ArrayList' : { Set: 'HashSet', SortedSet: 'TreeSet', NavigableSet: 'TreeSet', Queue: 'LinkedList', Deque: 'ArrayDeque' }[t.n] || t.n
    const c = classes[name] && new classes[name]()
    if (!c?.add) return wrong()
    c.$i()
    for (const x of v) c.add($lit(x, t.a?.[0] || { n: '?' }))
    return input(c)
  }
  return v
}
// Builds the user's own list or tree nodes.
function node (v, Type) {
  if (v instanceof Type) return v
  const types = Object.entries(Type.$types)
  const links = types.filter(([, t]) => t[1].n === '@' + Type.name).map(([k]) => k)
  const [value, info] = types.find(([k]) => !links.includes(k)) || []
  if (!value || !links.length) return fail('IllegalArgumentException', `DOSA doesn’t know how to build a ${Type.name} from this`)
  const make = x => { const o = input(new Type(null)); o[value] = $lit(x, info[1]); return o }
  if (links.length === 1 || (links.includes('next') && !links.includes('left'))) {
    const values = []
    if (Array.isArray(v)) values.push(...v)
    else for (let x = v; x; x = x.next) values.push(x.val)
    const next = links.includes('next') ? 'next' : links[0]
    let head = null
    for (let i = values.length - 1; i >= 0; i--) { const o = make(values[i]); o[next] = head; if (head && links.includes('prev')) head.prev = o; head = o }
    return head
  }
  const [left, right] = links.includes('left') ? ['left', 'right'] : links
  if (Array.isArray(v)) {
    if (!v.length) return null
    const root = make(v[0])
    const queue = [root]
    for (let i = 1, k = 0; i < v.length; k++) for (const side of [left, right]) { const x = v[i++]; if (x !== null && x !== undefined) { queue[k][side] = make(x); queue.push(queue[k][side]) } }
    return root
  }
  const copy = x => { if (!x) return null; const o = make(x.val); o[left] = copy(x.left); o[right] = copy(x.right); return o }
  return copy(v)
}

// Same answer? A list and an array with the same items count as the same.
export function alike (a, b, depth = 0) {
  if ($eq(a, b)) return true
  ;[a, b] = [view(a), view(b)]
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || depth > 3000) return a === b
  if ('p' in a || 'p' in b) return a.p === b.p
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => alike(x, b[i], depth + 1))
  if (a instanceof Set && b instanceof Set) return a.size === b.size && [...a].every(x => [...b].some(y => alike(x, y, depth + 1)))
  if (a instanceof Map && b instanceof Map) return a.size === b.size && [...a].every(([k, v]) => [...b].some(([j, w]) => alike(k, j, depth + 1) && alike(v, w, depth + 1)))
  return !!a.fields && !!b.fields && a.fields.length === b.fields.length && a.fields.every(([k, x], i) => k === b.fields[i][0] && alike(x, b.fields[i][1], depth + 1))
}
