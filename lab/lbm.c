/* Small D3Q19 lattice Boltzmann flow solver for headless wind experiments.
   Regularised BGK collision, optional Smagorinsky eddy viscosity, full-way bounce-back walls.
   cc -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp lab/lbm.c -lm -o lab/lbm
   lbm case.txt solid.u8 inlet.f32 out.f32
   inlet.f32: nz mean speeds, then nz fluctuation amplitudes (rms per component)
   case.txt: nx ny nz steps spinup every tau cs mode ulid report cd eddy
     cd  0 = no-slip ground. Otherwise a slip ground plus rough-wall stress cd*|u|u on the first cell, cd = (0.4/ln(z1/z0))^2
     eddy  typical eddy size in cells for the synthetic inflow turbulence: 96 random divergence-free waves, fixed seed, 0.5 to 4 eddy sizes long
     mode 0  wind: inlet x=0, outlet x=nx-1, slip sides and top, wall at z=0
     mode 1  channel: inlet, outlet, periodic y, walls from the solid file only
     mode 2  cavity: periodic y, walls from the solid file, top layer moves with ulid in x
   Cell order (x*ny+y)*nz+z. Output: mean u,v,w then rms speed fluctuation, float32, lattice units. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <omp.h>
enum { Q = 19 };
static const int C[Q][3] = {{0,0,0},{1,0,0},{-1,0,0},{0,1,0},{0,-1,0},{0,0,1},{0,0,-1},{1,1,0},{-1,-1,0},{1,-1,0},{-1,1,0},
  {1,0,1},{-1,0,-1},{1,0,-1},{-1,0,1},{0,1,1},{0,-1,-1},{0,1,-1},{0,-1,1}};
static float W[Q]; static int OPP[Q], MY[Q], MZ[Q];
static int find(int a, int b, int c) { for (int q = 0; q < Q; q++) if (C[q][0]==a && C[q][1]==b && C[q][2]==c) return q; abort(); }
static float feq(int q, float r, float u, float v, float w) {
  float c = 3*(C[q][0]*u + C[q][1]*v + C[q][2]*w); return W[q]*r*(1 + c + .5f*c*c - 1.5f*(u*u+v*v+w*w)); }
static void *need(void *p) { if (!p) { fprintf(stderr, "out of memory or missing file\n"); exit(1); } return p; }
int main(int n, char **a) {
  if (n != 5) { fprintf(stderr, "lbm case.txt solid.u8 inlet.f32 out.f32\n"); return 2; }
  int nx, ny, nz, steps, spin, every, mode, report; float tau0, cs, ulid, cd, eddy;
  FILE *f = need(fopen(a[1], "r"));
  if (fscanf(f, "%d %d %d %d %d %d %f %f %d %f %d %f %f", &nx,&ny,&nz,&steps,&spin,&every,&tau0,&cs,&mode,&ulid,&report,&cd,&eddy) != 13) return 2;
  fclose(f);
  size_t N = (size_t)nx*ny*nz;
  unsigned char *S = need(malloc(N)); f = need(fopen(a[2], "rb")); if (fread(S,1,N,f) != N) return 2; fclose(f);
  float *in = need(calloc(2*nz,4)), *rm = in+nz; f = need(fopen(a[3], "rb")); if (fread(in,4,2*nz,f) != (size_t)nz*2) return 2; fclose(f);
  for (int q = 0; q < Q; q++) { int m = abs(C[q][0])+abs(C[q][1])+abs(C[q][2]); W[q] = m==0 ? 1/3.f : m==1 ? 1/18.f : 1/36.f;
    OPP[q] = find(-C[q][0],-C[q][1],-C[q][2]); MY[q] = find(C[q][0],-C[q][1],C[q][2]); MZ[q] = find(C[q][0],C[q][1],-C[q][2]); }
  float *A = need(malloc(N*Q*4)), *B = need(malloc(N*Q*4)), *M = need(calloc(N*4,4));
  #pragma omp parallel for
  for (int x = 0; x < nx; x++) for (int y = 0; y < ny; y++) for (int z = 0; z < nz; z++) { size_t i = ((size_t)x*ny+y)*nz+z;
    float u = S[i] || mode == 2 ? 0 : in[z]; for (int q = 0; q < Q; q++) A[q*N+i] = B[q*N+i] = feq(q,1,u,0,0); }
  enum { NM = 96 }; static float KX[NM], KY[NM], KZ[NM], PH[NM], SG[NM][3]; unsigned seed = 20270101; int noisy = 0; float conv = 0;
  for (int z = 0; z < nz; z++) { noisy |= rm[z] > 0; if (in[z] > conv) conv = in[z]; } conv *= .8f;
  #define RND ((seed = seed*1664525u+1013904223u) / 4294967296.f)
  for (int m = 0; m < NM; m++) { float l = eddy*.5f*powf(8, RND), k = 6.2831853f/l, c = 2*RND-1, p = 6.2831853f*RND, s = sqrtf(1-c*c), d[3] = {s*cosf(p), s*sinf(p), c}, e[3], g = 0;
    for (;;) { float q = 6.2831853f*RND, h = 2*RND-1, r = sqrtf(1-h*h), t[3] = {r*cosf(q), r*sinf(q), h}, o = t[0]*d[0]+t[1]*d[1]+t[2]*d[2]; g = 0; for (int i = 0; i < 3; i++) { e[i] = t[i]-o*d[i]; g += e[i]*e[i]; } if (g > .05f) break; }
    KX[m] = k*d[0]; KY[m] = k*d[1]; KZ[m] = k*d[2]; PH[m] = 6.2831853f*RND; for (int i = 0; i < 3; i++) SG[m][i] = e[i]/sqrtf(g)*sqrtf(6.f/NM); }
  float K = 18*sqrtf(2)*cs*cs; double t0 = omp_get_wtime(); long samples = 0;
  for (int s = 1; s <= steps; s++) {
    int keep = s > spin && s % every == 0; if (keep) samples++;
    #pragma omp parallel
    {
      float *G = need(aligned_alloc(64, ((size_t)(Q+13)*nz*4/64+1)*64)), *R = G+Q*nz, *U = R+nz, *V = U+nz, *Z = V+nz, *P = Z+nz, *T = P+6*nz;
      #pragma omp for schedule(static)
      for (int x = 0; x < nx; x++) {
        if (mode < 2 && (x == 0 || x == nx-1)) continue;
        for (int y = 0; y < ny; y++) {
          size_t i = ((size_t)x*ny+y)*nz; unsigned char *so = S+i;
          int slipy = mode == 0 && (y == 0 || y == ny-1);
          for (int q = 0; q < Q; q++) { int X = (x-C[q][0]+nx)%nx, Y = (y-C[q][1]+ny)%ny, c = C[q][2];
            float *src = A+q*N+((size_t)X*ny+Y)*nz, *g = G+q*nz;
            if (c == 0) memcpy(g, src, nz*4);
            else if (c > 0) { g[0] = src[nz-1]; memcpy(g+1, src, (nz-1)*4); }
            else { g[nz-1] = src[0]; memcpy(g, src+1, (nz-1)*4); } }
          if (slipy) { for (int q = 0; q < Q; q++) memcpy(B+q*N+i, G+MY[q]*nz, nz*4); continue; }
          memset(R, 0, nz*4*11);
          for (int q = 0; q < Q; q++) { float *g = G+q*nz, cx = C[q][0], cy = C[q][1], cz = C[q][2];
            #pragma omp simd
            for (int z = 0; z < nz; z++) { R[z] += g[z]; U[z] += cx*g[z]; V[z] += cy*g[z]; Z[z] += cz*g[z]; } }
          #pragma omp simd
          for (int z = 0; z < nz; z++) { float r = 1/R[z]; U[z] *= r; V[z] *= r; Z[z] *= r; }
          for (int q = 0; q < Q; q++) { float *g = G+q*nz, cx = C[q][0], cy = C[q][1], cz = C[q][2], w = W[q];
            #pragma omp simd
            for (int z = 0; z < nz; z++) { float c = 3*(cx*U[z]+cy*V[z]+cz*Z[z]);
              float d = g[z]-w*R[z]*(1+c+.5f*c*c-1.5f*(U[z]*U[z]+V[z]*V[z]+Z[z]*Z[z]));
              P[z]+=cx*cx*d; P[nz+z]+=cy*cy*d; P[2*nz+z]+=cz*cz*d; P[3*nz+z]+=cx*cy*d; P[4*nz+z]+=cx*cz*d; P[5*nz+z]+=cy*cz*d; } }
          #pragma omp simd
          for (int z = 0; z < nz; z++) { float p = P[z]*P[z]+P[nz+z]*P[nz+z]+P[2*nz+z]*P[2*nz+z]+2*(P[3*nz+z]*P[3*nz+z]+P[4*nz+z]*P[4*nz+z]+P[5*nz+z]*P[5*nz+z]);
            T[z] = 1-2/(tau0+sqrtf(tau0*tau0+K*sqrtf(p)/R[z])); }
          for (int q = 0; q < Q; q++) { float *o = B+q*N+i, *b = G+OPP[q]*nz, cx = C[q][0], cy = C[q][1], cz = C[q][2], w = W[q];
            float lid = mode == 2 ? 6*w*cx*ulid : 0;
            #pragma omp simd
            for (int z = 0; z < nz; z++) { float c = 3*(cx*U[z]+cy*V[z]+cz*Z[z]);
              float e = w*R[z]*(1+c+.5f*c*c-1.5f*(U[z]*U[z]+V[z]*V[z]+Z[z]*Z[z]));
              float h = (cx*cx-1/3.f)*P[z]+(cy*cy-1/3.f)*P[nz+z]+(cz*cz-1/3.f)*P[2*nz+z]+2*(cx*cy*P[3*nz+z]+cx*cz*P[4*nz+z]+cy*cz*P[5*nz+z]);
              o[z] = so[z] ? b[z] : e+T[z]*4.5f*w*h; }
            if (mode == 0 && cd > 0) { o[0] = G[MZ[q]*nz];
              if (!so[1]) { float h = sqrtf(U[1]*U[1]+V[1]*V[1]), k = 1/(1+cd*h); o[1] += feq(q,R[1],U[1]*k,V[1]*k,Z[1])-feq(q,R[1],U[1],V[1],Z[1]); } }
            if (mode == 2) o[nz-1] += lid;
            if (mode == 0) o[nz-1] = G[MZ[q]*nz+nz-1]; }
          if (keep) { float *m = M+i; 
            #pragma omp simd
            for (int z = 0; z < nz; z++) if (!so[z]) { m[z]+=U[z]; m[N+z]+=V[z]; m[2*N+z]+=Z[z]; m[3*N+z]+=U[z]*U[z]+V[z]*V[z]+Z[z]*Z[z]; } }
        }
      }
      if (mode < 2) {
        #pragma omp for schedule(static)
        for (int y = 0; y < ny; y++) for (int z = 0; z < nz; z++) for (int e = 0; e < 2; e++) {
          size_t i = ((size_t)(e ? nx-1 : 0)*ny+y)*nz+z, j = ((size_t)(e ? nx-2 : 1)*ny+y)*nz+z;
          float r = 0, u = 0, v = 0, w = 0, h[Q];
          for (int q = 0; q < Q; q++) { h[q] = B[q*N+j]; r += h[q]; u += C[q][0]*h[q]; v += C[q][1]*h[q]; w += C[q][2]*h[q]; }
          u /= r; v /= r; w /= r;
          float fx = 0, fy = 0, fz = 0;
          if (!e && noisy && !S[i]) {
            #pragma omp simd reduction(+:fx,fy,fz)
            for (int m = 0; m < NM; m++) { float c = cosf(KY[m]*y+KZ[m]*z-KX[m]*conv*s+PH[m]); fx += SG[m][0]*c; fy += SG[m][1]*c; fz += SG[m][2]*c; } }
          for (int q = 0; q < Q; q++) B[q*N+i] = e ? h[q]-feq(q,r,u,v,w)+feq(q,1,u,v,w) : feq(q,r,S[i]?0:in[z]+rm[z]*fx,rm[z]*fy,rm[z]*fz); } }
      free(G);
    }
    float *t = A; A = B; B = t;
    if (s % report == 0 || s == steps) { double q1 = 0, q2 = 0, e = 0, mr = 0;
      #pragma omp parallel for reduction(+:q1,q2,e,mr)
      for (size_t i = 0; i < N; i++) { if (S[i]) continue; double r = 0, u = 0; for (int q = 0; q < Q; q++) { r += A[q*N+i]; u += C[q][0]*A[q*N+i]; }
        size_t x = i/nz/ny; mr += r; e += u*u/r; if (x == (size_t)nx/10) q1 += u; if (x == (size_t)nx*9/10) q2 += u; }
      if (!isfinite(e)) { printf("{\"step\":%d,\"diverged\":true}\n", s); return 3; }
      printf("{\"step\":%d,\"fluxIn\":%.6g,\"fluxOut\":%.6g,\"energy\":%.6g,\"mass\":%.8g,\"seconds\":%.1f,\"mlups\":%.1f}\n", s, q1, q2, e, mr, omp_get_wtime()-t0, N/1e6*s/(omp_get_wtime()-t0)); fflush(stdout); }
  }
  for (size_t i = 0; i < N; i++) { for (int c = 0; c < 4; c++) M[c*N+i] /= samples ? samples : 1;
    float m = M[i]*M[i]+M[N+i]*M[N+i]+M[2*N+i]*M[2*N+i], d = M[3*N+i]-m; M[3*N+i] = d > 0 ? sqrtf(d) : 0; }
  f = need(fopen(a[4], "wb")); fwrite(M, 4, N*4, f); return fclose(f) != 0;
}
