/*@
title: Binary heap / priority queue
category: Data structures
time: O(log n) push and pop, O(1) top
space: O(n)
summary: A complete tree in an array where every parent is smaller than its children.
idea: A min-heap keeps the smallest element at index 0. The parent of i is (i - 1) / 2 and its children are 2i + 1 and 2i + 2, so no links are needed. push appends at the end and swaps upwards while smaller than the parent (sift up). pop moves the last element to the root and swaps it down with its smaller child (sift down). std::priority_queue is exactly this (as a max-heap by default). It powers Dijkstra, event simulation and top-k queries.
steps:
1. Make a class with vector<int> h.
2. push(x): push_back, then i = last index; While i > 0 and h[i] < h[parent]: swap and move i to the parent.
3. pop(): top = h[0]; h[0] = h.back(); pop_back; then sift down from 0, swapping with the smaller child while it is smaller.
4. top() returns h[0]; empty() returns h.empty().
pitfalls: When sifting down, compare with the smaller of the two children, or the heap order breaks.
@*/
#include <iostream>
#include <vector>
using namespace std;

class MinHeap {
public:
  vector<int> h;
  void push(int x) {
    h.push_back(x);
    int i = h.size() - 1;
    while (i > 0 && h[i] < h[(i - 1) / 2]) {
      swap(h[i], h[(i - 1) / 2]);
      i = (i - 1) / 2;
    }
  }
  int pop() {
    int top = h[0];
    h[0] = h.back();
    h.pop_back();
    int i = 0, n = h.size();
    while (true) {
      int s = i, l = 2 * i + 1, r = 2 * i + 2;
      if (l < n && h[l] < h[s]) s = l;
      if (r < n && h[r] < h[s]) s = r;
      if (s == i) break;
      swap(h[i], h[s]);
      i = s;
    }
    return top;
  }
  bool empty() { return h.empty(); }
};

int main() {
  MinHeap pq;
  vector<int> xs = {42, 7, 19, 3, 25, 11};
  for (int x : xs) pq.push(x);
  while (!pq.empty()) cout << pq.pop() << " ";
  cout << "\n";
  return 0;
}
