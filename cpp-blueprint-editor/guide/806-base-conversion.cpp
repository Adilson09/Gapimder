/*@
title: Number bases (binary, hex, any base)
category: Math
time: O(digits)
space: O(digits)
summary: Peel off digits with % base and / base; rebuild with value × base + digit.
idea: The last digit of n in base b is n % b, and n / b removes it, so repeating gives the digits from right to left. Going back, read digits left to right and accumulate value = value × b + digit (Horner's rule). Digits above 9 use letters.
steps:
1. toBase(n, b): if n == 0 return "0"; while n > 0: prepend digits[n % b]; n /= b.
2. fromBase(s, b): v = 0; For each character: d = its digit value; v = v * b + d.
pitfalls: Prepend, not append, when peeling digits, or the result comes out reversed.
@*/
#include <iostream>
#include <string>
using namespace std;

string toBase(int n, int b) {
  string digits = "0123456789ABCDEF";
  if (n == 0) return "0";
  string out = "";
  while (n > 0) {
    out = digits.substr(n % b, 1) + out;
    n /= b;
  }
  return out;
}

int fromBase(const string& s, int b) {
  int v = 0;
  for (char c : s) {
    int d = (c >= '0' && c <= '9') ? c - '0' : c - 'A' + 10;
    v = v * b + d;
  }
  return v;
}

int main() {
  cout << "255 = " << toBase(255, 2) << " (bin) = " << toBase(255, 16) << " (hex)\n";
  cout << "1011 (bin) = " << fromBase("1011", 2) << ", 7F (hex) = " << fromBase("7F", 16) << "\n";
  return 0;
}
