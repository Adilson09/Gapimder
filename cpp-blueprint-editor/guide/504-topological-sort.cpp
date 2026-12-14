/*@
title: Topological sort (Kahn's algorithm)
category: Graphs
time: O(V + E)
space: O(V)
summary: Order tasks so that every task comes after the tasks it depends on.
idea: In a directed acyclic graph, some vertex has no incoming edges (indegree 0): it can go first. Remove it, which lowers its neighbours' indegrees, and repeat. A queue holds the vertices whose indegree has reached 0. If fewer than V vertices come out, the rest form a cycle and no order exists. Build systems, course prerequisites and spreadsheets all do this.
steps:
1. Count indeg[v] over all edges u → v.
2. Push every vertex with indegree 0 into the queue.
3. While the queue is not empty: u = next; append u to order; For each v in adj[u]: decrement indeg[v], and push v when it reaches 0.
4. If order.size() < V, report a cycle.
pitfalls: This needs a directed graph; on an undirected one every edge looks like a cycle.
@*/
#include <iostream>
#include <vector>
#include <string>
using namespace std;

int main() {
  vector<string> name = {"wake", "shower", "dress", "coffee", "breakfast", "leave"};
  int V = 6;
  vector<vector<int>> adj(V);
  int e[6][2] = {{0, 1}, {0, 3}, {1, 2}, {3, 4}, {2, 5}, {4, 5}};
  vector<int> indeg(V, 0);
  for (int i = 0; i < 6; i++) { adj[e[i][0]].push_back(e[i][1]); indeg[e[i][1]]++; }

  vector<int> q;
  for (int v = 0; v < V; v++) if (indeg[v] == 0) q.push_back(v);
  vector<int> order;
  int head = 0;
  while (head < (int)q.size()) {
    int u = q[head++];
    order.push_back(u);
    for (int v : adj[u]) {
      indeg[v]--;
      if (indeg[v] == 0) q.push_back(v);
    }
  }
  if ((int)order.size() < V) cout << "cycle!\n";
  for (int u : order) cout << name[u] << " ";
  cout << "\n";
  return 0;
}
