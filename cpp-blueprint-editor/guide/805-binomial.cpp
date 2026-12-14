/*@
title: Binomial coefficients (Pascal's triangle)
category: Math
time: O(n²) for the triangle
space: O(n²)
summary: C(n, k) = C(n−1, k−1) + C(n−1, k), the number of ways to choose k of n.
idea: Choosing k items from n either includes the last item (choose k − 1 of the remaining n − 1) or not (choose k of n − 1). That recurrence fills Pascal's triangle row by row with only additions, so it never overflows before the answer does. Probability, combinatorics and polynomial expansion all use it.
steps:
1. C as (n + 1) × (n + 1) zeros.
2. For loop i from 0 to n: C[i][0] = C[i][i] = 1.
3. Inner For loop j from 1 to i − 1: C[i][j] = C[i − 1][j − 1] + C[i − 1][j].
4. Print rows to see the triangle.
pitfalls: The factorial formula n! / (k!(n−k)!) overflows long before the result does.
@*/
#include <iostream>
#include <vector>
using namespace std;

int main() {
  int n = 6;
  vector<vector<long long>> C(n + 1, vector<long long>(n + 1, 0));
  for (int i = 0; i <= n; i++) {
    C[i][0] = 1;
    C[i][i] = 1;
    for (int j = 1; j < i; j++) C[i][j] = C[i - 1][j - 1] + C[i - 1][j];
  }
  for (int i = 0; i <= n; i++) {
    for (int j = 0; j <= i; j++) cout << C[i][j] << " ";
    cout << "\n";
  }
  cout << "C(6, 2) = " << C[6][2] << "\n";
  return 0;
}
