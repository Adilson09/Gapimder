/*@
title: Numerical methods: Newton's method and bisection
category: Math
time: a few iterations per digit
space: O(1)
summary: Refine a guess until it stops changing.
idea: Newton's method improves a guess x for a root of f by sliding down the tangent: x ← x − f(x) / f'(x). For √a, f(x) = x² − a gives x ← (x + a / x) / 2, which doubles the correct digits each step. Bisection is slower but cannot fail: keep an interval where f changes sign and halve it.
steps:
1. Newton: x = a; For loop 20 times (or until the change is tiny): x = (x + a / x) / 2.
2. Bisection: lo, hi with f(lo) < 0 < f(hi); repeat: mid = (lo + hi) / 2; replace lo or hi by mid depending on the sign of f(mid).
3. Print with a fixed number of iterations so the output is reproducible.
pitfalls: Compare doubles with a tolerance, never with ==.
@*/
#include <iostream>
using namespace std;

double newtonSqrt(double a) {
  double x = a;
  for (int i = 0; i < 20; i++) x = (x + a / x) / 2;
  return x;
}

double f(double x) { return x * x * x - x - 2; }

double bisect(double lo, double hi) {
  for (int i = 0; i < 60; i++) {
    double mid = (lo + hi) / 2;
    if (f(mid) < 0) lo = mid;
    else hi = mid;
  }
  return lo;
}

int main() {
  cout << "sqrt(2) ~ " << newtonSqrt(2.0) << "\n";
  cout << "sqrt(10) ~ " << newtonSqrt(10.0) << "\n";
  cout << "root of x^3 - x - 2 ~ " << bisect(1.0, 2.0) << "\n";
  return 0;
}
