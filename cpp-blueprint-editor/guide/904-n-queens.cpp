/*@
title: N-Queens
category: Recursion and backtracking
time: exponential, heavily pruned
space: O(n)
summary: Place one queen per row so that no two attack each other.
idea: Place queens row by row. For each column in the current row, check it is safe — no queen in the same column or on either diagonal — then place, recurse to the next row, and remove. Three boolean arrays make the check O(1): columns, "/" diagonals (row + col) and "\" diagonals (row − col + n − 1). Pruning unsafe columns early is what makes backtracking fast.
steps:
1. Arrays col(n), d1(2n − 1), d2(2n − 1) of false.
2. solve(r): if r == n, count a solution (print the first one) and return.
3. For each column c: if col[c], d1[r + c] or d2[r − c + n − 1] is set, Continue.
4. Mark all three, record pos[r] = c, solve(r + 1), then unmark.
pitfalls: The "\" diagonal index r − c is negative for c > r; offset it by n − 1.
@*/
#include <iostream>
#include <vector>
using namespace std;

int n = 6, solutions = 0;
vector<bool> col, d1, d2;
vector<int> pos;

void solve(int r) {
  if (r == n) {
    solutions++;
    if (solutions == 1) {
      for (int i = 0; i < n; i++) {
        for (int j = 0; j < n; j++) cout << (pos[i] == j ? "Q " : ". ");
        cout << "\n";
      }
    }
    return;
  }
  for (int c = 0; c < n; c++) {
    if (col[c] || d1[r + c] || d2[r - c + n - 1]) continue;
    col[c] = true; d1[r + c] = true; d2[r - c + n - 1] = true;
    pos[r] = c;
    solve(r + 1);
    col[c] = false; d1[r + c] = false; d2[r - c + n - 1] = false;
  }
}

int main() {
  col = vector<bool>(n, false);
  d1 = vector<bool>(2 * n - 1, false);
  d2 = vector<bool>(2 * n - 1, false);
  pos = vector<int>(n, 0);
  solve(0);
  cout << solutions << " solutions for " << n << " queens\n";
  return 0;
}
