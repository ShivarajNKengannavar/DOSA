#include <bits/stdc++.h>
using namespace std;
class Flyer { protected: int height = 0; public: Flyer(int h = 1) : height(h) { cout << "F" << h << " "; } virtual ~Flyer() { cout << "~F "; } virtual string move() { return "fly"; } void up() { height += 10; } int h() const { return height; } };
class Swimmer { int depth; public: Swimmer(int d) : depth(d) { cout << "S" << d << " "; } virtual ~Swimmer() { cout << "~S "; } virtual string dive() { return "dive" + to_string(depth); } int d() const { return depth; } virtual void tick() = 0; };
class Duck : public Flyer, public Swimmer { string name; public: Duck(string n) : Flyer(3), Swimmer(5), name(n) { cout << "D "; } ~Duck() { cout << "~D "; } string move() override { return name + " flaps"; } string dive() override { return name + " " + Swimmer::dive(); } void tick() override { up(); } };
struct Printable { virtual void print(ostream& o) const = 0; virtual ~Printable() = default; };
struct Comparable { virtual int rank() const = 0; bool under(const Comparable& o) const { return rank() < o.rank(); } virtual ~Comparable() {} };
struct Card : Printable, Comparable { int v; Card(int x) : v(x) {} void print(ostream& o) const override { o << "[" << v << "]"; } int rank() const override { return v; } };
struct A { int x = 1; void f() { cout << "A::f" << x << " "; } }; struct B { int x = 2; int y = 7; void g() { cout << "B::g" << x << " "; } }; struct C : A, B { int z = 3; int sum() { return A::x + B::x + y + z; } };
class Node { public: int id; Node(int i) : id(i) { cout << "N" << i << " "; } virtual ~Node() { cout << "~N "; } virtual string who() { return "node"; } };
class Left : virtual public Node { public: Left() : Node(1) { cout << "L "; } ~Left() { cout << "~L "; } }; class Right : public virtual Node { public: Right() : Node(2) { cout << "R "; } ~Right() { cout << "~R "; } string who() override { return "right"; } };
class Both : public Left, public Right { public: Both() : Node(9) { cout << "B "; } ~Both() { cout << "~B "; } };
struct MyErr : Printable, runtime_error { MyErr(string s) : runtime_error(s) {} void print(ostream& o) const override { o << "E:" << what(); } };
struct Same1 { virtual int go() { return 1; } virtual ~Same1() {} }; struct Same2 { virtual int go() { return 2; } virtual ~Same2() {} }; struct Same : Same1, Same2 { int go() override { return 3; } };
template <typename T> struct Counter { static int n; Counter() { n++; } }; template <typename T> int Counter<T>::n = 0; struct U1 : Counter<U1>, A { }; 
void fly(Flyer& f) { f.up(); cout << f.move() << f.h() << " "; } void swim(Swimmer* s) { s->tick(); cout << s->dive() << s->d() << " "; }
int main() {
  { Duck d("Don"); cout << "\n"; fly(d); swim(&d); cout << d.h() << d.d() << "\n"; Flyer* f = &d; if (auto s = dynamic_cast<Swimmer*>(f)) cout << s->dive() << "\n"; } cout << "\n";
  Swimmer* s = new Duck("Dot"); cout << s->dive() << " "; delete s; cout << "\n"; unique_ptr<Swimmer> up = make_unique<Duck>("Uma"); cout << up->dive() << "\n"; up.reset(); cout << "\n";
  vector<Card> cs{3, 1, 2}; sort(cs.begin(), cs.end(), [](const Card& a, const Card& b) { return a.under(b); }); for (auto& c : cs) c.print(cout); cout << "\n"; vector<Printable*> ps; for (auto& c : cs) ps.push_back(&c); for (auto p : ps) { p->print(cout); if (auto q = dynamic_cast<Comparable*>(p)) cout << q->rank(); } cout << "\n";
  C c; c.f(); c.g(); cout << c.A::x << c.B::x << c.y << c.sum() << "\n"; c.B::x = 50; A& ra = c; B& rb = c; cout << ra.x << rb.x << "\n"; C c2 = c; c2.B::x++; cout << c.B::x << c2.B::x << "\n";
  { Both b; cout << b.id << b.who() << "\n"; Node* n = &b; cout << n->who() << "\n"; } cout << "\n"; { Left l; cout << l.id << "\n"; } cout << "\n";
  try { throw MyErr("oops"); } catch (const Printable& p) { p.print(cout); cout << "\n"; } try { throw MyErr("two"); } catch (const exception& e) { cout << e.what() << "\n"; }
  Same sm; Same1& s1 = sm; Same2& s2 = sm; cout << s1.go() << s2.go() << sm.go() << sm.Same2::go() << "\n"; U1 u1, u2; cout << Counter<U1>::n << u2.x << "\n";
}
