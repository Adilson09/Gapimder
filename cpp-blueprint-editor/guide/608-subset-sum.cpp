/*@
title: Subset sum
category: Dynamic programming
time: O(n × target)
space: O(target)
summary: Can some of the numbers add up exactly to the target?
idea: can[s] says whether sum s is reachable with the numbers seen so far; can[0] is true. For each number x, every reachable s makes s + x reachable. Iterate s downwards so each number is used at most once (the same trick as 0/1 knapsack). Partitioning a set into two equal halves is subset sum with target = total / 2.
steps:
1. vector<bool> can(target + 1, false); can[0] = true.
2. For each x; inner loop s from target down to x: if can[s − x], set can[s] = true.
3. Answer can[target].
pitfalls: Same as knapsack: an upward loop lets a number be used twice.
@*/
#include <iostream>
#include <vector>
using namespace std;

bool subsetSum(const vector<int>& a, int target) {
  vector<bool> can(target + 1, false);
  can[0] = true;
  for (int x : a) {
    for (int s = target; s >= x; s--) {
      if (can[s - x]) can[s] = true;
    }
  }
  return can[target];
}

int main() {
  vector<int> a = {3, 34, 4, 12, 5, 2};
  cout << "sum 9: " << subsetSum(a, 9) << ", sum 30: " << subsetSum(a, 30) << "\n";
  return 0;
}
