/*@
title: Prime factorisation and divisors
category: Math
time: O(√n)
space: O(log n)
summary: Divide out each factor from 2 upwards while d × d ≤ n.
idea: Try d = 2, 3, 4… While d divides n, record it and divide it out; composite d never divide because their prime factors are already gone. Once d × d > n, whatever is left above 1 is a prime. Divisors come in pairs (d, n / d), so listing them also needs only d up to √n.
steps:
1. For loop d from 2 while d * d <= n: While n % d == 0, record d and set n /= d.
2. After the loop, if n > 1, record n.
3. Divisors: For d from 1 while d * d <= n: if n % d == 0, record d and n / d (once if they are equal).
pitfalls: Forgetting the leftover prime after the loop misses the largest factor.
@*/
#include <iostream>
#include <vector>
using namespace std;

int main() {
  int n = 360;
  int m = n;
  cout << n << " =";
  for (int d = 2; d * d <= m; d++) {
    while (m % d == 0) {
      cout << " " << d;
      m /= d;
    }
  }
  if (m > 1) cout << " " << m;
  cout << "\n";
  int k = 36;
  vector<int> small, large;
  for (int d = 1; d * d <= k; d++) {
    if (k % d == 0) {
      small.push_back(d);
      if (d != k / d) large.push_back(k / d);
    }
  }
  cout << "divisors of " << k << ":";
  for (int d : small) cout << " " << d;
  for (int i = large.size() - 1; i >= 0; i--) cout << " " << large[i];
  cout << "\n";
  return 0;
}
