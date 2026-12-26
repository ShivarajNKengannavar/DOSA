import java.util.*;
import java.util.stream.*;

class LRUCache {
    private class Node { int key, val; Node prev, next; Node(int k, int v) { key = k; val = v; } }
    private final Map<Integer, Node> map = new HashMap<>();
    private final Node head = new Node(0, 0), tail = new Node(0, 0);
    private final int capacity;
    public LRUCache(int capacity) { this.capacity = capacity; head.next = tail; tail.prev = head; }
    public int get(int key) { if (!map.containsKey(key)) return -1; Node n = map.get(key); remove(n); insert(n); return n.val; }
    public void put(int key, int value) { if (map.containsKey(key)) remove(map.get(key)); if (map.size() == capacity) remove(tail.prev); insert(new Node(key, value)); }
    private void remove(Node n) { map.remove(n.key); n.prev.next = n.next; n.next.prev = n.prev; }
    private void insert(Node n) { map.put(n.key, n); n.next = head.next; n.next.prev = n; head.next = n; n.prev = head; }
}

class MinStack {
    private Stack<int[]> st = new Stack<>();
    void push(int x) { st.push(new int[]{x, st.isEmpty() ? x : Math.min(x, st.peek()[1])}); }
    void pop() { st.pop(); }
    int top() { return st.peek()[0]; }
    int getMin() { return st.peek()[1]; }
}

class MedianFinder {
    PriorityQueue<Integer> lo = new PriorityQueue<>((a, b) -> b - a), hi = new PriorityQueue<>();
    void addNum(int n) { lo.offer(n); hi.offer(lo.poll()); if (hi.size() > lo.size()) lo.offer(hi.poll()); }
    double findMedian() { return lo.size() > hi.size() ? lo.peek() : (lo.peek() + hi.peek()) / 2.0; }
}

class SegTree {
    int n; long[] t;
    SegTree(int[] a) { n = a.length; t = new long[2 * n]; for (int i = 0; i < n; i++) t[n + i] = a[i]; for (int i = n - 1; i > 0; i--) t[i] = t[i << 1] + t[i << 1 | 1]; }
    void set(int p, int v) { for (t[p += n] = v; p > 1; p >>= 1) t[p >> 1] = t[p] + t[p ^ 1]; }
    long sum(int l, int r) { long s = 0; for (l += n, r += n; l < r; l >>= 1, r >>= 1) { if ((l & 1) == 1) s += t[l++]; if ((r & 1) == 1) s += t[--r]; } return s; }
}

