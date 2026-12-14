/*@
title: Structs and classes: fields, constructors, methods, inheritance
category: Building blocks
time: —
space: —
summary: Group data and the functions that work on it into one type.
idea: A Class node (struct or class) holds members on its Body pin: Variable nodes become fields and Function nodes become methods, each method with its own graph where the fields can be used directly. A constructor is a method named after the class; its member initialiser list sets fields. A derived class names its base after a colon and inherits its members; virtual methods let a call pick the derived version at run time. Operators such as + can be overloaded with a method named operator+.
steps:
1. Add a Class node; set the key (struct or class) and the name.
2. On its Body pin, chain an access node (public:), field Variable nodes, and Function nodes for methods.
3. Give the class a constructor: a Function with the class's name and parameters, with the initialiser list in its properties.
4. In main, declare a Variable whose type is the class, with () or {} initialisation to pass constructor arguments.
5. Call methods with a Call node in method mode, Target wired to the object.
pitfalls: struct members are public by default and class members private; add public: before members you use from outside.
@*/
#include <iostream>
#include <string>
using namespace std;

struct Point {
  int x, y;
  Point operator+(const Point& o) const { return Point{x + o.x, y + o.y}; }
};

class Animal {
public:
  string name;
  Animal(const string& n) : name(n) {}
  string describe() { return name + " makes a sound"; }
};

class Dog : public Animal {
public:
  int tricks = 0;
  Dog(const string& n) : Animal(n) {}
  void learn() { tricks++; }
};

int main() {
  Point a{1, 2}, b{10, 20};
  Point c = a + b;
  cout << "c = (" << c.x << ", " << c.y << ")\n";
  Dog d("Rex");
  d.learn();
  d.learn();
  cout << d.describe() << " and knows " << d.tricks << " tricks\n";
  return 0;
}
