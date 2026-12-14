/*@
title: Graph representation (adjacency list and matrix)
category: Graphs
time: list O(V + E) space, matrix O(V²)
space: see time
summary: Store, for each vertex, the list of its neighbours.
idea: Number the vertices 0..V-1. An adjacency list is a vector of vectors: adj[u] holds every v with an edge u → v (add both directions for an undirected graph). It uses memory proportional to the edges and lets you loop over a vertex's neighbours directly, so nearly every graph algorithm uses it. An adjacency matrix (V × V booleans or weights) answers "is there an edge u–v?" in O(1) and suits small dense graphs and Floyd–Warshall. Weighted edges become a struct with the target and the weight.
steps:
1. Make vector<vector<int>> adj(V) — the Make node with one argument V.
2. For each edge (u, v): adj[u].push_back(v), and adj[v].push_back(u) if undirected.
3. To visit neighbours: For each v over adj[u].
4. For a matrix: vector<vector<int>> m(V, vector<int>(V, 0)) and set m[u][v] = 1.
pitfalls: Forgetting the reverse edge in an undirected graph makes searches miss half the connections.
@*/
#include <iostream>
#include <vector>
using namespace std;

int main() {
  int V = 5;
  vector<vector<int>> adj(V);
  vector<vector<int>> mat(V, vector<int>(V, 0));
  int edges[6][2] = {{0, 1}, {0, 4}, {1, 2}, {1, 3}, {1, 4}, {3, 4}};
  for (int i = 0; i < 6; i++) {
    int u = edges[i][0], v = edges[i][1];
    adj[u].push_back(v);
    adj[v].push_back(u);
    mat[u][v] = 1;
    mat[v][u] = 1;
  }
  for (int u = 0; u < V; u++) {
    cout << u << ":";
    for (int v : adj[u]) cout << " " << v;
    cout << "\n";
  }
  cout << "edge 2-3? " << mat[2][3] << ", edge 3-4? " << mat[3][4] << "\n";
  return 0;
}
