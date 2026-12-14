/*@
title: LRU cache (hash map + doubly linked list)
category: Data structures
time: O(1) get and put
space: O(capacity)
summary: Keep the most recently used items; evict the least recently used when full.
idea: Two structures work together. A doubly linked list keeps items in order of use: the front is newest, the back is the eviction candidate. A hash map from key to list node finds any item in O(1). On get, unlink the node and move it to the front; on put into a full cache, drop the back node and erase its key from the map. Nodes live in a pool and link by index, with sentinel head and tail nodes so no edge case needs special code.
steps:
1. Make a struct Slot with key, val, prev and next; the pool starts with sentinel 0 (head) and 1 (tail) linked to each other.
2. unlink(i): join prev and next of i. pushFront(i): insert i right after the head.
3. get(key): if the map has no key, return -1; otherwise move its node to the front and return the value.
4. put(key, val): if present, update and move to the front; if full, evict tail.prev (unlink it, erase its key, and reuse its slot); then fill the slot and push it to the front.
pitfalls: Erase the evicted key from the map, or a later get returns a stale slot.
@*/
#include <iostream>
#include <vector>
#include <map>
using namespace std;

struct Slot {
  int key, val, prev, next;
};

class LRUCache {
public:
  int cap;
  vector<Slot> s;
  map<int, int> where;
  LRUCache(int c) : cap(c) {
    s.push_back({0, 0, -1, 1});
    s.push_back({0, 0, 0, -1});
  }
  void unlink(int i) {
    s[s[i].prev].next = s[i].next;
    s[s[i].next].prev = s[i].prev;
  }
  void pushFront(int i) {
    s[i].prev = 0;
    s[i].next = s[0].next;
    s[s[0].next].prev = i;
    s[0].next = i;
  }
  int get(int key) {
    if (!where.count(key)) return -1;
    int i = where[key];
    unlink(i);
    pushFront(i);
    return s[i].val;
  }
  void put(int key, int val) {
    if (where.count(key)) {
      int i = where[key];
      s[i].val = val;
      unlink(i);
      pushFront(i);
      return;
    }
    int i;
    if ((int)where.size() == cap) {
      i = s[1].prev;
      unlink(i);
      where.erase(s[i].key);
      cout << "  evict " << s[i].key << "\n";
    } else {
      s.push_back({0, 0, -1, -1});
      i = s.size() - 1;
    }
    s[i].key = key;
    s[i].val = val;
    where[key] = i;
    pushFront(i);
  }
};

int main() {
  LRUCache c(2);
  c.put(1, 100);
  c.put(2, 200);
  cout << "get 1: " << c.get(1) << "\n";
  c.put(3, 300);
  cout << "get 2: " << c.get(2) << "\n";
  cout << "get 3: " << c.get(3) << "\n";
  return 0;
}
