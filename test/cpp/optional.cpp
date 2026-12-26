#include <bits/stdc++.h>
using namespace std;
optional<int> findFirst(const vector<int>& a, int t) { for (int i = 0; i < (int)a.size(); i++) if (a[i] == t) return i; return nullopt; }
struct User { string name; int age; string hi() const { return "hi " + name; } };
optional<User> byAge(const vector<User>& u, int n) { for (auto& x : u) if (x.age == n) return x; return {}; }
class Cache { optional<int> last; public: void set(int x) { last = x; } int get() { return last ? *last : -1; } void drop() { last.reset(); } };
template <typename T> optional<T> maxOf(const vector<T>& a) { if (a.empty()) return nullopt; return *max_element(a.begin(), a.end()); }
int main() {
  vector<int> a{4, 8, 15}; auto r = findFirst(a, 8); if (r) cout << "at " << *r << "\n"; if (!findFirst(a, 9)) cout << "none\n";
  if (auto x = findFirst(a, 15); x.has_value()) cout << x.value() << "\n"; if (auto y = findFirst(a, 4)) cout << "y" << *y << "\n"; cout << findFirst(a, 1).value_or(-7) << "\n";
  try { findFirst(a, 1).value(); } catch (const bad_optional_access& e) { cout << "bad: " << e.what() << "\n"; } catch (...) { cout << "?"; }
  vector<User> u{{"Asha", 30}, {"Ravi", 25}}; auto p = byAge(u, 25); if (p) cout << p->name << " " << p->hi() << " " << (*p).age << "\n"; p->age++; cout << p->age << u[1].age << "\n"; cout << byAge(u, 1).has_value() << "\n";
  std::optional<string> s; cout << s.value_or("empty") << "\n"; s = "text"; cout << *s << s->size() << "\n"; s = nullopt; cout << (s == nullopt) << (s != nullopt) << "\n"; s.emplace("again"); cout << s.value() << "\n";
  Cache c; cout << c.get(); c.set(5); cout << c.get(); c.drop(); cout << c.get() << "\n";
  optional<int> i = 5, j = 5, k; cout << (i == j) << (i == k) << (k < i) << (i == 5) << (i != 5) << "\n"; *i += 2; cout << *i << "\n"; auto m = make_optional(3.5); cout << *m << "\n"; optional<int> z{9}; optional<int> w(z); w = *z + 1; cout << *z << *w << "\n";
  cout << *maxOf(a) << maxOf(vector<string>{}).has_value() << *maxOf(vector<string>{"b", "c", "a"}) << "\n"; vector<optional<int>> many(3); many[1] = 4; for (auto& q : many) cout << (q ? to_string(*q) : "-"); cout << "\n"; map<string, optional<int>> mm; mm["a"] = 1; mm["b"]; for (auto& [key, val] : mm) cout << key << val.value_or(0); cout << "\n"; optional<pair<int, int>> pr = make_pair(1, 2); cout << pr->first + pr->second << "\n"; const optional<int> con = 3; cout << con.value() + *con << "\n"; swap(i, j); cout << *i << *j << "\n"; optional<vector<int>> ov; ov = vector<int>{1, 2}; ov->push_back(3); cout << ov->size() << "\n"; bool b = i.has_value() && *i > 3; cout << b << static_cast<bool>(k) << "\n";
}
