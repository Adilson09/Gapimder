/*@
title: Errors and exceptions
category: Building blocks
time: —
space: —
summary: Signal a problem with throw; handle it in a try / catch.
idea: When a function cannot do its job it can throw an exception object; control jumps to the nearest matching catch handler up the call chain, skipping the rest. The Try node has a Try exec pin and one pin per handler (catch (const std::exception& e)). Library calls such as vector::at throw std::out_of_range for bad indices. Use exceptions for unusual failures, and plain return values for expected outcomes.
steps:
1. Add a Throw node with Value on, and wire a Make node such as runtime_error("message").
2. Around the call, add a Try node: put the risky statements on Try.
3. List the handlers one per line in its properties, e.g. const std::exception& e, and build each handler on its pin.
4. Read the message with a Call to e.what().
pitfalls: Catch by const reference; catching by value slices derived exception types.
@*/
#include <iostream>
#include <stdexcept>
#include <vector>
using namespace std;

int safeDivide(int a, int b) {
  if (b == 0) throw runtime_error("division by zero");
  return a / b;
}

int main() {
  try {
    cout << safeDivide(10, 2) << "\n";
    cout << safeDivide(1, 0) << "\n";
    cout << "not reached\n";
  } catch (const exception& e) {
    cout << "caught: " << e.what() << "\n";
  }
  vector<int> v = {1, 2, 3};
  try {
    cout << v.at(5) << "\n";
  } catch (const out_of_range& e) {
    cout << "index 5 is out of range\n";
  }
  return 0;
}
