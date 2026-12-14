/*@
title: Insertion sort
category: Sorting
time: O(n²), O(n) if nearly sorted
space: O(1)
summary: Take each element and slide it left into its place among the sorted ones.
idea: Like sorting cards in your hand. The prefix a[0..i-1] is sorted; hold a[i] as key, shift every larger element one step right, and drop the key into the gap. It is stable, adaptive, and the fastest simple sort for small or nearly sorted arrays, which is why real library sorts switch to it for short runs.
steps:
1. For loop i from 1 to n.
2. Variables key = a[i] and j = i - 1.
3. While loop on j >= 0 && a[j] > key: set a[j + 1] = a[j], then decrement j.
4. After the while loop, set a[j + 1] = key.
pitfalls: Check j >= 0 before reading a[j]; the && stops before the out-of-range read.
@*/
#include <iostream>
#include <vector>
using namespace std;

void insertionSort(vector<int>& a) {
  for (int i = 1; i < (int)a.size(); i++) {
    int key = a[i];
    int j = i - 1;
    while (j >= 0 && a[j] > key) {
      a[j + 1] = a[j];
      j--;
    }
    a[j + 1] = key;
  }
}

int main() {
  vector<int> a = {12, 11, 13, 5, 6};
  insertionSort(a);
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
