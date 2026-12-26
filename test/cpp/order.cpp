#include <bits/stdc++.h>
using namespace std;
struct H { size_t operator()(const pair<int, int>& p) const { return hash<int>()(p.first) * 31 + hash<int>()(p.second); } };
struct P { int x, y; bool operator==(const P& o) const { return x == o.x && y == o.y; } };
struct HP { size_t operator()(const P& p) const { return p.x ^ (p.y << 1); } };
template <typename M> void show(const M& m) { for (auto& [k, v] : m) cout << k << ":" << v << " "; cout << "| " << m.bucket_count() << "\n"; }
template <typename S> void list_(const S& s) { for (auto& x : s) cout << x << " "; cout << "| " << s.bucket_count() << "\n"; }
int main() {
  unordered_map<int, int> a; for (int i = 0; i < 40; i++) { a[i * 7 % 53] = i; if (i % 13 == 0) show(a); } show(a);
  unordered_map<string, int> w; stringstream ss("the quick brown fox jumps over the lazy dog while another much longer sentence keeps going on and on until buckets grow"); string t; while (ss >> t) w[t]++; show(w);
  a.erase(14); a.erase(a.begin()); a[-5] = 1; a[-100000] = 2; a[1000000007] = 3; show(a);
  unordered_set<int> s{5, 3, 9, 1, 14, 27, 40}; list_(s); s.insert(18); s.erase(5); s.insert(5); list_(s);
  vector<int> v{9, 8, 7, 22, 21, 20, 35, 34, 33, 48, 1, 2, 3, 4, 5, 6}; unordered_set<int> r(v.begin(), v.end()); list_(r); r.reserve(100); list_(r); r.insert(101); r.insert(204); list_(r); auto c = r; c.insert(0); list_(c); c.clear(); c.insert(3); c.insert(4); list_(c);
  unordered_multiset<int> m; for (int x : {4, 4, 17, 4, 30, 17, 2, 4, 15, 28, 41, 2, 2}) m.insert(x); list_(m); m.erase(m.find(4)); m.insert(17); list_(m); unordered_multiset<int> m2(v.begin(), v.end()); m2.insert(v.begin(), v.end()); list_(m2);
  unordered_set<char> ch; for (char x : string("mississippi river")) ch.insert(x); list_(ch); unordered_map<double, int> d; for (double x : {0.5, 1.5, 2.25, 0.0, -3.0, 1e9}) d[x]++; show(d); unordered_set<long long> ll; for (long long x = 1; x < 1e15; x *= 37) ll.insert(x), ll.insert(-x); list_(ll);
  unordered_map<pair<int, int>, int, H> pm; for (int i = 0; i < 20; i++) pm[{i % 5, i}] = i; for (auto& [k, x] : pm) cout << k.first << "," << k.second << "=" << x << " "; cout << "\n"; unordered_set<P, HP> ps; for (int i = 0; i < 15; i++) ps.insert({i, i / 2}); for (auto& p : ps) cout << p.x << "," << p.y << " "; cout << "\n";
  cout << hash<string>()("hello") << " " << hash<string>()("a longer piece of text") << " " << hash<int>()(-1) << " " << hash<double>()(2.5) << " " << hash<string>{}("") << "\n";
  vector<string> strs{"eat", "tea", "tan", "ate", "nat", "bat"}; unordered_map<string, vector<string>> g; for (auto& x : strs) { string k = x; sort(k.begin(), k.end()); g[k].push_back(x); } for (auto& p : g) { cout << p.first << "="; for (auto& x : p.second) cout << x << ","; cout << " "; } cout << "\n";
  for (auto it = w.begin(); it != w.end();) if (it->second == 1 && it->first.size() > 4) it = w.erase(it); else ++it; show(w); swap(a, a); unordered_map<int, int> e; for (int i = 300; i > 0; i -= 3) e[i * i] = i; show(e); unordered_map<int, int> moved = std::move(e); e[7] = 1; e[20] = 2; show(e); cout << moved.size() << "\n";
  unordered_map<int, int> il{{1, 2}, {14, 3}, {27, 4}, {2, 9}}; il.insert({{40, 1}, {3, 3}}); il.emplace(15, 6); il.insert_or_assign(1, 100); show(il); unordered_set<bool> bs{true, false}; list_(bs);
}
