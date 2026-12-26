import java.util.*;
import java.util.function.*;
import java.util.stream.*;

public class Main {
  static int depth = 0;
  static int[] memo = new int[50];
  interface Visitor<R> { R visit(Expr e); }
  static abstract class Expr { abstract int eval(); <R> R accept(Visitor<R> v) { return v.visit(this); } }
  static class Num extends Expr { final int v; Num(int v) { this.v = v; } int eval() { return v; } }
  static class Bin extends Expr {
    char op; Expr l, r;
    Bin(char op, Expr l, Expr r) { this.op = op; this.l = l; this.r = r; }
    int eval() {
      switch (op) {
        case '+': return l.eval() + r.eval();
        case '*': return l.eval() * r.eval();
        default: throw new UnsupportedOperationException("op " + op);
      }
    }
  }
  static class Node<T extends Comparable<T>> { T val; Node<T> next, prev; Node(T val) { this.val = val; } }
  static class Sorted<T extends Comparable<T>> {
    Node<T> head; private int size;
    void add(T x) {
      Node<T> n = new Node<>(x);
      if (head == null || head.val.compareTo(x) >= 0) { n.next = head; head = n; }
      else { Node<T> c = head; while (c.next != null && c.next.val.compareTo(x) < 0) c = c.next; n.next = c.next; c.next = n; }
      size++;
    }
    int size() { return size; }
    @Override public String toString() { StringJoin s = new StringJoin(); for (Node<T> c = head; c != null; c = c.next) s.put(c.val); return s.text; }
  }
  static class StringJoin { String text = ""; void put(Object o) { text += (text.isEmpty() ? "" : ">") + o; } }
  static long fact(int n) { return n <= 1 ? 1 : n * fact(n - 1); }
  static void swap(int[] a, int i, int j) { int t = a[i]; a[i] = a[j]; a[j] = t; }
  static int over(int x) { return 1; } static int over(long x) { return 2; } static int over(double x) { return 3; } static int over(Object x) { return 4; } static int over(Integer x) { return 5; } static int over(String x) { return 6; }
  static <T> void each(Iterable<T> it, Consumer<T> c) { for (T t : it) c.accept(t); }
  static int apply(Function<Integer, Function<Integer, Integer>> f) { return f.apply(2).apply(3); }
  static boolean loud(String s, boolean v) { System.out.print(s); return v; }

