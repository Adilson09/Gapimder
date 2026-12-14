/*@
title: Sorting with std::sort and a comparator
category: Sorting
time: O(n log n)
space: O(log n)
summary: Use the library sort, with a lambda to choose the order.
idea: In real code you call std::sort (an introsort: quicksort that falls back to heap sort, with insertion sort for small runs). It takes two iterators, v.begin() and v.end(), and an optional comparator: a function that returns true when its first argument must come first. A lambda is the usual way to write one, for example to sort records by a field.
steps:
1. #include <algorithm>.
2. Make a Call node for sort with the inputs v.begin() and v.end().
3. For a custom order, add a Lambda node taking (const T& a, const T& b) that returns a.field < b.field, and wire it to the third input.
4. Use reverse(v.begin(), v.end()) to flip the order.
pitfalls: The comparator must be a strict "less than": returning true for equal elements is undefined behaviour. std::sort is not stable; use std::stable_sort to keep the order of ties.
@*/
#include <iostream>
#include <vector>
#include <string>
#include <algorithm>
using namespace std;

struct Player {
  string name;
  int score;
};

int main() {
  vector<int> v = {5, 2, 9, 1, 7};
  sort(v.begin(), v.end());
  for (int x : v) cout << x << " ";
  cout << "\n";
  reverse(v.begin(), v.end());
  for (int x : v) cout << x << " ";
  cout << "\n";

  vector<Player> ps = {{"Ada", 90}, {"Linus", 75}, {"Grace", 98}, {"Ken", 81}};
  sort(ps.begin(), ps.end(), [](const Player& a, const Player& b) { return a.score > b.score; });
  for (const Player& p : ps) cout << p.name << " " << p.score << "\n";
  return 0;
}
