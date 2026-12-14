/*@
title: Bellman–Ford (negative weights)
category: Graphs
time: O(V × E)
space: O(V)
summary: Relax every edge V − 1 times; one more improvement means a negative cycle.
idea: A shortest path uses at most V − 1 edges. After the k-th round of relaxing every edge, all shortest paths with at most k edges are correct, so V − 1 rounds are enough. Unlike Dijkstra it handles negative edge weights, and if a V-th round still improves something, a negative cycle is reachable and "shortest" is undefined. Currency arbitrage detection is the classic use.
steps:
1. Store the edges in a flat list of struct {from, to, w}.
2. dist = INF everywhere, dist[src] = 0.
3. For loop round from 1 to V − 1: For each edge, if dist[from] != INF and dist[from] + w < dist[to], lower dist[to].
4. One more pass: if any edge still relaxes, report a negative cycle.
pitfalls: Skip edges whose start is still INF, or INF + (negative w) looks like a real distance.
@*/
#include <iostream>
#include <vector>
using namespace std;

struct WEdge { int from, to, w; };

int main() {
  const int INF = 1000000000;
  int V = 5;
  vector<WEdge> edges = {{0, 1, 6}, {0, 2, 7}, {1, 2, 8}, {1, 3, 5}, {1, 4, -4}, {2, 3, -3}, {2, 4, 9}, {3, 1, -2}, {4, 3, 7}};
  vector<int> dist(V, INF);
  dist[0] = 0;
  for (int round = 1; round < V; round++) {
    for (const WEdge& e : edges) {
      if (dist[e.from] != INF && dist[e.from] + e.w < dist[e.to]) dist[e.to] = dist[e.from] + e.w;
    }
  }
  bool negCycle = false;
  for (const WEdge& e : edges) {
    if (dist[e.from] != INF && dist[e.from] + e.w < dist[e.to]) negCycle = true;
  }
  for (int v = 0; v < V; v++) cout << "dist[" << v << "] = " << dist[v] << "\n";
  cout << "negative cycle: " << negCycle << "\n";
  return 0;
}
