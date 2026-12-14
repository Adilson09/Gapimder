/*@
title: Greedy: interval scheduling and merging intervals
category: Greedy
time: O(n log n)
space: O(n)
summary: Sort, then make the locally best choice once per item.
idea: A greedy algorithm commits to the best-looking choice and never revisits it; it is correct only when an exchange argument shows that choice is always safe. To fit the most non-overlapping meetings in one room, sort by end time and take each meeting that starts after the last one taken ended: finishing earliest leaves the most room. To merge overlapping intervals, sort by start and extend the last merged interval while the next one overlaps it.
steps:
1. Store intervals as struct {s, e}; sort with a lambda comparing e (scheduling) or s (merging).
2. Scheduling: lastEnd = −∞; For each interval: if s >= lastEnd, take it and set lastEnd = e.
3. Merging: For each interval: if out is empty or s > out.back().e, push it; otherwise out.back().e = max(out.back().e, e).
pitfalls: Sorting by start time instead of end time makes the scheduling greedy wrong.
@*/
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

struct Interval { int s, e; };

int main() {
  vector<Interval> meetings = {{1, 4}, {3, 5}, {0, 6}, {5, 7}, {3, 9}, {5, 9}, {6, 10}, {8, 11}, {8, 12}, {2, 14}, {12, 16}};
  sort(meetings.begin(), meetings.end(), [](const Interval& a, const Interval& b) { return a.e < b.e; });
  int lastEnd = -1, taken = 0;
  for (const Interval& m : meetings) {
    if (m.s >= lastEnd) {
      cout << "[" << m.s << ", " << m.e << ") ";
      lastEnd = m.e;
      taken++;
    }
  }
  cout << "\n" << taken << " meetings fit\n";

  vector<Interval> iv = {{8, 10}, {1, 3}, {15, 18}, {2, 6}};
  sort(iv.begin(), iv.end(), [](const Interval& a, const Interval& b) { return a.s < b.s; });
  vector<Interval> out;
  for (const Interval& x : iv) {
    if (out.empty() || x.s > out.back().e) out.push_back(x);
    else out.back().e = max(out.back().e, x.e);
  }
  for (const Interval& x : out) cout << "[" << x.s << ", " << x.e << "] ";
  cout << "\n";
  return 0;
}
