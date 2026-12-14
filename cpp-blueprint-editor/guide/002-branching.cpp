/*@
title: Branching: if, else if, switch, ?:
category: Building blocks
time: —
space: —
summary: Choose which statements run, based on a condition.
idea: The Branch node has a Condition data pin and two exec outputs, True and False. Chain another Branch on False to get else-if. A Switch node jumps to the matching case label; a Select ? : node picks between two values without branching the exec flow. Combine conditions with AND, OR and NOT nodes.
steps:
1. Add a Branch node and wire a comparison (Greater or equal: score, 90) into Condition.
2. Put the statements for the true case on the True pin.
3. On False, add another Branch for the next test: that makes an else-if ladder.
4. For a Switch: wire the value in, list labels such as "case 1" and "default" one per line, and add a Break at the end of each case.
5. For a value choice, use Select ? : with Condition, If true and If false pins.
pitfalls: Forgetting Break in a switch case falls through into the next case.
@*/
#include <iostream>
#include <string>
using namespace std;

string grade(int score) {
  if (score >= 90) return "A";
  else if (score >= 80) return "B";
  else if (score >= 70) return "C";
  return "F";
}

string dayName(int d) {
  string name;
  switch (d) {
    case 0: name = "Sunday"; break;
    case 6: name = "Saturday"; break;
    default: name = "weekday"; break;
  }
  return name;
}

int main() {
  cout << "95 -> " << grade(95) << ", 72 -> " << grade(72) << ", 10 -> " << grade(10) << "\n";
  cout << "day 0 is " << dayName(0) << ", day 3 is a " << dayName(3) << "\n";
  int n = 7;
  cout << n << " is " << (n % 2 == 0 ? "even" : "odd") << "\n";
  return 0;
}
