/*@
title: Generating permutations
category: Recursion and backtracking
time: O(n × n!)
space: O(n)
summary: Fix each unused element in the next position, recurse, then undo.
idea: Backtracking builds a solution one choice at a time. For permutations, position k can hold any element not used yet: mark it used, append it, recurse to position k + 1, then remove it and unmark it (the "undo" that makes backtracking work). When every position is filled, print the permutation.
steps:
1. Global or reference state: vector<int> cur, vector<bool> used.
2. permute(items): if cur.size() == items.size(), print cur and return.
3. For loop i over the items: if used[i], Continue; used[i] = true; cur.push_back(items[i]); permute(items); cur.pop_back(); used[i] = false.
pitfalls: Forgetting the undo step leaves state behind, and later branches see wrong choices.
@*/
#include <iostream>
#include <vector>
using namespace std;

vector<int> cur;
vector<bool> used;
int count = 0;

void permute(const vector<int>& items) {
  if (cur.size() == items.size()) {
    for (int x : cur) cout << x;
    cout << " ";
    count++;
    return;
  }
  for (int i = 0; i < (int)items.size(); i++) {
    if (used[i]) continue;
    used[i] = true;
    cur.push_back(items[i]);
    permute(items);
    cur.pop_back();
    used[i] = false;
  }
}

int main() {
  vector<int> items = {1, 2, 3, 4};
  used = vector<bool>(items.size(), false);
  permute(items);
  cout << "\n" << count << " permutations\n";
  return 0;
}
