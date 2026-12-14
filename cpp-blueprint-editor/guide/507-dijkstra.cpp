/*@
title: Dijkstra's shortest paths
category: Graphs
time: O((V + E) log V)
space: O(V + E)
summary: Shortest distances from one source when all edge weights are non-negative.
idea: Keep a tentative distance for every vertex (infinity, except 0 for the source) and a min-priority queue of (distance, vertex). Repeatedly take the closest unsettled vertex; its distance is now final, because any other route would have to pass through a farther vertex. Relax its edges: if dist[u] + w beats dist[v], lower dist[v] and push the new pair. Stale queue entries (with a distance larger than the current one) are skipped. The priority queue here is a small binary heap of Item structs; in everyday code use std::priority_queue with greater<>.
steps:
1. Make struct Edge {to, w} and an adjacency list vector<vector<Edge>> adj(V).
2. Make dist (V entries of INF), set dist[src] = 0 and push {0, src} into the heap.
3. While the heap is not empty: pop {d, u}; if d > dist[u], Continue (stale).
4. For each edge e in adj[u]: if dist[u] + e.w < dist[e.to], set dist[e.to] = dist[u] + e.w, set prev[e.to] = u and push {dist[e.to], e.to}.
5. Rebuild a path by following prev back from the target.
pitfalls: Negative edges break Dijkstra; use Bellman–Ford. Use a large INF that will not overflow when you add a weight to it.
@*/
#include <iostream>
#include <vector>
using namespace std;

struct Edge { int to; int w; };
struct Item { int d; int v; };

class MinHeap {
public:
  vector<Item> h;
  void push(Item x) {
    h.push_back(x);
    int i = h.size() - 1;
    while (i > 0 && h[i].d < h[(i - 1) / 2].d) { swap(h[i], h[(i - 1) / 2]); i = (i - 1) / 2; }
  }
  Item pop() {
    Item top = h[0];
    h[0] = h.back();
    h.pop_back();
    int i = 0, n = h.size();
    while (true) {
      int s = i, l = 2 * i + 1, r = 2 * i + 2;
      if (l < n && h[l].d < h[s].d) s = l;
      if (r < n && h[r].d < h[s].d) s = r;
      if (s == i) break;
      swap(h[i], h[s]);
      i = s;
    }
    return top;
  }
  bool empty() { return h.empty(); }
};

int main() {
  const int INF = 1000000000;
  int V = 6;
  vector<vector<Edge>> adj(V);
  int e[9][3] = {{0, 1, 7}, {0, 2, 9}, {0, 5, 14}, {1, 2, 10}, {1, 3, 15}, {2, 3, 11}, {2, 5, 2}, {3, 4, 6}, {4, 5, 9}};
  for (int i = 0; i < 9; i++) {
    adj[e[i][0]].push_back({e[i][1], e[i][2]});
    adj[e[i][1]].push_back({e[i][0], e[i][2]});
  }
  vector<int> dist(V, INF), prev(V, -1);
  MinHeap pq;
  dist[0] = 0;
  pq.push({0, 0});
  while (!pq.empty()) {
    Item it = pq.pop();
    int u = it.v;
    if (it.d > dist[u]) continue;
    for (const Edge& ed : adj[u]) {
      if (dist[u] + ed.w < dist[ed.to]) {
        dist[ed.to] = dist[u] + ed.w;
        prev[ed.to] = u;
        pq.push({dist[ed.to], ed.to});
      }
    }
  }
  for (int v = 0; v < V; v++) cout << "0 -> " << v << ": " << dist[v] << "\n";
  cout << "path to 4:";
  vector<int> path;
  for (int v = 4; v != -1; v = prev[v]) path.push_back(v);
  for (int i = path.size() - 1; i >= 0; i--) cout << " " << path[i];
  cout << "\n";
  return 0;
}
