/*@
title: Longest increasing subsequence
category: Dynamic programming
time: O(n²) simple, O(n log n) with binary search
space: O(n)
summary: The longest run of elements, not necessarily adjacent, that strictly increases.
idea: Simple DP: len[i] is the longest increasing subsequence ending at i, which is 1 + the best len[j] over earlier j with a[j] < a[i]. Faster: keep tails[k], the smallest possible last element of an increasing subsequence of length k + 1. Each new x replaces the first tail ≥ x (found with binary search) or extends the list. The final list length is the answer.
steps:
1. O(n²): len = vector(n, 1); for i, for j < i: if a[j] < a[i], len[i] = max(len[i], len[j] + 1).
2. O(n log n): tails empty; For each x: pos = lowerBound(tails, x).
3. If pos == tails.size(), push_back(x); else tails[pos] = x.
4. The answer is tails.size().
pitfalls: tails is not itself an increasing subsequence of the input; only its length is meaningful.
@*/
#include <iostream>
#include <vector>
using namespace std;

int lisQuadratic(const vector<int>& a) {
  int n = a.size(), best = 0;
  vector<int> len(n, 1);
  for (int i = 0; i < n; i++) {
    for (int j = 0; j < i; j++) {
      if (a[j] < a[i]) len[i] = max(len[i], len[j] + 1);
    }
    best = max(best, len[i]);
  }
  return best;
}

int lisFast(const vector<int>& a) {
  vector<int> tails;
  for (int x : a) {
    int lo = 0, hi = tails.size();
    while (lo < hi) {
      int mid = (lo + hi) / 2;
      if (tails[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    if (lo == (int)tails.size()) tails.push_back(x);
    else tails[lo] = x;
  }
  return tails.size();
}

int main() {
  vector<int> a = {10, 9, 2, 5, 3, 7, 101, 18, 4, 20};
  cout << "LIS length: " << lisQuadratic(a) << " (O(n^2)), " << lisFast(a) << " (O(n log n))\n";
  return 0;
}
