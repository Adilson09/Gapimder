/*@
title: Bit manipulation
category: Bit manipulation
time: O(1) or O(bits)
space: O(1)
summary: Treat an integer as a row of switches and use &, |, ^, ~, << and >>.
idea: x & (1 << k) tests bit k, x | (1 << k) sets it, x & ~(1 << k) clears it, x ^ (1 << k) flips it. x & (x − 1) clears the lowest set bit, so a power of two (one bit set) gives 0, and repeating counts the set bits. XOR cancels equal values, so XOR-ing a list where every value appears twice except one leaves the lonely value. Bitmasks also store small sets compactly.
steps:
1. Use Bitwise AND, OR, XOR, NOT and Shift nodes; set the operator on a Binary operator node.
2. Count bits: count = 0; while x != 0: x &= x − 1; count++.
3. Power of two: x > 0 && (x & (x − 1)) == 0.
4. Single number: r = 0; For each v: r ^= v.
pitfalls: Shifting by the width of the type or more, or shifting negative numbers left, is undefined behaviour.
@*/
#include <iostream>
#include <vector>
using namespace std;

int popcount(int x) {
  int c = 0;
  while (x != 0) {
    x &= x - 1;
    c++;
  }
  return c;
}

bool isPowerOfTwo(int x) { return x > 0 && (x & (x - 1)) == 0; }

int main() {
  int x = 0b101101;
  cout << "x = " << x << ", bits set: " << popcount(x) << "\n";
  cout << "bit 2 set? " << ((x & (1 << 2)) != 0) << ", bit 1 set? " << ((x & (1 << 1)) != 0) << "\n";
  cout << "set bit 1: " << (x | (1 << 1)) << ", clear bit 0: " << (x & ~1) << ", flip bit 5: " << (x ^ (1 << 5)) << "\n";
  cout << "64 power of two? " << isPowerOfTwo(64) << ", 96? " << isPowerOfTwo(96) << "\n";
  vector<int> v = {4, 1, 2, 1, 2};
  int r = 0;
  for (int a : v) r ^= a;
  cout << "the value without a twin: " << r << "\n";
  return 0;
}
