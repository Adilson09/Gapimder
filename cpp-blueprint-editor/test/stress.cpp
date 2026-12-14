#include <coroutine>
#include <cstdio>
#include <iostream>
#include <string>
#include <utility>
#include <vector>
#ifndef GREETING
#define GREETING "hi"
#endif
#pragma once

using namespace std::string_literals;

struct Gen {
  struct promise_type {
    int current = 0;
    Gen get_return_object() { return Gen{std::coroutine_handle<promise_type>::from_promise(*this)}; }
    std::suspend_always initial_suspend() noexcept { return {}; }
    std::suspend_always final_suspend() noexcept { return {}; }
    std::suspend_always yield_value(int v) { current = v; return {}; }
    void return_void() {}
    void unhandled_exception() { std::terminate(); }
  };
  std::coroutine_handle<promise_type> h;
  explicit Gen(std::coroutine_handle<promise_type> handle) : h(handle) {}
  Gen(const Gen&) = delete;
  ~Gen() { if (h) h.destroy(); }
  bool next() { h.resume(); return !h.done(); }
  int value() const { return h.promise().current; }
};

Gen countdown(int from) {
  for (int i = from; i > 0; --i) co_yield i;
  co_return;
}

template <class Derived>
struct Counter {
  static inline int made = 0;
  Counter() { ++made; }
  Derived& self() { return static_cast<Derived&>(*this); }
};

struct Widget : Counter<Widget> {
  int id;
  explicit operator bool() const { return id != 0; }
  operator int() const { return id; }
  int operator()(int k) const { return id * k; }
  int& operator[](std::size_t) { return id; }
};

template <typename T>
  requires requires(T a) { a + a; { a < a } -> std::convertible_to<bool>; }
T biggest(T a, T b = T{}) {
  return a < b ? b : a;
}

template <typename F, typename... Args>
decltype(auto) invoke_twice(F&& f, Args&&... args) {
  f(std::forward<Args>(args)...);
  return f(std::forward<Args>(args)...);
}

struct Point { int x; int y; };
enum Mode { off, on };
constexpr unsigned long long operator""_kb(unsigned long long v) { return v * 1024; }
int (*pick(bool first))(int, int);
int plus(int a, int b) { return a + b; }
int minus(int a, int b) { return a - b; }
int (*pick(bool first))(int, int) { return first ? plus : minus; }

int main(int argc, char* argv[]) {
  Gen g = countdown(3);
  while (g.next()) std::cout << g.value() << ' ';
  std::cout << '\n';
  Widget w{};
  w.id = 4;
  if (w) std::cout << int(w) << ' ' << w(3) << ' ' << w[0] << ' ' << Counter<Widget>::made << '\n';
  std::cout << biggest(3, 9) << ' ' << biggest(std::string("b"), "a"s) << '\n';
  int calls = 0;
  invoke_twice([&calls](int k) { calls += k; return calls; }, 2);
  Point p{.x = 1, .y = 2};
  auto [px, py] = p;
  Mode m = on;
  const char* rawText = R"(a "raw" \ string)";
  unsigned long long big = 2_kb + 1'000;
  int arr[2][3] = {{1, 2, 3}, {4, 5, 6}};
#ifdef VERBOSE
  std::puts("verbose");
#else
  std::puts(GREETING);
#endif
  auto counter = [n = 0]() mutable { return ++n; };
  counter();
  std::vector<int> v(3, 7);
  for (auto it = v.begin(); it != v.end(); ++it) *it += 1;
  int total = 0, x = 5;
  total += x > 3 ? (x, 10) : -x;
  std::cout << calls << ' ' << px + py << ' ' << m << ' ' << rawText << ' ' << big << ' ' << arr[1][2] << ' '
            << counter() << ' ' << v[2] << ' ' << total << ' ' << pick(false)(5, 3) << ' ' << argc - argc << '\n';
  return 0;
}
