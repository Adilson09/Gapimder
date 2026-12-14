/*@
title: Depth-first search and connected components
category: Graphs
time: O(V + E)
space: O(V)
summary: Follow one path as deep as it goes, then back up and try the next.
idea: DFS visits a vertex, marks it, and recursively visits each unmarked neighbour. Calling it from every unvisited vertex splits the graph into connected components, labelling each vertex with its component number. The recursion's call stack plays the role of the explicit stack; the order vertices finish in is the basis of topological sort, cycle detection and strongly connected components.
steps:
1. Make vector<int> comp(V, -1) to record each vertex's component, -1 = unvisited.
2. dfs(u, c): set comp[u] = c; For each v in adj[u]: if comp[v] == -1, call dfs(v, c).
3. In main: count = 0; For each vertex u with comp[u] == -1: dfs(u, count) and increment count.
pitfalls: Very deep graphs can overflow the call stack; switch to an explicit stack for millions of vertices.
@*/
#include <iostream>
#include <vector>
using namespace std;

vector<vector<int>> adj;
vector<int> comp;

void dfs(int u, int c) {
  comp[u] = c;
  for (int v : adj[u]) {
    if (comp[v] == -1) dfs(v, c);
  }
}

int main() {
  int V = 8;
  adj = vector<vector<int>>(V);
  comp = vector<int>(V, -1);
  int e[5][2] = {{0, 1}, {1, 2}, {3, 4}, {5, 6}, {6, 7}};
  for (int i = 0; i < 5; i++) { adj[e[i][0]].push_back(e[i][1]); adj[e[i][1]].push_back(e[i][0]); }
  int count = 0;
  for (int u = 0; u < V; u++) {
    if (comp[u] == -1) {
      dfs(u, count);
      count++;
    }
  }
  cout << count << " components\n";
  for (int u = 0; u < V; u++) cout << u << " in component " << comp[u] << "\n";
  return 0;
}
