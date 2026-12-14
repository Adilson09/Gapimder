/*@
title: Binary search on the answer
category: Searching
time: O(log range × cost of check)
space: O(1)
summary: When "is x enough?" flips from no to yes once, binary search over x.
idea: Many problems ask for the smallest x that satisfies a condition, where every larger x also satisfies it. Write a yes/no check, then binary search the range of possible answers. Here: the integer square root (largest r with r*r <= n), and the smallest page limit that lets workers split a list of books.
steps:
1. Write the check as its own function returning bool.
2. Set lo and hi to the smallest and largest possible answers.
3. While lo < hi: mid = lo + (hi - lo) / 2; if check(mid) set hi = mid, else lo = mid + 1.
4. lo is the smallest x for which the check is true.
pitfalls: When searching for the largest x instead, round mid up (lo + (hi - lo + 1) / 2) or the loop never ends.
@*/
#include <iostream>
#include <vector>
using namespace std;

int isqrt(int n) {
  int lo = 0, hi = n;
  while (lo < hi) {
    int mid = lo + (hi - lo + 1) / 2;
    if ((long long)mid * mid <= n) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

bool canSplit(const vector<int>& pages, int workers, int limit) {
  int used = 1, cur = 0;
  for (int p : pages) {
    if (p > limit) return false;
    if (cur + p > limit) {
      used++;
      cur = 0;
    }
    cur += p;
  }
  return used <= workers;
}

int minLimit(const vector<int>& pages, int workers) {
  int lo = 1, hi = 0;
  for (int p : pages) hi += p;
  while (lo < hi) {
    int mid = lo + (hi - lo) / 2;
    if (canSplit(pages, workers, mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

int main() {
  cout << "isqrt(99) = " << isqrt(99) << ", isqrt(100) = " << isqrt(100) << "\n";
  vector<int> pages = {12, 34, 67, 90};
  cout << "2 workers need a limit of " << minLimit(pages, 2) << " pages\n";
  return 0;
}
