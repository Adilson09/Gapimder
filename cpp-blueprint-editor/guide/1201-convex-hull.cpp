/*@
title: Geometry: cross product and convex hull
category: Geometry
time: O(n log n)
space: O(n)
summary: The cross product tells left from right; the hull keeps only left turns.
idea: For points O, A, B, cross(O, A, B) = (A − O) × (B − O) is positive for a counter-clockwise turn, negative for clockwise, and zero when collinear. It is the basis of most 2D geometry. Andrew's monotone chain sorts points by x, then builds the lower hull left to right and the upper hull right to left, popping the last point while it does not make a left turn. Together they form the convex hull, the rubber band around the points.
steps:
1. struct P {x, y}; cross(o, a, b) = (a.x − o.x)(b.y − o.y) − (a.y − o.y)(b.x − o.x).
2. Sort the points by x, then y.
3. Lower hull: For each point: while the hull has 2+ points and cross(h[k−2], h[k−1], p) <= 0, pop_back; push p.
4. Upper hull: the same over the points in reverse, starting from the lower hull's size + 1.
5. Remove the last point (it repeats the first).
pitfalls: Use <= 0 to drop collinear points; < 0 keeps them on the hull's edges.
@*/
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

struct P { int x, y; };

long long cross(const P& o, const P& a, const P& b) {
  return (long long)(a.x - o.x) * (b.y - o.y) - (long long)(a.y - o.y) * (b.x - o.x);
}

int main() {
  vector<P> pts = {{0, 3}, {2, 2}, {1, 1}, {2, 1}, {3, 0}, {0, 0}, {3, 3}, {1, 2}};
  sort(pts.begin(), pts.end(), [](const P& a, const P& b) { return a.x < b.x || (a.x == b.x && a.y < b.y); });
  vector<P> h;
  for (const P& p : pts) {
    while (h.size() >= 2 && cross(h[h.size() - 2], h[h.size() - 1], p) <= 0) h.pop_back();
    h.push_back(p);
  }
  int lower = h.size() + 1;
  for (int i = pts.size() - 2; i >= 0; i--) {
    while ((int)h.size() >= lower && cross(h[h.size() - 2], h[h.size() - 1], pts[i]) <= 0) h.pop_back();
    h.push_back(pts[i]);
  }
  h.pop_back();
  cout << "hull:";
  for (const P& p : h) cout << " (" << p.x << "," << p.y << ")";
  cout << "\n";
  return 0;
}
