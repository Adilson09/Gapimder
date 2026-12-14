/*@
title: Fast exponentiation (and modular power)
category: Math
time: O(log e)
space: O(1)
summary: Square the base and halve the exponent: about log₂ e multiplications.
idea: b^e = (b²)^(e/2) when e is even, and b × b^(e−1) when odd. Looking at e in binary: for each bit, square the base, and multiply it into the result when the bit is 1. Taking everything mod m keeps the numbers small; this is the core of RSA, Diffie–Hellman and hashing.
steps:
1. result = 1, b = b % m.
2. While e > 0: if e & 1, result = result * b % m.
3. b = b * b % m; e >>= 1.
4. Return result.
pitfalls: Use long long: b * b overflows int as soon as b passes about 46,000.
@*/
#include <iostream>
using namespace std;

long long powMod(long long b, long long e, long long m) {
  long long result = 1;
  b %= m;
  while (e > 0) {
    if (e & 1) result = result * b % m;
    b = b * b % m;
    e >>= 1;
  }
  return result;
}

int main() {
  cout << "2^10 = " << powMod(2, 10, 1000000007) << "\n";
  cout << "3^200 mod 13 = " << powMod(3, 200, 13) << "\n";
  cout << "7^123456 mod 1000 = " << powMod(7, 123456, 1000) << "\n";
  return 0;
}
