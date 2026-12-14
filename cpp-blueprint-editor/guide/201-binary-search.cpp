/*@
title: Binary search
category: Searching
time: O(log n)
space: O(1)
summary: Halve a sorted range at every step until the target is found or the range is empty.
idea: Keep a range [lo, hi] that must contain the target if it exists. Look at the middle: if it is the target, done; if it is smaller, the target can only be to the right, so lo = mid + 1; otherwise hi = mid - 1. Each step halves the range, so a million elements take about 20 steps.
steps:
1. Add variables lo = 0 and hi = size - 1.
2. Add a While loop on lo <= hi.
3. In the body, add mid = lo + (hi - lo) / 2.
4. Branch on a[mid] == target: return mid.
5. On False, branch on a[mid] < target: True sets lo = mid + 1, False sets hi = mid - 1.
6. After the loop, return -1.
pitfalls: Write mid as lo + (hi - lo) / 2, not (lo + hi) / 2, which can overflow on huge arrays. The input must be sorted.
@*/
#include <iostream>
#include <vector>
using namespace std;

int binarySearch(const vector<int>& a, int target) {
  int lo = 0, hi = (int)a.size() - 1;
  while (lo <= hi) {
    int mid = lo + (hi - lo) / 2;
    if (a[mid] == target) return mid;
    if (a[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}

int main() {
  vector<int> a = {2, 5, 8, 12, 16, 23, 38, 56, 72, 91};
  cout << "23 at " << binarySearch(a, 23) << "\n";
  cout << "2 at " << binarySearch(a, 2) << "\n";
  cout << "40 at " << binarySearch(a, 40) << "\n";
  return 0;
}
