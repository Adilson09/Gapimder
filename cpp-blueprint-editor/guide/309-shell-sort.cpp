/*@
title: Shell sort
category: Sorting
time: about O(n^1.3) with good gaps
space: O(1)
summary: Insertion sort on elements far apart, with the gap shrinking to 1.
idea: Insertion sort is slow because elements move one place at a time. Shell sort first insertion-sorts elements that are gap apart, so far-away elements jump quickly, then repeats with smaller gaps. The final gap of 1 is a plain insertion sort on data that is now almost sorted.
steps:
1. For loop gap = n / 2 while gap > 0, halving each time.
2. Inside, the insertion sort loop with every 1 replaced by gap: i from gap to n, key = a[i], j = i.
3. While j >= gap && a[j - gap] > key: a[j] = a[j - gap]; j -= gap.
4. a[j] = key.
pitfalls: The halving gap sequence is the simplest, not the fastest; Ciura's 1, 4, 10, 23, 57… is better.
@*/
#include <iostream>
#include <vector>
using namespace std;

void shellSort(vector<int>& a) {
  int n = a.size();
  for (int gap = n / 2; gap > 0; gap /= 2) {
    for (int i = gap; i < n; i++) {
      int key = a[i];
      int j = i;
      while (j >= gap && a[j - gap] > key) {
        a[j] = a[j - gap];
        j -= gap;
      }
      a[j] = key;
    }
  }
}

int main() {
  vector<int> a = {23, 12, 1, 8, 34, 54, 2, 3};
  shellSort(a);
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
