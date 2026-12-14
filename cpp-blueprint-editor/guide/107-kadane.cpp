/*@
title: Maximum subarray (Kadane)
category: Foundations
time: O(n)
space: O(1)
summary: The largest sum of a contiguous run, in one pass.
idea: Walk left to right keeping cur, the best sum of a run that ends here. Either the run continues (cur + x) or a new one starts at x, whichever is larger. The answer is the largest cur seen. This is dynamic programming with only the last state kept.
steps:
1. Add variables cur = a[0] and best = a[0].
2. Loop i from 1 to n.
3. Set cur = max(a[i], cur + a[i]).
4. Set best = max(best, cur).
5. Return best.
pitfalls: Starting best at 0 gives the wrong answer when every element is negative.
@*/
#include <iostream>
#include <vector>
using namespace std;

int maxSubarray(const vector<int>& a) {
  int cur = a[0], best = a[0];
  for (int i = 1; i < (int)a.size(); i++) {
    cur = max(a[i], cur + a[i]);
    best = max(best, cur);
  }
  return best;
}

int main() {
  vector<int> a = {-2, 1, -3, 4, -1, 2, 1, -5, 4};
  cout << "max subarray sum: " << maxSubarray(a) << "\n";
  vector<int> b = {-8, -3, -6};
  cout << "all negative: " << maxSubarray(b) << "\n";
  return 0;
}
