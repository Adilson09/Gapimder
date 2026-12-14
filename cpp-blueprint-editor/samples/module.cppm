// A module unit: export module, import and exported declarations.
module;
#include <cmath>
export module geometry;

export namespace geometry {
double hypot(double a, double b) { return std::sqrt(a * a + b * b); }
}

export double area(double r) { return 3.14159 * r * r; }
