/*@
title: Segment tree (range minimum)
category: Data structures
time: O(log n) query and update, O(n) build
space: O(4n)
summary: A tree of ranges, each node storing the answer for its range.
idea: The root covers the whole array; each node's children cover its left and right halves; leaves are single elements. Each node stores, here, the minimum of its range. A query for [l, r] combines the O(log n) nodes that exactly tile the range; an update changes a leaf and recomputes its ancestors. Any associative operation works: sum, max, gcd and more.
steps:
1. Make a class with n and vector<int> t of size 4n.
2. build(node, lo, hi): if lo == hi, t[node] = a[lo]; otherwise build both children (2·node, 2·node + 1) and set t[node] = min of the two.
3. query(node, lo, hi, l, r): if [lo, hi] lies outside [l, r] return a large value; if inside, return t[node]; otherwise return the min of both children's answers.
4. update(node, lo, hi, pos, val): recurse to the leaf, set it, and recompute on the way back.
pitfalls: Size the array 4n; 2n is not always enough for the recursive layout.
@*/
#include <iostream>
#include <vector>
using namespace std;

class SegTree {
public:
  int n;
  vector<int> t;
  SegTree(const vector<int>& a) {
    n = a.size();
    t = vector<int>(4 * n, 0);
    build(a, 1, 0, n - 1);
  }
  void build(const vector<int>& a, int node, int lo, int hi) {
    if (lo == hi) { t[node] = a[lo]; return; }
    int mid = (lo + hi) / 2;
    build(a, 2 * node, lo, mid);
    build(a, 2 * node + 1, mid + 1, hi);
    t[node] = min(t[2 * node], t[2 * node + 1]);
  }
  int query(int node, int lo, int hi, int l, int r) {
    if (r < lo || hi < l) return 1000000000;
    if (l <= lo && hi <= r) return t[node];
    int mid = (lo + hi) / 2;
    return min(query(2 * node, lo, mid, l, r), query(2 * node + 1, mid + 1, hi, l, r));
  }
  void update(int node, int lo, int hi, int pos, int val) {
    if (lo == hi) { t[node] = val; return; }
    int mid = (lo + hi) / 2;
    if (pos <= mid) update(2 * node, lo, mid, pos, val);
    else update(2 * node + 1, mid + 1, hi, pos, val);
    t[node] = min(t[2 * node], t[2 * node + 1]);
  }
  int rangeMin(int l, int r) { return query(1, 0, n - 1, l, r); }
  void set(int pos, int val) { update(1, 0, n - 1, pos, val); }
};

int main() {
  vector<int> a = {8, 3, 6, 1, 9, 4, 7};
  SegTree st(a);
  cout << "min a[0..2] = " << st.rangeMin(0, 2) << ", min a[2..6] = " << st.rangeMin(2, 6) << "\n";
  st.set(3, 10);
  cout << "after a[3] = 10: min a[2..6] = " << st.rangeMin(2, 6) << "\n";
  return 0;
}
