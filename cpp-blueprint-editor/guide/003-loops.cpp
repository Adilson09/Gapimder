/*@
title: Loops: for, while, do-while, for each, break, continue
category: Building blocks
time: —
space: —
summary: Repeat the Loop body pin until a condition fails; Completed runs afterwards.
idea: Every loop node has a Loop body exec pin, which runs on each iteration, and a Completed pin, which runs once the loop ends. The For loop has an Init exec pin (declare the counter there), a Condition and a Step (Increment node). While checks first; Do-while runs the body once before checking. For each walks a container. Break leaves the loop early; Continue skips to the next iteration.
steps:
1. Add a For loop. On its Init pin add Variable i = 1; wire Less or equal (i, 5) to Condition and an Increment (i++) to Step.
2. Put the repeated statements on Loop body; put what comes after on Completed.
3. For a While loop, wire only the condition and change the variable inside the body.
4. For each: wire the container to Range, and name the element in the node's properties.
5. Add Break or Continue inside a Branch in the body to stop or skip.
pitfalls: A While loop whose body never changes the condition runs forever; the simulator stops it after its step limit.
@*/
#include <iostream>
#include <vector>
using namespace std;

int main() {
  for (int i = 1; i <= 5; i++) cout << i << " ";
  cout << "\n";
  int n = 27, steps = 0;
  while (n != 1) {
    n = n % 2 == 0 ? n / 2 : 3 * n + 1;
    steps++;
  }
  cout << "Collatz steps for 27: " << steps << "\n";
  int k = 0;
  do {
    k += 3;
  } while (k < 10);
  cout << "k = " << k << "\n";
  vector<int> v = {4, -1, 7, 0, 9, -3, 12};
  int sum = 0;
  for (int x : v) {
    if (x < 0) continue;
    if (x == 0) break;
    sum += x;
  }
  cout << "sum before the first zero, skipping negatives: " << sum << "\n";
  return 0;
}
