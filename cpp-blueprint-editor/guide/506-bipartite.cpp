/*@
title: Bipartite check (two-colouring)
category: Graphs
time: O(V + E)
space: O(V)
summary: Can the vertices be split into two sides with every edge crossing between them?
idea: Colour the start 0 and run BFS, giving each neighbour the opposite colour. If an edge ever joins two vertices of the same colour, the graph has an odd cycle and is not bipartite. Used for matching problems, scheduling into two shifts, and detecting conflicts.
steps:
1. Make vector<int> side(V, -1).
2. For each uncoloured vertex s: side[s] = 0 and BFS from it.
3. For each edge u–v met: if side[v] == -1, set side[v] = 1 - side[u] and queue v; else if side[v] == side[u], return false.
4. Return true.
pitfalls: Start a BFS from every uncoloured vertex; a disconnected graph has several pieces.
@*/
#include <iostream>
#include <vector>
using namespace std;

bool bipartite(int V, const vector<vector<int>>& adj) {
  vector<int> side(V, -1);
  for (int s = 0; s < V; s++) {
    if (side[s] != -1) continue;
    side[s] = 0;
    vector<int> q = {s};
    int head = 0;
    while (head < (int)q.size()) {
      int u = q[head++];
      for (int v : adj[u]) {
        if (side[v] == -1) {
          side[v] = 1 - side[u];
          q.push_back(v);
        } else if (side[v] == side[u]) {
          return false;
        }
      }
    }
  }
  return true;
}

int main() {
  vector<vector<int>> square = {{1, 3}, {0, 2}, {1, 3}, {2, 0}};
  vector<vector<int>> triangle = {{1, 2}, {0, 2}, {0, 1}};
  cout << "square: " << bipartite(4, square) << ", triangle: " << bipartite(3, triangle) << "\n";
  return 0;
}
