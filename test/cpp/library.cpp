#include <bits/stdc++.h>
using namespace std;
struct ListNode { int val; ListNode* next; ListNode(int x) : val(x), next(nullptr) {} };
struct Tree { int v; Tree *l = nullptr, *r = nullptr; Tree(int v) : v(v) {} };
void insert(Tree*& root, int v) { if (!root) { root = new Tree(v); return; } if (v < root->v) insert(root->l, v); else insert(root->r, v); }
void walk(Tree* t, vector<int>& out) { if (!t) return; walk(t->l, out); out.push_back(t->v); walk(t->r, out); }
int height(Tree* t) { return t ? 1 + max(height(t->l), height(t->r)) : 0; }
class Shape { protected: string name; public: Shape(string n) : name(n) {} virtual ~Shape() { cout << "bye " << name << "\n"; } virtual double area() const = 0; string who() const { return name; } };
class Circle : public Shape { double r; public: Circle(double r) : Shape("circle"), r(r) {} double area() const override { return 3.0 * r * r; } };
class Square : public Shape { double s; public: Square(double s) : Shape("square"), s(s) {} ~Square() { cout << "square gone\n"; } double area() const override { return s * s; } };
struct Counter { static int made; int id; Counter() : id(++made) {} Counter(const Counter& o) : id(o.id * 10) { cout << "copy "; } };
int Counter::made = 0;
enum Color { RED, GREEN = 5, BLUE };
enum class Dir { Up, Down };
const int MOD = 1e9 + 7;
#define ll long long
#define SQ(x) ((x) * (x))
typedef pair<int, int> pii;
using Grid = vector<vector<int>>;
ll power(ll b, ll e) { ll r = 1; b %= MOD; while (e > 0) { if (e & 1) r = r * b % MOD; b = b * b % MOD; e >>= 1; } return r; }
int gridSum(const Grid& g) { int s = 0; for (const auto& row : g) s += accumulate(row.begin(), row.end(), 0); return s; }
struct Hash { size_t operator()(const pii& p) const { return p.first * 31 + p.second; } };
struct Cmp { bool operator()(const pii& a, const pii& b) const { return a.second > b.second; } };
class LRU { int cap; list<pii> items; unordered_map<int, list<pii>::iterator> pos; public: LRU(int c) : cap(c) {} int get(int k) { auto it = pos.find(k); if (it == pos.end()) return -1; items.splice(items.begin(), items, it->second); return it->second->second; } void put(int k, int v) { if (pos.count(k)) items.erase(pos[k]); items.push_front({k, v}); pos[k] = items.begin(); if ((int)items.size() > cap) { pos.erase(items.back().first); items.pop_back(); } } };
int main() {
  ListNode* head = nullptr; for (int i = 3; i; --i) { ListNode* n = new ListNode(i); n->next = head; head = n; }
  ListNode *prev = nullptr, *cur = head; while (cur) { ListNode* nx = cur->next; cur->next = prev; prev = cur; cur = nx; }
  for (auto p = prev; p != nullptr; p = p->next) cout << p->val << (p->next ? "->" : "\n");
  Tree* root = nullptr; for (int x : {5, 2, 8, 1, 9}) insert(root, x);
  vector<int> out; walk(root, out); for (int x : out) cout << x << ' '; cout << height(root) << '\n';
  { vector<unique_ptr<Shape>> shapes; shapes.push_back(make_unique<Circle>(2)); shapes.emplace_back(new Square(3)); for (auto& s : shapes) cout << s->who() << " " << s->area() << "\n"; }
  Shape* sp = new Square(1.5); cout << sp->area() << "\n"; delete sp;
  Counter a, b; Counter c = a; cout << c.id << " " << Counter::made << " " << b.id << "\n";
  Color col = GREEN; cout << col << BLUE << RED << (int)Dir::Down << "\n";
  Dir d = Dir::Up; switch (d) { case Dir::Up: cout << "up\n"; break; case Dir::Down: cout << "down\n"; }
  cout << power(2, 100) << " " << SQ(3 + 1) << " " << MOD << "\n";
  Grid g(3, vector<int>(4, 2)); g[1][2] = 10; cout << gridSum(g) << "\n";
  unordered_set<pii, Hash> seen; seen.insert({1, 2}); seen.insert({1, 2}); seen.emplace(2, 1); cout << seen.size() << seen.count({1, 2}) << "\n";
  priority_queue<pii, vector<pii>, Cmp> pq; pq.push({1, 5}); pq.push({2, 3}); cout << pq.top().first << "\n";
  auto cmp = [](int a, int b) { return a % 10 < b % 10; }; priority_queue<int, vector<int>, decltype(cmp)> q2(cmp); q2.push(19); q2.push(31); q2.push(5); cout << q2.top() << "\n";
  set<int, decltype(cmp)> s2(cmp); s2.insert(13); s2.insert(23); s2.insert(4); cout << s2.size() << "\n";
  LRU lru(2); lru.put(1, 1); lru.put(2, 2); cout << lru.get(1); lru.put(3, 3); cout << lru.get(2) << lru.get(3) << "\n";
  string s = "racecar"; string t(s.rbegin(), s.rend()); cout << (s == t ? "yes" : "no") << " " << s + "!" << " " << s.length() << "\n";
  stringstream ss("10 20 abc"); int x, y; string w; ss >> x >> y >> w; cout << x + y << w << "\n";
  stringstream cs("a,b,c"); string part; while (getline(cs, part, ',')) cout << "[" << part << "]"; cout << "\n";
  vector<pii> ps = {{3, 1}, {1, 2}, {3, 0}}; sort(ps.begin(), ps.end(), [](const pii& a, const pii& b) { return a.first != b.first ? a.first > b.first : a.second < b.second; }); for (auto [p, q] : ps) cout << p << q << " "; cout << "\n";
  int arr[] = {4, 2, 7}; int n = sizeof(arr) / sizeof(arr[0]); sort(arr, arr + n); cout << arr[0] << arr[n - 1] << n << " " << *max_element(arr, arr + n) << "\n";
  auto it = lower_bound(arr, arr + n, 4); cout << it - arr << "\n";
  tuple<int, string, double> tp = {1, "x", 2.5}; cout << get<0>(tp) << get<1>(tp) << get<2>(tp) << "\n"; auto [ta, tb, tc] = tp; cout << tb << "\n"; int i1; string s1; tie(i1, s1, ignore) = tp; cout << i1 << s1 << "\n";
  vector<int> v(5); iota(v.begin(), v.end(), 1); v.erase(remove_if(v.begin(), v.end(), [](int x) { return x % 2 == 0; }), v.end()); for (int x : v) cout << x; cout << "\n";
  do { for (int x : v) cout << x; cout << " "; } while (next_permutation(v.begin(), v.end())); cout << "\n";
  bitset<8> bs(37); cout << bs << " " << bs.count() << " " << bs[0] << "\n"; cout << gcd(12, 18) << " " << __builtin_popcount(255) << " " << abs(-5) << " " << sqrt(2) << " " << pow(2, 10) << "\n";
  char buf[] = "hey"; buf[0] = 'H'; cout << buf << strlen(buf) << "\n"; const char* cp = "abc"; while (*cp) cout << *cp++ << "."; cout << "\n";
  cout << boolalpha << true << noboolalpha << true << " " << 1e10 << " " << 1.0 << " " << 0.1f << " " << 1e-5 << " " << 100000.0 << " " << 1234567.0 << "\n";
  cout << setw(5) << 42 << "|" << left << setw(5) << 42 << "|" << setfill('0') << right << setw(4) << 7 << hex << " " << 255 << dec << "\n";
  int cnt = 0; auto inc = [&cnt]() mutable { return ++cnt; }; inc(); inc(); cout << cnt << "\n"; auto rec = [&](auto&& self, int k) -> int { return k ? k + self(self, k - 1) : 0; }; cout << rec(rec, 4) << "\n";
  int dp[2][3]; memset(dp, -1, sizeof(dp)); dp[1][1] = 4; cout << dp[0][0] + dp[1][1] << "\n"; int& ref = dp[1][1]; ref += 5; cout << dp[1][1] << "\n"; int k = 5; int* pk = &k; int** ppk = &pk; **ppk = 6; cout << k << (pk == &k) << "\n";
  deque<int> dq = {1, 2}; dq.push_front(0); dq.pop_back(); cout << dq.front() << dq.back() << dq[1] << "\n"; multiset<int> ms = {1, 1, 2}; ms.erase(ms.find(1)); cout << ms.size() << ms.count(1) << "\n";
  map<int, vector<string>> mm; mm[2].push_back("b"); mm[1] = {"a", "z"}; for (const auto& p : mm) { cout << p.first << ":"; for (auto& s : p.second) cout << s; cout << " "; } cout << mm.rbegin()->first << "\n";
  string num = to_string(42) + to_string(1.5); cout << num << stoi("77") + 1 << "\n"; for (char& ch : num) if (isdigit(ch)) ch = '#'; cout << num << "\n";
}
