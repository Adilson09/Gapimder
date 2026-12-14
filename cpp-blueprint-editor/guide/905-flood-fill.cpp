/*@
title: Flood fill (counting islands)
category: Recursion and backtracking
time: O(rows × cols)
space: O(rows × cols) worst-case stack
summary: Recursively spread from a cell to every connected cell of the same kind.
idea: The paint-bucket tool: from one cell, recolour it and recurse into its four neighbours that still have the old colour. Each region is filled exactly once. Counting islands starts a fill from every land cell not yet filled; each start is a new island.
steps:
1. fill(r, c): if out of bounds or grid[r][c] is not '#', return.
2. Mark it (grid[r][c] = '~'), then call fill on (r ± 1, c) and (r, c ± 1).
3. Scan every cell; on '#', increment the island count and call fill.
pitfalls: Mark the cell before recursing, or two neighbours keep calling each other forever.
@*/
#include <iostream>
#include <vector>
#include <string>
using namespace std;

vector<string> grid = {
  "##...#",
  "#...##",
  "..#...",
  "....##",
  "#..###"};

void fill(int r, int c) {
  if (r < 0 || r >= (int)grid.size() || c < 0 || c >= (int)grid[0].size()) return;
  if (grid[r][c] != '#') return;
  grid[r][c] = '~';
  fill(r + 1, c);
  fill(r - 1, c);
  fill(r, c + 1);
  fill(r, c - 1);
}

int main() {
  int islands = 0;
  for (int r = 0; r < (int)grid.size(); r++) {
    for (int c = 0; c < (int)grid[0].size(); c++) {
      if (grid[r][c] == '#') {
        islands++;
        fill(r, c);
      }
    }
  }
  cout << islands << " islands\n";
  return 0;
}
