// A program the in-browser simulator can run step by step. Press Simulate.
#include <iostream>
#include <string>
#include <vector>

enum Shape { Circle, Square, Triangle };

int fib(int n) {
    if (n < 2) {
        return n;
    }
    return fib(n - 1) + fib(n - 2);
}

bool isPrime(int n) {
    if (n < 2) {
        return false;
    }
    for (int d = 2; d * d <= n; d++) {
        if (n % d == 0) {
            return false;
        }
    }
    return true;
}

std::string describe(Shape s) {
    switch (s) {
        case Circle:
            return "round";
        case Square:
            return "four corners";
        default:
            return "three corners";
    }
}

void doubleAll(std::vector<int>& v) {
    for (int& x : v) {
        x = x * 2;
    }
}

int main() {
    std::vector<int> primes;
    for (int i = 2; primes.size() < 8; i++) {
        if (isPrime(i)) {
            primes.push_back(i);
        }
    }
    std::cout << "First primes:";
    for (int p : primes) {
        std::cout << " " << p;
    }
    std::cout << "\n";

    doubleAll(primes);
    std::cout << "Doubled, the last one is " << primes.back() << "\n";

    int total = 0;
    int k = 0;
    while (k < 10) {
        total += fib(k);
        k++;
    }
    std::cout << "Sum of fib(0..9) = " << total << "\n";

    auto square = [](int x) { return x * x; };
    std::cout << "7 squared is " << square(7) << "\n";

    std::string word = "blueprint";
    std::cout << word << " has " << word.size() << " letters\n";
    std::cout << "A square has " << describe(Square) << "\n";

    double avg = total / 10.0;
    std::cout << "Average: " << avg << "\n";

    try {
        throw std::string("caught it");
    } catch (const std::string& e) {
        std::cout << "Exception: " << e << "\n";
    }
    return 0;
}
