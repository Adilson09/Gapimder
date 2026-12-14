/*@
title: Radix sort (LSD)
category: Sorting
time: O(d × (n + 10)) for d digits
space: O(n)
summary: Sort by the last digit, then the next, using a stable bucket pass for each.
idea: Sort the numbers by their ones digit, then by their tens digit, and so on. Each pass must be stable (keep the previous order for equal digits); then after the last pass the numbers are fully sorted. Each pass drops the numbers into ten buckets and reads them back in order.
steps:
1. Find the maximum, to know how many digits there are.
2. For loop exp = 1, 10, 100… while max / exp > 0.
3. Make vector<vector<int>> buckets(10); push each x into buckets[(x / exp) % 10].
4. Clear a and append the buckets 0 to 9 in order.
pitfalls: Works on non-negative integers as written; offset negative numbers first.
@*/
#include <iostream>
#include <vector>
using namespace std;

void radixSort(vector<int>& a) {
  int mx = 0;
  for (int x : a) mx = max(mx, x);
  for (int exp = 1; mx / exp > 0; exp *= 10) {
    vector<vector<int>> buckets(10);
    for (int x : a) buckets[(x / exp) % 10].push_back(x);
    a.clear();
    for (int d = 0; d < 10; d++) {
      for (int x : buckets[d]) a.push_back(x);
    }
  }
}

int main() {
  vector<int> a = {170, 45, 75, 90, 802, 24, 2, 66};
  radixSort(a);
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
