/*@
title: Substring search (Knuth–Morris–Pratt)
category: Strings
time: O(n + m)
space: O(m)
summary: Find every occurrence of a pattern without ever moving backwards in the text.
idea: The failure table fail[i] is the length of the longest proper prefix of the pattern that is also a suffix of pattern[0..i]. When a mismatch happens after k matched characters, the pattern can slide so that fail[k − 1] characters stay matched, instead of restarting from scratch. Building the table uses the same idea on the pattern itself. The naive search is O(n × m) in the worst case.
steps:
1. Build fail: k = 0; for i from 1: while k > 0 and p[i] != p[k], k = fail[k − 1]; if they match, k++; fail[i] = k.
2. Search: k = 0; for each i in the text: while k > 0 and t[i] != p[k], k = fail[k − 1]; if they match, k++.
3. If k == m: report a match at i − m + 1 and set k = fail[k − 1].
pitfalls: The inner while, not an if, is what keeps it correct when several fallbacks are needed.
@*/
#include <iostream>
#include <vector>
#include <string>
using namespace std;

vector<int> kmpSearch(const string& t, const string& p) {
  int m = p.size();
  vector<int> fail(m, 0);
  int k = 0;
  for (int i = 1; i < m; i++) {
    while (k > 0 && p[i] != p[k]) k = fail[k - 1];
    if (p[i] == p[k]) k++;
    fail[i] = k;
  }
  vector<int> found;
  k = 0;
  for (int i = 0; i < (int)t.size(); i++) {
    while (k > 0 && t[i] != p[k]) k = fail[k - 1];
    if (t[i] == p[k]) k++;
    if (k == m) {
      found.push_back(i - m + 1);
      k = fail[k - 1];
    }
  }
  return found;
}

int main() {
  string text = "abababcabababcab", pat = "ababc";
  vector<int> at = kmpSearch(text, pat);
  cout << "\"" << pat << "\" found at:";
  for (int i : at) cout << " " << i;
  cout << "\n";
  return 0;
}
