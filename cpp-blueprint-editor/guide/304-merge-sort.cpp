/*@
title: Merge sort
category: Sorting
time: O(n log n)
space: O(n)
summary: Sort each half recursively, then merge the two sorted halves.
idea: Divide and conquer. A range of one element is sorted. To sort a bigger range, sort its left and right halves (recursion), then merge: repeatedly take the smaller front element of the two halves into a buffer and copy the buffer back. The recursion is log n levels deep and each level does n work. Stable and predictable; the standard choice for linked lists and external sorting.
steps:
1. Make mergeSort(a, lo, hi) for the half-open range [lo, hi). Branch on hi - lo <= 1 and Return.
2. mid = (lo + hi) / 2; call mergeSort(a, lo, mid) and mergeSort(a, mid, hi).
3. Make an empty vector tmp; i = lo, j = mid.
4. While i < mid && j < hi: push the smaller of a[i] and a[j] and advance that index.
5. Two While loops copy whatever is left of either half.
6. For loop k over tmp: set a[lo + k] = tmp[k].
pitfalls: Use <= when comparing a[i] <= a[j] so equal elements keep their order (stability).
@*/
#include <iostream>
#include <vector>
using namespace std;

void mergeSort(vector<int>& a, int lo, int hi) {
  if (hi - lo <= 1) return;
  int mid = (lo + hi) / 2;
  mergeSort(a, lo, mid);
  mergeSort(a, mid, hi);
  vector<int> tmp;
  int i = lo, j = mid;
  while (i < mid && j < hi) {
    if (a[i] <= a[j]) tmp.push_back(a[i++]);
    else tmp.push_back(a[j++]);
  }
  while (i < mid) tmp.push_back(a[i++]);
  while (j < hi) tmp.push_back(a[j++]);
  for (int k = 0; k < (int)tmp.size(); k++) a[lo + k] = tmp[k];
}

int main() {
  vector<int> a = {38, 27, 43, 3, 9, 82, 10};
  mergeSort(a, 0, a.size());
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
