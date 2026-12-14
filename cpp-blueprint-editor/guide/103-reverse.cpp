/*@
title: Reverse in place
category: Foundations
time: O(n)
space: O(1)
summary: Swap the ends and walk two indices towards the middle.
idea: Two indices start at both ends. Swap the elements they point at, then move both inwards. When they meet, every element has been swapped with its mirror. No second vector is needed.
steps:
1. Make a function that takes the vector by reference (vector<int>&), so the caller sees the change.
2. Add variables i = 0 and j = size - 1.
3. Add a While loop with condition i < j.
4. In the body, call swap(a[i], a[j]), then increment i and decrement j.
pitfalls: Pass by reference. Taking the vector by value reverses a copy and leaves the caller's vector unchanged.
@*/
#include <iostream>
#include <vector>
using namespace std;

void reverseInPlace(vector<int>& a) {
  int i = 0, j = (int)a.size() - 1;
  while (i < j) {
    swap(a[i], a[j]);
    i++;
    j--;
  }
}

int main() {
  vector<int> a = {1, 2, 3, 4, 5};
  reverseInPlace(a);
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
