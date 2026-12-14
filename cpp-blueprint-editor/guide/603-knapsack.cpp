/*@
title: 0/1 knapsack
category: Dynamic programming
time: O(n × capacity)
space: O(capacity)
summary: Choose items of given weight and value to maximise value within a weight limit.
idea: Let dp[w] be the best value with total weight at most w using the items seen so far. Adding item (wt, val): for every w ≥ wt, dp[w] = max(dp[w], dp[w − wt] + val). Going through w from high to low ensures each item is used at most once (going low to high gives the unbounded version, where items repeat).
steps:
1. dp = vector(cap + 1, 0).
2. For loop over the items i.
3. Inner For loop w from cap down to wt[i]: dp[w] = max(dp[w], dp[w − wt[i]] + val[i]).
4. dp[cap] is the answer.
pitfalls: Iterating w upwards silently turns it into the unbounded knapsack.
@*/
#include <iostream>
#include <vector>
using namespace std;

int main() {
  vector<int> wt = {1, 3, 4, 5};
  vector<int> val = {1, 4, 5, 7};
  int cap = 7;
  vector<int> dp(cap + 1, 0);
  for (int i = 0; i < (int)wt.size(); i++) {
    for (int w = cap; w >= wt[i]; w--) {
      dp[w] = max(dp[w], dp[w - wt[i]] + val[i]);
    }
  }
  cout << "best value with capacity " << cap << ": " << dp[cap] << "\n";
  return 0;
}
