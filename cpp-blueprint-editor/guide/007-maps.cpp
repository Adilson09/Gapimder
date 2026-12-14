/*@
title: Maps and counting
category: Building blocks
time: O(log n) per access
space: O(n)
summary: Associate keys with values: word counts, lookups, indexes.
idea: std::map<K, V> stores key → value pairs sorted by key. m[key] reads or creates an entry (starting at 0 for numbers), so counting is just m[word]++. count(key) tests presence without creating it, erase removes it, and a For each with a structured binding [key, value] walks the pairs in key order. std::unordered_map has the same interface with hashing.
steps:
1. Add a Variable with type map<string, int>.
2. In a For each over the words, add an Increment node whose target is Element [ ] with Array = the map and index = the word.
3. Walk the map with For each, element const auto& [w, n]; use w and n from its output pin.
4. Test membership with a count Call in method mode.
pitfalls: Reading m[key] for a missing key inserts it; use count() or find() first if that matters.
@*/
#include <iostream>
#include <vector>
#include <string>
#include <map>
using namespace std;

int main() {
  vector<string> words = {"to", "be", "or", "not", "to", "be"};
  map<string, int> freq;
  for (const string& w : words) freq[w]++;
  for (const auto& [w, n] : freq) cout << w << " " << n << "\n";
  cout << "has 'be': " << freq.count("be") << ", has 'is': " << freq.count("is") << "\n";
  return 0;
}
