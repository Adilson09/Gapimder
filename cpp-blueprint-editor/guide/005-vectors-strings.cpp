/*@
title: Arrays, vectors and strings
category: Building blocks
time: —
space: —
summary: Store many values in one variable and reach them by index.
idea: std::vector<T> is a resizable array: declare it with a Variable node whose type is vector<int>, fill it from a { … } list, add with push_back, read and write with the Element [ ] node, and get its length with size(). A vector of vectors is a 2D grid. std::string works like a vector of char, with + to join, substr to cut and find to search. Plain C arrays (int a[5]) have a fixed size.
steps:
1. Add a Variable with type vector<int>, initialisation "=", and wire a { … } list node with the elements.
2. Add a Call node in method mode: method push_back, Target wired to Get v.
3. Use Element [ ] with Array = v and an index to read; wire it to a Set node's Target to write.
4. For a grid: type vector<vector<int>>, initialised with (rows, vector<int>(cols, 0)).
5. For text, use the type string and methods size, substr and find.
pitfalls: Indexing past the end is undefined behaviour; the simulator stops and points at the node.
@*/
#include <iostream>
#include <vector>
#include <string>
using namespace std;

int main() {
  vector<int> v = {3, 1, 4};
  v.push_back(1);
  v[0] = 9;
  cout << "size " << v.size() << ", v[0] " << v[0] << ", last " << v.back() << "\n";
  vector<vector<int>> grid(2, vector<int>(3, 0));
  grid[1][2] = 7;
  for (const vector<int>& row : grid) {
    for (int x : row) cout << x << " ";
    cout << "\n";
  }
  string s = "blue";
  s = s + "print";
  cout << s << " " << s.size() << " " << s.substr(4, 5) << " " << s.find("print") << "\n";
  int a[5] = {10, 20, 30, 40, 50};
  cout << "a[3] = " << a[3] << "\n";
  return 0;
}
