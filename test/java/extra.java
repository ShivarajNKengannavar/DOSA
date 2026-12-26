import java.util.*;

public class Main {
  public static void main(String[] args) {
    Integer[] a = {5, 1, 4, 2, 3}; Arrays.sort(a, 1, 4, Comparator.reverseOrder()); System.out.println(Arrays.toString(a));
    List<Integer>[] g = new List[3]; Arrays.setAll(g, i -> new ArrayList<>()); g[1].add(4); System.out.println(Arrays.toString(g));
    int[] b = {9, 1, 3, 5, 0}; System.out.println(Arrays.binarySearch(b, 1, 4, 3) + " " + Arrays.binarySearch(b, 1, 4, 4) + " " + Arrays.binarySearch(new long[]{1, 5}, 5L));
    int[][] d = new int[2][3]; for (int[] r : d) Arrays.fill(r, -1); System.out.println(Arrays.deepToString(d)); Arrays.sort(b, 0, 3); System.out.println(Arrays.toString(b) + Arrays.stream(b).max().getAsInt() + Arrays.stream(b, 0, 2).sum());
    long hash = 0; for (char ch : "dosa".toCharArray()) hash = (hash * 131 + ch) % 1_000_000_007; System.out.println(hash);
    Map<String, List<Integer>> m = new LinkedHashMap<>(); m.computeIfAbsent("x", k -> new LinkedList<>()).add(1); m.forEach((k, v) -> System.out.println(k + v)); int best = 0; for (var e : m.entrySet()) { best = Math.max(best, e.getValue().size()); } System.out.println(best);
    Iterator<Integer> it = new ArrayList<>(List.of(1, 2)).iterator(); while (it.hasNext()) System.out.print(it.next()); System.out.println(); Collections.addAll(m.get("x"), 7, 8); System.out.println(m); System.out.println(Long.compare(1, 2) + Character.compare('b', 'a') + Boolean.compare(true, false) + Integer.signum(-4) + " " + Integer.reverse(1) + " " + Long.bitCount(7L) + " " + Integer.numberOfTrailingZeros(8) + Integer.highestOneBit(9) + " " + Character.isLetterOrDigit('_') + (int) Character.forDigit(11, 16));
  }
}
