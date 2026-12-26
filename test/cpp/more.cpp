#include <iostream>
#include <vector>
#include <string>
#include <algorithm>
#include <map>
#include <queue>
#include <stack>
#include <climits>
#include <cmath>
#include <functional>
#include <numeric>
#include <set>
#include <list>
#include <memory>
#include <cstring>
#include <iomanip>
#include <stdexcept>
#include <sstream>
#include <array>
template <typename K, typename V, int N = 8>
class HashMap {
private:
  struct Entry { K key; V value; bool used = false; };
  Entry table[N];
  int count = 0;
  int slot(const K& k) const;
public:
  HashMap() = default;
  void put(const K& k, V v);
  V* find(const K& k) { int i = slot(k); return table[i].used ? &table[i].value : nullptr; }
  V& operator[](const K& k) { int i = slot(k); if (!table[i].used) { table[i] = {k, V(), true}; count++; } return table[i].value; }
  int size() const { return count; }
};
template <typename K, typename V, int N>
int HashMap<K, V, N>::slot(const K& k) const { int i = std::abs((int)k) % N; while (table[i].used && !(table[i].key == k)) i = (i + 1) % N; return i; }
template <typename K, typename V, int N>
void HashMap<K, V, N>::put(const K& k, V v) { (*this)[k] = v; }

template <typename T> struct Node { T val; std::unique_ptr<Node<T>> next; Node(T v) : val(v) {} };
template <typename T> class List { std::unique_ptr<Node<T>> head; public: void push(T v) { auto n = std::make_unique<Node<T>>(v); n->next = std::move(head); head = std::move(n); } int len() const { int c = 0; for (Node<T>* p = head.get(); p; p = p->next.get()) c++; return c; } T front() const { return head->val; } };

