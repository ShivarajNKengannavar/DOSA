// The parts of the Java library DOSA knows, as short signatures: name(parameters)result, then =other when two methods share a name.
const TYPES = `
Object |  | equals(Object)boolean hashCode()int toString()String getClass()Class
Class | Object | getSimpleName()String getName()String
Comparable<T> | Object | compareTo(T)int
CharSequence | Object | length()int charAt(int)char
Number | Object | intValue()int longValue()long doubleValue()double
Integer | Number,Comparable<Integer> |
Long | Number,Comparable<Long> |
Double | Number,Comparable<Double> | isNaN()boolean isInfinite()boolean
Float | Number,Comparable<Float> |
Short | Number |
Byte | Number |
Boolean | Comparable<Boolean> | booleanValue()boolean
Character | Comparable<Character> | charValue()char
String | CharSequence,Comparable<String> | isEmpty()boolean isBlank()boolean substring(int)String substring(int,int)String subSequence(int,int)String=substring indexOf(int)int=indexOfChar indexOf(String)int indexOf(int,int)int=indexOfChar indexOf(String,int)int lastIndexOf(int)int=lastIndexOfChar lastIndexOf(String)int contains(CharSequence)boolean startsWith(String)boolean startsWith(String,int)boolean endsWith(String)boolean toCharArray()char[] split(String)String[] split(String,int)String[] trim()String strip()String toLowerCase()String toUpperCase()String replace(char,char)String=replaceChar replace(CharSequence,CharSequence)String replaceAll(String,String)String replaceFirst(String,String)String equalsIgnoreCase(String)boolean compareToIgnoreCase(String)int concat(String)String repeat(int)String chars()IntStream matches(String)boolean intern()String codePointAt(int)int formatted(Object...)String lines()Stream<String> stripLeading()String stripTrailing()String
StringBuilder | CharSequence,Comparable<StringBuilder> | append(char)StringBuilder=appendChar append(int)StringBuilder append(long)StringBuilder append(double)StringBuilder=appendDouble append(float)StringBuilder=appendFloat append(boolean)StringBuilder append(char[])StringBuilder=appendChars append(CharSequence,int,int)StringBuilder=appendPart append(Object)StringBuilder reverse()StringBuilder insert(int,char)StringBuilder=insertChar insert(int,int)StringBuilder insert(int,Object)StringBuilder deleteCharAt(int)StringBuilder delete(int,int)StringBuilder setCharAt(int,char)void setLength(int)void indexOf(String)int substring(int)String substring(int,int)String isEmpty()boolean capacity()int replace(int,int,String)StringBuilder chars()IntStream
StringBuffer | StringBuilder |
Iterable<E> | Object | iterator()Iterator<E> forEach(Consumer<E>)void
Collection<E> | Iterable<E> | size()int isEmpty()boolean contains(Object)boolean add(E)boolean remove(Object)boolean addAll(Collection<E>)boolean containsAll(Collection<E>)boolean removeAll(Collection<E>)boolean retainAll(Collection<E>)boolean removeIf(Predicate<E>)boolean clear()void stream()Stream<E> toArray()Object[]=toObjects toArray(E[])E[] toArray(IntFunction<E[]>)E[]=toArrayBy
SequencedCollection<E> | Collection<E> |
List<E> | SequencedCollection<E> | add(int,E)void=insert get(int)E set(int,E)E remove(int)E=removeAt addAll(int,Collection<E>)boolean=insertAll indexOf(Object)int lastIndexOf(Object)int subList(int,int)List<E> sort(Comparator<E>)void replaceAll(UnaryOperator<E>)void getFirst()E getLast()E removeFirst()E removeLast()E addFirst(E)void addLast(E)void reversed()List<E> listIterator()Iterator<E>=iterator
AbstractList<E> | List<E> |
ArrayList<E> | AbstractList<E> | ensureCapacity(int)void trimToSize()void
Vector<E> | AbstractList<E> | elementAt(int)E=get firstElement()E=getFirst lastElement()E=getLast
Stack<E> | Vector<E> | push(E)E pop()E peek()E empty()boolean=isEmpty search(Object)int
Queue<E> | Collection<E> | offer(E)boolean poll()E peek()E remove()E=removeHead element()E
Deque<E> | Queue<E>,SequencedCollection<E> | offerFirst(E)boolean offerLast(E)boolean addFirst(E)void addLast(E)void pollFirst()E pollLast()E peekFirst()E peekLast()E getFirst()E getLast()E removeFirst()E removeLast()E push(E)void pop()E descendingIterator()Iterator<E>
LinkedList<E> | List<E>,Deque<E> |
ArrayDeque<E> | Deque<E> |
PriorityQueue<E> | Queue<E> |
Set<E> | Collection<E> |
SortedSet<E> | Set<E> | first()E last()E headSet(E)NavigableSet<E> tailSet(E)NavigableSet<E> subSet(E,E)NavigableSet<E>
NavigableSet<E> | SortedSet<E> | floor(E)E ceiling(E)E lower(E)E higher(E)E pollFirst()E pollLast()E descendingSet()NavigableSet<E> descendingIterator()Iterator<E> headSet(E,boolean)NavigableSet<E> tailSet(E,boolean)NavigableSet<E> subSet(E,boolean,E,boolean)NavigableSet<E>=subSetBounds
HashSet<E> | Set<E> |
LinkedHashSet<E> | HashSet<E> |
TreeSet<E> | NavigableSet<E> |
Iterator<E> | Object | hasNext()boolean next()E remove()void
Entry<K,V> | Object | getKey()K getValue()V setValue(V)V
Map<K,V> | Object | size()int isEmpty()boolean get(Object)V put(K,V)V containsKey(Object)boolean containsValue(Object)boolean remove(Object)V getOrDefault(Object,V)V putIfAbsent(K,V)V computeIfAbsent(K,Function<K,V>)V computeIfPresent(K,BiFunction<K,V,V>)V compute(K,BiFunction<K,V,V>)V merge(K,V,BiFunction<V,V,V>)V keySet()Set<K> values()Collection<V> entrySet()Set<Entry<K,V>> clear()void putAll(Map<K,V>)void forEach(BiConsumer<K,V>)void replaceAll(BiFunction<K,V,V>)void replace(K,V)V
AbstractMap<K,V> | Map<K,V> |
HashMap<K,V> | AbstractMap<K,V> |
Hashtable<K,V> | Map<K,V> |
ConcurrentHashMap<K,V> | Map<K,V> |
LinkedHashMap<K,V> | HashMap<K,V> | removeEldestEntry(Entry<K,V>)boolean
IdentityHashMap<K,V> | Map<K,V> |
SortedMap<K,V> | Map<K,V> | firstKey()K lastKey()K headMap(K)NavigableMap<K,V> tailMap(K)NavigableMap<K,V> subMap(K,K)NavigableMap<K,V>
NavigableMap<K,V> | SortedMap<K,V> | floorKey(K)K ceilingKey(K)K lowerKey(K)K higherKey(K)K floorEntry(K)Entry<K,V> ceilingEntry(K)Entry<K,V> lowerEntry(K)Entry<K,V> higherEntry(K)Entry<K,V> firstEntry()Entry<K,V> lastEntry()Entry<K,V> pollFirstEntry()Entry<K,V> pollLastEntry()Entry<K,V> descendingMap()NavigableMap<K,V> descendingKeySet()NavigableSet<K> navigableKeySet()NavigableSet<K> headMap(K,boolean)NavigableMap<K,V> tailMap(K,boolean)NavigableMap<K,V> subMap(K,boolean,K,boolean)NavigableMap<K,V>=subMapBounds
TreeMap<K,V> | NavigableMap<K,V> |
Optional<T> | Object | isPresent()boolean isEmpty()boolean get()T orElse(T)T orElseThrow()T=get ifPresent(Consumer<T>)void map(Function<T,R>)Optional<R> orElseGet(Supplier<T>)T
OptionalInt | Object | isPresent()boolean isEmpty()boolean getAsInt()int=getPrim orElse(int)int=orPrim orElseThrow()int=getPrim
OptionalLong | Object | isPresent()boolean isEmpty()boolean getAsLong()long=getPrim orElse(long)long=orPrim
OptionalDouble | Object | isPresent()boolean isEmpty()boolean getAsDouble()double=getPrim orElse(double)double=orPrim orElseThrow()double=getPrim
Stream<T> | Object | map(Function<T,R>)Stream<R> filter(Predicate<T>)Stream<T> forEach(Consumer<T>)void collect(Object)? toList()List<T> count()long sorted()Stream<T> sorted(Comparator<T>)Stream<T> distinct()Stream<T> limit(long)Stream<T> skip(long)Stream<T> mapToInt(ToIntFunction<T>)IntStream mapToLong(ToLongFunction<T>)LongStream mapToDouble(ToDoubleFunction<T>)DoubleStream mapToObj(Function<T,R>)Stream<R>=map reduce(T,BinaryOperator<T>)T reduce(BinaryOperator<T>)Optional<T>=fold anyMatch(Predicate<T>)boolean allMatch(Predicate<T>)boolean noneMatch(Predicate<T>)boolean findFirst()Optional<T> findAny()Optional<T>=findFirst max(Comparator<T>)Optional<T> min(Comparator<T>)Optional<T> toArray()Object[]=toObjects toArray(IntFunction<R[]>)R[]=toArrayBy flatMap(Function<T,Stream<R>>)Stream<R> peek(Consumer<T>)Stream<T> iterator()Iterator<T>
IntStream | Object | map(IntUnaryOperator)IntStream=mapPrim filter(IntPredicate)IntStream=filterPrim forEach(IntConsumer)void=eachPrim sum()int count()long max()OptionalInt min()OptionalInt average()OptionalDouble boxed()Stream<Integer> mapToObj(IntFunction<R>)Stream<R>=mapToBoxed mapToLong(IntToLongFunction)LongStream=asLong mapToDouble(IntToDoubleFunction)DoubleStream=asDouble asLongStream()LongStream asDoubleStream()DoubleStream sorted()IntStream distinct()IntStream limit(long)IntStream skip(long)IntStream toArray()int[]=toPrims reduce(int,IntBinaryOperator)int=reducePrim anyMatch(IntPredicate)boolean=anyPrim allMatch(IntPredicate)boolean=allPrim noneMatch(IntPredicate)boolean=nonePrim findFirst()OptionalInt
LongStream | Object | sum()long max()OptionalLong min()OptionalLong count()long boxed()Stream<Long> toArray()long[]=toPrims average()OptionalDouble
DoubleStream | Object | sum()double max()OptionalDouble min()OptionalDouble count()long average()OptionalDouble boxed()Stream<Double> toArray()double[]=toPrims
Random | Object | nextInt()int nextInt(int)int nextInt(int,int)int nextBoolean()boolean nextDouble()double nextLong()long
PrintStream | Object | println()void println(int)void println(long)void println(boolean)void println(char[])void=printlnChars println(char)void=printlnChar println(double)void=printlnDouble println(float)void=printlnFloat println(Object)void print(int)void print(long)void print(boolean)void print(char)void=printChar print(double)void=printDouble print(Object)void printf(String,Object...)void format(String,Object...)void=printf flush()void close()void
PrintWriter | PrintStream | write(String)void=print write(int)void=printChar
Writer | Object | write(String)void write(int)void=writeChar append(CharSequence)Writer flush()void close()void
OutputStreamWriter | Writer |
BufferedWriter | Writer | newLine()void
AutoCloseable | Object | close()void
Closeable | AutoCloseable |
InputStream | Closeable | read()int
Reader | Closeable | read()int
InputStreamReader | Reader |
BufferedReader | Reader | readLine()String ready()boolean lines()Stream<String>
Scanner | Closeable,Iterator<String> | nextInt()int nextLong()long nextDouble()double nextBoolean()boolean nextLine()String hasNextInt()boolean hasNextLong()boolean hasNextDouble()boolean hasNextLine()boolean
StringTokenizer | Object | nextToken()String nextToken(String)String hasMoreTokens()boolean hasMoreElements()boolean=hasMoreTokens countTokens()int
Throwable | Object | getMessage()String getCause()Throwable printStackTrace()void getLocalizedMessage()String=getMessage
Exception | Throwable |
Error | Throwable |
RuntimeException | Exception |
IllegalArgumentException | RuntimeException |
NumberFormatException | IllegalArgumentException |
IllegalStateException | RuntimeException |
ArithmeticException | RuntimeException |
NullPointerException | RuntimeException |
ClassCastException | RuntimeException |
IndexOutOfBoundsException | RuntimeException |
ArrayIndexOutOfBoundsException | IndexOutOfBoundsException |
StringIndexOutOfBoundsException | IndexOutOfBoundsException |
NegativeArraySizeException | RuntimeException |
ArrayStoreException | RuntimeException |
UnsupportedOperationException | RuntimeException |
ConcurrentModificationException | RuntimeException |
NoSuchElementException | RuntimeException |
InputMismatchException | NoSuchElementException |
EmptyStackException | RuntimeException |
InterruptedException | Exception |
CloneNotSupportedException | Exception |
IOException | Exception |
StackOverflowError | Error |
OutOfMemoryError | Error |
AssertionError | Error |
Runnable | Object | run()void
Callable<T> | Object | call()T
Supplier<T> | Object | get()T
Consumer<T> | Object | accept(T)void
BiConsumer<T,U> | Object | accept(T,U)void
Function<T,R> | Object | apply(T)R andThen(Function<R,V>)Function<T,V> compose(Function<V,T>)Function<V,R>
BiFunction<T,U,R> | Object | apply(T,U)R
UnaryOperator<T> | Function<T,T> |
BinaryOperator<T> | BiFunction<T,T,T> |
Predicate<T> | Object | test(T)boolean and(Predicate<T>)Predicate<T> or(Predicate<T>)Predicate<T> negate()Predicate<T>
BiPredicate<T,U> | Object | test(T,U)boolean
IntPredicate | Object | test(int)boolean
IntFunction<R> | Object | apply(int)R
IntUnaryOperator | Object | applyAsInt(int)int
IntBinaryOperator | Object | applyAsInt(int,int)int
IntConsumer | Object | accept(int)void
IntSupplier | Object | getAsInt()int
BooleanSupplier | Object | getAsBoolean()boolean
IntToLongFunction | Object | applyAsLong(int)long
IntToDoubleFunction | Object | applyAsDouble(int)double
ToIntFunction<T> | Object | applyAsInt(T)int
ToLongFunction<T> | Object | applyAsLong(T)long
ToDoubleFunction<T> | Object | applyAsDouble(T)double
ToIntBiFunction<T,U> | Object | applyAsInt(T,U)int
Comparator<T> | Object | compare(T,T)int reversed()Comparator<T> thenComparing(Comparator<T>)Comparator<T> thenComparing(Function<T,U>)Comparator<T>=thenKey thenComparing(Function<T,U>,Comparator<U>)Comparator<T>=thenBoth thenComparingInt(ToIntFunction<T>)Comparator<T>=thenInt
`
const STATICS = `
Math | max(int,int)int max(long,long)long max(float,float)float max(double,double)double min(int,int)int min(long,long)long min(float,float)float min(double,double)double abs(int)int=absInt abs(long)long=absLong abs(double)double sqrt(double)double cbrt(double)double pow(double,double)double floor(double)double ceil(double)double round(double)long floorMod(int,int)int floorMod(long,long)long=floorModLong floorDiv(int,int)int floorDiv(long,long)long=floorDivLong ceilDiv(int,int)int log(double)double log10(double)double exp(double)double sin(double)double cos(double)double tan(double)double atan(double)double atan2(double,double)double hypot(double,double)double signum(double)double random()double addExact(int,int)int multiplyExact(int,int)int subtractExact(int,int)int toIntExact(long)int toRadians(double)double toDegrees(double)double clamp(long,int,int)int
Integer | parseInt(String)int parseInt(String,int)int valueOf(int)Integer=same valueOf(String)Integer=parseInt toString(int)String=str toString(int,int)String=radix toBinaryString(int)String toHexString(int)String toOctalString(int)String compare(int,int)int max(int,int)int min(int,int)int sum(int,int)int bitCount(int)int signum(int)int reverse(int)int highestOneBit(int)int lowestOneBit(int)int numberOfLeadingZeros(int)int numberOfTrailingZeros(int)int hashCode(int)int=same
Long | parseLong(String)long valueOf(long)Long=same valueOf(String)Long=parseLong toString(long)String=str compare(long,long)int max(long,long)long min(long,long)long sum(long,long)long bitCount(long)int toBinaryString(long)String signum(long)int numberOfTrailingZeros(long)int hashCode(long)int
Double | parseDouble(String)double valueOf(double)Double=same valueOf(String)Double=parseDouble toString(double)String=str compare(double,double)int isNaN(double)boolean isInfinite(double)boolean max(double,double)double min(double,double)double sum(double,double)double
Boolean | parseBoolean(String)boolean valueOf(boolean)Boolean=same toString(boolean)String=str compare(boolean,boolean)int logicalXor(boolean,boolean)boolean
Character | isDigit(char)boolean isLetter(char)boolean isLetterOrDigit(char)boolean isAlphabetic(int)boolean=isLetter isUpperCase(char)boolean isLowerCase(char)boolean isWhitespace(char)boolean isSpaceChar(char)boolean=isWhitespace toUpperCase(char)char toLowerCase(char)char forDigit(int,int)char getNumericValue(char)int valueOf(char)Character=same toString(char)String=str compare(char,char)int hashCode(char)int=same toChars(int)char[]
String | valueOf(char)String=ofChar valueOf(int)String=of valueOf(long)String=of valueOf(double)String=ofDouble valueOf(boolean)String=of valueOf(char[])String=ofChars valueOf(char[],int,int)String=ofPart valueOf(Object)String=of join(CharSequence,Iterable<?>)String join(CharSequence,CharSequence...)String=joinAll format(String,Object...)String copyValueOf(char[])String=ofChars
Arrays | sort(char[])void sort(int[])void sort(long[])void sort(double[])void sort(int[],int,int)void=sortRange sort(char[],int,int)void=sortRange sort(T[])void sort(T[],Comparator<T>)void=sortBy sort(T[],int,int)void=sortRange sort(T[],int,int,Comparator<T>)void=sortRangeBy toString(Object)String fill(Object,?)void fill(Object,int,int,?)void=fillRange asList(T...)List<T> stream(int[])IntStream stream(long[])LongStream stream(double[])DoubleStream stream(T[])Stream<T> stream(int[],int,int)IntStream=streamRange copyOf(T,int)T copyOfRange(T,int,int)T equals(Object,Object)boolean deepToString(Object)String deepEquals(Object,Object)boolean hashCode(Object)int binarySearch(int[],int)int binarySearch(char[],char)int binarySearch(T[],T)int=binarySearchBoxed binarySearch(int[],int,int,int)int=binarySearchRange binarySearch(long[],long)int=binarySearchBoxed setAll(int[],IntUnaryOperator)void setAll(T[],IntFunction<T>)void=setAllAny
Collections | sort(List<T>)void sort(List<T>,Comparator<T>)void reverse(List<T>)void swap(List<T>,int,int)void max(Collection<T>)T max(Collection<T>,Comparator<T>)T min(Collection<T>)T min(Collection<T>,Comparator<T>)T reverseOrder()Comparator<?> reverseOrder(Comparator<T>)Comparator<T> emptyList()List<?> emptyMap()Map<?,?> emptySet()Set<?> singletonList(T)List<T> singleton(T)Set<T> nCopies(int,T)List<T> frequency(Collection<T>,Object)int addAll(Collection<T>,T...)boolean unmodifiableList(List<T>)List<T> unmodifiableCollection(Collection<T>)Collection<T>=same unmodifiableSet(Set<T>)Set<T>=same unmodifiableMap(Map<K,V>)Map<K,V>=same synchronizedList(List<T>)List<T>=same shuffle(List<T>)void shuffle(List<T>,Random)void binarySearch(List<T>,T)int newSetFromMap(Map<T,Boolean>)Set<T>=setFromMap
List | of(E...)List<E> copyOf(Collection<E>)List<E>
Set | of(E...)Set<E> copyOf(Collection<E>)Set<E>
Map | of(?...)Map<?,?> entry(K,V)Entry<K,V> copyOf(Map<K,V>)Map<K,V> ofEntries(Entry<K,V>...)Map<K,V>
Entry | comparingByValue()Comparator<Entry<?,?>> comparingByKey()Comparator<Entry<?,?>> comparingByValue(Comparator<V>)Comparator<Entry<?,V>> comparingByKey(Comparator<K>)Comparator<Entry<K,?>>
Objects | equals(Object,Object)boolean hash(Object...)int hashCode(Object)int toString(Object)String isNull(Object)boolean nonNull(Object)boolean requireNonNull(T)T requireNonNullElse(T,T)T
Comparator | comparing(Function<T,U>)Comparator<T> comparing(Function<T,U>,Comparator<U>)Comparator<T> comparingInt(ToIntFunction<T>)Comparator<T> comparingLong(ToLongFunction<T>)Comparator<T> comparingDouble(ToDoubleFunction<T>)Comparator<T> naturalOrder()Comparator<?> reverseOrder()Comparator<?>
Optional | of(T)Optional<T> ofNullable(T)Optional<T> empty()Optional<?>
IntStream | range(int,int)IntStream rangeClosed(int,int)IntStream of(int...)IntStream iterate(int,IntUnaryOperator)IntStream
Stream | of(T...)Stream<T> iterate(T,UnaryOperator<T>)Stream<T> empty()Stream<?> concat(Stream<T>,Stream<T>)Stream<T>
Function | identity()Function<?,?>
Collectors | toList()? toSet()? joining()? joining(CharSequence)? joining(CharSequence,CharSequence,CharSequence)? groupingBy(Function<?,?>)? groupingBy(Function<?,?>,?)? groupingBy(Function<?,?>,Supplier<?>,?)?=groupingInto counting()? toMap(Function<?,?>,Function<?,?>)? toMap(Function<?,?>,Function<?,?>,BinaryOperator<?>)? toMap(Function<?,?>,Function<?,?>,BinaryOperator<?>,Supplier<?>)? mapping(Function<?,?>,?)? summingInt(ToIntFunction<?>)? averagingInt(ToIntFunction<?>)? toCollection(Supplier<?>)? partitioningBy(Predicate<?>)?
System | arraycopy(Object,int,Object,int,int)void currentTimeMillis()long nanoTime()long identityHashCode(Object)int lineSeparator()String
ThreadLocalRandom | current()Random
`
export const FIELDS = {
  'Integer.MAX_VALUE': ['int', '2147483647'], 'Integer.MIN_VALUE': ['int', '-2147483648'], 'Integer.SIZE': ['int', '32'],
  'Long.MAX_VALUE': ['long', '9223372036854775807n'], 'Long.MIN_VALUE': ['long', '-9223372036854775808n'],
  'Double.MAX_VALUE': ['double', 'Number.MAX_VALUE'], 'Double.MIN_VALUE': ['double', 'Number.MIN_VALUE'], 'Double.POSITIVE_INFINITY': ['double', 'Infinity'], 'Double.NEGATIVE_INFINITY': ['double', '-Infinity'], 'Double.NaN': ['double', 'NaN'],
  'Character.MAX_VALUE': ['char', '65535'], 'Character.MIN_VALUE': ['char', '0'], 'Short.MAX_VALUE': ['short', '32767'], 'Byte.MAX_VALUE': ['byte', '127'],
  'Math.PI': ['double', 'Math.PI'], 'Math.E': ['double', 'Math.E'], 'Boolean.TRUE': ['Boolean', 'true'], 'Boolean.FALSE': ['Boolean', 'false'],
  'System.out': ['PrintStream', '$out'], 'System.err': ['PrintStream', '$out'], 'System.in': ['InputStream', '$typed'], 'String.CASE_INSENSITIVE_ORDER': ['Comparator<String>', '$anyCase']
}
// How each library class may be created.
export const MAKES = {
  Object: '()', ArrayList: '() (int)=sized (Collection<E>)=from', LinkedList: '() (Collection<E>)=from', Vector: '() (int)=sized', Stack: '()', ArrayDeque: '() (int)=sized (Collection<E>)=from',
  PriorityQueue: '() (int)=sized (Comparator<E>)=by (int,Comparator<E>)=sizedBy (Collection<E>)=from', HashSet: '() (int)=sized (Collection<E>)=from (int,float)=sized', LinkedHashSet: '() (int)=sized (Collection<E>)=from', TreeSet: '() (Comparator<E>)=by (Collection<E>)=from',
  HashMap: '() (int)=sized (int,float)=sized (Map<K,V>)=from', Hashtable: '()', ConcurrentHashMap: '()', IdentityHashMap: '()', LinkedHashMap: '() (int)=sized (int,float)=sized (int,float,boolean)=ordered (Map<K,V>)=from', TreeMap: '() (Comparator<K>)=by (Map<K,V>)=from',
  StringBuilder: '() (int)=sized (CharSequence)=from', StringBuffer: '() (int)=sized (CharSequence)=from', String: '()=blank (char[])=chars (char[],int,int)=part (String)=copy (StringBuilder)=text', Random: '() (long)=seeded',
  Scanner: '(InputStream) (Reader)=over (String)=text', InputStreamReader: '(InputStream) (InputStream,Object)', BufferedReader: '(Reader) (Reader,int)', StringTokenizer: '(String) (String,String)',
  PrintWriter: '(PrintStream) (PrintStream,boolean)=auto (Writer)=over (Writer,boolean)=overAuto', OutputStreamWriter: '(PrintStream)', BufferedWriter: '(Writer) (Writer,int)'
}
export const ERRORS = TYPES.split('\n').map(l => l.split('|').map(s => s.trim())).filter(([n, up]) => /(Exception|Error|^Throwable)$/.test(n)).map(([n, up]) => [n, up === 'Object' ? null : up])

