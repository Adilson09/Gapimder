/*@
title: Shortest path in a grid maze
category: Graphs
time: O(rows × cols)
space: O(rows × cols)
summary: BFS where the vertices are cells and the edges are the four directions.
idea: A grid is a graph you never have to build: cell (r, c) connects to its up, down, left and right neighbours that are inside the grid and not walls. Two small arrays, dr and dc, list the four moves so one loop handles all directions. BFS from the start gives the fewest steps to every reachable cell. Flood fill, game path-finding and image regions all work the same way.
steps:
1. Store the maze as a vector<string>, with '#' for walls.
2. Make dist as rows × cols filled with -1; queue the start with distance 0.
3. Pop a cell; For loop k from 0 to 3: nr = r + dr[k], nc = c + dc[k].
4. Skip it if it is outside the grid, a wall, or already visited; otherwise set its distance and queue it.
5. Print dist at the goal.
pitfalls: Check the bounds before reading grid[nr][nc].
@*/
#include <iostream>
#include <vector>
#include <string>
using namespace std;

struct Cell { int r, c; };

int main() {
  vector<string> grid = {
    "S..#....",
    ".#.#.##.",
    ".#...#..",
    ".####.#.",
    "......#G"};
  int R = grid.size(), C = grid[0].size();
  int dr[4] = {-1, 1, 0, 0};
  int dc[4] = {0, 0, -1, 1};
  vector<vector<int>> dist(R, vector<int>(C, -1));
  vector<Cell> q = {{0, 0}};
  dist[0][0] = 0;
  int head = 0;
  while (head < (int)q.size()) {
    Cell cur = q[head++];
    for (int k = 0; k < 4; k++) {
      int nr = cur.r + dr[k], nc = cur.c + dc[k];
      if (nr < 0 || nr >= R || nc < 0 || nc >= C) continue;
      if (grid[nr][nc] == '#' || dist[nr][nc] != -1) continue;
      dist[nr][nc] = dist[cur.r][cur.c] + 1;
      q.push_back({nr, nc});
    }
  }
  cout << "steps from S to G: " << dist[R - 1][C - 1] << "\n";
  return 0;
}
