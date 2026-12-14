/*@
title: Cycle detection (three-colour DFS)
category: Graphs
time: O(V + E)
space: O(V)
summary: A directed graph has a cycle exactly when DFS meets a vertex that is still on the current path.
idea: Colour vertices white (unvisited), grey (on the current DFS path) and black (finished). Reaching a grey vertex means following an edge back to an ancestor on the path: a cycle. Reaching a black vertex is harmless; it was fully explored by another branch. For undirected graphs, the simpler test is "a visited neighbour that is not my parent".
steps:
1. Make vector<int> color(V, 0) with 0 white, 1 grey and 2 black.
2. hasCycle(u): color[u] = 1; For each v in adj[u]: if color[v] == 1 return true; if color[v] == 0 && hasCycle(v) return true.
3. After the loop set color[u] = 2 and return false.
4. Call it from every white vertex.
pitfalls: A single visited flag cannot tell back edges from cross edges in a directed graph; you need the grey state.
@*/
#include <iostream>
#include <vector>
using namespace std;

vector<vector<int>> adj;
vector<int> color;

bool hasCycle(int u) {
  color[u] = 1;
  for (int v : adj[u]) {
    if (color[v] == 1) return true;
    if (color[v] == 0 && hasCycle(v)) return true;
  }
  color[u] = 2;
  return false;
}

bool graphHasCycle(int V, const vector<vector<int>>& edges) {
  adj = vector<vector<int>>(V);
  color = vector<int>(V, 0);
  for (const vector<int>& e : edges) adj[e[0]].push_back(e[1]);
  for (int u = 0; u < V; u++) {
    if (color[u] == 0 && hasCycle(u)) return true;
  }
  return false;
}

int main() {
  vector<vector<int>> dag = {{0, 1}, {1, 2}, {0, 2}, {2, 3}};
  vector<vector<int>> cyc = {{0, 1}, {1, 2}, {2, 3}, {3, 1}};
  cout << "dag has cycle: " << graphHasCycle(4, dag) << "\n";
  cout << "second graph has cycle: " << graphHasCycle(4, cyc) << "\n";
  return 0;
}
