/*@
title: Singly linked list
category: Data structures
time: O(1) insert at a known node, O(n) search
space: O(n)
summary: Nodes that each store a value and the position of the next node.
idea: A linked list chains nodes: each holds a value and a link to the next, and the list remembers its head. Inserting or removing next to a known node only rewires links. In C++ the links are usually pointers (Node* next); here they are indices into a vector of nodes (a "node pool"), with -1 meaning null. The algorithms are identical, and index links are easier to see and debug.
steps:
1. Make a struct Node with val and next.
2. Make a class with a vector<Node> pool and int head = -1.
3. pushFront(x): pool.push_back({x, head}); head = pool.size() - 1.
4. Print: variable cur = head; While cur != -1: print pool[cur].val and set cur = pool[cur].next.
5. Reverse: prev = -1, cur = head; While cur != -1: nxt = pool[cur].next, pool[cur].next = prev, prev = cur, cur = nxt; then head = prev.
pitfalls: Save next before you overwrite it when reversing, or the rest of the list is lost.
@*/
#include <iostream>
#include <vector>
using namespace std;

struct Node {
  int val;
  int next;
};

class LinkedList {
public:
  vector<Node> pool;
  int head = -1;
  void pushFront(int x) {
    pool.push_back({x, head});
    head = pool.size() - 1;
  }
  void print() {
    for (int cur = head; cur != -1; cur = pool[cur].next) cout << pool[cur].val << " -> ";
    cout << "null\n";
  }
  void reverse() {
    int prev = -1, cur = head;
    while (cur != -1) {
      int nxt = pool[cur].next;
      pool[cur].next = prev;
      prev = cur;
      cur = nxt;
    }
    head = prev;
  }
};

int main() {
  LinkedList list;
  for (int i = 1; i <= 4; i++) list.pushFront(i * 10);
  list.print();
  list.reverse();
  list.print();
  return 0;
}
