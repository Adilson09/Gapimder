/*@
title: Bubble sort
category: Sorting
time: O(n²), O(n) if already sorted
space: O(1)
summary: Swap neighbours that are out of order until a full pass makes no swap.
idea: Each pass walks the array and swaps every adjacent pair in the wrong order, so the largest remaining element "bubbles" to the end. After pass k the last k elements are final. A flag stops early when a pass swaps nothing, which makes bubble sort fast on nearly sorted data. It is the easiest sort to build, and the slowest in general.
steps:
1. Take the vector by reference.
2. Outer For loop: pass from 0 to n - 1. Inside it, a bool swapped = false.
3. Inner For loop: i from 0 to n - 1 - pass.
4. Branch on a[i] > a[i + 1]: swap(a[i], a[i + 1]) and set swapped = true.
5. After the inner loop, branch on !swapped and Break.
pitfalls: The inner bound n - 1 - pass skips the part that is already sorted; n - 1 alone still works but does extra work.
@*/
#include <iostream>
#include <vector>
using namespace std;

void bubbleSort(vector<int>& a) {
  int n = a.size();
  for (int pass = 0; pass < n - 1; pass++) {
    bool swapped = false;
    for (int i = 0; i < n - 1 - pass; i++) {
      if (a[i] > a[i + 1]) {
        swap(a[i], a[i + 1]);
        swapped = true;
      }
    }
    if (!swapped) break;
  }
}

int main() {
  vector<int> a = {5, 1, 4, 2, 8, 0};
  bubbleSort(a);
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
