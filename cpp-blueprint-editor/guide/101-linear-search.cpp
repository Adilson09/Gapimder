/*@
title: Linear search
category: Foundations
time: O(n)
space: O(1)
summary: Look at every element in turn until you find the one you want.
idea: The simplest search there is. It works on any sequence, sorted or not, because it makes no assumptions: it checks position 0, then 1, then 2, and stops at the first match. If it reaches the end, the value is not there, which we report as -1.
steps:
1. Make a function that takes the vector and the target, and returns an int.
2. Loop an index i from 0 up to the size.
3. Inside the loop, branch on a[i] == target; on True, return i.
4. After the loop (its Completed pin), return -1.
pitfalls: Compare i against the size as an int, or cast size() to int, so an empty vector does not wrap around.
@*/
#include <iostream>
#include <vector>
using namespace std;

int linearSearch(const vector<int>& a, int target) {
  for (int i = 0; i < (int)a.size(); i++) {
    if (a[i] == target) return i;
  }
  return -1;
}

int main() {
  vector<int> a = {7, 3, 9, 4, 1};
  cout << "index of 9: " << linearSearch(a, 9) << "\n";
  cout << "index of 5: " << linearSearch(a, 5) << "\n";
  return 0;
}
