/*@
title: Hash table (separate chaining)
category: Data structures
time: O(1) average per operation
space: O(n)
summary: A hash function picks a bucket; each bucket holds a short list of entries.
idea: Turn the key into a number with a hash function and take it modulo the number of buckets. Each bucket is a small vector of (key, value) entries; to find a key, hash it and scan only its bucket. With a good hash and few entries per bucket, every operation is constant time on average. std::unordered_map works this way and grows the bucket array when it gets too full.
steps:
1. Make a struct Entry with key and value, and a class with vector<vector<Entry>> buckets.
2. hash(key): mix the characters, e.g. h = h * 31 + c, kept positive with % buckets.size().
3. put(key, value): scan the bucket; if the key exists, overwrite its value, else push_back a new entry.
4. get(key): scan the bucket; return the value, or -1 if absent.
pitfalls: Keep the load (entries per bucket) low by resizing; a constant bucket count degrades to O(n).
@*/
#include <iostream>
#include <vector>
#include <string>
using namespace std;

struct Entry {
  string key;
  int value;
};

class HashTable {
public:
  vector<vector<Entry>> buckets;
  HashTable(int n) { buckets = vector<vector<Entry>>(n); }
  int hash(const string& key) {
    int h = 0;
    for (char c : key) h = (h * 31 + c) % 1000003;
    return h % buckets.size();
  }
  void put(const string& key, int value) {
    int b = hash(key);
    for (Entry& e : buckets[b]) {
      if (e.key == key) { e.value = value; return; }
    }
    buckets[b].push_back({key, value});
  }
  int get(const string& key) {
    int b = hash(key);
    for (const Entry& e : buckets[b]) {
      if (e.key == key) return e.value;
    }
    return -1;
  }
};

int main() {
  HashTable t(8);
  t.put("apple", 3);
  t.put("pear", 7);
  t.put("fig", 1);
  t.put("apple", 5);
  cout << "apple " << t.get("apple") << ", pear " << t.get("pear") << ", kiwi " << t.get("kiwi") << "\n";
  return 0;
}
