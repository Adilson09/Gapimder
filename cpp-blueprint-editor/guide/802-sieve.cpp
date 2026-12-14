/*@
title: Sieve of Eratosthenes
category: Math
time: O(n log log n)
space: O(n)
summary: List all primes up to n by crossing out multiples.
idea: Start with every number marked prime. The first unmarked number p is prime; cross out its multiples, starting at p² (smaller multiples were already crossed out by smaller primes). Only p up to √n need crossing out. What remains is exactly the primes.
steps:
1. vector<bool> isPrime(n + 1, true); set 0 and 1 to false.
2. For loop p from 2 while p * p <= n: if isPrime[p], inner For loop m from p * p to n step p sets isPrime[m] = false.
3. Collect every i with isPrime[i].
pitfalls: Start crossing at p * p, and loop p only while p * p <= n; both are what make it fast.
@*/
#include <iostream>
#include <vector>
using namespace std;

int main() {
  int n = 60;
  vector<bool> isPrime(n + 1, true);
  isPrime[0] = false;
  isPrime[1] = false;
  for (int p = 2; p * p <= n; p++) {
    if (isPrime[p]) {
      for (int m = p * p; m <= n; m += p) isPrime[m] = false;
    }
  }
  int count = 0;
  for (int i = 2; i <= n; i++) {
    if (isPrime[i]) {
      cout << i << " ";
      count++;
    }
  }
  cout << "\n" << count << " primes up to " << n << "\n";
  return 0;
}
