/*@
title: Anagrams and character counting
category: Strings
time: O(n)
space: O(alphabet)
summary: Count letters in an array of 26; equal counts mean an anagram.
idea: Two words are anagrams if they use the same letters the same number of times. Make 26 counters; add one for each letter of the first word and subtract one for each letter of the second; all zero means anagram. The same counting array answers "first unique character", "most common letter" and many window problems.
steps:
1. vector<int> cnt(26, 0).
2. For each c in a: cnt[c − 'a']++. For each c in b: cnt[c − 'a']−−.
3. For each count, if it is not 0 return false. Return true.
4. First unique: count all letters, then scan the word again for the first letter with count 1.
pitfalls: This assumes lowercase a–z; for general text, use a map<char, int> or 256 counters.
@*/
#include <iostream>
#include <vector>
#include <string>
using namespace std;

bool isAnagram(const string& a, const string& b) {
  if (a.size() != b.size()) return false;
  vector<int> cnt(26, 0);
  for (char c : a) cnt[c - 'a']++;
  for (char c : b) cnt[c - 'a']--;
  for (int x : cnt) if (x != 0) return false;
  return true;
}

int firstUnique(const string& s) {
  vector<int> cnt(26, 0);
  for (char c : s) cnt[c - 'a']++;
  for (int i = 0; i < (int)s.size(); i++) if (cnt[s[i] - 'a'] == 1) return i;
  return -1;
}

int main() {
  cout << "listen/silent: " << isAnagram("listen", "silent") << ", rat/car: " << isAnagram("rat", "car") << "\n";
  cout << "first unique in loveleetcode: " << firstUnique("loveleetcode") << "\n";
  return 0;
}
