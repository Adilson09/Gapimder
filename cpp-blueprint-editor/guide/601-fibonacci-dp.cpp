/*@
title: Dynamic programming basics: Fibonacci three ways
category: Dynamic programming
time: naive O(2ⁿ), memo and table O(n)
space: O(n), or O(1) with two variables
summary: Solve each subproblem once and reuse the answer.
idea: fib(n) = fib(n−1) + fib(n−2). The naive recursion recomputes the same values exponentially often. Memoisation (top-down) stores each result the first time it is computed. Tabulation (bottom-up) fills a table from the smallest case up. Every DP follows the same recipe: define the state, write the recurrence, set the base cases, choose an order that computes dependencies first.
steps:
1. Naive: fib(n) returns n if n < 2, else fib(n − 1) + fib(n − 2).
2. Memo: a global vector memo filled with -1; check it first, and store the result before returning.
3. Table: dp(n + 1); dp[0] = 0, dp[1] = 1; For loop i from 2: dp[i] = dp[i − 1] + dp[i − 2].
4. Count calls with a global counter to see the difference.
pitfalls: Fibonacci numbers overflow int past fib(46); use long long.
@*/
#include <iostream>
#include <vector>
using namespace std;

int calls = 0;
long long fibNaive(int n) {
  calls++;
  if (n < 2) return n;
  return fibNaive(n - 1) + fibNaive(n - 2);
}

vector<long long> memo;
long long fibMemo(int n) {
  calls++;
  if (n < 2) return n;
  if (memo[n] != -1) return memo[n];
  memo[n] = fibMemo(n - 1) + fibMemo(n - 2);
  return memo[n];
}

long long fibTable(int n) {
  vector<long long> dp(n + 1, 0);
  dp[1] = 1;
  for (int i = 2; i <= n; i++) dp[i] = dp[i - 1] + dp[i - 2];
  return dp[n];
}

int main() {
  calls = 0;
  cout << "naive fib(15) = " << fibNaive(15) << " in " << calls << " calls\n";
  memo = vector<long long>(51, -1);
  calls = 0;
  cout << "memo fib(15) = " << fibMemo(15) << " in " << calls << " calls\n";
  cout << "table fib(50) = " << fibTable(50) << "\n";
  return 0;
}
