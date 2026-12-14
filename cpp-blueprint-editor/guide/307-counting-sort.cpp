/*@
title: Counting sort
category: Sorting
time: O(n + k) for values 0..k
space: O(k)
summary: Count how often each value occurs, then write the values out in order.
idea: When the values are small integers, no comparisons are needed. Make a vector of counters indexed by value, count every element, then walk the counters from smallest value to largest and emit each value as many times as it was counted. It beats the O(n log n) limit, which only applies to comparison sorts.
steps:
1. Find the maximum value k.
2. Make vector<int> cnt(k + 1, 0); For each x, increment cnt[x].
3. Variable pos = 0. For loop v from 0 to k; inside, While cnt[v] > 0: a[pos++] = v and decrement cnt[v].
pitfalls: Memory grows with the largest value, not with n; use radix sort for large keys.
@*/
#include <iostream>
#include <vector>
using namespace std;

void countingSort(vector<int>& a) {
  int k = 0;
  for (int x : a) k = max(k, x);
  vector<int> cnt(k + 1, 0);
  for (int x : a) cnt[x]++;
  int pos = 0;
  for (int v = 0; v <= k; v++) {
    while (cnt[v] > 0) {
      a[pos++] = v;
      cnt[v]--;
    }
  }
}

int main() {
  vector<int> a = {4, 2, 2, 8, 3, 3, 1, 0, 7};
  countingSort(a);
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
