/*@
title: Edit distance (Levenshtein)
category: Dynamic programming
time: O(n × m)
space: O(n × m)
summary: The fewest insertions, deletions and substitutions that turn one word into another.
idea: dp[i][j] is the distance between the first i letters of a and the first j of b. Turning a prefix into the empty string costs its length (base cases). Otherwise, if the last letters match the cost is dp[i−1][j−1]; if not, take 1 + the cheapest of delete (dp[i−1][j]), insert (dp[i][j−1]) and replace (dp[i−1][j−1]). Spell checkers rank suggestions by it.
steps:
1. dp as (n + 1) × (m + 1); dp[i][0] = i and dp[0][j] = j.
2. Nested loops: if a[i − 1] == b[j − 1], dp[i][j] = dp[i − 1][j − 1].
3. Otherwise dp[i][j] = 1 + min(dp[i − 1][j], min(dp[i][j − 1], dp[i − 1][j − 1])).
4. Answer dp[n][m].
pitfalls: min takes two arguments; nest it for three.
@*/
#include <iostream>
#include <vector>
#include <string>
using namespace std;

int editDistance(const string& a, const string& b) {
  int n = a.size(), m = b.size();
  vector<vector<int>> dp(n + 1, vector<int>(m + 1, 0));
  for (int i = 0; i <= n; i++) dp[i][0] = i;
  for (int j = 0; j <= m; j++) dp[0][j] = j;
  for (int i = 1; i <= n; i++) {
    for (int j = 1; j <= m; j++) {
      if (a[i - 1] == b[j - 1]) dp[i][j] = dp[i - 1][j - 1];
      else dp[i][j] = 1 + min(dp[i - 1][j], min(dp[i][j - 1], dp[i - 1][j - 1]));
    }
  }
  return dp[n][m];
}

int main() {
  cout << "kitten -> sitting: " << editDistance("kitten", "sitting") << "\n";
  cout << "flaw -> lawn: " << editDistance("flaw", "lawn") << "\n";
  return 0;
}
