/*@
title: Standard containers tour (vector, string, map)
category: Data structures
time: vector O(1) index, map O(log n), see each
space: O(n)
summary: The everyday library containers, and which to reach for.
idea: You rarely build containers by hand in real C++. std::vector is the default sequence (contiguous, fast, grows by doubling). std::string is a vector of characters with text operations. std::map keeps keys sorted in a balanced tree (O(log n)); std::unordered_map is a hash table (O(1) average, no order). Also worth knowing: std::deque (both ends), std::set (sorted unique keys), std::priority_queue (heap), std::stack and std::queue (adapters). Each one is built from scratch elsewhere in this guide.
steps:
1. Declare the container as a Variable node: its type goes in "Specifiers and type", e.g. vector<int> or map<string, int>.
2. Call methods with a Call node in method mode (push_back, size, count, erase…), wiring the container into its Target pin.
3. Read and write elements with the Element [ ] node; with a map, m[key] creates the key if it is missing.
4. Loop with For each; over a map, bind the pair with a structured binding: const auto& [key, value].
pitfalls: m[key] on a map inserts a default value; use count() or contains() to test without inserting.
@*/
#include <iostream>
#include <vector>
#include <string>
#include <map>
using namespace std;

int main() {
  vector<int> v = {3, 1, 4};
  v.push_back(1);
  v.push_back(5);
  cout << "vector size " << v.size() << ", back " << v.back() << "\n";

  string s = "blueprint";
  s += "s";
  cout << s << " has " << s.size() << " letters; first 4: " << s.substr(0, 4) << "\n";

  map<string, int> stock;
  stock["apples"] = 4;
  stock["pears"] = 2;
  stock["apples"] += 3;
  stock.erase("pears");
  for (const auto& [item, count] : stock) cout << item << ": " << count << "\n";
  cout << "has pears: " << stock.count("pears") << "\n";
  return 0;
}
