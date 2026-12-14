/*@
title: Breadth-first search (shortest path in edges)
category: Graphs
time: O(V + E)
space: O(V)
summary: Explore the graph in rings of increasing distance from the start.
idea: Put the start in a queue with distance 0. Repeatedly take the front vertex and give every unvisited neighbour distance + 1, pushing it on the back. Because the queue is first-in first-out, vertices come out in order of distance, so the first time you reach a vertex is along a shortest path (counting edges). Remember each vertex's parent to rebuild the path.
steps:
1. Make dist (V entries of -1) and parent (V entries of -1); set dist[start] = 0.
2. Use a vector as the queue with a head index: q = {start}, head = 0.
3. While head < q.size(): u = q[head++].
4. For each v in adj[u]: if dist[v] == -1, set dist[v] = dist[u] + 1, parent[v] = u, q.push_back(v).
5. Rebuild the path by following parent from the target back to the start, then reverse it.
pitfalls: Mark a vertex when it is pushed, not when it is popped, or it can be queued many times.
@*/
#include <iostream>
#include <vector>
using namespace std;

int main() {
  int V = 7;
  vector<vector<int>> adj(V);
  int e[8][2] = {{0, 1}, {0, 2}, {1, 3}, {2, 3}, {3, 4}, {4, 5}, {2, 6}, {6, 5}};
  for (int i = 0; i < 8; i++) { adj[e[i][0]].push_back(e[i][1]); adj[e[i][1]].push_back(e[i][0]); }

  vector<int> dist(V, -1), parent(V, -1);
  vector<int> q = {0};
  dist[0] = 0;
  int head = 0;
  while (head < (int)q.size()) {
    int u = q[head++];
    for (int v : adj[u]) {
      if (dist[v] == -1) {
        dist[v] = dist[u] + 1;
        parent[v] = u;
        q.push_back(v);
      }
    }
  }
  for (int v = 0; v < V; v++) cout << "dist[" << v << "] = " << dist[v] << "\n";
  vector<int> path;
  for (int v = 5; v != -1; v = parent[v]) path.push_back(v);
  cout << "path to 5:";
  for (int i = path.size() - 1; i >= 0; i--) cout << " " << path[i];
  cout << "\n";
  return 0;
}
