// Ambient occlusion at vertices: rays against a median-split BVH, plus the road below.
// c++ -O3 -shared; called from mesh.py through ctypes.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <thread>
#include <vector>
struct V { float x, y, z; };
static V operator-(V a, V b) { return {a.x-b.x, a.y-b.y, a.z-b.z}; }
static V operator+(V a, V b) { return {a.x+b.x, a.y+b.y, a.z+b.z}; }
static V operator*(V a, float s) { return {a.x*s, a.y*s, a.z*s}; }
static float dot(V a, V b) { return a.x*b.x + a.y*b.y + a.z*b.z; }
static V cross(V a, V b) { return {a.y*b.z-a.z*b.y, a.z*b.x-a.x*b.z, a.x*b.y-a.y*b.x}; }
struct Node { V lo, hi; int left, count, start; };
struct Tree {
  const V *p; const uint32_t *ix; std::vector<int> t; std::vector<Node> n; std::vector<V> c;
  void box(int a, int b, V &lo, V &hi) {
    lo = {1e9f,1e9f,1e9f}; hi = {-1e9f,-1e9f,-1e9f};
    for (int i=a;i<b;i++) for (int k=0;k<3;k++) { V v = p[ix[3*t[i]+k]];
      lo = {std::min(lo.x,v.x),std::min(lo.y,v.y),std::min(lo.z,v.z)}; hi = {std::max(hi.x,v.x),std::max(hi.y,v.y),std::max(hi.z,v.z)}; }
  }
  int build(int a, int b) {
    int id = n.size(); n.push_back({}); V lo, hi; box(a,b,lo,hi);
    Node q; q.lo = lo; q.hi = hi; q.start = a; q.count = b-a; q.left = -1;
    if (b-a > 4) {
      V d = hi-lo; int ax = d.x>d.y ? (d.x>d.z?0:2) : (d.y>d.z?1:2); int m = (a+b)/2;
      std::nth_element(t.begin()+a,t.begin()+m,t.begin()+b,[&](int i,int j){ return (&c[i].x)[ax] < (&c[j].x)[ax]; });
      q.count = 0; q.left = build(a,m); q.start = build(m,b);
    }
    n[id] = q; return id;
  }
  bool hit(V o, V d, float far) const {
    V inv = {1/d.x,1/d.y,1/d.z}; int st[64], s = 0; st[s++] = 0;
    while (s) {
      const Node &q = n[st[--s]];
      float x0=(q.lo.x-o.x)*inv.x,x1=(q.hi.x-o.x)*inv.x,y0=(q.lo.y-o.y)*inv.y,y1=(q.hi.y-o.y)*inv.y,z0=(q.lo.z-o.z)*inv.z,z1=(q.hi.z-o.z)*inv.z;
      float a = std::max({std::min(x0,x1),std::min(y0,y1),std::min(z0,z1),0.f}), b = std::min({std::max(x0,x1),std::max(y0,y1),std::max(z0,z1),far});
      if (a > b) continue;
      if (!q.count) { st[s++] = q.left; st[s++] = q.start; continue; }
      for (int i=q.start;i<q.start+q.count;i++) {
        V A = p[ix[3*t[i]]], e1 = p[ix[3*t[i]+1]]-A, e2 = p[ix[3*t[i]+2]]-A, h = cross(d,e2); float det = dot(e1,h);
        if (std::fabs(det) < 1e-12f) continue; float f = 1/det; V r = o-A; float u = f*dot(r,h); if (u<0||u>1) continue;
        V w = cross(r,e1); float v = f*dot(d,w); if (v<0||u+v>1) continue; float k = f*dot(e2,w); if (k>1e-4f && k<far) return true;
      }
    }
    return false;
  }
};
static Tree grow(const float *pos, const uint32_t *idx, int tris) {
  Tree T; T.p = (const V*)pos; T.ix = idx; T.t.resize(tris); T.c.resize(tris);
  for (int i=0;i<tris;i++) { T.t[i]=i; T.c[i] = (T.p[idx[3*i]]+T.p[idx[3*i+1]]+T.p[idx[3*i+2]])*(1/3.f); }
  if (tris) T.build(0,tris);
  return T;
}
// Whether any of `rays` eyes, in a ring `far` metres off and between two heights above the road, can see the front of each triangle.
extern "C" void seen(const float *pos, const uint32_t *idx, int tris, const float *tp, const uint32_t *ti, int n, int rays, float far, float low, float high, int *out) {
  Tree T = grow(pos, idx, tris); const V *P = (const V*)tp;
  int cores = std::clamp(std::thread::hardware_concurrency()/2, 1u, 4u); std::vector<std::thread> th;
  for (int c=0;c<cores;c++) th.emplace_back([&,c]{
    for (int i=c;i<n;i+=cores) {
      V a = P[ti[3*i]], b = P[ti[3*i+1]], d = P[ti[3*i+2]], N = cross(b-a,d-a); float l = std::sqrt(dot(N,N)); int hits = 0; if (l > 0) N = N*(1/l);
      for (int k=0;k<rays && l>0 && !hits;k++) {
        float w[3] = {.34f,.33f,.33f}; if (k%4) { w[0]=w[1]=w[2]=.1f; w[k%4-1]=.8f; }
        V o = a*w[0]+b*w[1]+d*w[2]; float f = k*2.39996323f, h = low+(high-low)*((k+.5f)/rays); V e = {std::cos(f)*far, h, std::sin(f)*far}; V D = e-o; D = D*(1/std::sqrt(dot(D,D)));
        if (dot(D,N) < .02f) continue;
        hits += !(tris && T.hit(o+N*.0015f,D,far));
      }
      out[i] = hits;
    }
  });
  for (auto &t : th) t.join();
}
extern "C" void occlude(const float *pos, const uint32_t *idx, int tris, const float *vp, const float *vn, int verts, int rays, float reach, float bias, float road, float *out) {
  Tree T = grow(pos, idx, tris);
  int cores = std::clamp(std::thread::hardware_concurrency()/2, 1u, 4u); std::vector<std::thread> th;
  for (int c=0;c<cores;c++) th.emplace_back([&,c]{
    for (int i=c;i<verts;i+=cores) {
      V N = ((const V*)vn)[i], P = ((const V*)vp)[i]+N*bias; V a = std::fabs(N.x)>.8f ? V{0,1,0} : V{1,0,0}; V X = cross(a,N); float l = 1/std::sqrt(std::max(1e-12f,dot(X,X))); X = X*l; V Y = cross(N,X);
      float open = 0;
      for (int k=0;k<rays;k++) { // cosine-weighted spiral, so the mean is the answer
        float u = (k+.5f)/rays, r = std::sqrt(u), f = k*2.39996323f + (i%7)*.9f, z = std::sqrt(1-u);
        V d = X*(r*std::cos(f)) + Y*(r*std::sin(f)) + N*z;
        if (tris && T.hit(P,d,reach)) continue;
        if (road > -1e8f && d.y < 0) { float s = (road-P.y)/d.y; open += s > reach ? 1 : .35f + .4f*std::min(1.f,s/reach*2); continue; } // the road is grey, not black
        open += 1;
      }
      out[i] = open/rays;
    }
  });
  for (auto &t : th) t.join();
}
