/*@
title: Greatest common divisor and least common multiple
category: Math
time: O(log min(a, b))
space: O(1)
summary: Euclid: gcd(a, b) = gcd(b, a mod b), until b is 0.
idea: Any common divisor of a and b also divides a mod b, so the pair can shrink without changing the gcd. The remainders fall at least as fast as Fibonacci numbers, so it takes logarithmically many steps. lcm(a, b) = a / gcd(a, b) × b (divide first to avoid overflow). Fractions, modular inverses and rhythm patterns use it.
steps:
1. gcd(a, b): While b != 0: t = a % b; a = b; b = t. Return a.
2. Or recursively: return b == 0 ? a : gcd(b, a % b).
3. lcm(a, b) = a / gcd(a, b) * b.
pitfalls: Multiplying before dividing in lcm can overflow.
@*/
#include <iostream>
using namespace std;

long long gcd(long long a, long long b) {
  while (b != 0) {
    long long t = a % b;
    a = b;
    b = t;
  }
  return a;
}

long long lcm(long long a, long long b) { return a / gcd(a, b) * b; }

int main() {
  cout << "gcd(84, 36) = " << gcd(84, 36) << "\n";
  cout << "lcm(4, 6) = " << lcm(4, 6) << "\n";
  cout << "reduce 42/56 = " << 42 / gcd(42, 56) << "/" << 56 / gcd(42, 56) << "\n";
  return 0;
}
