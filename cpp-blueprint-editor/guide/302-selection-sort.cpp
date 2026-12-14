/*@
title: Selection sort
category: Sorting
time: O(n²)
space: O(1)
summary: Find the smallest remaining element and put it next.
idea: The array is split into a sorted prefix and an unsorted rest. Each round scans the rest for its minimum and swaps it to the front of the rest. It does at most n swaps, which matters when writing is expensive.
steps:
1. For loop i from 0 to n - 1.
2. Variable best = i.
3. Inner For loop j from i + 1 to n: branch on a[j] < a[best] and set best = j.
4. After the inner loop, swap(a[i], a[best]).
pitfalls: Not stable: equal elements can change order.
@*/
#include <iostream>
#include <vector>
using namespace std;

void selectionSort(vector<int>& a) {
  int n = a.size();
  for (int i = 0; i < n - 1; i++) {
    int best = i;
    for (int j = i + 1; j < n; j++) {
      if (a[j] < a[best]) best = j;
    }
    swap(a[i], a[best]);
  }
}

int main() {
  vector<int> a = {64, 25, 12, 22, 11};
  selectionSort(a);
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
