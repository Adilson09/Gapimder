/*@
title: Trie (prefix tree)
category: Data structures
time: O(length) per word
space: O(total characters × alphabet)
summary: A tree where each edge is a letter, so words sharing a prefix share a path.
idea: The root is the empty prefix. Each node has up to 26 children, one per letter, and a flag for "a word ends here". Inserting walks or creates the path letter by letter; searching walks it and checks the flag; a prefix query only needs the path to exist. Tries power autocomplete, spell checkers and IP routing tables.
steps:
1. Make a struct TrieNode with vector<int> next (26 entries, -1 = none) and bool end.
2. Make a class with a vector<TrieNode> nodes holding one root.
3. insert(word): cur = 0; for each letter c, i = c - 'a'; if next[i] is -1, push a new node and link it; move cur to it. Finally set end = true.
4. walk(s) returns the node reached by s, or -1; search = walk != -1 && end; startsWith = walk != -1.
pitfalls: Index children with c - 'a' only after checking the input is lowercase a–z.
@*/
#include <iostream>
#include <vector>
#include <string>
using namespace std;

struct TrieNode {
  vector<int> next;
  bool end;
};

class Trie {
public:
  vector<TrieNode> nodes;
  Trie() { nodes.push_back({vector<int>(26, -1), false}); }
  void insert(const string& w) {
    int cur = 0;
    for (char c : w) {
      int i = c - 'a';
      if (nodes[cur].next[i] == -1) {
        nodes.push_back({vector<int>(26, -1), false});
        nodes[cur].next[i] = nodes.size() - 1;
      }
      cur = nodes[cur].next[i];
    }
    nodes[cur].end = true;
  }
  int walk(const string& s) {
    int cur = 0;
    for (char c : s) {
      cur = nodes[cur].next[c - 'a'];
      if (cur == -1) return -1;
    }
    return cur;
  }
  bool search(const string& w) { int n = walk(w); return n != -1 && nodes[n].end; }
  bool startsWith(const string& p) { return walk(p) != -1; }
};

int main() {
  Trie t;
  t.insert("car");
  t.insert("cart");
  t.insert("care");
  t.insert("dog");
  cout << "car " << t.search("car") << ", ca " << t.search("ca") << ", prefix ca " << t.startsWith("ca") << ", cat " << t.search("cat") << "\n";
  cout << "nodes used: " << t.nodes.size() << "\n";
  return 0;
}
