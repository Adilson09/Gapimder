/*@
title: Functions: parameters, return values, references, overloads
category: Building blocks
time: —
space: —
summary: A function is its own graph; call it with a Call node.
idea: Add a Function from My Blueprint; it opens as a new graph tab whose entry node lists the parameters as output pins. Return sends a value back. Parameters are copies unless declared with & (a reference), which lets the function change the caller's variable; const & avoids copying big objects without allowing changes. Two functions may share a name if their parameter lists differ (overloading), and parameters may have default values.
steps:
1. Click + Function in My Blueprint; name it and type its parameters, e.g. int a, int b, and its return type.
2. In its graph, compute the result and finish with a Return node whose Value pin is wired.
3. In main, add a Call node naming the function; wire one value per argument pin and use its output pin as the result.
4. To modify an argument, declare the parameter as int& x and pass a variable.
pitfalls: Returning a reference to a local variable leaves a dangling reference; return by value instead.
@*/
#include <iostream>
#include <string>
using namespace std;

int add(int a, int b) { return a + b; }
double add(double a, double b) { return a + b + 0.5; }

void twice(int& x) { x *= 2; }

string greet(const string& name, const string& greeting = "Hello") {
  return greeting + ", " + name + "!";
}

int main() {
  cout << add(2, 3) << " " << add(2.0, 3.0) << "\n";
  int v = 21;
  twice(v);
  cout << "v = " << v << "\n";
  cout << greet("Ada") << " " << greet("Linus", "Hi") << "\n";
  return 0;
}
