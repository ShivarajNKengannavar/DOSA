import java.util.*;
import java.util.function.*;
import java.util.stream.*;

public class Main {
  public static void main(String[] args) {
Map<String, Integer> m = new HashMap<>(); for (String w : "the quick brown fox jumps over the lazy dog the end zebra yak xylophone apple".split(" ")) m.put(w, m.getOrDefault(w, 0) + 1); System.out.println(m); System.out.println(m.keySet()); System.out.println(m.values()); for (Map.Entry<String, Integer> e : m.entrySet()) if (e.getValue() > 1) System.out.println(e.getKey() + "=" + e.getValue()); m.remove("the"); System.out.println(m.size() + " " + m.get("the") + m.containsKey("fox") + m.containsValue(1));
Map<Integer, List<String>> g = new TreeMap<>(); for (String w : List.of("a", "bb", "cc", "ddd")) g.computeIfAbsent(w.length(), k -> new ArrayList<>()).add(w); System.out.println(g); Map<Character, Integer> c = new HashMap<>(); for (char x : "mississippi".toCharArray()) c.merge(x, 1, Integer::sum); System.out.println(c); c.replaceAll((k, v) -> v * 2); System.out.println(c); c.entrySet().removeIf(e -> e.getValue() < 3); System.out.println(c);
Set<Integer> s = new HashSet<>(); for (int i = 0; i < 40; i += 3) s.add(i * 37 % 101 - 20); System.out.println(s); s.retainAll(new HashSet<>(Arrays.asList(1, 2, 3, -20, 17))); System.out.println(s); System.out.println(s.add(1) + " " + s.add(1)); Set<String> l = new LinkedHashSet<>(List.of("z", "a", "m")); l.add("b"); System.out.println(l);
TreeMap<Integer, String> t = new TreeMap<>(); for (int i = 1; i < 10; i += 2) t.put(i, "v" + i); System.out.println(t.floorKey(4) + " " + t.ceilingKey(4) + " " + t.lowerKey(1) + " " + t.higherKey(5) + " " + t.firstKey() + t.lastEntry() + t.headMap(5) + t.tailMap(5) + t.headMap(5, true) + t.descendingMap() + t.pollFirstEntry() + t); TreeSet<String> ts = new TreeSet<>(Comparator.reverseOrder()); ts.addAll(List.of("b", "c", "a")); System.out.println(ts + ts.first() + ts.floor("b") + ts.higher("b"));
Map<List<Integer>, String> lk = new HashMap<>(); lk.put(List.of(1, 2), "x"); System.out.println(lk.get(Arrays.asList(1, 2)) + lk); LinkedHashMap<String, Integer> lh = new LinkedHashMap<>(16, 0.75f, true); lh.put("a", 1); lh.put("b", 2); lh.get("a"); System.out.println(lh); m.compute("fox", (k, v) -> v == null ? 1 : v + 10); m.computeIfPresent("dog", (k, v) -> null); m.putIfAbsent("dog", 9); System.out.println(m.get("fox") + " " + m.get("dog")); System.out.println(m.equals(new HashMap<>(m)) + " " + m.hashCode());
Map<Long, Double> ld = new HashMap<>(); ld.put(5000000000L, 1.5); ld.put(-1L, 2.0); System.out.println(ld); Map<Boolean, Character> bc = new HashMap<>(); bc.put(true, 'q'); bc.put(false, 'r'); System.out.println(bc);
  }
}
