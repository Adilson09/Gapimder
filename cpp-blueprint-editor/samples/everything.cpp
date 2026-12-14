// Every concept in the C++ tree, in one compilable program.
#include <algorithm>
#include <any>
#include <array>
#include <atomic>
#include <cassert>
#include <chrono>
#include <cmath>
#include <concepts>
#include <coroutine>
#include <cstdint>
#include <expected>
#include <format>
#include <functional>
#include <future>
#include <iostream>
#include <map>
#include <memory>
#include <mutex>
#include <numbers>
#include <numeric>
#include <optional>
#include <random>
#include <ranges>
#include <stdexcept>
#include <string>
#include <string_view>
#include <thread>
#include <tuple>
#include <type_traits>
#include <unordered_map>
#include <utility>
#include <variant>
#include <vector>

#define SQUARE(x) ((x) * (x))
#define VERBOSE 0

namespace geo {

enum class Colour : std::uint8_t { red, green = 4, blue };

union Bits {
  float f;
  std::uint32_t u;
};

using Real = double;
typedef int (*BinaryOp)(int, int);

class Shape {
public:
  explicit Shape(std::string name) : name_(std::move(name)) { ++count; }
  Shape(const Shape& other) = default;
  Shape(Shape&& other) noexcept = default;
  Shape& operator=(const Shape& other) = default;
  virtual ~Shape() { --count; }
  virtual Real area() const = 0;
  [[nodiscard]] const std::string& name() const { return name_; }
  static int count;
  friend std::ostream& operator<<(std::ostream& os, const Shape& s);

protected:
  std::string name_;
};

int Shape::count = 0;

std::ostream& operator<<(std::ostream& os, const Shape& s) {
  return os << s.name() << " with area " << s.area();
}

class Circle final : public Shape {
public:
  Circle(Real r) : Shape("circle"), r_(r) {}
  Real area() const override { return std::numbers::pi * r_ * r_; }

private:
  Real r_;
};

struct Vec2 {
  int x = 0;
  int y = 0;
  Vec2 operator+(const Vec2& o) const { return Vec2{x + o.x, y + o.y}; }
  auto operator<=>(const Vec2&) const = default;
};

}  // namespace geo

template <typename T>
concept Number = std::integral<T> || std::floating_point<T>;

template <Number T>
constexpr T twice(T v) { return v + v; }

template <typename T>
struct Box {
  T value;
  T get() const { return value; }
};

template <>
struct Box<bool> {
  bool value;
  bool get() const { return !value; }
};

template <typename... Ts>
auto sum(Ts... xs) { return (xs + ... + 0); }

consteval int cube(int n) { return n * n * n; }
inline int add(int a, int b = 10) { return a + b; }
double add(double a, double b) { return a + b; }

int factorial(int n) {
  if (n <= 1) {
    return 1;
  }
  return n * factorial(n - 1);
}

std::expected<int, std::string> parseDigit(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  return std::unexpected(std::string("not a digit"));
}

std::optional<int> findEven(const std::vector<int>& v) {
  for (int x : v) {
    if (x % 2 == 0) return x;
  }
  return std::nullopt;
}

struct Generator {
  int next = 0;
  int operator()() { return next++; }
};

struct Countdown {
  struct promise_type {
    int current = 0;
    Countdown get_return_object() { return Countdown{std::coroutine_handle<promise_type>::from_promise(*this)}; }
    std::suspend_always initial_suspend() noexcept { return {}; }
    std::suspend_always final_suspend() noexcept { return {}; }
    std::suspend_always yield_value(int v) { current = v; return {}; }
    void return_void() {}
    void unhandled_exception() { std::terminate(); }
  };
  std::coroutine_handle<promise_type> handle;
  explicit Countdown(std::coroutine_handle<promise_type> h) : handle(h) {}
  ~Countdown() { handle.destroy(); }
  bool next() { handle.resume(); return !handle.done(); }
};

Countdown countdown(int from) {
  for (int i = from; i > 0; --i) co_yield i;
  co_return;
}

extern "C" int c_style(int v) { return v * 3; }

static_assert(sizeof(std::uint32_t) == 4, "32-bit");