class Solution {
    private int[][] dirs = {{0, 1}, {1, 0}, {0, -1}, {-1, 0}};
    public String minWindow(String s, String t) {
        int[] need = new int[128]; for (char c : t.toCharArray()) need[c]++;
        int left = 0, start = 0, len = Integer.MAX_VALUE, missing = t.length();
        for (int r = 0; r < s.length(); r++) {
            if (need[s.charAt(r)]-- > 0) missing--;
            while (missing == 0) { if (r - left + 1 < len) { len = r - left + 1; start = left; } if (++need[s.charAt(left++)] > 0) missing++; }
        }
        return len == Integer.MAX_VALUE ? "" : s.substring(start, start + len);
    }
    public List<List<Integer>> threeSum(int[] nums) {
        Arrays.sort(nums); List<List<Integer>> res = new ArrayList<>();
        for (int i = 0; i < nums.length - 2; i++) {
            if (i > 0 && nums[i] == nums[i - 1]) continue;
            int l = i + 1, r = nums.length - 1;
            while (l < r) { int s = nums[i] + nums[l] + nums[r]; if (s < 0) l++; else if (s > 0) r--; else { res.add(Arrays.asList(nums[i], nums[l], nums[r])); while (l < r && nums[l] == nums[l + 1]) l++; l++; r--; } }
        }
        return res;
    }
    public boolean exist(char[][] b, String w) { for (int i = 0; i < b.length; i++) for (int j = 0; j < b[0].length; j++) if (dfs(b, w, i, j, 0)) return true; return false; }
    private boolean dfs(char[][] b, String w, int i, int j, int k) {
        if (k == w.length()) return true; if (i < 0 || j < 0 || i >= b.length || j >= b[0].length || b[i][j] != w.charAt(k)) return false;
        char c = b[i][j]; b[i][j] = '#'; boolean ok = false; for (int[] d : dirs) ok |= dfs(b, w, i + d[0], j + d[1], k + 1); b[i][j] = c; return ok;
    }
    public int[] topKFrequent(int[] nums, int k) {
        Map<Integer, Integer> count = new HashMap<>(); for (int n : nums) count.merge(n, 1, Integer::sum);
        List<Integer>[] buckets = new List[nums.length + 1]; for (int key : count.keySet()) { int f = count.get(key); if (buckets[f] == null) buckets[f] = new ArrayList<>(); buckets[f].add(key); }
        int[] res = new int[k]; int idx = 0; for (int i = buckets.length - 1; i >= 0 && idx < k; i--) if (buckets[i] != null) for (int n : buckets[i]) { if (idx < k) res[idx++] = n; } return res;
    }
    public int[] findOrder(int n, int[][] pre) {
        List<List<Integer>> adj = new ArrayList<>(); int[] in = new int[n]; for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] p : pre) { adj.get(p[1]).add(p[0]); in[p[0]]++; } Queue<Integer> q = new LinkedList<>(); for (int i = 0; i < n; i++) if (in[i] == 0) q.offer(i);
        int[] out = new int[n]; int k = 0; while (!q.isEmpty()) { int u = q.poll(); out[k++] = u; for (int v : adj.get(u)) if (--in[v] == 0) q.offer(v); } return k == n ? out : new int[0];
    }
    public int[][] merge(int[][] iv) { Arrays.sort(iv, Comparator.comparingInt(a -> a[0])); LinkedList<int[]> m = new LinkedList<>(); for (int[] i : iv) { if (m.isEmpty() || m.getLast()[1] < i[0]) m.add(i); else m.getLast()[1] = Math.max(m.getLast()[1], i[1]); } return m.toArray(new int[m.size()][]); }
    public int lengthOfLIS(int[] a) { int[] t = new int[a.length]; int size = 0; for (int x : a) { int i = Arrays.binarySearch(t, 0, size, x); if (i < 0) i = -(i + 1); t[i] = x; if (i == size) size++; } return size; }
    public int minDistance(String a, String b) { int m = a.length(), n = b.length(); Integer[][] memo = new Integer[m][n]; return go(a, b, 0, 0, memo); }
    private int go(String a, String b, int i, int j, Integer[][] memo) { if (i == a.length()) return b.length() - j; if (j == b.length()) return a.length() - i; if (memo[i][j] != null) return memo[i][j]; if (a.charAt(i) == b.charAt(j)) return memo[i][j] = go(a, b, i + 1, j + 1, memo); return memo[i][j] = 1 + Math.min(go(a, b, i + 1, j + 1, memo), Math.min(go(a, b, i + 1, j, memo), go(a, b, i, j + 1, memo))); }
    public int trap(int[] h) { int l = 0, r = h.length - 1, lm = 0, rm = 0, res = 0; while (l < r) { if (h[l] < h[r]) { lm = Math.max(lm, h[l]); res += lm - h[l++]; } else { rm = Math.max(rm, h[r]); res += rm - h[r--]; } } return res; }
    public int largestRectangleArea(int[] h) { Deque<Integer> s = new ArrayDeque<>(); int max = 0; for (int i = 0; i <= h.length; i++) { int cur = i == h.length ? 0 : h[i]; while (!s.isEmpty() && h[s.peek()] >= cur) { int height = h[s.pop()]; int left = s.isEmpty() ? -1 : s.peek(); max = Math.max(max, height * (i - left - 1)); } s.push(i); } return max; }
    public int ladder(String a, String z, List<String> words) { Set<String> dict = new HashSet<>(words); Queue<String> q = new ArrayDeque<>(); q.add(a); int steps = 1; while (!q.isEmpty()) { for (int i = q.size(); i > 0; i--) { String w = q.remove(); if (w.equals(z)) return steps; char[] c = w.toCharArray(); for (int j = 0; j < c.length; j++) { char old = c[j]; for (char x = 'a'; x <= 'z'; x++) { c[j] = x; String next = String.valueOf(c); if (dict.remove(next)) q.add(next); } c[j] = old; } } steps++; } return 0; }
    public List<String> letterCombos(String d) { List<String> out = new ArrayList<>(); if (d == null || d.isEmpty()) return out; String[] m = {"", "", "abc", "def", "ghi", "jkl", "mno", "pqrs", "tuv", "wxyz"}; back(d, 0, new StringBuilder(), out, m); return out; }
    private void back(String d, int i, StringBuilder sb, List<String> out, String[] m) { if (i == d.length()) { out.add(sb.toString()); return; } for (char c : m[d.charAt(i) - '0'].toCharArray()) { sb.append(c); back(d, i + 1, sb, out, m); sb.setLength(sb.length() - 1); } }
    public int atoi(String s) { s = s.trim(); if (s.isEmpty()) return 0; int i = 0, sign = 1; long v = 0; if (s.charAt(0) == '-' || s.charAt(0) == '+') sign = s.charAt(i++) == '-' ? -1 : 1; while (i < s.length() && Character.isDigit(s.charAt(i))) { v = v * 10 + s.charAt(i++) - '0'; if (v * sign > Integer.MAX_VALUE) return Integer.MAX_VALUE; if (v * sign < Integer.MIN_VALUE) return Integer.MIN_VALUE; } return (int) (v * sign); }
    public double myPow(double x, int n) { long e = n; if (e < 0) { x = 1 / x; e = -e; } double r = 1; for (; e > 0; e >>= 1, x *= x) if ((e & 1) == 1) r *= x; return r; }
    public String roman(int n) { int[] v = {1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1}; String[] s = {"M", "CM", "D", "CD", "C", "XC", "L", "XL", "X", "IX", "V", "IV", "I"}; var sb = new StringBuilder(); for (int i = 0; i < v.length; i++) while (n >= v[i]) { n -= v[i]; sb.append(s[i]); } return sb.toString(); }
    public int single(int... a) { int r = 0; for (int x : a) r ^= x; return r; }
    public List<Integer> spiral(int[][] m) { List<Integer> o = new ArrayList<>(); int t = 0, b = m.length - 1, l = 0, r = m[0].length - 1; while (t <= b && l <= r) { for (int j = l; j <= r; j++) o.add(m[t][j]); t++; for (int i = t; i <= b; i++) o.add(m[i][r]); r--; if (t <= b) { for (int j = r; j >= l; j--) o.add(m[b][j]); b--; } if (l <= r) { for (int i = b; i >= t; i--) o.add(m[i][l]); l++; } } return o; }
    public boolean wordBreak(String s, List<String> d) { boolean[] dp = new boolean[s.length() + 1]; dp[0] = true; for (int i = 1; i <= s.length(); i++) for (String w : d) if (i >= w.length() && dp[i - w.length()] && s.startsWith(w, i - w.length())) { dp[i] = true; break; } return dp[s.length()]; }
}

