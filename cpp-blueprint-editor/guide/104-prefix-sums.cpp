/*@
title: Prefix sums
category: Foundations
time: O(n) to build, O(1) per query
space: O(n)
summary: Precompute running totals so the sum of any range is one subtraction.
idea: Let p[i] be the sum of the first i elements, with p[0] = 0. Then the sum of a[l..r] (inclusive) is p[r + 1] - p[l]. Building p takes one pass; after that every range query is constant time. The same trick works in 2D for rectangle sums.
steps:
1. Make a vector p of size n + 1 filled with 0 (Make vector<int> with two arguments, n + 1 and 0).
2. Loop i from 0 to n and set p[i + 1] = p[i] + a[i].
3. Make a function rangeSum(p, l, r) that returns p[r + 1] - p[l].
4. Call it for each query.
pitfalls: The off-by-one is the whole trick: p has one more element than a, and the range end uses r + 1.
@*/
#include <iostream>
#include <vector>
using namespace std;

int rangeSum(const vector<int>& p, int l, int r) {
  return p[r + 1] - p[l];
}

int main() {
  vector<int> a = {3, 1, 4, 1, 5, 9, 2, 6};
  int n = a.size();
  vector<int> p(n + 1, 0);
  for (int i = 0; i < n; i++) p[i + 1] = p[i] + a[i];
  cout << "sum a[0..3] = " << rangeSum(p, 0, 3) << "\n";
  cout << "sum a[2..6] = " << rangeSum(p, 2, 6) << "\n";
  cout << "sum a[5..5] = " << rangeSum(p, 5, 5) << "\n";
  return 0;
}
