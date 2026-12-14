/*@
title: Recursion basics: factorial, sum of digits, Tower of Hanoi
category: Recursion and backtracking
time: factorial O(n), Hanoi O(2ⁿ)
space: O(depth) call stack
summary: A function that solves a problem by calling itself on a smaller one.
idea: Every recursive function has a base case that answers directly and a recursive case that shrinks the problem and trusts the call to work. Tower of Hanoi is the classic: to move n discs from A to C, move n − 1 to B, move the largest to C, then move the n − 1 from B onto it. In blueprints, a recursive call is a Call node inside the function's own graph.
steps:
1. Make the function and put the base case first: a Branch that returns directly.
2. In the other branch, call the function itself with a smaller argument and combine the result.
3. Hanoi(n, from, to, via): if n == 0 return; hanoi(n − 1, from, via, to); print the move; hanoi(n − 1, via, to, from).
pitfalls: A missing or unreachable base case recurses until the stack overflows; the simulator stops at depth 3000.
@*/
#include <iostream>
#include <string>
using namespace std;

long long factorial(int n) {
  if (n <= 1) return 1;
  return n * factorial(n - 1);
}

int digitSum(int n) {
  if (n < 10) return n;
  return n % 10 + digitSum(n / 10);
}

int moves = 0;
void hanoi(int n, const string& from, const string& to, const string& via) {
  if (n == 0) return;
  hanoi(n - 1, from, via, to);
  moves++;
  cout << "disc " << n << ": " << from << " -> " << to << "\n";
  hanoi(n - 1, via, to, from);
}

int main() {
  cout << "10! = " << factorial(10) << ", digit sum of 98765 = " << digitSum(98765) << "\n";
  hanoi(3, "A", "C", "B");
  cout << moves << " moves\n";
  return 0;
}
