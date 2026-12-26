// The standard containers' methods, written as name(what they take)what they give=the name in lib.js.
// T item, K key, V value, P key-value pair, S the container itself, I its iterator, J any iterator, L a {...} list, ~ only looks at the value.
const SEQ = 'size()U empty()bool begin()I end()I cbegin()I cend()I swap(S&)void max_size()U '
const BACK = 'rbegin()R rend()R crbegin()R crend()R '
const ENDS = 'push_back(T)void pop_back()void back()T& front()T& clear()void emplace_back(*)T& '
const VECTOR = SEQ + BACK + ENDS + 'at(U)T& resize(U)void resize(U,~T)void insert(I,T)I insert(I,U,~T)I=insertN insert(I,J,J)I=insertR insert(I,L)I=insertL emplace(I,*)I=insert erase(I)I erase(I,I)I=eraseR assign(U,~T)void assign(J,J)void=assignR assign(L)void=$set shrink_to_fit()void '
const KEYED = SEQ + 'clear()void find(~K)I count(~K)U contains(~K)bool erase(I)I erase(~K)U=eraseK erase(I,I)I=eraseR '
const TREE = BACK + 'lower_bound(~K)I upper_bound(~K)I equal_range(~K)PII '
const ONE = 'insert(T)PIB insert(I,T)I=insertH insert(J,J)void=insertR insert(L)void=insertL emplace(*)PIB=insert emplace_hint(I,*)I=insertH '
const MANY = 'insert(T)I=insert1 insert(J,J)void=insertR insert(L)void=insertL emplace(*)I=insert1 '
const MAPPED = 'at(~K)V& insert_or_assign(K,V)PIB=put try_emplace(K,V)PIB=try_ '
const HASHED = 'reserve(U)void rehash(U)void=reserve bucket_count()U load_factor()double '
const SPECS = {
  vector: VECTOR + 'capacity()U reserve(U)void data()T* ',
  deque: VECTOR + 'push_front(T)void pop_front()void emplace_front(*)T& ',
  array: SEQ + BACK + 'at(U)T& back()T& front()T& fill(~T)void data()T* ',
  string: SEQ + BACK + 'push_back(T)void pop_back()void back()T& front()T& clear()void at(U)T& length()U=size capacity()U reserve(U)void shrink_to_fit()void resize(U)void resize(U,char)void substr()S substr(U)S substr(U,U)S ' +
    'find(string)U find(string,U)U find(char)U=findC find(char,U)U=findC rfind(string)U rfind(char)U=rfindC find_first_of(string)U=oneOf find_first_of(string,U)U=oneOf find_first_not_of(string)U=noneOf find_first_not_of(string,U)U=noneOf find_last_of(string)U=lastOf find_last_not_of(string)U=lastNot ' +
    'append(string)S&=add append(U,char)S&=appendN append(J,J)S&=appendR compare(string)int c_str()cstr data()cstr=c_str insert(U,string)S&=insertS insert(U,U,char)S&=insertC insert(I,char)I=insert erase()S&=eraseS erase(U)S&=eraseS erase(U,U)S&=eraseS erase(I)I=erase erase(I,I)I=eraseR replace(U,U,string)S& starts_with(string)bool ends_with(string)bool contains(string)bool=containsS contains(char)bool=containsC assign(string)S&=$set assign(U,char)void=assign ',
  list: SEQ + BACK + ENDS + 'push_front(T)void pop_front()void emplace_front(*)T& insert(I,T)I emplace(I,*)I=insert erase(I)I splice(I,S&)void splice(I,S&,I)void remove(~T)U remove_if(F)U reverse()void sort()void sort(C)void unique()void ',
  set: KEYED + TREE + ONE,
  multiset: KEYED + TREE + MANY,
  map: KEYED + TREE + ONE + MAPPED,
  multimap: KEYED + TREE + MANY,
  unordered_set: KEYED + ONE + HASHED,
  unordered_multiset: KEYED + MANY + HASHED,
  unordered_map: KEYED + ONE + MAPPED + HASHED,
  stack: 'size()U empty()bool push(T)void emplace(*)void=push pop()void top()T& swap(S&)void ',
  queue: 'size()U empty()bool push(T)void emplace(*)void=push pop()void front()T& back()T& swap(S&)void ',
  priority_queue: 'size()U empty()bool push(T)void emplace(*)void=push pop()void top()T& swap(S&)void ',
  pair: 'swap(S&)void ',
  bitset: 'size()U count()U any()bool none()bool all()bool test(U)bool set()S& set(U)S& set(U,bool)S& reset()S& reset(U)S& flip()S& flip(U)S& to_string()string to_ulong()U to_ullong()U=to_ulong '
}
const LOOKS = new Set('size empty begin end cbegin cend rbegin rend crbegin crend max_size back front at find count contains lower_bound upper_bound equal_range capacity data length substr rfind find_first_of find_first_not_of find_last_of find_last_not_of compare c_str starts_with ends_with top any none all test to_string to_ulong to_ullong bucket_count load_factor'.split(' '))
const RENAME = { cbegin: 'begin', cend: 'end', crbegin: 'rbegin', crend: 'rend', max_size: 'capacity' }
export const METHODS = {}
for (const [type, spec] of Object.entries(SPECS)) {
  const all = METHODS[type] = {}
  for (const m of spec.trim().split(' ')) {
    const [, name, params, ret, js] = /^(\w+)\((.*?)\)([^=]+)(?:=(.+))?$/.exec(m)
    ;(all[name] ||= []).push({ name, params: params ? params.split(',') : [], ret, js: js || RENAME[name] || name, looks: LOOKS.has(name) })
  }
}
export const EXCEPTIONS = new Set('exception runtime_error logic_error invalid_argument out_of_range overflow_error underflow_error domain_error length_error range_error bad_alloc bad_optional_access'.split(' '))
export const EXC_UP = { runtime_error: 'exception', logic_error: 'exception', bad_alloc: 'exception', bad_optional_access: 'exception', invalid_argument: 'logic_error', out_of_range: 'logic_error', domain_error: 'logic_error', length_error: 'logic_error', overflow_error: 'runtime_error', underflow_error: 'runtime_error', range_error: 'runtime_error' }
export const CONSTANTS = {
  INT_MAX: ['int', 2147483647], INT_MIN: ['int', -2147483648], UINT_MAX: ['uint', 4294967295], LLONG_MAX: ['ll', 9223372036854775807n], LLONG_MIN: ['ll', -9223372036854775808n], LONG_MAX: ['ll', 9223372036854775807n], LONG_MIN: ['ll', -9223372036854775808n], ULLONG_MAX: ['ull', 18446744073709551615n],
  CHAR_MAX: ['int', 127], CHAR_MIN: ['int', -128], SHRT_MAX: ['int', 32767], SHRT_MIN: ['int', -32768], CHAR_BIT: ['int', 8], RAND_MAX: ['int', 2147483647], EOF: ['int', -1], INT64_MAX: ['ll', 9223372036854775807n], INT64_MIN: ['ll', -9223372036854775808n], INT32_MAX: ['int', 2147483647], INT32_MIN: ['int', -2147483648], SIZE_MAX: ['ull', 18446744073709551615n],
  M_PI: ['double', Math.PI], M_E: ['double', Math.E], DBL_MAX: ['double', Number.MAX_VALUE], DBL_MIN: ['double', 2.2250738585072014e-308], DBL_EPSILON: ['double', 2 ** -52], FLT_MAX: ['float', 3.4028234663852886e38], EXIT_SUCCESS: ['int', 0], EXIT_FAILURE: ['int', 1], INFINITY: ['float', Infinity]
}
