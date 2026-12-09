// Three microbenchmarks run on every design in gpgpu-sim, each checked against a CPU result:
//   triad   a[i] = b[i] + s * c[i]          bandwidth bound   (12 bytes and 2 FLOP per element)
//   sgemm   C = A * B, 16x16 shared tiles   compute bound     (2 N^3 FLOP)
//   reduce  sum of x[i], shared-memory tree mixed             (4 bytes and 1 FLOP per element)
// Usage: kernels <triad|sgemm|reduce> <size>
// Prints one line: RESULT kernel=<k> size=<n> bytes=<b> flops=<f> check=<ok|FAIL>
// Cycle counts come from gpgpu-sim's own log (gpu_tot_sim_cycle), not from timers here.
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cmath>
#include <vector>
#include <cuda_runtime.h>

#define CK(x) do { cudaError_t e = (x); if (e != cudaSuccess) { printf("CUDA error %s at %s:%d\n", cudaGetErrorString(e), __FILE__, __LINE__); return 2; } } while (0)

__global__ void triad(float *a, const float *b, const float *c, float s, int n) {
  for (int i = blockIdx.x * blockDim.x + threadIdx.x; i < n; i += blockDim.x * gridDim.x) a[i] = b[i] + s * c[i];
}

#define T 16
__global__ void sgemm(const float *A, const float *B, float *C, int n) {
  __shared__ float As[T][T], Bs[T][T];
  int r = blockIdx.y * T + threadIdx.y, c = blockIdx.x * T + threadIdx.x;
  float acc = 0.f;
  for (int k0 = 0; k0 < n; k0 += T) {
    As[threadIdx.y][threadIdx.x] = A[r * n + k0 + threadIdx.x];
    Bs[threadIdx.y][threadIdx.x] = B[(k0 + threadIdx.y) * n + c];
    __syncthreads();
#pragma unroll
    for (int k = 0; k < T; ++k) acc += As[threadIdx.y][k] * Bs[k][threadIdx.x];
    __syncthreads();
  }
  C[r * n + c] = acc;
}

__global__ void reduce(const float *x, float *out, int n) {
  __shared__ float s[256];
  float v = 0.f;
  for (int i = blockIdx.x * blockDim.x + threadIdx.x; i < n; i += blockDim.x * gridDim.x) v += x[i];
  s[threadIdx.x] = v;
  __syncthreads();
  for (int w = blockDim.x / 2; w > 0; w >>= 1) { if (threadIdx.x < w) s[threadIdx.x] += s[threadIdx.x + w]; __syncthreads(); }
  if (threadIdx.x == 0) out[blockIdx.x] = s[0];
}

int main(int argc, char **argv) {
  if (argc < 3) { printf("usage: %s <triad|sgemm|reduce> <size>\n", argv[0]); return 1; }
  const char *k = argv[1];
  int n = atoi(argv[2]);
  int sms = 1;
  { cudaDeviceProp p; if (cudaGetDeviceProperties(&p, 0) == cudaSuccess && p.multiProcessorCount > 0) sms = p.multiProcessorCount; }
  bool ok = true;
  double bytes = 0, flops = 0;
  if (!strcmp(k, "triad")) {
    std::vector<float> b(n), c(n), a(n);
    for (int i = 0; i < n; ++i) { b[i] = (i % 97) * 0.5f; c[i] = (i % 89) * 0.25f; }
    float *da, *db, *dc;
    CK(cudaMalloc(&da, n * 4)); CK(cudaMalloc(&db, n * 4)); CK(cudaMalloc(&dc, n * 4));
    CK(cudaMemcpy(db, b.data(), n * 4, cudaMemcpyHostToDevice)); CK(cudaMemcpy(dc, c.data(), n * 4, cudaMemcpyHostToDevice));
    int blocks = sms * 8; if (blocks * 256 > n) blocks = (n + 255) / 256;
    triad<<<blocks, 256>>>(da, db, dc, 3.0f, n);
    CK(cudaGetLastError()); CK(cudaDeviceSynchronize());
    CK(cudaMemcpy(a.data(), da, n * 4, cudaMemcpyDeviceToHost));
    for (int i = 0; i < n && ok; ++i) ok = fabsf(a[i] - (b[i] + 3.0f * c[i])) < 1e-4f;
    bytes = 12.0 * n; flops = 2.0 * n;
  } else if (!strcmp(k, "sgemm")) {
    std::vector<float> A(n * n), B(n * n), C(n * n);
    for (int i = 0; i < n * n; ++i) { A[i] = ((i * 7) % 13) * 0.125f; B[i] = ((i * 5) % 11) * 0.25f; }
    float *dA, *dB, *dC;
    CK(cudaMalloc(&dA, n * n * 4)); CK(cudaMalloc(&dB, n * n * 4)); CK(cudaMalloc(&dC, n * n * 4));
    CK(cudaMemcpy(dA, A.data(), n * n * 4, cudaMemcpyHostToDevice)); CK(cudaMemcpy(dB, B.data(), n * n * 4, cudaMemcpyHostToDevice));
    sgemm<<<dim3(n / T, n / T), dim3(T, T)>>>(dA, dB, dC, n);
    CK(cudaGetLastError()); CK(cudaDeviceSynchronize());
    CK(cudaMemcpy(C.data(), dC, n * n * 4, cudaMemcpyDeviceToHost));
    for (int t = 0; t < 64 && ok; ++t) {   // spot-check 64 entries in double precision
      int r = (t * 37) % n, c = (t * 53) % n; double ref = 0;
      for (int q = 0; q < n; ++q) ref += (double)A[r * n + q] * B[q * n + c];
      ok = fabs(C[r * n + c] - ref) <= 1e-3 * fabs(ref) + 1e-3;
    }
    bytes = 3.0 * n * n * 4; flops = 2.0 * n * n * n;   // compulsory traffic
  } else if (!strcmp(k, "reduce")) {
    std::vector<float> x(n);
    for (int i = 0; i < n; ++i) x[i] = (i % 7) * 0.5f;
    int blocks = sms * 4; if (blocks * 256 > n) blocks = (n + 255) / 256;
    float *dx, *dout; std::vector<float> out(blocks);
    CK(cudaMalloc(&dx, n * 4)); CK(cudaMalloc(&dout, blocks * 4));
    CK(cudaMemcpy(dx, x.data(), n * 4, cudaMemcpyHostToDevice));
    reduce<<<blocks, 256>>>(dx, dout, n);
    CK(cudaGetLastError()); CK(cudaDeviceSynchronize());
    CK(cudaMemcpy(out.data(), dout, blocks * 4, cudaMemcpyDeviceToHost));
    double got = 0, ref = 0; for (float v : out) got += v; for (float v : x) ref += v;
    ok = fabs(got - ref) <= 1e-5 * ref;
    bytes = 4.0 * n; flops = 1.0 * n;
  } else { printf("unknown kernel %s\n", k); return 1; }
  printf("RESULT kernel=%s size=%d bytes=%.0f flops=%.0f check=%s\n", k, n, bytes, flops, ok ? "ok" : "FAIL");
  return ok ? 0 : 3;
}
