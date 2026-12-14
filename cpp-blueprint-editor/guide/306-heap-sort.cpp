/*@
title: Heap sort
category: Sorting
time: O(n log n)
space: O(1)
summary: Turn the array into a max-heap, then repeatedly move the top to the end.
idea: A max-heap stored in an array keeps every parent >= its children (children of i are 2i+1 and 2i+2). Build one by sifting down every parent from the middle backwards. Then swap the maximum a[0] to the end, shrink the heap by one, and sift the new top down. Guaranteed O(n log n) with no extra memory.
steps:
1. Make siftDown(a, n, i): a While loop that finds the largest of i and its two children inside n.
2. If the largest is i, Break; otherwise swap and continue from the child.
3. Build: For loop i from n / 2 - 1 down to 0, siftDown(a, n, i).
4. Sort: For loop end from n - 1 down to 1: swap(a[0], a[end]), then siftDown(a, end, 0).
pitfalls: Pass the current heap size to siftDown, not a.size(), or the sorted tail gets pulled back in.
@*/
#include <iostream>
#include <vector>
using namespace std;

void siftDown(vector<int>& a, int n, int i) {
  while (true) {
    int big = i, l = 2 * i + 1, r = 2 * i + 2;
    if (l < n && a[l] > a[big]) big = l;
    if (r < n && a[r] > a[big]) big = r;
    if (big == i) break;
    swap(a[i], a[big]);
    i = big;
  }
}

void heapSort(vector<int>& a) {
  int n = a.size();
  for (int i = n / 2 - 1; i >= 0; i--) siftDown(a, n, i);
  for (int end = n - 1; end > 0; end--) {
    swap(a[0], a[end]);
    siftDown(a, end, 0);
  }
}

int main() {
  vector<int> a = {12, 11, 13, 5, 6, 7};
  heapSort(a);
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