public class Main {
    public static void main(String[] args) {
        LRUCache c = new LRUCache(2); c.put(1, 1); c.put(2, 2); System.out.print(c.get(1) + " "); c.put(3, 3); System.out.print(c.get(2) + " "); c.put(4, 4); System.out.println(c.get(1) + " " + c.get(3) + " " + c.get(4));
        MinStack m = new MinStack(); m.push(-2); m.push(0); m.push(-3); System.out.print(m.getMin() + " "); m.pop(); System.out.println(m.top() + " " + m.getMin());
        MedianFinder f = new MedianFinder(); f.addNum(1); f.addNum(2); System.out.print(f.findMedian() + " "); f.addNum(3); System.out.println(f.findMedian());
        SegTree st = new SegTree(new int[]{1, 3, 5, 7, 9}); st.set(1, 10); System.out.println(st.sum(0, 3) + " " + st.sum(1, 5));
        Solution s = new Solution();
        System.out.println(s.minWindow("ADOBECODEBANC", "ABC") + " " + s.threeSum(new int[]{-1, 0, 1, 2, -1, -4}));
        System.out.println(s.exist(new char[][]{{'A', 'B', 'C', 'E'}, {'S', 'F', 'C', 'S'}, {'A', 'D', 'E', 'E'}}, "ABCCED") + " " + Arrays.toString(s.topKFrequent(new int[]{1, 1, 1, 2, 2, 3}, 2)));
        System.out.println(Arrays.toString(s.findOrder(4, new int[][]{{1, 0}, {2, 0}, {3, 1}, {3, 2}})) + Arrays.deepToString(s.merge(new int[][]{{8, 10}, {1, 3}, {2, 6}, {15, 18}})));
        System.out.println(s.lengthOfLIS(new int[]{10, 9, 2, 5, 3, 7, 101, 18}) + " " + s.minDistance("horse", "ros") + " " + s.trap(new int[]{0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1}) + " " + s.largestRectangleArea(new int[]{2, 1, 5, 6, 2, 3}));
        System.out.println(s.ladder("hit", "cog", List.of("hot", "dot", "dog", "lot", "log", "cog")) + " " + s.letterCombos("23") + s.atoi("  -42abc") + s.atoi("91283472332") + " " + s.atoi("-91283472332"));
        System.out.println(s.myPow(2.1, 3) + " " + s.myPow(2, -2) + " " + s.roman(1994) + " " + s.single(4, 1, 2, 1, 2) + s.spiral(new int[][]{{1, 2, 3}, {4, 5, 6}, {7, 8, 9}}) + s.wordBreak("leetcode", List.of("leet", "code")));
    }
}
