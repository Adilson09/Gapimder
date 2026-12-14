/*@
title: Coin change (fewest coins and number of ways)
category: Dynamic programming
time: O(amount × coins)
space: O(amount)
summary: Build answers for every amount from 0 up to the target.
idea: Let best[a] be the fewest coins that make amount a. For each coin c ≤ a, using c last leaves a − c, so best[a] = min(best[a − c] + 1). Counting the number of ways is a different loop order: loop coins on the outside so each combination is counted once, and ways[a] += ways[a − c]. Greedy (largest coin first) fails for coin sets like {1, 3, 4}; DP is always right.
steps:
1. best = vector(amount + 1, INF), best[0] = 0.
2. For loop a from 1 to amount; inner For each coin c: if c <= a and best[a − c] + 1 < best[a], update.
3. ways = vector(amount + 1, 0), ways[0] = 1.
4. Outer For each coin c; inner loop a from c to amount: ways[a] += ways[a − c].
pitfalls: Swapping the loops in the counting version counts orderings (1+2 and 2+1) separately.
@*/
#include <iostream>
#include <vector>
using namespace std;

int main() {
  vector<int> coins = {1, 3, 4};
  int amount = 6;
  const int INF = 1000000;
  vector<int> best(amount + 1, INF);
  best[0] = 0;
  for (int a = 1; a <= amount; a++) {
    for (int c : coins) {
      if (c <= a && best[a - c] + 1 < best[a]) best[a] = best[a - c] + 1;
    }
  }
  cout << "fewest coins for " << amount << ": " << best[amount] << "\n";
  vector<long long> ways(amount + 1, 0);
  ways[0] = 1;
  for (int c : coins) {
    for (int a = c; a <= amount; a++) ways[a] += ways[a - c];
  }
  cout << "ways to make " << amount << ": " << ways[amount] << "\n";
  return 0;
}
