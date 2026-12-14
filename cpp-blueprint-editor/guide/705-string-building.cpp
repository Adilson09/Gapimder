/*@
title: String building: reverse words, run-length encoding
category: Strings
time: O(n)
space: O(n)
summary: Scan once and build the result with +=.
idea: Most text transformations scan the input once, track a little state (the current word, the current run), and append to an output string. Reversing word order splits on spaces into a vector, then joins it backwards. Run-length encoding counts how long each run of a repeated character is.
steps:
1. Split: cur = ""; For each c: if c == ' ', push cur (when not empty) and reset it; else cur += c. Push the last word.
2. Join backwards with a For loop from the last word to the first, adding spaces between.
3. RLE: i = 0; while i < n: j = i; while j < n and s[j] == s[i], j++; append s[i] and to_string(j − i); i = j.
pitfalls: Remember the last word after the loop ends; there is no trailing space to trigger it.
@*/
#include <iostream>
#include <vector>
#include <string>
using namespace std;

string reverseWords(const string& s) {
  vector<string> words;
  string cur = "";
  for (char c : s) {
    if (c == ' ') {
      if (cur != "") words.push_back(cur);
      cur = "";
    } else {
      cur += c;
    }
  }
  if (cur != "") words.push_back(cur);
  string out = "";
  for (int i = words.size() - 1; i >= 0; i--) {
    out += words[i];
    if (i > 0) out += " ";
  }
  return out;
}

string rle(const string& s) {
  string out = "";
  int i = 0, n = s.size();
  while (i < n) {
    int j = i;
    while (j < n && s[j] == s[i]) j++;
    out += s[i];
    out += to_string(j - i);
    i = j;
  }
  return out;
}

int main() {
  cout << reverseWords("the sky  is blue") << "\n";
  cout << rle("aaabccddddd") << "\n";
  return 0;
}
