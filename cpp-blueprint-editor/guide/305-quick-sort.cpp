/*@
title: Quicksort
category: Sorting
time: O(n log n) average, O(n²) worst
space: O(log n) stack
summary: Partition around a pivot, then sort the two sides.
idea: Pick a pivot and rearrange the range so everything smaller comes before it and everything larger after it (partition). The pivot is now in its final place; sort the two sides recursively. It sorts in place and is very fast in practice. This version uses the Lomuto partition with the last element as pivot.
steps:
1. Make partition(a, lo, hi) for the closed range [lo, hi]: pivot = a[hi], i = lo.
2. For loop j from lo to hi - 1: branch on a[j] < pivot, swap(a[i], a[j]) and increment i.
3. swap(a[i], a[hi]) and return i.
4. Make quickSort(a, lo, hi): branch on lo < hi; p = partition(...); recurse on [lo, p - 1] and [p + 1, hi].
pitfalls: A fixed pivot on already-sorted input gives the O(n²) worst case. Real code picks a random or median-of-three pivot.
@*/
#include <iostream>
#include <vector>
using namespace std;

int partition(vector<int>& a, int lo, int hi) {
  int pivot = a[hi];
  int i = lo;
  for (int j = lo; j < hi; j++) {
    if (a[j] < pivot) {
      swap(a[i], a[j]);
      i++;
    }
  }
  swap(a[i], a[hi]);
  return i;
}

void quickSort(vector<int>& a, int lo, int hi) {
  if (lo < hi) {
    int p = partition(a, lo, hi);
    quickSort(a, lo, p - 1);
    quickSort(a, p + 1, hi);
  }
}

int main() {
  vector<int> a = {10, 7, 8, 9, 1, 5};
  quickSort(a, 0, a.size() - 1);
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
