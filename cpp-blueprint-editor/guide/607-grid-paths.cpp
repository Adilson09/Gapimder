/*@
title: Grid DP (minimum path sum)
category: Dynamic programming
time: O(rows × cols)
space: O(rows × cols)
summary: Cheapest route from the top-left to the bottom-right, moving only right or down.
idea: The cheapest way into a cell comes either from above or from the left, so dp[r][c] = cost[r][c] + min(dp[r−1][c], dp[r][c−1]). The first row and column have only one way in. Filling the table row by row guarantees both neighbours are ready. The same shape counts lattice paths, finds the largest square of ones, and more.
steps:
1. dp the same size as the grid; dp[0][0] = cost[0][0].
2. Fill the first row from the left, and the first column from above.
3. Nested loops from (1, 1): dp[r][c] = cost[r][c] + min(dp[r − 1][c], dp[r][c − 1]).
4. Answer dp[R − 1][C − 1].
pitfalls: Handle the first row and column separately; they have one neighbour, not two.
@*/
#include <iostream>
#include <vector>
using namespace std;

int main() {
  vector<vector<int>> cost = {{1, 3, 1, 2}, {1, 5, 1, 9}, {4, 2, 1, 1}};
  int R = cost.size(), C = cost[0].size();
  vector<vector<int>> dp(R, vector<int>(C, 0));
  dp[0][0] = cost[0][0];
  for (int c = 1; c < C; c++) dp[0][c] = dp[0][c - 1] + cost[0][c];
  for (int r = 1; r < R; r++) dp[r][0] = dp[r - 1][0] + cost[r][0];
  for (int r = 1; r < R; r++) {
    for (int c = 1; c < C; c++) {
      dp[r][c] = cost[r][c] + min(dp[r - 1][c], dp[r][c - 1]);
    }
  }
  cout << "minimum path sum: " << dp[R - 1][C - 1] << "\n";
  return 0;
}
