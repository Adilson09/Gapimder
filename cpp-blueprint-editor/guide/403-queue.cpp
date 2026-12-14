/*@
title: Queue (circular buffer)
category: Data structures
time: O(1) push and pop
space: O(capacity)
summary: First in, first out, in a fixed array whose ends wrap around.
idea: A queue adds at the back and removes from the front. Removing from the front of a vector is O(n), so instead keep a head index and a count in a fixed buffer. The tail is (head + count) % cap; both ends wrap around with %, so the space is reused forever. This is how std::queue's default deque and most I/O buffers behave.
steps:
1. Make a class with buf (vector of cap elements), head = 0 and count = 0.
2. push(x): if count == cap the queue is full; otherwise buf[(head + count) % cap] = x and increment count.
3. pop(): x = buf[head]; head = (head + 1) % cap; decrement count; return x.
4. empty() returns count == 0.
pitfalls: Track the count separately; with only head and tail you cannot tell full from empty.
@*/
#include <iostream>
#include <vector>
using namespace std;

class RingQueue {
public:
  vector<int> buf;
  int cap, head = 0, count = 0;
  RingQueue(int c) : cap(c) { buf = vector<int>(c, 0); }
  bool push(int x) {
    if (count == cap) return false;
    buf[(head + count) % cap] = x;
    count++;
    return true;
  }
  int pop() {
    int x = buf[head];
    head = (head + 1) % cap;
    count--;
    return x;
  }
  bool empty() { return count == 0; }
};

int main() {
  RingQueue q(3);
  q.push(1); q.push(2); q.push(3);
  cout << "push 4 when full: " << q.push(4) << "\n";
  cout << "pop " << q.pop() << "\n";
  q.push(4);
  while (!q.empty()) cout << "pop " << q.pop() << "\n";
  return 0;
}
