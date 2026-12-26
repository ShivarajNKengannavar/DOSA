#include <bits/stdc++.h>
using namespace std;

struct Point { int x, y; Point(int a = 0, int b = 0) : x(a), y(b) {} bool operator<(const Point& o) const { return x < o.x; } Point operator+(const Point& o) const { return Point(x + o.x, y + o.y); } };
ostream& operator<<(ostream& os, const Point& p) { return os << "(" << p.x << ", " << p.y << ")"; }

template <typename T>
T biggest(const vector<T>& v) { T best = v[0]; for (const T& x : v) if (best < x) best = x; return best; }

template <class T>
class Stack {
  vector<T> items;
public:
  void push(const T& x) { items.push_back(x); }
  T pop() { T x = items.back(); items.pop_back(); return x; }
  bool empty() const { return items.empty(); }
  int size() const { return (int)items.size(); }
};

int fib(int n) { return n < 2 ? n : fib(n - 1) + fib(n - 2); }
void bump(int& a, int* b) { a++; *b += 2; }

int main() {
  vector<int> v = {5, 3, 9, 1};
  sort(v.begin(), v.end());
  for (int x : v) cout << x << " ";
  cout << endl;
  sort(v.begin(), v.end(), greater<int>());
  for (size_t i = 0; i < v.size(); i++) cout << v[i] << (i + 1 < v.size() ? "," : "\n");
  map<string, int> m;
  for (string w : {"a", "b", "a"}) m[w]++;
  for (auto& [k, c] : m) cout << k << "=" << c << "\n";
  unordered_map<char, vector<int>> um;
  string s = "hello";
  for (int i = 0; i < (int)s.size(); i++) um[s[i]].push_back(i);
  cout << um['l'].size() << " " << s.substr(1, 3) << " " << (s.find("lo") != string::npos) << "\n";
  Point p(1, 2), r{3, 4};
  cout << p + r << " " << biggest(vector<int>{1, 7, 2}) << " " << biggest(vector<Point>{p, r}) << "\n";
  Stack<string> st; st.push("x"); st.push("yy"); cout << st.pop() << st.size() << "\n";
  int a = 1, b = 2; bump(a, &b); swap(a, b); cout << a << b << "\n";
  int* arr = new int[3]{1, 2, 3}; cout << arr[1] + *(arr + 2) << "\n"; delete[] arr;
  priority_queue<pair<int,int>, vector<pair<int,int>>, greater<pair<int,int>>> pq;
  pq.push({3, 1}); pq.push({1, 9}); pq.emplace(2, 2); while (!pq.empty()) { auto [d, u] = pq.top(); pq.pop(); cout << d << ":" << u << " "; } cout << "\n";
  function<int(int)> f = [&](int n) { return n <= 1 ? 1 : n * f(n - 1); };
  auto add = [a](auto x, auto y) { return x + y + a; };
  cout << f(5) << " " << add(1, 2.5) << " " << fib(10) << "\n";
  long long big = 1LL << 40; int o = INT_MAX; o++; unsigned u = 0; u--; 
  cout << big * big << " " << o << " " << u << " " << v.size() - 5 << " " << 7 / 2 << " " << -7 % 3 << " " << 7 / 2.0 << "\n";
  int g[3][3] = {{1, 2, 3}, {4, 5, 6}}; int t = 0; for (auto& row : g) for (int x : row) t += x; cout << t << "\n";
  printf("%d %.2f %s %c %05d|%-5d|\n", 5, 3.14159, "hi", 'z', 42, 7);
  cout << fixed << setprecision(3) << 2.0 / 3 << "\n";
  try { v.at(10); } catch (const out_of_range& e) { cout << "caught " << e.what() << "\n"; }
  try { throw runtime_error("bad"); } catch (exception& e) { cout << e.what() << "\n"; }
  switch (a) { case 4: cout << "four\n"; break; default: cout << "other\n"; }
  char c = 'a'; c += 2; cout << c << (int)c << char(c + 1) << c + 1 << "\n";
  set<int> ss{3, 1, 2}; auto it = ss.lower_bound(2); cout << *it << *prev(it) << *ss.rbegin() << "\n";
  return 0;
}