class Matrix { std::vector<std::vector<double>> d; int n, m; public: Matrix(int n, int m, double v = 0) : d(n, std::vector<double>(m, v)), n(n), m(m) {} double& operator()(int i, int j) { return d[i][j]; } double operator()(int i, int j) const { return d[i][j]; } Matrix operator*(const Matrix& o) const { Matrix r(n, o.m); for (int i = 0; i < n; i++) for (int j = 0; j < o.m; j++) for (int k = 0; k < m; k++) r(i, j) += d[i][k] * o(k, j); return r; } friend std::ostream& operator<<(std::ostream& os, const Matrix& a) { for (auto& row : a.d) { for (double x : row) os << x << ' '; os << '\n'; } return os; } Matrix& operator+=(double x) { for (auto& r : d) for (auto& v : r) v += x; return *this; } };
struct Str { char* p; Str(const char* s) { p = new char[strlen(s) + 1]; strcpy(p, s); } Str(const Str& o) : Str(o.p) { std::cout << "[copy]"; } Str& operator=(const Str& o) { if (this != &o) { delete[] p; p = new char[strlen(o.p) + 1]; strcpy(p, o.p); std::cout << "[assign]"; } return *this; } ~Str() { std::cout << "[free " << p << "]"; delete[] p; } };
Str make(const char* s) { Str r(s); return r; }
class Animal { public: virtual std::string speak() { return "..."; } std::string twice() { return speak() + speak(); } virtual ~Animal() = default; };
class Dog : public Animal { public: std::string speak() override { return "Woof"; } };
class Puppy : public Dog { public: std::string speak() override { return Dog::speak() + "!"; } };
struct MyErr : public std::runtime_error { int code; MyErr(std::string m, int c) : std::runtime_error(m), code(c) {} };
int depth(int n) { static int calls = 0; calls++; if (n == 0) return calls; return depth(n - 1); }
int digits(int n) { if (n < 0) throw std::invalid_argument("negative"); if (n > 99) throw n; if (n == 50) throw MyErr("fifty", 50); if (n == 7) throw "seven"; return n / 10 + n % 10; }
void solve(int col, int n, std::vector<int>& q, int& total) { if (col == n) { total++; return; } for (int r = 0; r < n; r++) { bool ok = true; for (int c = 0; c < col && ok; c++) if (q[c] == r || std::abs(q[c] - r) == col - c) ok = false; if (!ok) continue; q.push_back(r); solve(col + 1, n, q, total); q.pop_back(); } }
int main() {
  HashMap<int, std::string> h; h.put(1, "one"); h[9] = "nine"; h[1] += "!"; std::cout << h[1] << h[9] << h.size() << (h.find(5) == nullptr) << *h.find(9) << "\n";
  HashMap<char, int, 4> h2; h2['a']++; h2['a']++; std::cout << h2['a'] << "\n";
  List<int> l; l.push(4); l.push(5); std::cout << l.len() << l.front() << "\n";
  Matrix a(2, 2, 1.5), b(2, 2, 2); a(0, 1) = 3; std::cout << a * b; a += 0.25; std::cout << a;
  { Str s("hi"); Str t = s; Str u = make("yo"); t = u; std::cout << t.p << "\n"; } std::cout << "\n";
  Puppy p; Animal& an = p; Animal* ap = &p; std::cout << an.twice() << ap->speak() << " " << (dynamic_cast<Dog*>(ap) != nullptr) << "\n"; Animal cut = p; std::cout << cut.speak() << "\n";
  std::cout << depth(3) << depth(2) << "\n";
  for (int x : {12, -1, 100, 50, 7}) { try { std::cout << digits(x) << " "; } catch (const MyErr& e) { std::cout << e.what() << e.code << " "; } catch (const std::logic_error& e) { std::cout << "L:" << e.what() << " "; } catch (int e) { std::cout << "int" << e << " "; } catch (...) { std::cout << "other "; } } std::cout << "\n";
  int total = 0; std::vector<int> q; solve(0, 6, q, total); std::cout << total << "\n";
  std::vector<std::string> ws{"pear", "fig", "apple"}; std::sort(ws.begin(), ws.end(), [](const auto& x, const auto& y) { return x.size() < y.size() || (x.size() == y.size() && x < y); }); for (const auto& w : ws) std::cout << w << " "; std::cout << "\n";
  std::string s = "the quick fox"; std::reverse(s.begin(), s.end()); std::cout << s << " " << s.find('q') << " " << (s.find("zz") == std::string::npos) << "\n"; s.erase(3, 2); s.insert(0, "<<"); s.replace(0, 1, "["); s += std::string(3, '*'); s.pop_back(); std::cout << s << s.front() << s.back() << "\n"; std::transform(s.begin(), s.end(), s.begin(), ::toupper); std::cout << s << "\n";
  std::array<int, 4> arr{4, 3}; std::cout << arr.size() << arr[1] << arr[3] << "\n"; std::list<int> li{3, 1, 2}; li.sort(); li.reverse(); for (auto it = li.begin(); it != li.end();) { if (*it == 2) it = li.erase(it); else ++it; } for (int x : li) std::cout << x; std::cout << "\n";
  unsigned int ui = 3; int si = -1; std::cout << (ui > si) << " " << (si < (int)ui) << " " << ui - 5 << " " << (long long)ui - 5 << "\n"; long long f = 1; for (int i = 1; i <= 25; i++) f *= i; std::cout << f << "\n"; unsigned long long hsh = 14695981039346656037ULL; for (char c : std::string("abc")) { hsh ^= c; hsh *= 1099511628211ULL; } std::cout << hsh << "\n"; std::cout << (hsh >> 60) << " " << (1u << 31) << " " << (1 << 31) << " " << (5 & 3) << (5 | 3) << (5 ^ 3) << (~5) << "\n";
  int x = 5; x <<= 2; x |= 1; x %= 8; x -= 10; std::cout << x << " " << x++ + ++x << "\n"; double dd = 10; dd /= 4; std::cout << dd << " " << (int)dd << " " << static_cast<double>(7) / 2 << " " << std::round(2.5) << std::floor(-2.5) << std::ceil(2.1) << "\n"; char ch = 'x'; ch++; std::cout << ch << (ch == 'y' ? 1 : 2) << ('a' + 1) << "\n"; short sh = 32767; sh++; std::cout << sh << "\n"; float fl = 0.1f + 0.2f; std::cout << fl << " " << (fl == 0.3f) << " " << 0.1 + 0.2 << (0.1 + 0.2 == 0.3) << "\n";
  std::vector<std::vector<int>> adj(4); auto edge = [&adj](int u, int v) { adj[u].push_back(v); adj[v].push_back(u); }; edge(0, 1); edge(1, 2); edge(2, 3); std::vector<bool> seen(4, false); std::function<void(int)> dfs = [&](int u) { seen[u] = true; std::cout << u; for (int v : adj[u]) if (!seen[v]) dfs(v); }; dfs(1); std::cout << "\n";
  std::vector<int> v{1, 2, 3, 4}; std::cout << std::accumulate(v.begin(), v.end(), 1LL, [](long long a, int b) { return a * b; }) << std::count_if(v.begin(), v.end(), [](int x) { return x > 2; }) << std::any_of(v.begin(), v.end(), [](int x) { return x == 9; }) << "\n"; std::vector<int> w(v.begin() + 1, v.end() - 1); w.insert(w.begin(), 7); w.insert(w.end(), v.begin(), v.end()); w.resize(8); for (int x : w) std::cout << x; std::cout << (v < w) << (v == w) << "\n"; std::vector<int> sq; std::transform(v.begin(), v.end(), std::back_inserter(sq), [](int x) { return x * x; }); std::cout << sq.back() << *std::min_element(sq.begin(), sq.end()) << "\n";
  std::map<std::string, std::map<std::string, int>> nested; nested["a"]["b"] = 3; nested["a"]["c"]++; for (auto& [k, inner] : nested) for (auto& [k2, v2] : inner) std::cout << k << k2 << v2; std::cout << "\n"; std::pair<int, std::string> pr = {2, "z"}; auto pr2 = std::make_pair(2, std::string("y")); std::cout << (pr > pr2) << pr.second << "\n"; if (auto it = nested.find("a"); it != nested.end()) std::cout << it->second.size() << "\n";
  int i = 0; while (true) { if (++i > 5) break; if (i % 2) continue; std::cout << i; } do { i--; } while (i > 0); std::cout << i << "\n"; for (int i = 0, j = 5; i < j; i++, j--) std::cout << i * j; std::cout << "\n"; int day = 3; switch (day) { case 1: case 2: std::cout << "early"; case 3: std::cout << "three"; case 4: std::cout << "four"; break; default: std::cout << "none"; } std::cout << "\n"; const char* names[] = {"x", "yy"}; for (auto n : names) std::cout << n << strlen(n); std::cout << "\n"; std::cout << std::max({3, 8, 5}) << std::min(2.5, 1.5) << " " << INT_MIN << " " << LLONG_MAX << "\n";
}
