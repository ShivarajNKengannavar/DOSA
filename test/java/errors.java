import java.util.*;
import java.util.function.*;
import java.util.stream.*;

public class Main {
  public static void main(String[] args) {
int[] a = new int[3]; String s = null; Object o = "text"; List<Integer> l = new ArrayList<>(List.of(1, 2, 3)); Runnable[] all = { () -> a[3] = 1, () -> a[-1]++, () -> System.out.println(s.length()), () -> System.out.println(5 / (a[0])), () -> System.out.println((Integer) o), () -> l.get(9), () -> { for (int x : l) l.add(x); }, () -> { for (int x : l) if (x == 1) l.remove(Integer.valueOf(1)); }, () -> List.of(1).add(2), () -> new ArrayDeque<Integer>().pop(), () -> new ArrayDeque<Integer>().getFirst(), () -> new Stack<Integer>().pop(), () -> Integer.parseInt("12x"), () -> "abc".substring(5), () -> "abc".charAt(3), () -> new ArrayList<Integer>().iterator().next(), () -> { throw new IllegalStateException("mine"); }, () -> { int[] n = new int[-1]; }, () -> l.set(99, 1), () -> Arrays.asList(1).add(2), () -> new PriorityQueue<Integer>().remove(), () -> Optional.empty().get(), () -> l.subList(2, 1), () -> { throw new RuntimeException(); }, () -> Integer.parseInt(""), () -> new TreeMap<String, Integer>().firstKey(), () -> new StringBuilder("a").deleteCharAt(4), () -> Math.addExact(Integer.MAX_VALUE, 1), () -> { Map<Integer, Integer> m = new HashMap<>(Map.of(1, 1, 2, 2)); for (int k : m.keySet()) m.put(k + 10, 1); } };
for (Runnable r : all) { try { r.run(); System.out.println("fine"); } catch (Exception e) { String m = String.valueOf(e.getMessage()); System.out.println(e.getClass().getSimpleName() + (m.contains("class ") || m.contains("because") ? "" : ": " + m)); } }
System.out.println(f(0) + f(1) + f(2)); try { try { throw new Exception("in"); } finally { System.out.println("fin"); } } catch (Exception e) { System.out.println(e); } try { deep(1); } catch (StackOverflowError e) { System.out.println("deep"); } try { throw new Mine("bad", 7); } catch (Mine e) { System.out.println(e.getMessage() + e.code + e); }
} static int f(int x) { try { if (x == 0) return 1; if (x == 1) throw new IllegalArgumentException(); return 3; } catch (IllegalArgumentException | NullPointerException e) { return 2; } finally { System.out.print("f" + x + " "); } } static int deep(int n) { return deep(n + 1) + 1; } static class Mine extends Exception { int code; Mine(String m, int code) { super(m); this.code = code; } 
  }
}
