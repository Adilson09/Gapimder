/*@
title: Minimum spanning tree (Kruskal)
category: Graphs
time: O(E log E)
space: O(V)
summary: Take the cheapest edges first, skipping any that would close a loop.
idea: A spanning tree connects all V vertices with V − 1 edges; the minimum one has the smallest total weight. Kruskal sorts the edges by weight and adds each one unless both ends are already connected, which union-find answers in near-constant time. The greedy choice is safe because the cheapest edge crossing any cut belongs to some minimum tree. Network design, clustering and maze generation use it.
steps:
1. Store edges as struct {u, v, w} and sort them by w with std::sort and a lambda.
2. Make a union-find over the V vertices.
3. For each edge in order: if unite(u, v) succeeds, add w to the total and keep the edge.
4. Stop once V − 1 edges are taken.
pitfalls: If fewer than V − 1 edges are taken, the graph is disconnected and has no spanning tree.
@*/
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

struct WEdge { int u, v, w; };

vector<int> parent;
int find(int x) {
  if (parent[x] == x) return x;
  parent[x] = find(parent[x]);
  return parent[x];
}

int main() {
  int V = 6;
  vector<WEdge> edges = {{0, 1, 4}, {0, 2, 3}, {1, 2, 1}, {1, 3, 2}, {2, 3, 5}, {3, 4, 7}, {4, 5, 6}, {3, 5, 8}};
  sort(edges.begin(), edges.end(), [](const WEdge& a, const WEdge& b) { return a.w < b.w; });
  parent = vector<int>(V, 0);
  for (int i = 0; i < V; i++) parent[i] = i;
  int total = 0, taken = 0;
  for (const WEdge& e : edges) {
    int a = find(e.u), b = find(e.v);
    if (a != b) {
      parent[a] = b;
      total += e.w;
      taken++;
      cout << "take " << e.u << "-" << e.v << " (" << e.w << ")\n";
      if (taken == V - 1) break;
    }
  }
  cout << "total weight " << total << "\n";
  return 0;
}
