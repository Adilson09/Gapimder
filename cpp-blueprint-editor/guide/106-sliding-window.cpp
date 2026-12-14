/*@
title: Sliding window
category: Foundations
time: O(n)
space: O(1)
summary: Keep a running result for a window of k elements and slide it one step at a time.
idea: The sum of a[i..i+k-1] and the sum of a[i+1..i+k] share k-1 elements. So instead of re-adding the window each time, add the element that enters and subtract the one that leaves. The same idea, with a variable-size window, finds the longest substring without repeats, the smallest subarray with a given sum, and so on.
steps:
1. Sum the first k elements into window with a For loop.
2. Set best = window.
3. Loop i from k to n: Set window += a[i] - a[i - k], then set best to max(best, window).
4. Print best.
pitfalls: Check that k is not larger than n before the first loop.
@*/
#include <iostream>
#include <vector>
using namespace std;

int maxWindowSum(const vector<int>& a, int k) {
  int window = 0;
  for (int i = 0; i < k; i++) window += a[i];
  int best = window;
  for (int i = k; i < (int)a.size(); i++) {
    window += a[i] - a[i - k];
    best = max(best, window);
  }
  return best;
}

int main() {
  vector<int> a = {2, 1, 5, 1, 3, 2, 9, 1};
  cout << "best sum of 3 in a row: " << maxWindowSum(a, 3) << "\n";
  return 0;
}