int main() {
  // Types and values
  bool ok = true;
  char letter = 'A';
  long long big = 1LL << 40;
  unsigned wrap = 0;
  wrap = wrap - 1;
  float f = 1.5f;
  const volatile int cv = 7;
  int arr[3] = {1, 2, 3};
  int* p = &arr[0];
  *p = 10;
  int& ref = arr[1];
  ref += 5;
  int&& rref = 42;
  auto deduced = 3.0 * 2;
  decltype(deduced) same = deduced;
  int geo::Vec2::*member = &geo::Vec2::y;
  geo::Vec2 v2{1, 2};
  v2.*member = 9;
  geo::BinaryOp op = [](int a, int b) { return a * b; };
  geo::Colour colour = geo::Colour::green;
  geo::Bits bits;
  bits.f = 1.0f;
  double d = static_cast<double>(arr[0]) / 4;
  int truncated = (int)d;
  const int* cp = &cv == nullptr ? nullptr : &arr[2];
  int* mp = const_cast<int*>(cp);
  auto raw = reinterpret_cast<std::uintptr_t>(mp);
  std::nullptr_t nothing = nullptr;
  static int calls = 0;
  calls++;

  // Expressions
  int a = 7, b = 3;
  int arith = (a + b) * (a - b) / 2 % 5;
  bool cmp = a < b || a >= b && !(a == b);
  auto order = (a <=> b) > 0;
  int bitsx = (a & b) | (a ^ b) << 1 >> 1;
  bitsx = ~bitsx;
  int tern = a > b ? a : b;
  ++a;
  b--;
  constexpr int compileTime = SQUARE(4) + cube(2);
  auto lambda = [a, &b](int k) mutable -> int { b += k; return a + b; };
  int fromLambda = lambda(1);

  // Statements
  {
    int scoped = 1;
    (void)scoped;
  }
  if (int r = a % 2; r == 0) {
    std::cout << "even\n";
  } else if (r == 1) {
    std::cout << "odd\n";
  } else {
    std::cout << "never\n";
  }
  if constexpr (sizeof(int) >= 4) {
    std::cout << "int has at least 32 bits\n";
  }
  switch (colour) {
    case geo::Colour::red:
      std::cout << "red\n";
      break;
    case geo::Colour::green:
      [[fallthrough]];
    default:
      std::cout << "not red\n";
  }
  int n = 0;
  while (n < 3) {
    n++;
  }
  do {
    n--;
  } while (n > 0);
  for (int i = 0; i < 3; i++) {
    if (i == 1) continue;
    if (i == 2) break;
  }
  std::vector<int> nums = {5, 3, 8, 1};
  for (const auto& x : nums) {
    n += x;
  }
  int tries = 0;
retry:
  tries++;
  if (tries < 2) goto retry;
  if (tries < 0) std::unreachable();

  // Functions
  Countdown cd = countdown(3);
  while (cd.next()) std::cout << cd.handle.promise().current;
  std::cout << factorial(5) << ' ' << add(1) << ' ' << add(1.5, 2.0) << '\n';
  std::cout << twice(21) << ' ' << sum(1, 2, 3) << ' ' << c_style(2) << '\n';
  Box<int> bi{4};
  Box<bool> bb{true};
  std::cout << bi.get() << bb.get() << '\n';

  // Classes, lifetime and memory
  {
    std::unique_ptr<geo::Shape> s = std::make_unique<geo::Circle>(1.0);
    std::shared_ptr<int> shared = std::make_shared<int>(5);
    std::weak_ptr<int> weak = shared;
    std::cout << *s << ' ' << geo::Shape::count << ' ' << weak.use_count() << '\n';
    geo::Shape* base = s.get();
    if (auto* c = dynamic_cast<geo::Circle*>(base)) {
      std::cout << "is a circle\n";
    }
  }
  int* heap = new int[4]{1, 2, 3, 4};
  delete[] heap;
  geo::Vec2 sumv = geo::Vec2{1, 1} + v2;

  // Errors
  try {
    throw std::runtime_error("boom");
  } catch (const std::exception& e) {
    std::cout << "caught " << e.what() << '\n';
  }
  auto digit = parseDigit('7');
  std::cout << digit.value_or(-1) << ' ' << findEven(nums).value_or(0) << '\n';

  // Concurrency
  std::mutex m;
  std::atomic<int> counter{0};
  {
    std::jthread t1([&] {
      std::lock_guard<std::mutex> lock(m);
      counter.fetch_add(1, std::memory_order_relaxed);
    });
  }
  std::future<int> fut = std::async(std::launch::async, [] { return 6 * 7; });
  std::cout << counter.load() << ' ' << fut.get() << '\n';

  // Standard library
  std::array<int, 3> fixed{3, 1, 2};
  std::map<std::string, int> ages{{"ada", 36}};
  std::unordered_map<int, std::string> names{{1, "one"}};
  std::sort(nums.begin(), nums.end());
  auto it = std::find(nums.begin(), nums.end(), 8);
  int total = std::accumulate(nums.begin(), nums.end(), 0);
  auto evens = nums | std::views::filter([](int x) { return x % 2 == 0; });
  for (int e : evens) std::cout << e << ' ';
  std::string text = std::format("{} + {} = {}", 2, 3, 5);
  std::string_view view = text;
  auto pair = std::make_pair(1, 'x');
  auto [first, second] = pair;
  std::tuple<int, double> tup{1, 2.0};
  std::variant<int, std::string> var = std::string("hi");
  std::any anything = 5;
  std::function<int(int)> fn = [](int x) { return x + 1; };
  std::mt19937 rng(42);
  auto start = std::chrono::steady_clock::now();
  double root = std::sqrt(16.0);
  Generator gen;
  std::cout << '\n' << view << ' ' << total << ' ' << *it << ' ' << fixed[0] << ' ' << ages["ada"] << ' '
            << names[1] << ' ' << first << second << ' ' << std::get<0>(tup) << ' ' << std::get<std::string>(var)
            << ' ' << std::any_cast<int>(anything) << ' ' << fn(1) << ' ' << root << ' ' << gen() << gen() << '\n';
  (void)ok; (void)letter; (void)big; (void)f; (void)rref; (void)same; (void)op; (void)bits; (void)truncated;
  (void)raw; (void)nothing; (void)arith; (void)cmp; (void)order; (void)tern; (void)compileTime; (void)fromLambda;
  (void)sumv; (void)rng; (void)start; (void)bitsx;
  return 0;
}
