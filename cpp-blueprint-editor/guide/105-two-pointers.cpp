/*@
title: Two pointers (pair with a given sum)
category: Foundations
time: O(n)
space: O(1)
summary: In a sorted array, move a left and a right index towards each other to find a pair.
idea: With the array sorted, look at a[l] + a[r]. If it is too small, the only way to grow it is to move l right. If it is too big, move r left. Each step discards one element for good, so the search is linear instead of trying all n² pairs.
steps:
1. Add variables l = 0 and r = size - 1.
2. Add a While loop on l < r.
3. In the body, add a variable s = a[l] + a[r].
4. Branch on s == target: print the pair and Return.
5. On False, branch on s < target: True increments l, False decrements r.
6. After the loop, print that no pair exists.
pitfalls: Only correct on sorted input. Sort first if needed (O(n log n)).
@*/
#include <iostream>
#include <vector>
using namespace std;

void pairWithSum(const vector<int>& a, int target) {
  int l = 0, r = (int)a.size() - 1;
  while (l < r) {
    int s = a[l] + a[r];
    if (s == target) {
      cout << target << " = " << a[l] << " + " << a[r] << "\n";
      return;
    } else if (s < target) {
      l++;
    } else {
      r--;
    }
  }
  cout << "no pair sums to " << target << "\n";
}

int main() {
  vector<int> a = {1, 3, 4, 6, 8, 11, 15};
  pairWithSum(a, 14);
  pairWithSum(a, 2);
  return 0;
}
