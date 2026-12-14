/*@
title: Fenwick tree (binary indexed tree)
category: Data structures
time: O(log n) update and prefix sum
space: O(n)
summary: Prefix sums that stay correct while elements change.
idea: Plain prefix sums need O(n) to rebuild after one change. A Fenwick tree stores partial sums over ranges whose lengths are powers of two, chosen by the lowest set bit of the index (i & -i). Updating touches log n of them going up; a prefix query adds log n of them going down. It is tiny to write and very fast.
steps:
1. Make a class with vector<int> bit of size n + 1 (1-based).
2. add(i, delta): For loop with i from i while i <= n: bit[i] += delta; i += i & -i.
3. sum(i), the prefix of 1..i: s = 0; while i > 0: s += bit[i]; i -= i & -i.
4. rangeSum(l, r) = sum(r) - sum(l - 1).
pitfalls: The tree is 1-based; index 0 would loop forever because 0 & -0 is 0.
@*/
#include <iostream>
#include <vector>
using namespace std;

class Fenwick {
public:
  int n;
  vector<int> bit;
  Fenwick(int size) : n(size) { bit = vector<int>(size + 1, 0); }
  void add(int i, int delta) {
    for (; i <= n; i += i & -i) bit[i] += delta;
  }
  int sum(int i) {
    int s = 0;
    for (; i > 0; i -= i & -i) s += bit[i];
    return s;
  }
  int rangeSum(int l, int r) { return sum(r) - sum(l - 1); }
};

int main() {
  vector<int> a = {5, 2, 9, 4, 7, 1};
  Fenwick f(a.size());
  for (int i = 0; i < (int)a.size(); i++) f.add(i + 1, a[i]);
  cout << "sum 2..5 = " << f.rangeSum(2, 5) << "\n";
  f.add(3, 10);
  cout << "after a[3] += 10: sum 2..5 = " << f.rangeSum(2, 5) << "\n";
  return 0;
}
