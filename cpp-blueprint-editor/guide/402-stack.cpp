/*@
title: Stack (balanced brackets)
category: Data structures
time: O(1) push and pop
space: O(n)
summary: Last in, first out: push on top, pop from the top.
idea: A stack only touches one end. A vector does that perfectly: push_back to push, back() to peek, pop_back() to pop. Stacks undo operations, evaluate expressions, drive depth-first search and check nesting. Here: each opening bracket is pushed; each closing bracket must match the top.
steps:
1. Make a vector<char> st to use as the stack.
2. For each character c of the text.
3. Branch on c being an opening bracket: st.push_back(c).
4. Otherwise, if it is a closing bracket: if the stack is empty or st.back() is not its partner, return false; else st.pop_back().
5. After the loop, return st.empty().
pitfalls: Always check empty() before back() or pop_back(); on an empty vector both are undefined behaviour.
@*/
#include <iostream>
#include <vector>
#include <string>
using namespace std;

bool balanced(const string& s) {
  vector<char> st;
  for (char c : s) {
    if (c == '(' || c == '[' || c == '{') {
      st.push_back(c);
    } else if (c == ')' || c == ']' || c == '}') {
      if (st.empty()) return false;
      char open = st.back();
      if ((c == ')' && open != '(') || (c == ']' && open != '[') || (c == '}' && open != '{')) return false;
      st.pop_back();
    }
  }
  return st.empty();
}

int main() {
  cout << "{[()()]}: " << balanced("{[()()]}") << "\n";
  cout << "([)]: " << balanced("([)]") << "\n";
  cout << "((: " << balanced("((") << "\n";
  return 0;
}
