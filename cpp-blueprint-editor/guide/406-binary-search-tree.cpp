/*@
title: Binary search tree
category: Data structures
time: O(h) per operation, h = height
space: O(n)
summary: Each node's left subtree is smaller and its right subtree larger.
idea: The ordering rule turns every lookup into a path from the root: go left if the key is smaller, right if larger. Insert walks the same path and hangs a new node where it falls off. An in-order traversal (left, node, right) visits keys in sorted order. If keys arrive in random order the height is about log n; sorted input makes a chain, which is why std::map uses a self-balancing red-black tree. Children are stored as indices into a node pool, with -1 for none.
steps:
1. Make a struct TreeNode with key, left = -1 and right = -1, and a class with vector<TreeNode> t and root = -1.
2. insert(node, key) recursive: if node == -1, push a new node and return its index; otherwise recurse left or right and store the result in the child link; return node.
3. contains(key): loop from the root, moving left or right until found or -1.
4. inorder(node): if node == -1 return; inorder(left); print key; inorder(right).
pitfalls: Assigning the recursive result back (t[node].left = insert(...)) is what links a new node in. Read the child index before the recursive call can grow the vector.
@*/
#include <iostream>
#include <vector>
using namespace std;

struct TreeNode {
  int key;
  int left;
  int right;
};

class BST {
public:
  vector<TreeNode> t;
  int root = -1;
  int insert(int node, int key) {
    if (node == -1) {
      t.push_back({key, -1, -1});
      return t.size() - 1;
    }
    if (key < t[node].key) {
      int child = insert(t[node].left, key);
      t[node].left = child;
    } else {
      int child = insert(t[node].right, key);
      t[node].right = child;
    }
    return node;
  }
  void add(int key) { root = insert(root, key); }
  bool contains(int key) {
    int cur = root;
    while (cur != -1) {
      if (key == t[cur].key) return true;
      cur = key < t[cur].key ? t[cur].left : t[cur].right;
    }
    return false;
  }
  void inorder(int node) {
    if (node == -1) return;
    inorder(t[node].left);
    cout << t[node].key << " ";
    inorder(t[node].right);
  }
  int height(int node) {
    if (node == -1) return 0;
    return 1 + max(height(t[node].left), height(t[node].right));
  }
};

int main() {
  BST tree;
  vector<int> keys = {50, 30, 70, 20, 40, 60, 80, 35};
  for (int k : keys) tree.add(k);
  tree.inorder(tree.root);
  cout << "\nheight " << tree.height(tree.root) << ", has 60: " << tree.contains(60) << ", has 65: " << tree.contains(65) << "\n";
  return 0;
}
