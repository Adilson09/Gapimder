/*@
title: Greedy: making change and fractional knapsack
category: Greedy
time: O(n log n)
space: O(n)
summary: Take as much as possible of the best option, then the next best.
idea: With "canonical" coin systems such as 1, 5, 10, 25, always taking the largest coin that fits gives the fewest coins. (With 1, 3, 4 it does not — see the coin change DP.) The fractional knapsack, where items can be split, is solved exactly by taking items in order of value per kilogram and cutting the last one to fit.
steps:
1. Change: For each coin from largest to smallest: count = amount / coin; amount %= coin.
2. Fractional knapsack: sort items by value / weight, descending.
3. For each item: if it fits, take it whole; otherwise take the fraction cap / weight and stop.
pitfalls: Greedy change is only optimal for some coin sets; check before relying on it.
@*/
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

struct Item { double w, v; };

int main() {
  vector<int> coins = {25, 10, 5, 1};
  int amount = 289;
  cout << amount << " cents:";
  for (int c : coins) {
    int k = amount / c;
    amount %= c;
    if (k > 0) cout << " " << k << "x" << c;
  }
  cout << "\n";

  vector<Item> items = {{10, 60}, {20, 100}, {30, 120}};
  sort(items.begin(), items.end(), [](const Item& a, const Item& b) { return a.v / a.w > b.v / b.w; });
  double cap = 50, total = 0;
  for (const Item& it : items) {
    if (cap <= 0) break;
    double take = min(it.w, cap);
    total += take / it.w * it.v;
    cap -= take;
  }
  cout << "fractional knapsack value: " << total << "\n";
  return 0;
}