  public static void main(String[] args) {
    System.out.println(new Bin('+', new Num(2), new Bin('*', new Num(3), new Num(4))).eval());
    String kind = new Num(1).accept(e -> e instanceof Num ? "num" : "bin"); System.out.println(kind);
    Sorted<String> s = new Sorted<>(); for (String w : "delta alpha charlie bravo".split(" ")) s.add(w); System.out.println(s + " " + s.size());
    Sorted<Double> d = new Sorted<>(); d.add(2.5); d.add(-1.0); System.out.println(d);
    System.out.println(fact(20) + " " + over(1) + over(1L) + over('c') + over(1.5f) + over("s") + over(Integer.valueOf(3)) + over(new int[0]) + over((short) 1) + over(List.of()));
    int x = 3; x = x++ + ++x; System.out.println(x); int y = 10; y -= 3 - 1; y *= 2 + 1; y /= 5; y %= 3; y <<= 4; y |= 5; y ^= 3; System.out.println(y);
    System.out.println((loud("a", false) && loud("b", true)) + " " + (loud("c", true) || loud("d", true)) + " " + (loud("e", true) & loud("f", false)));
    List<Integer> got = new ArrayList<>(); each(Set.of(7), got::add); System.out.println(got + " " + apply(a -> b -> a * 10 + b));
    int[][] jag = new int[3][]; jag[0] = new int[]{1}; jag[2] = new int[2]; System.out.println(jag[1] == null ? "null row" : "row"); System.out.println(jag[2].length + jag.length);
    int[][][] cube = new int[2][3][4]; cube[1][2][3] = 7; System.out.println(cube[1][2][3] + cube[0].length);
    char[][] board = {"ab".toCharArray(), {'c', 'd'}}; board[0][0]++; System.out.println(board[0][0] + "" + board[1][1] + new String(board[0]));
    String str = "x"; str += 1; str += 'c'; str += 2.0; System.out.println(str); char ch = 'a'; ch += 2; ch++; System.out.println(ch); int ci = 'z' - 'a'; System.out.println(ci);
    Integer boxed = 5; boxed++; boxed += 2; System.out.println(boxed); Map<String, int[]> mi = new HashMap<>(); mi.put("k", new int[]{1, 2}); mi.get("k")[1] += 5; System.out.println(mi.get("k")[1]);
    Map<Character, List<Integer>> idx = new TreeMap<>(); String t = "hello"; for (int i = 0; i < t.length(); i++) idx.computeIfAbsent(t.charAt(i), k -> new ArrayList<>()).add(i); System.out.println(idx);
    long total = 0; for (int i = 0; i < 5; i++) total += i * 1_000_000_000L; System.out.println(total); double avg = (double) 7 / 2; System.out.println(avg); System.out.println((double) (7 / 2)); float fl = 1.1f * 3; System.out.println(fl); System.out.println((float) 0.1 + 0.2);
    var list = new ArrayList<Map<String, Integer>>(); list.add(new HashMap<>()); list.get(0).put("q", 1); for (var m : list) for (var e : m.entrySet()) System.out.println(e.getKey() + e.getValue());
    int n = 0; while (true) { if (++n > 5) break; if (n % 2 == 0) continue; System.out.print(n); } System.out.println(); for (int i = 0, j = 10; i < j; i += 3, j--) System.out.print(i + ":" + j + " "); System.out.println(); for (;;) { n--; if (n < 0) break; } System.out.println(n);
    BinaryOperator<Integer> gcd = new BinaryOperator<>() { public Integer apply(Integer a, Integer b) { return b == 0 ? a : this.apply(b, a % b); } }; System.out.println(gcd.apply(12, 18));
    Supplier<List<String>> sup = ArrayList::new; List<String> made = sup.get(); made.add("z"); System.out.println(made); Function<Integer, int[]> mk = int[]::new; System.out.println(mk.apply(3).length); UnaryOperator<String> up = String::toUpperCase; System.out.println(up.apply("abc"));
    System.out.println(Objects.equals(null, null) + " " + Objects.hash(1, "a") + " " + Arrays.asList(1, null) + " " + new int[0].equals(null)); Object obj = new int[]{1}; int[] back = (int[]) obj; System.out.println(back[0]); Object num = 3; System.out.println((int) num + 1); List<?> wild = List.of(1, "a"); System.out.println(wild.get(1));
    TreeMap<String, Integer> tm = new TreeMap<>(Map.of("b", 2, "a", 1)); for (String k : tm.keySet()) System.out.print(k); Iterator<Map.Entry<String, Integer>> it = tm.entrySet().iterator(); it.next(); it.remove(); System.out.println(tm); StringBuilder sb = new StringBuilder(); for (char c = 'a'; c <= 'e'; c++) sb.append(c); sb.insert(2, 42).replace(0, 1, "ZZ"); System.out.println(sb + " " + sb.charAt(3));
    int v = 5; String size = v > 10 ? "big" : v > 3 ? "mid" : "small"; System.out.println(size); System.out.println(Integer.MAX_VALUE + 1 == Integer.MIN_VALUE); int neg = -5; System.out.println(-neg + " " + (neg >> 1) + (neg >>> 30) + " " + neg / 2 + neg % 2); System.out.println(1.0f == 1.0); System.out.println('a' < 98); System.out.println((char) 65 + (char) 66); System.out.println("" + (char) 65 + (char) 66);
    Deque<int[]> dq = new LinkedList<>(); dq.addLast(new int[]{1, 2}); int[] top = dq.pollFirst(); System.out.println(top[0] + top[1]); System.out.println(dq.poll()); BitCount: { if (v == 5) break BitCount; System.out.println("skipped"); } int a1, b1; a1 = b1 = 4; System.out.println(a1 + b1); final int[] cell = {0}; Runnable r = () -> cell[0]++; r.run(); r.run(); System.out.println(cell[0]);
    List<List<Integer>> tri = new ArrayList<>(); for (int i = 0; i < 5; i++) { List<Integer> row = new ArrayList<>(); for (int j = 0; j <= i; j++) row.add(j == 0 || j == i ? 1 : tri.get(i - 1).get(j - 1) + tri.get(i - 1).get(j)); tri.add(row); } System.out.println(tri); if (tri.get(4).get(2) == 6) System.out.println("six"); Integer nul = null; try { int bad = nul; } catch (NullPointerException e) { System.out.println("npe"); } String sw = "two"; switch (sw) { case "one" -> System.out.println(1); case "two" -> { System.out.println(2); } default -> System.out.println(0); }
  }
}
