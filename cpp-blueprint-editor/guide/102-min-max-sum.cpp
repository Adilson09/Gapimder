/*@
title: Minimum, maximum, sum and average
category: Foundations
time: O(n)
space: O(1)
summary: One pass over the data, keeping running results in variables.
idea: Many algorithms are an accumulator: a variable that starts at a neutral value and is updated once per element. The sum starts at 0, the minimum and maximum start at the first element. After the loop the variables hold the answer.
steps:
1. Add variables lo and hi set to a[0], and total set to 0.
2. Add a For each node over the vector; name the element x.
3. In the body, add x to total with a Set += node.
4. Branch on x < lo and set lo = x; branch on x > hi and set hi = x.
5. After the loop, print the results; divide total by the size as a double for the average.
pitfalls: Starting lo at 0 gives a wrong minimum when every value is positive. Start from the first element instead. Use double for the average, or integer division drops the fraction.
@*/
#include <iostream>
#include <vector>
using namespace std;

int main() {
  vector<int> a = {4, 8, 15, 16, 23, 42};
  int lo = a[0], hi = a[0], total = 0;
  for (int x : a) {
    total += x;
    if (x < lo) lo = x;
    if (x > hi) hi = x;
  }
  double avg = (double)total / a.size();
  cout << "min " << lo << ", max " << hi << ", sum " << total << ", average " << avg << "\n";
  return 0;
}
