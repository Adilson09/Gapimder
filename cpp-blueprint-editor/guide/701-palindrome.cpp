/*@
title: Palindromes
category: Strings
time: O(n) check, O(n²) longest
space: O(1)
summary: Read the same forwards and backwards: compare from both ends.
idea: To check a palindrome, walk two indices inwards and compare. To find the longest palindromic substring, "expand around the centre": each palindrome has a centre (a letter, or the gap between two letters); grow outwards while the ends match. There are 2n − 1 centres and each expansion is O(n).
steps:
1. isPal(s): i = 0, j = n − 1; while i < j: if s[i] != s[j] return false; i++, j--. Return true.
2. expand(s, l, r): while l >= 0, r < n and s[l] == s[r]: l--, r++. Return the length r − l − 1.
3. For each i, try expand(s, i, i) and expand(s, i, i + 1); keep the longest and where it starts.
pitfalls: Remember the even-length centres between letters, or "abba" is missed.
@*/
#include <iostream>
#include <string>
using namespace std;

bool isPal(const string& s) {
  int i = 0, j = (int)s.size() - 1;
  while (i < j) {
    if (s[i] != s[j]) return false;
    i++;
    j--;
  }
  return true;
}

int expand(const string& s, int l, int r) {
  while (l >= 0 && r < (int)s.size() && s[l] == s[r]) {
    l--;
    r++;
  }
  return r - l - 1;
}

string longestPal(const string& s) {
  int bestLen = 0, bestStart = 0;
  for (int i = 0; i < (int)s.size(); i++) {
    int a = expand(s, i, i), b = expand(s, i, i + 1);
    int len = max(a, b);
    if (len > bestLen) {
      bestLen = len;
      bestStart = i - (len - 1) / 2;
    }
  }
  return s.substr(bestStart, bestLen);
}

int main() {
  cout << "racecar: " << isPal("racecar") << ", rocket: " << isPal("rocket") << "\n";
  cout << "longest in forgeeksskeegfor: " << longestPal("forgeeksskeegfor") << "\n";
  return 0;
}
