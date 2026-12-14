/*@
title: Rolling hash (Rabin–Karp)
category: Strings
time: O(n + m) expected
space: O(1)
summary: Compare hashes of windows, updating the hash in O(1) as the window slides.
idea: Treat a string as a number in base B modulo a prime M. The hash of the next window is the previous one with the first character removed (subtract its weight B^(m−1)), shifted (multiply by B) and the new character added. Only when the hashes match do we compare the characters, to rule out collisions. Rolling hashes also find duplicate substrings and power plagiarism detectors.
steps:
1. Pick B = 256 and a prime M; compute pw = B^(m−1) mod M.
2. Hash the pattern and the first window: h = (h × B + c) mod M.
3. For each window: if the hashes match and substr equals the pattern, record it.
4. Roll: h = ((h − t[i] × pw) × B + t[i + m]) mod M, adding M to keep it non-negative.
pitfalls: Use long long for the products, and add M before taking % so the result never goes negative.
@*/
#include <iostream>
#include <string>
using namespace std;

int main() {
  string t = "GEEKS FOR GEEKS", p = "GEEK";
  const long long B = 256, M = 101;
  int n = t.size(), m = p.size();
  long long pw = 1;
  for (int i = 0; i < m - 1; i++) pw = pw * B % M;
  long long hp = 0, ht = 0;
  for (int i = 0; i < m; i++) {
    hp = (hp * B + p[i]) % M;
    ht = (ht * B + t[i]) % M;
  }
  for (int i = 0; i + m <= n; i++) {
    if (hp == ht && t.substr(i, m) == p) cout << "match at " << i << "\n";
    if (i + m < n) {
      ht = ((ht - t[i] * pw % M + M) * B + t[i + m]) % M;
    }
  }
  return 0;
}
