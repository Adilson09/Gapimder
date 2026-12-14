/*@
title: Union-find (disjoint set union)
category: Data structures
time: almost O(1) per operation
space: O(n)
summary: Track which elements are in the same group, merging groups as you go.
idea: Each element points to a parent; following parents leads to the group's root, its representative. find(x) returns the root; unite(a, b) points one root at the other. Two tricks make it nearly constant time: path compression (point nodes straight at the root while finding) and union by size (hang the smaller tree under the larger). Used in Kruskal's algorithm, connectivity queries and image segmentation.
steps:
1. Make a class with vectors parent (parent[i] = i) and size (all 1).
2. find(x): if parent[x] == x return x; otherwise parent[x] = find(parent[x]) and return it.
3. unite(a, b): a = find(a), b = find(b); if equal return false; make a the larger; parent[b] = a; size[a] += size[b]; return true.
4. same(a, b) returns find(a) == find(b).
pitfalls: Without path compression and union by size, a long chain can make find O(n).
@*/
#include <iostream>
#include <vector>
using namespace std;

class DSU {
public:
  vector<int> parent, size;
  DSU(int n) {
    parent = vector<int>(n, 0);
    size = vector<int>(n, 1);
    for (int i = 0; i < n; i++) parent[i] = i;
  }
  int find(int x) {
    if (parent[x] == x) return x;
    parent[x] = find(parent[x]);
    return parent[x];
  }
  bool unite(int a, int b) {
    a = find(a);
    b = find(b);
    if (a == b) return false;
    if (size[a] < size[b]) swap(a, b);
    parent[b] = a;
    size[a] += size[b];
    return true;
  }
  bool same(int a, int b) { return find(a) == find(b); }
};

int main() {
  DSU d(6);
  d.unite(0, 1);
  d.unite(2, 3);
  d.unite(1, 3);
  cout << "0~2: " << d.same(0, 2) << ", 0~4: " << d.same(0, 4) << "\n";
  cout << "group of 0 has " << d.size[d.find(0)] << " members\n";
  return 0;
}
