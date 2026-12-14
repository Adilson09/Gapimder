/*@
title: Longest common subsequence
category: Dynamic programming
time: O(n × m)
space: O(n × m)
summary: The longest sequence of characters appearing in both strings in order.
idea: dp[i][j] is the LCS length of the first i characters of a and the first j of b. If a[i−1] == b[j−1] that character extends the LCS of the shorter prefixes: dp[i−1][j−1] + 1. Otherwise drop a character from one string: max(dp[i−1][j], dp[i][j−1]). Walking back from dp[n][m] recovers the actual subsequence. diff tools and DNA alignment are built on this.
steps:
1. Make dp as (n + 1) × (m + 1) zeros.
2. Two nested For loops from 1: apply the recurrence above.
3. Reconstruct: i = n, j = m; while both > 0: if the characters match, prepend it and move diagonally; else move towards the larger neighbour.
pitfalls: The table is indexed by prefix length, so a character is a[i − 1], not a[i].
@*/
#include <iostream>
#include <vector>
#include <string>
using namespace std;

int main() {
  string a = "AGGTAB", b = "GXTXAYB";
  int n = a.size(), m = b.size();
  vector<vector<int>> dp(n + 1, vector<int>(m + 1, 0));
  for (int i = 1; i <= n; i++) {
    for (int j = 1; j <= m; j++) {
      if (a[i - 1] == b[j - 1]) dp[i][j] = dp[i - 1][j - 1] + 1;
      else dp[i][j] = max(dp[i - 1][j], dp[i][j - 1]);
    }
  }
  string lcs = "";
  int i = n, j = m;
  while (i > 0 && j > 0) {
    if (a[i - 1] == b[j - 1]) {
      lcs = a.substr(i - 1, 1) + lcs;
      i--;
      j--;
    } else if (dp[i - 1][j] >= dp[i][j - 1]) {
      i--;
    } else {
      j--;
    }
  }
  cout << "LCS length " << dp[n][m] << ": " << lcs << "\n";
  return 0;
}
