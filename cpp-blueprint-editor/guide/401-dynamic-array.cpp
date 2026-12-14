/*@
title: Dynamic array (how std::vector grows)
category: Data structures
time: O(1) amortised push, O(1) index
space: O(n)
summary: A fixed block that is copied into one twice as big whenever it fills up.
idea: std::vector keeps a buffer with a capacity and a size. push_back writes into the next free slot; when size reaches capacity it allocates a buffer twice as large and copies everything over. Doubling means each element is copied about once on average, so pushes are O(1) amortised. This class builds that behaviour on top of a plain buffer so you can watch the capacity change.
steps:
1. Make a class with fields data (the buffer), cap and sz.
2. Add a method push(x): branch on sz == cap; if full, make a new buffer of size cap * 2, copy sz elements across with a For loop, and replace data.
3. Then set data[sz] = x and increment sz.
4. Add get(i), which returns data[i], and size(), which returns sz.
pitfalls: Growing by a constant (cap + 10) instead of a factor makes pushes O(n) each.
@*/
#include <iostream>
#include <vector>
using namespace std;

class DynArray {
public:
  vector<int> data;
  int cap = 1;
  int sz = 0;
  DynArray() { data = vector<int>(1, 0); }
  void push(int x) {
    if (sz == cap) {
      vector<int> bigger(cap * 2, 0);
      for (int i = 0; i < sz; i++) bigger[i] = data[i];
      data = bigger;
      cap *= 2;
      cout << "  grew to capacity " << cap << "\n";
    }
    data[sz] = x;
    sz++;
  }
  int get(int i) { return data[i]; }
  int size() { return sz; }
};

int main() {
  DynArray a;
  for (int i = 1; i <= 9; i++) a.push(i * i);
  cout << "size " << a.size() << ", a[8] = " << a.get(8) << "\n";
  return 0;
}
