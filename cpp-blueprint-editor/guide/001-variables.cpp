/*@
title: Variables, types and expressions
category: Building blocks
time: —
space: —
summary: Declare a value with a type, compute with operator nodes, print the result.
idea: A Variable node declares a named value of a type (int, double, bool, char, std::string…) and starts the exec chain's work. Its value comes from data wires: a Literal for a constant, a Get node to read another variable, and operator nodes (Add, Multiply, Less…) to combine them. Set changes a variable later. Integer division truncates; mix in a double for a fractional result.
steps:
1. Open main. Right-click the canvas and add a Variable node; set its type (int) and name (width), choose "=" as initialisation, and type 12 into its Value pin.
2. Add a second Variable (height = 5).
3. Add a Variable area with "=" initialisation; drag from its Value pin, choose Multiply, and wire Get width and Get height into it.
4. Add a Set node with operator += to grow a counter; wire Get area to its Target.
5. Add a Print node: set Values to 2 and wire a text literal and Get area.
6. Wire everything in order along the white exec pins, then press Simulate.
pitfalls: 7 / 2 is 3 in C++. Write 7.0 / 2, or cast with static_cast<double>, to get 3.5.
@*/
#include <iostream>
#include <string>
using namespace std;

int main() {
  int width = 12;
  int height = 5;
  int area = width * height;
  double ratio = (double)width / height;
  bool wide = width > height;
  string name = "panel";
  area += 10;
  cout << name << ": area " << area << ", ratio " << ratio << ", wide " << wide << "\n";
  cout << "7 / 2 = " << 7 / 2 << ", 7.0 / 2 = " << 7.0 / 2 << ", 7 % 2 = " << 7 % 2 << "\n";
  return 0;
}
