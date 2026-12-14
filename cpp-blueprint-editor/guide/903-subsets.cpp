/*@
title: Generating subsets (recursion and bitmasks)
category: Recursion and backtracking
time: O(n × 2ⁿ)
space: O(n)
summary: Each element is either in or out: 2ⁿ choices.
idea: Recursively, decide for element i: skip it and recurse, then take it, recurse and undo. Alternatively count a mask from 0 to 2ⁿ − 1; bit j of the mask says whether element j is in. Both visit every subset; the bitmask version is iterative and handy for small n.
steps:
1. Recursive: subsets(i): if i == n, print cur and return; subsets(i + 1); cur.push_back(a[i]); subsets(i + 1); cur.pop_back().
2. Bitmask: For loop mask from 0 to (1 << n) − 1; inner For loop j: if mask & (1 << j), include a[j].
pitfalls: 1 << n overflows int for n ≥ 31; the method is only practical for n up to about 20 anyway.
@*/
#include <iostream>
#include <vector>
#include <string>
using namespace std;

vector<string> a = {"a", "b", "c"};
vector<string> cur;

void subsets(int i) {
  if (i == (int)a.size()) {
    cout << "{";
    for (const string& s : cur) cout << s;
    cout << "} ";
    return;
  }
  subsets(i + 1);
  cur.push_back(a[i]);
  subsets(i + 1);
  cur.pop_back();
}

int main() {
  subsets(0);
  cout << "\n";
  int n = a.size();
  for (int mask = 0; mask < (1 << n); mask++) {
    cout << "{";
    for (int j = 0; j < n; j++) if (mask & (1 << j)) cout << a[j];
    cout << "} ";
  }
  cout << "\n";
  return 0;
}
