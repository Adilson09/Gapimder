/*@
title: Floyd–Warshall (all pairs)
category: Graphs
time: O(V³)
space: O(V²)
summary: Shortest paths between every pair, with three nested loops.
idea: Let d[i][j] be the best distance from i to j using only intermediate vertices from {0..k−1}. Allowing vertex k as well, the best path either avoids k or goes i → k → j. So for each k in turn: d[i][j] = min(d[i][j], d[i][k] + d[k][j]). The order of loops matters: k must be outermost. Short to write, ideal for small dense graphs.
steps:
1. Make d as a V × V matrix: 0 on the diagonal, the edge weight where an edge exists, INF elsewhere.
2. Three nested For loops: k outermost, then i, then j.
3. Inside: if d[i][k] and d[k][j] are both below INF and their sum is smaller than d[i][j], set d[i][j] to it.
4. Print the matrix.
pitfalls: Putting k in an inner loop gives wrong answers. Guard against INF + INF overflow.
@*/
#include <iostream>
#include <vector>
using namespace std;

int main() {
  const int INF = 1000000;
  int V = 4;
  vector<vector<int>> d(V, vector<int>(V, INF));
  for (int i = 0; i < V; i++) d[i][i] = 0;
  d[0][1] = 5; d[0][3] = 10; d[1][2] = 3; d[2][3] = 1;
  for (int k = 0; k < V; k++)
    for (int i = 0; i < V; i++)
      for (int j = 0; j < V; j++)
        if (d[i][k] < INF && d[k][j] < INF && d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
  for (int i = 0; i < V; i++) {
    for (int j = 0; j < V; j++) {
      if (d[i][j] == INF) cout << "  -";
      else cout << "  " << d[i][j];
    }
    cout << "\n";
  }
  return 0;
}
