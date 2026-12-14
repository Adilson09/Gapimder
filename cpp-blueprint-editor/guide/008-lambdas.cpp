/*@
title: Lambdas and functions as values
category: Building blocks
time: —
space: —
summary: A function written inline, stored in a variable or passed to another function.
idea: A Lambda node creates an unnamed function with its own small graph. Its capture list says which outside variables it can see: [] none, [=] copies, [&] references. Store it in an auto variable and call it like a function, or pass it to algorithms such as std::sort as a comparator. A lambda that captures by reference can update a counter outside it.
steps:
1. Add a Lambda node; set its capture ([&]) and parameters ((int x)).
2. Open its graph and build the body, ending with Return.
3. Wire the lambda into a Variable of type auto, then call it with a Call node naming that variable.
4. Or wire the lambda straight into a sort call as the third argument.
pitfalls: A lambda capturing by reference must not outlive the variables it refers to.
@*/
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int main() {
  int calls = 0;
  auto square = [&](int x) {
    calls++;
    return x * x;
  };
  cout << square(4) << " " << square(9) << " (called " << calls << " times)\n";
  vector<int> v = {5, -8, 2, -1, 7};
  sort(v.begin(), v.end(), [](int a, int b) { return a * a < b * b; });
  for (int x : v) cout << x << " ";
  cout << "\n";
  return 0;
}
