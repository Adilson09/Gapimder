#include <iostream>
#include <map>
#include <string>
#include <vector>

struct Vec2 {
    double x;
    double y;
    Vec2 operator+(const Vec2& o) const { return Vec2{x + o.x, y + o.y}; }
    double dot(const Vec2& o) const { return x * o.x + y * o.y; }
};

std::ostream& operator<<(std::ostream& os, const Vec2& v) {
    os << "(" << v.x << ", " << v.y << ")";
    return os;
}

class Shape {
public:
    Shape(std::string n) : name(n) {}
    std::string label() const { return name + " with area " + std::to_string(area()); }
    double area() const { return 0; }
protected:
    std::string name;
};

class Counter {
public:
    Counter(int start) : count(start), steps(0) {}
    void add(int k) {
        count += k;
        steps++;
    }
    int value() const { return count; }
    int moves() const { return steps; }
private:
    int count;
    int steps;
};

int main() {
    Vec2 a{1.5, 2};
    Vec2 b{3, -1};
    Vec2 c = a + b;
    std::cout << "a + b = " << c << "\n";
    std::cout << "a . b = " << a.dot(b) << "\n";

    Counter k(10);
    for (int i = 1; i <= 4; i++) k.add(i);
    std::cout << "counter " << k.value() << " after " << k.moves() << " adds\n";

    std::map<std::string, int> words;
    std::vector<std::string> text = {"red", "blue", "red", "green", "blue", "red"};
    for (const auto& w : text) words[w]++;
    for (const auto& [w, n] : words) std::cout << w << ": " << n << "\n";
    std::cout << "has red: " << words.count("red") << ", size " << words.size() << "\n";

    std::vector<Vec2> pts = {{0, 1}, {2, 3}};
    pts.push_back(c);
    Vec2 sum{0, 0};
    for (const auto& p : pts) sum = sum + p;
    std::cout << "sum " << sum << "\n";
    return 0;
}