export function parseType (text) {
  let i = 0
  const go = () => {
    const name = /^[\w?]+/.exec(text.slice(i))[0]
    i += name.length
    let t = { n: name }
    if (text[i] === '<') { t.a = []; do { i++; t.a.push(go()) } while (text[i] === ','); i++ }
    while (text.startsWith('[]', i)) { t = { n: '[]', of: t }; i += 2 }
    return t
  }
  return go()
}
const split = text => { const out = []; let depth = 0; let last = 0; for (let i = 0; i <= text.length; i++) { if (text[i] === '<') depth++; if (text[i] === '>') depth--; if (i === text.length || (text[i] === ',' && !depth)) { if (i > last) out.push(text.slice(last, i)); last = i + 1 } } return out }
const parseMethod = (text, owner) => {
  const [, name, list, ret, js] = /^(\w*)\((.*?)\)([^=]*)(?:=(\w+))?$/.exec(text)
  const rest = list.endsWith('...')
  const params = split(rest ? list.slice(0, -3) : list).map(parseType)
  if (rest) params.push({ n: '[]', of: params.pop() })
  return { name, params, rest, returns: ret ? parseType(ret) : null, js: js || name, owner }
}
export const lib = {}
for (const row of TYPES.trim().split('\n')) {
  const [head, up, methods] = row.split('|').map(s => s.trim())
  const t = parseType(head)
  lib[t.n] = { name: t.n, vars: (t.a || []).map(x => x.n), up: split(up).map(parseType), methods: methods ? methods.split(' ').map(m => parseMethod(m, t.n)) : [], statics: [] }
}
for (const row of STATICS.trim().split('\n')) {
  const [name, methods] = row.split('|').map(s => s.trim())
  ;(lib[name] ||= { name, vars: [], up: [{ n: 'Object' }], methods: [], statics: [], tool: true }).statics = methods.split(' ').map(m => parseMethod(m, name))
}
for (const [name, forms] of Object.entries(MAKES)) lib[name].makes = forms.split(' ').map(m => parseMethod(m, name))
for (const [name] of ERRORS) lib[name].makes = ['()', '(String)=said', '(String,Throwable)=said', '(Throwable)=caused'].map(m => parseMethod(m, name))
// Interfaces a lambda can stand for: the one method each needs.
const LAMBDAS = 'Runnable Callable Supplier Consumer BiConsumer Function BiFunction Predicate BiPredicate IntPredicate IntFunction IntUnaryOperator IntBinaryOperator IntConsumer IntSupplier BooleanSupplier IntToLongFunction IntToDoubleFunction ToIntFunction ToLongFunction ToDoubleFunction ToIntBiFunction Comparator Comparable Iterable'.split(' ')
for (const n of LAMBDAS) lib[n].lambda = lib[n].methods[0]
for (const n of ['UnaryOperator', 'BinaryOperator']) lib[n].lambda = lib[n].up[0].n === 'Function' ? lib.Function.methods[0] : lib.BiFunction.methods[0]
export const INTERFACES = new Set(['AutoCloseable', 'Closeable', 'Comparable', 'CharSequence', 'Iterable', 'Collection', 'SequencedCollection', 'List', 'Queue', 'Deque', 'Set', 'SortedSet', 'NavigableSet', 'Iterator', 'Entry', 'Map', 'SortedMap', 'NavigableMap', 'UnaryOperator', 'BinaryOperator', ...LAMBDAS])
