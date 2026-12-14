/*@
title: Lower bound and upper bound
category: Searching
time: O(log n)
space: O(1)
summary: The first position where a value could be inserted and keep the order.
idea: lower_bound finds the first element >= x; upper_bound the first element > x. Their difference counts how many times x occurs. Use a half-open range [lo, hi): if a[mid] < x the answer is right of mid, otherwise mid itself might be the answer, so hi = mid. The loop ends when lo == hi.
steps:
1. Add variables lo = 0 and hi = size (not size - 1).
2. While lo < hi: mid = lo + (hi - lo) / 2.
3. Branch on a[mid] < x: True sets lo = mid + 1, False sets hi = mid.
4. Return lo.
5. For upper bound, change the condition to a[mid] <= x.
pitfalls: Mixing the closed range of plain binary search with the half-open range here is the usual source of endless loops.
@*/
#include <iostream>
#include <vector>
using namespace std;

int lowerBound(const vector<int>& a, int x) {
  int lo = 0, hi = a.size();
  while (lo < hi) {
    int mid = lo + (hi - lo) / 2;
    if (a[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

int upperBound(const vector<int>& a, int x) {
  int lo = 0, hi = a.size();
  while (lo < hi) {
    int mid = lo + (hi - lo) / 2;
    if (a[mid] <= x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

int main() {
  vector<int> a = {1, 2, 4, 4, 4, 7, 9};
  cout << "lower_bound(4) = " << lowerBound(a, 4) << "\n";
  cout << "upper_bound(4) = " << upperBound(a, 4) << "\n";
  cout << "count of 4 = " << upperBound(a, 4) - lowerBound(a, 4) << "\n";
  cout << "insert 5 at " << lowerBound(a, 5) << "\n";
  return 0;
}
