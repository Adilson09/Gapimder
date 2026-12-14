/*@
title: Minimum spanning tree (Prim)
category: Graphs
time: O(V²) as written, O(E log V) with a heap
space: O(V)
summary: Grow one tree from a start vertex, always adding the cheapest edge leaving it.
idea: Keep, for every vertex outside the tree, the cheapest edge connecting it to the tree (key[v]). Each round, move the outside vertex with the smallest key into the tree and update its neighbours' keys. This dense-graph version scans for the minimum, which is O(V²) and simplest with an adjacency matrix; with a heap it is O(E log V), like Dijkstra.
steps:
1. key = INF for all, key[0] = 0; inTree = false for all; parent = -1.
2. Repeat V times: pick the vertex u not in the tree with the smallest key; mark it inTree.
3. For each v: if there is an edge u–v, v is not in the tree and w < key[v], set key[v] = w and parent[v] = u.
4. The tree edges are (parent[v], v) for every v except the start.
pitfalls: Prim and Dijkstra look alike: Prim compares the edge weight alone, Dijkstra compares dist[u] + w.
@*/
#include <iostream>
#include <vector>
using namespace std;

int main() {
  const int INF = 1000000;
  int V = 5;
  vector<vector<int>> w = {{0, 2, 0, 6, 0}, {2, 0, 3, 8, 5}, {0, 3, 0, 0, 7}, {6, 8, 0, 0, 9}, {0, 5, 7, 9, 0}};
  vector<int> key(V, INF), parent(V, -1);
  vector<bool> inTree(V, false);
  key[0] = 0;
  for (int round = 0; round < V; round++) {
    int u = -1;
    for (int v = 0; v < V; v++)
      if (!inTree[v] && (u == -1 || key[v] < key[u])) u = v;
    inTree[u] = true;
    for (int v = 0; v < V; v++) {
      if (w[u][v] != 0 && !inTree[v] && w[u][v] < key[v]) {
        key[v] = w[u][v];
        parent[v] = u;
      }
    }
  }
  int total = 0;
  for (int v = 1; v < V; v++) {
    cout << parent[v] << "-" << v << " (" << w[v][parent[v]] << ")\n";
    total += w[v][parent[v]];
  }
  cout << "total weight " << total << "\n";
  return 0;
}
