import { spotOf, squareAt } from "../engine/grid";
import { COLS, ROWS, type Spot } from "../engine/types";
import { glowMap } from "./glow";
import { packed } from "./soften";
import { PRESS_PX, type Press } from "./touch";

/**
 * The clay globe. One lit ball in WebGL: the sea floor is carved in, and a wave is light and shade on the water.
 * Every wave is drawn where the solver's own travel times say the wave is, never from a made-up circle.
 */
const RAD = Math.PI / 180, WAVES = 13, /** sharp tiles: squares round the world, squares and degrees a tile */ NEAR_W = 21600, TILE = 900, WIDE = 15;
type V3 = readonly [number, number, number];
const unit = (lat: number, lon: number): V3 => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
const between = (a: V3, b: V3) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export type Bead = Spot & { /** 0 waiting, 1 the wave has reached it */ lit: number; bad?: boolean };
export type Clay = {
  /** Fronts: which stored travel-time map, and how many hours the wave has run in it. */
  waves: { layer: number; hours: number }[];
  /** 1 = one wave going out, 0 = many coming back, where only the places they agree on light up. */ out: number;
  lift: number; beads: Bead[]; pin: Spot | null; /** the pin a visitor put in, in the game */ guess?: Spot | null; /** height of the pin over the ground, 0 = landed */ fall: number; source: Spot | null; patch: number;
  /** Hours between rings, for the still pictures. 0 = off */ rings: number;
  /** 0..1, how far the magnifier over the pin has opened */ lens: number;
};
export const CALM: Clay = { waves: [], out: 1, lift: 0, beads: [], pin: null, fall: 0, source: null, patch: 0, rings: 0, lens: 0 };

const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
uniform mat3 uTurn; uniform vec2 uSize, uMid; uniform float uR, uDots, uTexW, uLift, uOut, uRings, uCarve;
uniform sampler2D uRelief, uLand, uCoast, uWater; uniform float uTime, uDetail; uniform sampler2DArray uTrips, uNear; uniform vec4 uBox; uniform int uN; uniform vec2 uWave[${WAVES}];
const float PI = 3.14159265;
const vec2 FAR = vec2(.5 / PI, -1. / PI);
vec2 lonlat(vec3 p){ return vec2(atan(p.y, p.x), asin(clamp(p.z, -1., 1.))); }
float relief(vec2 q, float part, float lod){
  float v = clamp(.5 - q.y / PI, .004, .996);
  float far = textureLod(uRelief, vec2(q.x / (2. * PI) + .5, (v + part) / 3.), lod).r;
  if (uBox.z <= 0.) return far;
  // Under the magnifier the same sea floor comes from sharper tiles, blended in at their edge.
  vec2 b = vec2(mod(q.x - uBox.x, 2. * PI), uBox.y - q.y) / uBox.zw, e = min(b, 1. - b); float in_ = smoothstep(.0, .04, min(e.x, e.y));
  return in_ <= 0. ? far : mix(far, textureLod(uNear, vec3(b, part), lod + log2(${NEAR_W}. / uTexW)).r, in_);
}
float ground(vec2 q, float lod){ return relief(q, 2., lod) * 2. - 1.; }
`;
const BALL_V = COMMON + `
in vec2 aAt; out vec3 vP;
void main(){
  vec3 n = vec3(sin(aAt.x) * cos(aAt.y), sin(aAt.x) * sin(aAt.y), cos(aAt.x));
  vec3 p = uTurn * n; vec2 q = lonlat(p);
  float g = ground(q, max(0., log2(uTexW / 380.)) + 1.);
  float r = 1. + max(g - .1, 0.) * uCarve * .30; // only mountains stand up. A coast has no step
  vP = p; vec3 s = n * r;
  gl_Position = vec4((uMid + s.xy * uR) / uSize * 2. - 1., -s.z * .4, 1.);
}`;
const LIGHT = `
const vec3 KEY = normalize(vec3(-.56, .60, .60));
vec3 lit(vec3 base, vec3 n, float ao, float shade, float gloss){
  float k = dot(n, KEY), wrap = clamp((k + .42) / 1.42, 0., 1.);
  vec3 key = vec3(1.0, .97, .92) * 1.18 * pow(wrap, 1.25) * mix(.45, 1., shade);
  vec3 amb = mix(vec3(.17, .19, .25), vec3(.26, .30, .36), .5 + .5 * n.y) * ao;
  float spec = pow(max(dot(n, normalize(KEY + vec3(0., 0., 1.))), 0.), 22.) * gloss * shade;
  return base * (key + amb) + spec * vec3(.50, .78, 1.);
}
vec3 done(vec3 c){ c = max(c, 0.); c = c * (1. + c * .06) / (1. + c * .20); return pow(c, vec3(1. / 2.2)); }
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
`;
const BALL_F = COMMON + LIGHT + `
in vec3 vP; out vec4 oC;
uniform vec3 uLens, uPress, uPush; uniform vec4 uSpot[16]; uniform float uGlow[16]; uniform int uSpots; uniform sampler2D uPatch; uniform float uPatchOn;
float hash(vec3 p){ p = fract(p * .3183099 + .1) * 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float cloud(vec3 p){ vec3 i = floor(p), f = p - i; f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec2 qx, qy; // how far longitude and latitude move from one dot to the next, so the chip can pick the sharpest map even near the rim
float inTiles(vec2 q, out vec2 b){ b = vec2(mod(q.x - uBox.x, 2. * PI), uBox.y - q.y) / max(uBox.zw, 1e-6); vec2 e = min(b, 1. - b); return uBox.z > 0. ? smoothstep(.0, .04, min(e.x, e.y)) : 0.; }
/** The same maps as relief(), as sharp as the screen can show. */
float inland = 0.; // far from any sea the near tiles are kept soft to save room, so there the map of the whole world is used
float fineRelief(vec2 q, float part){
  vec2 b; float in_ = inTiles(q, b) * (1. - inland), far = 0., near = 0.;
  if (in_ < 1.) { vec2 k = FAR / vec2(1., 3.); far = textureGrad(uRelief, vec2(q.x * FAR.x + .5, (clamp(.5 - q.y / PI, .004, .996) + part) / 3.), qx * k, qy * k).r; }
  if (in_ > 0.) { vec2 k = vec2(1., -1.) / uBox.zw; near = textureGrad(uNear, vec3(b, part), qx * k, qy * k).r; }
  return mix(far, near, in_);
}
float fineSlope(vec2 q, float part){ float s = fineRelief(q, part) * 2. - 1.; return s * abs(s) * 40.; }
/** Kilometres to the coast: under 0 at sea, over 0 on land. The coast is drawn from this as a line, so it is never a row of squares. */
float shore(vec2 q){
  vec2 b; float in_ = inTiles(q, b) * (1. - smoothstep(4., 7., 6371. / uR)), far = 0., near = 0.; // the sharp map only knows the last 12 km: from further back, open sea would all count as coast
  if (in_ < 1.) far = (textureGrad(uCoast, vec2(q.x * FAR.x + .5, .5 - q.y / PI), qx * FAR, qy * FAR).r * 255. - 128.) * (40. / 127.);
  if (in_ > 0.) { vec2 k = vec2(1., -1.) / uBox.zw; near = (textureGrad(uNear, vec3(b, 3.), qx * k, qy * k).r * 255. - 128.) * (12. / 127.); }
  return mix(far, near, in_);
}
/**
 * Small waves on the sea. A picture of water, not data. Two sheets drift across each other and a slow one rolls under them, always
 * the same size on the screen, so they are as fine in the magnifier as on the whole ball. Slope x and y, and the light on the floor.
 */
vec3 sheet(vec2 a, vec2 dx, vec2 dy){
  float t = uTime;
  vec3 A = textureGrad(uWater, a + t * vec2(.022, .013), dx, dy).rgb, C = textureGrad(uWater, a * .31 + t * vec2(-.007, .008) + .37, dx * .31, dy * .31).rgb;
  vec2 s = (A.xy - .5) + (C.xy - .5) * .45; float light = A.z;
  if (uDetail > .7) { vec3 B = textureGrad(uWater, vec2(-a.y, a.x) * 1.63 + t * vec2(.017, -.025), vec2(-dx.y, dx.x) * 1.63, vec2(-dy.y, dy.x) * 1.63).rgb; s += vec2(B.y - .5, .5 - B.x) * .8; light = min(A.z, B.z) * 1.6 + A.z * B.z; }
  return vec3(s, light);
}
/** The slope of the small waves as a direction on the ball, and the light on the floor. */
vec4 water(vec3 p, vec3 px, vec3 py, float f){
  vec3 w = pow(abs(p), vec3(10.)); w /= w.x + w.y + w.z; vec4 o = vec4(0.); px *= f; py *= f; vec3 a = p * f;
  if (w.x > .02) { vec3 s = sheet(a.yz, px.yz, py.yz); o += w.x * vec4(0., s.x, s.y, s.z); }
  if (w.y > .02) { vec3 s = sheet(a.xz + .31, px.xz, py.xz); o += w.y * vec4(s.x, 0., s.y, s.z); }
  if (w.z > .02) { vec3 s = sheet(a.xy + .67, px.xy, py.xy); o += w.z * vec4(s.x, s.y, 0., s.z); }
  return o;
}
const vec2 SZ = vec2(${COLS}., ${ROWS}.);
/** Four taps that add up to a cubic B-spline: the half-degree squares can no longer be seen, in the line or in its slope. */
void taps(vec2 q, out vec4 at, out vec4 k){
  vec2 st = vec2(q.x / (2. * PI) + .5, (q.y / PI * 180. + 75.) / 150.) * SZ - .5, i = floor(st), f = st - i, f2 = f * f, f3 = f2 * f;
  vec2 w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., g0 = (1. - 3. * f + 3. * f2 - f3) / 6. + w1, g1 = 1. - g0;
  at = vec4((i - .5 + w1 / g0) / SZ, (i + 1.5 + w3 / g1) / SZ); k = vec4(g0, g1);
}
/** Hours the wave needs to get here, and hours per radian of sea (slow, shallow water is high). */
vec2 trip(vec2 q, float layer){
  vec4 a, k; taps(q, a, k);
  vec3 c = (textureLod(uTrips, vec3(a.xy, layer), 0.).rgb * k.x + textureLod(uTrips, vec3(a.zy, layer), 0.).rgb * k.z) * k.y
         + (textureLod(uTrips, vec3(a.xw, layer), 0.).rgb * k.x + textureLod(uTrips, vec3(a.zw, layer), 0.).rgb * k.z) * k.w;
  return vec2(c.r + c.g, max(c.b, 3.));
}
/** Where the area that fits the clocks is, and how well it fits there. */ vec2 patchAt(vec2 q){ vec4 a, k; taps(q, a, k); return (textureLod(uPatch, a.xy, 0.).rg * k.x + textureLod(uPatch, a.zy, 0.).rg * k.z) * k.y + (textureLod(uPatch, a.xw, 0.).rg * k.x + textureLod(uPatch, a.zw, 0.).rg * k.z) * k.w; }
float shelf(float s){ return 1. - smoothstep(34., 54., s); } // on the shallowest shelves, and where two seas' times jump, a line would be a scratch
float thin; // the width of a crest on the ground: a hair on a big globe, still a dot and a half wide on a small one
/** The trail: ripples that follow the front by real hours, closer together and fainter the further back. -1..1 */
float ripple(float t, float s, float bend){
  if (t <= 0.) return 0.;
  float x = (t + bend) / .60, wide = .60 / (1. + .10 * x) / s * uR;
  return cos(2. * PI * (x + .05 * x * x)) * smoothstep(.12, .55, t) * exp(-t / 1.35) * smoothstep(5., 13., wide);
}
float swell(float d, float s, float b, float bend){ float w = thin * 2.2; return exp(-d * d / (w * w) * (d > 0. ? .30 : 1.)) + .60 * b * ripple(d * s, s, bend); }
void main(){
  if (uLens.z > 0. && distance(gl_FragCoord.xy, uLens.xy) > uLens.z) discard;
  vec3 p = normalize(vP); vec2 glass = uLens.z > 0. ? (gl_FragCoord.xy - uLens.xy) / uLens.z : vec2(0.); float out_ = length(glass);
  if (uLens.z > 0.) { // through glass: every dot is worked out on its own, so nothing is made of flat pieces, and only the last bit of the edge bends
    float bend = smoothstep(.84, 1., out_); vec2 at = (uLens.xy + glass * uLens.z * (1. + .16 * bend * bend) - uMid) / uR; float r2 = dot(at, at);
    if (r2 < .96) p = uTurn * vec3(at, sqrt(1. - r2)); }
  vec3 v = transpose(uTurn) * p; vec2 q = lonlat(p);
  float cl = max(cos(q.y), .06), nv = max(v.z, .12); bool close = uBox.z > 0.;
  float lod = log2(uTexW / (2. * PI * uR) / mix(1., nv, .6)), fine = close ? .3 : 1.; if (!close) lod = max(0., lod);
  vec3 E = vec3(-sin(q.x), cos(q.x), 0.), N = cross(p, E);
  vec4 W = vec4(0.);
  vec3 px = dFdx(p), py = dFdy(p); float waves = uR / (uDots * (close ? 210. * clamp(uLens.z / (uDots * 140.), .55, 1.) : 230.)); /* a small magnifier gets finer waves */ { if (uDetail > 0.) W = water(p, px, py, waves); qx = vec2(dot(px, E) / cl, dot(px, N)); qy = vec2(dot(py, E) / cl, dot(py, N)); }
  float broad = ground(q, max(lod, log2(uTexW / 160.)));
  if (close) inland = smoothstep(18., 36., (textureGrad(uCoast, vec2(q.x * FAR.x + .5, .5 - q.y / PI), qx * FAR, qy * FAR).r * 255. - 128.) * (40. / 127.));
  float km = shore(q), dot_ = clamp(length(vec2(dFdx(km), dFdy(km))), 6371. / uR * .7, 6371. / uR * 9.); // km a dot
  float wet = 1. - smoothstep(-.6, .6, km / dot_), line_ = 1. - smoothstep(uDots * .35, uDots * .35 + 1., abs(km) / dot_);
  thin = max(.0052, 1.5 / uR);
  float crest = 0., foam = 0., wash = 0., dip = 0., core = 0.; vec2 lean = vec2(0.);
  float sea01 = wet * uLift * (1. - smoothstep(1.27, 1.306, abs(q.y)));
  if (uLift > 0. && wet > 0.) {
    if (uRings > 0.) { // stills: one line for every so many hours, brightest at the front
      vec2 a = trip(q, 0.); float full = uWave[0].y, near = floor(a.x / uRings + .5) * uRings, d = (near - a.x) / a.y, on = step(.5 * uRings, a.x) * smoothstep(14., 34., uRings / a.y * uR) * shelf(a.y);
      float old = exp(-max(a.x - uRings, 0.) / 11.), l = exp(-d * d / (thin * thin * 1.1)) * on;
      foam = l * (.42 + .58 * old) + on * step(0., d) * exp(-d / .045) * .26 * old; wash = .30 * exp(-a.x / 7.);
      crest = l * (1. - smoothstep(.5 * uRings, 1.5 * uRings, a.x));
    } else if (uOut > .5) {
      vec2 a = trip(q, uWave[0].x); float h = uWave[0].y, tau = h - a.x, d = tau / a.y;
      if (d > -.22) {
        float e = .010; vec2 dir = vec2(trip(q + vec2(e / cl, 0.), uWave[0].x).x - a.x, trip(q + vec2(0., e), uWave[0].x).x - a.x); dir /= max(length(dir), 1e-4);
        float up = clamp(sqrt(a.y / 9.), .85, 1.35), born = smoothstep(0., .5, h) * shelf(a.y), sun = .5 + .5 * dot(dir.x * E + dir.y * N, uTurn * KEY), bend = (cloud(p * 5.) - .5) * .36, r = ripple(tau, a.y, bend);
        float tw = thin * mix(.72, 1.35, smoothstep(.25, .75, cloud(p * 7. + 3.))), line = exp(-d * d / (tw * tw) * (d > 0. ? .30 : .65)), ahead = d < 0. ? exp(d / .045) : 0., back = d > 0. ? exp(-d / .020) : exp(d / .010), in_ = step(0., d);
        // A lit swell: the light does the drawing, and no crest is even all the way along.
        float rough = cloud(p * 9.) * .65 + cloud(p * 23.) * .35, b = mix(.20, 1.30, smoothstep(.25, .75, rough));
        lean = -dir * (swell(d + thin * .5, a.y, b, bend) - swell(d - thin * .5, a.y, b, bend)) * up * 1.25;
        core = exp(-(d - tw * .7) * (d - tw * .7) / (tw * tw * .5)); crest = line * mix(.70, 1., sun) * (1. - smoothstep(-.10, .02, broad)); foam = back * mix(.36, .58, sun) + .07 * ahead + pow(max(r, 0.), 1.7) * b * .62;
        float low = (d - thin * 5.5) / (thin * 3.2); dip = max(-r, 0.) * b * .50 + exp(-low * low) * .62 * mix(.7, 1., b); // the trough behind the crest is darker
        wash = (.15 * exp(-max(tau, 0.) / 1.3) + .05 * exp(-max(tau, 0.) / 4.)) * in_ * mix(.22, 1., smoothstep(1., 4.5, h));
        crest *= born; foam *= born; dip *= born;
        // Where the front has just reached a coast the water breaks: a short flash of foam on the sea side.
        float surf = smoothstep(-34., -3., km) * smoothstep(0., .10, tau) * exp(-max(tau, 0.) / .55) * smoothstep(0., .5, h); foam += surf * mix(.45, 1.15, smoothstep(.3, .7, cloud(p * 55. + uTime * .15)));
      }
    } else { // the way back: a thin ring from every gauge. A ring brightens only where the others come close too.
      float dark = 1., trail = 0., near = 0., cross_ = 0., many = float(uN);
      for (int k = 0; k < uN; k++) {
        float h = uWave[k].y; if (h <= 0.) continue;
        vec2 a = trip(q, uWave[k].x); float tau = h - a.x, d = tau / a.y, on = smoothstep(0., .5, h) * shelf(a.y);
        float l = exp(-d * d / (thin * thin * .55)) + (d > 0. ? exp(-d / .012) * .20 : exp(d / .014) * .16);
        dark *= 1. - min(.92, l * on); if (d > 0.) trail += on * (exp(-d / .055) * .34 + max(ripple(tau, a.y, 0.), 0.) * exp(-tau / .9) * .38); near += exp(-tau * tau / .9); cross_ += on * exp(-d * d / (thin * thin * 14.));
      }
      float by = smoothstep(.15, .75, near / many);
      foam = (1. - dark) * max(mix(.34, .56, cloud(p * 5.)), smoothstep(1.05, 2.2, cross_)); wash = min(trail, .6) + by * .30;
    }
  }
  vec2 push = vec2(0.); float hollow = 0., splash = 0.;
  if (uPush.z > 0. && wet > 0.) { // a finger on the water: how deep, how far the splash is, how wide
    vec3 far = v - uPress; float l = length(far), s = l / uPush.z, k = uPush.y, left = (1. - k) * (1. - k), w = .13 + .13 * k, R = .45 + 2.1 * (1. - left);
    if (s < 6.) { float e = (s - R) / w, e2 = (s - R * .55) / w, a = exp(-e * e) * left, b = exp(-e2 * e2) * left * .55, sink = exp(-s * s), lip = (s - 1.32) / .20;
      hollow = uPush.x * sink; splash = a + b + uPush.x * .34 * exp(-lip * lip); vec3 dir = uTurn * (far / max(l, 1e-5)); push = vec2(dot(dir, E), dot(dir, N)) * wet * (.95 * uPush.x * 2. * s * sink - 1.3 * (e * a + e2 * b)); } }
  vec2 ws = vec2(dot(W.xyz, E), dot(W.xyz, N)), under = q + ws / vec2(cl, 1.) * (wet * 7. * uDots / uR) - push / vec2(cl, 1.) * uPush.z * .30 - lean / vec2(cl, 1.) * sea01 * .011; // the floor swims a little, seen through the small waves, and bends where the big one passes
  float g = fineRelief(under, 2.) * 2. - 1., dry = max(g - .1, 0.) * (1. - wet);
  vec2 sl = vec2(fineSlope(under, 0.), fineSlope(under, 1.)), t = sl * uCarve * mix(close ? 1.25 - .5 * inland : 1.9, .34, wet);
  t += clamp(lean, -.9, .9) * sea01 + clamp(push, -1., 1.);
  vec3 n = normalize(transpose(uTurn) * normalize(p - E * t.x - N * t.y));
  float ao = mix(clamp(1. + (dry - max(broad - .1, 0.)) * 2.2, .72, 1.12), clamp(1. + (g - broad) * .35, .88, 1.1), wet), shade = 1.;
  if (wet < 1.) { // mountains throw a soft shadow on the land
    vec3 kw = uTurn * KEY; vec2 kd = vec2(dot(kw, E) / cl, dot(kw, N)); float here = dry * uCarve, kz = max(.22, dot(v, KEY));
    for (int i = 1; i <= 5; i++) { float s = float(i) * .010 * fine; shade = min(shade, 1. - smoothstep(0., .016 * fine, max(ground(q + kd * s, lod + 1.) - .1, 0.) * uCarve - here - s * kz * .85)); }
    shade = mix(1., mix(.62, 1., shade), 1. - wet);
  }
  float d = clamp(-(g * .55 + broad * .45 + .1) / .74, 0., 1.), off = clamp(-(ground(q, max(lod, log2(uTexW / 420.))) * .5 + broad * .5) / .30, 0., 1.);
  // Shallow water is a slow fade from the coast into the deep, a little greener, never a bright band.
  vec3 sea = mix(lin(vec3(.150,.395,.530)), lin(vec3(.080,.29,.49)), smoothstep(.0, .95, d * 1.2 + off * .5)); sea = mix(sea, lin(vec3(.028,.150,.325)), smoothstep(.38, .95, d));
  vec3 land = lin(textureLod(uLand, vec2(q.x / (2. * PI) + .5, .5 - q.y / PI), max(0., lod)).rgb);
  vec3 base = mix(land, sea, wet), shine = vec3(0.); float in01 = 0.;
  vec3 HOT = lin(vec3(1.,.55,.13)), FOAM = lin(vec3(.93,.97,.96)), MIST = lin(vec3(.40,.68,.82));
  base = mix(base, MIST, clamp(wash, 0., 1.) * sea01);
  base *= 1. - dip * sea01;
  base = mix(base, FOAM, clamp(foam, 0., 1.) * .92 * sea01);
  base = mix(base, mix(HOT, lin(vec3(1.,.90,.72)), core * .85), smoothstep(.30, .85, crest) * sea01); // pale where the water is highest, warm on the leading side
  base = mix(base * (1. - .62 * hollow * wet), FOAM, clamp(splash, 0., 1.) * .70 * wet);
  for (int i = 0; i < uSpots; i++) { // a soft shadow under the pin and the gauges, and a soft light as the wave reaches a gauge
    vec3 c = uSpot[i].xyz; float s = uSpot[i].w; vec3 far = v - c, dd = far - vec3(-KEY.x, -KEY.y, 0.) * s * -.45;
    ao *= 1. - .45 * exp(-dot(dd, dd) / (s * s) * 1.3); base = mix(base, FOAM, uGlow[i] * exp(-dot(far, far) / (s * s) * .16) * .75 * wet); }
  if (uPatchOn > 0.) { // light in the water: palest where the clocks agree best, fading out through lit blue water, never a green or sand that could be land. The sea floor shows through
    vec2 a = patchAt(q); a.x *= 1. - smoothstep(75., 78., abs(q.y) * 180. / PI); /* the map of the clocks ends at 75 degrees: the light fades there */ float in_ = smoothstep(.36, .54, a.x) * uPatchOn * wet; in01 = in_; float much = smoothstep(.05, .95, clamp(a.y, 0., 1.));
    base = mix(base, lin(vec3(.16,.66,.90)), in_ * (.44 + .22 * much)); base = mix(base, lin(vec3(.80,.97,.95)), in_ * much * .60); // no hills in it: only the small waves, so it stays water
    float edge_ = (a.x - .45) / max(fwidth(a.x), 1e-4); base = mix(base, lin(vec3(.88,.97,.98)), (1. - smoothstep(uDots * .4, uDots * .4 + 1., abs(edge_))) * uPatchOn * wet * (close ? .42 : .35));
    shine = lin(vec3(.70,.95,.95)) * in_ * much * much * .10; n = normalize(mix(n, v, in_ * .85)); }
  base = mix(base, lin(vec3(.86,.93,.90)), line_ * (close ? .85 : .5) * smoothstep(.10, .5, v.z)); // the coast itself, one thin pale line
  // Water: the side of each small wave that faces the light is paler, the sky shows near the rim, and the sun breaks up on the crests.
  vec3 tilt = transpose(uTurn) * W.xyz, dome = close ? normalize(vec3((gl_FragCoord.xy - uLens.xy) / uLens.z * .55, 1.)) : v; bool live_ = uDetail > 0. && wet > 0.; float day = clamp((dot(dome, KEY) + .35) / 1.35, 0., 1.);
  if (live_) {
    float face_ = dot(tilt.xy, vec2(-KEY.x, -KEY.y)) * 1.25;
    base *= 1. + wet * clamp(face_ * 2.6, -.5, 1.1) * mix(.45, 1., day) * (close ? 1. : .68) * (1. - .50 * in01);
    base += wet * W.w * pow(1. - smoothstep(0., .34, d), 2.) * lin(vec3(.36, .62, .60)) * .5 * day; // light on a shallow floor
  }
  vec3 c = lit(base, n, ao, shade, wet * mix(.05, .55, min(1., length(lean) * 2. * sea01 + length(push) * .5)));
  if (live_) {
    vec3 H = normalize(KEY + vec3(0., 0., 1.)), roll = transpose(uTurn) * ((E * lean.x + N * lean.y) * sea01 + (E * push.x + N * push.y) * .25) * .5, wn = normalize(dome - tilt * .5 - roll);
    float flat_ = max(dot(normalize(dome - roll), H), 0.), sky = .02 + .98 * pow(1. - clamp(wn.z, 0., 1.), 5.);
    vec3 sun = vec3(.72, .90, 1.) * pow(max(dot(wn, H), 0.), 26.) * .15;
    if (flat_ > .86 && uDetail > .7) { // the sun breaks into small sparks on much finer waves, thickest where a calm sea would mirror it
      vec3 f = transpose(uTurn) * water(p, px, py, waves * 2.7).xyz; float hit = max(dot(normalize(dome - tilt * .22 - f * .46 - roll), H), 0.);
      sun += vec3(1., .93, .76) * pow(smoothstep(.985, 1., hit), 3.) * smoothstep(.86, .985, flat_) * (close ? 0. : .5); }
    c += wet * (1. - .35 * in01) * (sun * (1. - .65 * uPatchOn) + vec3(.35, .55, .72) * sky * .30);
  }
  c += shine;
  c += HOT * smoothstep(.35, 1., crest) * sea01 * .30 + FOAM * foam * sea01 * .10; // a crest gives a little light of its own
  { float y = max(c.r, max(c.g, c.b)); c *= mix(1., min(1., (.95 + (y - .95) * .3) / y), 1. - wet); } // the sunny side of the land never burns out
  float rim = pow(1. - clamp(v.z, 0., 1.), 3.4); c += rim * mix(vec3(.10, .17, .27), vec3(.62, .74, .84), clamp(.45 + .7 * dot(v, KEY), 0., 1.)) * .55;
  if (uLens.z > 0.) { // the edge of the glass: a little darker, with the lamp caught on its upper left and a faint return low on the right
    float turn_ = dot(glass / max(out_, 1e-3), normalize(KEY.xy)); c *= 1. - .38 * pow(smoothstep(.72, 1., out_), 2.);
    c += vec3(.80, .93, 1.) * smoothstep(.925, .965, out_) * (1. - smoothstep(.975, .995, out_)) * (pow(max(turn_, 0.), 5.) * .17 + pow(max(-turn_, 0.), 9.) * .05); }
  c = done(c);
  c += (hash(vec3(gl_FragCoord.xy, 1.)) - .5) * .004; // under one step of colour: it stops bands, nobody can see it
  oC = vec4(c, 1.);
}`;
const BIT_V = `#version 300 es
precision highp float; in vec3 aP, aN; uniform vec3 uAt; uniform mat3 uLean; uniform float uBig, uR; uniform vec2 uSize, uMid; out vec3 vN;
void main(){ vec3 s = uAt + uLean * aP * uBig; vN = uLean * aN; gl_Position = vec4((uMid + s.xy * uR) / uSize * 2. - 1., -s.z * .4, 1.); }`;
const BIT_F = `#version 300 es
precision highp float; in vec3 vN; uniform vec3 uInk, uLens; uniform float uGloss; out vec4 oC;` + LIGHT + `
void main(){ if (uLens.z > 0. && distance(gl_FragCoord.xy, uLens.xy) > uLens.z) discard; vec3 n = normalize(vN); oC = vec4(done(lit(pow(uInk, vec3(2.2)), n, .9, 1., uGloss)), 1.); }`;

/** A shape turned on a wheel: a list of (radius, height) points spun round the z axis. */
function spun(line: [number, number][], seg = 28) {
  const v: number[] = [];
  const nor = line.map((_, i) => { const a = line[Math.max(0, i - 1)]!, b = line[Math.min(line.length - 1, i + 1)]!, x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l, y / l] as const; });
  const at = (i: number, j: number) => { const t = (j / seg) * 2 * Math.PI, [r, z] = line[i]!, [nr, nz] = nor[i]!; v.push(r * Math.cos(t), r * Math.sin(t), z, nr * Math.cos(t), nr * Math.sin(t), nz); };
  for (let i = 0; i + 1 < line.length; i++) for (let j = 0; j < seg; j++) { at(i, j); at(i, j + 1); at(i + 1, j); at(i + 1, j); at(i, j + 1); at(i + 1, j + 1); }
  return new Float32Array(v);
}
const arc = (r: number, z: number, from: number, to: number, n: number): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [Math.max(0, r * Math.cos(a)), z + r * Math.sin(a)]; });
const BEAD = spun(arc(1, .35, -1.2, Math.PI / 2, 12));
const PIN = spun([[0, 0], [.05, .10], [.12, .46], [.26, 1.02], [.43, 1.50], ...arc(.66, 2.05, -.72, Math.PI / 2, 20)], 48);
const RING = spun(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * 2 * Math.PI; return [1 + .15 * Math.cos(a), .15 + .15 * Math.sin(a)] as [number, number]; }), 40);

/** True when a computer draws WebGL with its main processor. The clay would take a second a frame there, so it gets the drawn globe. */
function noChip(gl: WebGL2RenderingContext) {
  const x = gl.getExtension("WEBGL_debug_renderer_info"), name = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

let chip: boolean | null = null;
/** Asked once, on a canvas of its own: a canvas that has given out WebGL can never be drawn on flat. */
export function hasChip() {
  if (chip === null) { const gl = document.createElement("canvas").getContext("webgl2", { powerPreference: "high-performance" }); chip = !!gl && !noChip(gl); gl?.getExtension("WEBGL_lose_context")?.loseContext(); }
  return chip;
}

export class ClayGlobe {
  radius = 0; cx = 0; cy = 0; width = 0; height = 0; ready = false;
  private gl: WebGL2RenderingContext; private dpr = 1; private turn: number[] = [];
  private ball!: WebGLProgram; private bit!: WebGLProgram; private spots = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  private mesh!: { vao: WebGLVertexArrayObject; n: number }; private shapes: Record<string, { vao: WebGLVertexArrayObject; n: number }> = {};
  private relief: WebGLTexture | null = null; private land: WebGLTexture | null = null; private coast: WebGLTexture | null = null; private reliefW = 2048; private trips!: WebGLTexture; private patchTex!: WebGLTexture;
  private east: V3 = [0, 1, 0]; private north: V3 = [0, 0, 1]; private out: V3 = [1, 0, 0];
  private depth: Float32Array | null = null;
  constructor(private canvas: HTMLCanvasElement, keep = false) {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance", preserveDrawingBuffer: keep });
    if (!gl) throw new Error("no webgl2");
    this.gl = gl;
    this.ball = this.program(BALL_V, BALL_F, ["aAt"]); this.bit = this.program(BIT_V, BIT_F, ["aP", "aN"]);
    // Only the near half is drawn, a little past the edge so ridges can stick out.
    const A = 140, B = 320, at = new Float32Array((A + 1) * (B + 1) * 2), idx = new Uint32Array(A * B * 6);
    for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) at.set([Math.asin(Math.min(1, Math.sqrt(i / A * .5) * Math.SQRT2)) * 1.06, (j / B) * 2 * Math.PI], (i * (B + 1) + j) * 2);
    let k = 0;
    for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = i * (B + 1) + j, b = a + B + 1; idx.set([a, b, a + 1, a + 1, b, b + 1], k); k += 6; }
    const vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, at, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    this.mesh = { vao, n: idx.length };
    for (const [name, v] of Object.entries({ bead: BEAD, pin: PIN, ring: RING })) {
      const o = gl.createVertexArray()!; gl.bindVertexArray(o); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      this.shapes[name] = { vao: o, n: v.length / 6 };
    }
    gl.bindVertexArray(null);
    this.trips = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.trips); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA16F, COLS, ROWS, WAVES); this.edges(gl.TEXTURE_2D_ARRAY);
    this.patchTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.patchTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG8, COLS, ROWS); this.edges(gl.TEXTURE_2D);
    gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
    this.look({ lat: 0, lon: 0 });
  }
  private edges(kind: number) { const gl = this.gl; gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
  private program(v: string, f: string, names: string[]) {
    const gl = this.gl, p = gl.createProgram()!;
    for (const [kind, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    names.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); this.spots.set(p, new Map());
    return p;
  }
  /** Says what went wrong in the graphics chip's own words, or nothing if all is well. Slow, so only called once. */
  trouble() { const gl = this.gl; for (const p of [this.ball, this.bit]) if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return gl.getProgramInfoLog(p) + (gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s)).join("\n"); return ""; }
  /** Waits for the graphics chip to finish building the shaders, without freezing the page. */
  async compiled() {
    const gl = this.gl, x = gl.getExtension("KHR_parallel_shader_compile");
    if (x) for (let i = 0; i < 400 && ![this.ball, this.bit].every((p) => gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR)); i++) await new Promise((ok) => setTimeout(ok, 16));
    const t = this.trouble(); if (t) throw new Error(t);
  }
  /** Milliseconds for one full frame, waiting until it is really drawn. The better of two, as the first one also warms up. */
  pace() {
    const gl = this.gl, dot = new Uint8Array(4), one = () => { const t = performance.now(); this.draw(CALM); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); return performance.now() - t; };
    const first = one(); return first < 60 ? first : Math.min(first, one());
  }
  private u(p: WebGLProgram, name: string) { const m = this.spots.get(p)!; if (!m.has(name)) m.set(name, this.gl.getUniformLocation(p, name)); return m.get(name)!; }
  setRelief(img: TexImageSource, width: number) {
    const gl = this.gl, old = this.relief; this.relief = gl.createTexture(); this.reliefW = width;
    gl.bindTexture(gl.TEXTURE_2D, this.relief); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    this.edges(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); this.keen(gl.TEXTURE_2D);
    if (old) gl.deleteTexture(old);
    this.ready = true;
  }
  /** The colour of the land. Set before setRelief(), which starts the drawing. */
  setLand(img: TexImageSource) {
    const gl = this.gl; this.land ??= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.land); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); this.edges(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }
  /** The picture of small waves: three grey maps stacked, put into the three colours of one. */
  setWater(img: ImageBitmap) {
    const gl = this.gl, n = img.width, c = document.createElement("canvas"); c.width = n; c.height = n * 3; const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(img, 0, 0);
    const from = x.getImageData(0, 0, n, n * 3).data, to = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) for (let k = 0; k < 3; k++) to[i * 4 + k] = from[(i + k * n * n) * 4]!;
    this.waves = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.waves); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, to); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); this.keen(gl.TEXTURE_2D);
  }
  private waves: WebGLTexture | null = null;
  /** Seconds the water has moved, and how much of it is drawn: 1 all, .5 fewer sheets, 0 none. */ time = 0; detail = 1; /** A finger on the water. */ press: Press | null = null; /** How bright each gauge still flashes from being reached, 0 to 1. */ hits: number[] = [];
  /** Kilometres to the coast. Set before setRelief() too. */
  setCoast(img: TexImageSource) {
    const gl = this.gl; this.coast ??= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.coast); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); this.edges(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); this.keen(gl.TEXTURE_2D);
  }
  /** Keeps a map sharp where the ball turns away from you. */
  private keen(kind: number) { const gl = this.gl, x = gl.getExtension("EXT_texture_filter_anisotropic"); if (x) gl.texParameterf(kind, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number)); }
  private near: { tex: WebGLTexture; row: number; col: number } | null = null; private wanted = "";
  /** Fetches the four sharp tiles round a place, for the magnifier. Asked twice for the same place, it answers when the first one is in. Without them it shows the everyday sea floor. */
  sharpen(p: Spot): Promise<void> {
    const row = Math.max(1, Math.min(9, Math.round((90 - p.lat) / WIDE) - 1)), col = Math.round((p.lon + 180) / WIDE) - 1, key = `${row} ${col}`; if (key === this.wanted) return this.fetching;
    this.wanted = key; return (this.fetching = this.fetchTiles(key, row, col));
  }
  private fetching = Promise.resolve();
  private async fetchTiles(key: string, row: number, col: number) {
    const spots = [[0, 0], [0, 1], [1, 0], [1, 1]] as const, gl = this.gl;
    try {
      const got = await Promise.all(spots.map(async ([r, c]) => { const f = await fetch(`/look/near/${row + r}-${(col + c + 24) % 24}.webp`); if (!f.ok) throw new Error(String(f.status)); const all = await createImageBitmap(await f.blob(), { colorSpaceConversion: "none" }), cut = await Promise.all([0, 1, 2, 3].map((k) => createImageBitmap(all, 0, k * TILE, TILE, TILE))); all.close(); return cut; }));
      if (key !== this.wanted || gl.isContextLost()) { got.flat().forEach((m) => m.close()); return; }
      const tex = gl.createTexture()!, kind = gl.TEXTURE_2D_ARRAY; gl.bindTexture(kind, tex); gl.texStorage3D(kind, 11, gl.R8, TILE * 2, TILE * 2, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      got.forEach((maps, i) => maps.forEach((m, k) => { gl.texSubImage3D(kind, 0, spots[i]![1] * TILE, spots[i]![0] * TILE, k, TILE, TILE, 1, gl.RED, gl.UNSIGNED_BYTE, m); m.close(); }));
      gl.generateMipmap(kind); this.edges(kind); gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); this.keen(kind);
      if (this.near) gl.deleteTexture(this.near.tex);
      this.near = { tex, row, col };
    } catch { if (key === this.wanted) this.wanted = ""; }
  }
  setDepth(d: Float32Array) { this.depth = d; }
/** Maps still being smoothed. Their waves wait, so an old map never shows under a new wave. */ protected waiting = new Set<number>();
  setTrip(layer: number, trip: Float32Array, rough = false) { this.upload(layer, packed(trip, rough)); }
  protected upload(layer: number, map: Uint16Array) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.trips); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, COLS, ROWS, 1, gl.RGBA, gl.HALF_FLOAT, map); }
  /** The middle of the glowing area, and how far most of it reaches from there (radians). */
  private area: { at: Spot; mid: V3; reach: number } | null = null;
  private areaOf(patch: Int32Array | null) {
    if (!patch?.length) return null;
    const skip = Math.ceil(patch.length / 600), all: V3[] = []; for (let i = 0; i < patch.length; i += skip) { const p = spotOf(patch[i]!); all.push(unit(p.lat, p.lon)); }
    const sum = all.reduce<V3>((a, v) => [a[0] + v[0], a[1] + v[1], a[2] + v[2]], [0, 0, 0]), l = Math.hypot(...sum) || 1, mid: V3 = [sum[0] / l, sum[1] / l, sum[2] / l];
    const far = all.map((v) => between(mid, v)).sort((a, b) => a - b);
    return { at: { lat: Math.atan2(mid[2], Math.hypot(mid[0], mid[1])) / RAD, lon: Math.atan2(mid[1], mid[0]) / RAD }, mid, reach: Math.max(.012, far[Math.floor(far.length * .95)]!) };
  }
  /** With the picture ready made (map), nothing is worked out here. */
  setPatch(patch: Int32Array | null, strength?: Float32Array | null, map: Uint8Array = glowMap(patch, strength)) {
    this.area = this.areaOf(patch); const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.patchTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, COLS, ROWS, gl.RG, gl.UNSIGNED_BYTE, map);
  }
  resize(width: number, height: number, cx: number, cy: number, radius: number, sharp = 2) {
    this.dpr = sharp; // drawn at this many dots per point, even on a plain screen, so the edge stays smooth
    const w = Math.round(width * this.dpr), h = Math.round(height * this.dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    Object.assign(this, { width, height, cx, cy, radius });
  }
  look(at: Spot) {
    this.out = unit(at.lat, at.lon); this.east = [-Math.sin(at.lon * RAD), Math.cos(at.lon * RAD), 0];
    this.north = [-Math.sin(at.lat * RAD) * Math.cos(at.lon * RAD), -Math.sin(at.lat * RAD) * Math.sin(at.lon * RAD), Math.cos(at.lat * RAD)];
    this.turn = [...this.east, ...this.north, ...this.out];
  }
  /** x and y across the ball, z toward you, all in ball radii. */
  private seen(p: Spot): V3 { const v = unit(p.lat, p.lon), dot = (a: V3) => a[0] * v[0] + a[1] * v[1] + a[2] * v[2]; return [dot(this.east), dot(this.north), dot(this.out)]; }
  project(p: Spot): [number, number] | null { const s = this.seen(p); return s[2] <= 0.06 ? null : [this.cx + this.radius * s[0], this.cy - this.radius * s[1]]; }
  place(x: number, y: number): Spot | null {
    const l = this.lens, on = l && Math.hypot(x - l.x, y - l.y) < l.r ? l : this; // a tap in the magnifier means the place seen there
    const u = (x - on.cx) / on.radius, v = (on.cy - y) / on.radius, q = 1 - u * u - v * v;
    if (q <= 0) return null;
    const w = Math.sqrt(q), at = (i: 0 | 1 | 2) => u * this.east[i] + v * this.north[i] + w * this.out[i];
    return { lat: Math.asin(at(2)) / RAD, lon: Math.atan2(at(1), at(0)) / RAD };
  }
  onMap(p: Spot) { return Math.abs(p.lat) < 75; }
  isSea(p: Spot) { return !!this.depth && Math.abs(p.lat) < 75 && this.depth[squareAt(p.lat, p.lon)]! > 0; }
  /** The magnifier: where it is on screen, and the bigger ball seen through it. */
  lens: { x: number; y: number; r: number; full: number; lean: number; cx: number; cy: number; radius: number } | null = null;
  private lensFor(s: Clay) {
    if (!s.source || s.lens <= 0) return null;
    if (!s.pin) return this.overPatch(s, s.source);
    const a = this.seen(s.pin), b = this.seen(s.source), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, apart = Math.hypot(a[0] - b[0], a[1] - b[1]) * this.radius;
    const full = Math.max(this.radius * .36, Math.min(88, this.radius * .53)), near = Math.max(apart, 1), zoom = Math.min(12, full * .72 / near, Math.max(full * .74 / ((this.area?.reach ?? .012) * this.radius), 26 / near)); // far enough back to see where the glow ends, but the two never touch
    if (zoom < 1.6 || a[2] < .35 || b[2] < .35) return null; // already easy to see, or turned away
    const at = { x: this.cx + x * this.radius, y: this.cy - y * this.radius }, tall = Math.max(14, this.radius * .052); // the size of the pin
    // When it fits, the whole glowing area is shown, in the middle, with a little sea round it. If that would crowd the two points, they come first.
    const m = this.area && this.seen(this.area.at), wide = m ? Math.min(12, full * .68 / (this.area!.reach * this.radius)) : 0, off = (p: V3) => Math.hypot(p[0] - m![0], p[1] - m![1]) * this.radius * wide;
    const whole = !!m && wide >= 1.6 && near * wide >= 26 && off(b) < full * .74 && off(a) < full * .74 && off([a[0], a[1] + 1.8 * tall / (this.radius * wide), 0]) + .66 * tall < full * .95, R = this.radius * (whole ? wide : zoom);
    // The two points sit a little low, because the pin stands up.
    // When the source, or the dots to it, would be right behind the pin, the pin leans aside so all of it can be seen.
    const up = (b[1] - a[1]) * R, side = (b[0] - a[0]) * R, lean = up > 0 && Math.abs(side) < up * (up < tall * 3.6 ? 1 : .55) ? (side > 0 ? -1 : 1) : 0;
    return this.opening(s, [a[0], a[1]], { ...at, full, lean, ...(whole ? { cx: at.x - m![0] * R, cy: at.y + m![1] * R } : { cx: at.x - x * R, cy: at.y + full * .3 + y * R }), radius: R });
  }
  /** It opens out of the pin: a small circle there grows and slides to its place. What is seen in it stays the same size. */
  private opening<L extends { x: number; y: number; full: number; cx: number; cy: number; radius: number }>(s: Clay, from: readonly [number, number], l: L): L & { r: number } {
    const end = this.aside(s, this.inside(l)), k = 1 - s.lens, r = Math.max(1, end.full * s.lens), mx = (this.cx + from[0] * this.radius - end.x) * k, my = (this.cy - from[1] * this.radius - end.y) * k;
    return { ...end, r, x: end.x + mx, y: end.y + my, cx: end.cx + mx, cy: end.cy + my };
  }
  /** In the game the magnifier never lies on the visitor's own pin: it steps away from it, and gets smaller only when the ball has no room left. */
  private aside<L extends { x: number; y: number; full: number; cx: number; cy: number; radius: number }>(s: Clay, l: L): L {
    if (!s.guess) return l;
    const v = this.seen(s.guess); if (v[2] <= .06) return l;
    const tall = Math.max(14, this.radius * .052), free = tall * 1.5, gx = this.cx + v[0] * this.radius, gy = this.cy - v[1] * this.radius - tall; // the middle of the standing pin
    if (Math.hypot(l.cx + v[0] * l.radius - l.x, l.cy - v[1] * l.radius - tall - l.y) < l.full - free) return l; // all of it shows inside
    let o = l; for (let i = 0; i < 6; i++) {
      const dx = o.x - gx, dy = o.y - gy, d = Math.hypot(dx, dy), need = o.full + free; if (d >= need - .5) break;
      const ux = d > 1 ? dx / d : 0, uy = d > 1 ? dy / d : 1, mx = ux * (need - d), my = uy * (need - d), at = this.inside({ ...o, x: o.x + mx, y: o.y + my, cx: o.cx + mx, cy: o.cy + my });
      const f = Math.max(.6 * l.full / at.full, Math.min(1, (Math.hypot(at.x - gx, at.y - gy) - free) / at.full));
      o = { ...at, full: at.full * f, radius: at.radius * f, cx: at.x + (at.cx - at.x) * f, cy: at.y + (at.cy - at.y) * f };
    }
    return o;
  }
  /** The magnifier never leaves the ball, so it can never cover a word. Near the edge it moves in, picture and all. */
  private inside<L extends { x: number; y: number; full: number; cx: number; cy: number }>(l: L): L {
    const dx = l.x - this.cx, dy = l.y - this.cy, far = Math.hypot(dx, dy), over = far + l.full - this.radius; if (over <= 0 || !far) return l;
    const mx = dx / far * over, my = dy / far * over; return { ...l, x: l.x - mx, y: l.y - my, cx: l.cx - mx, cy: l.cy - my };
  }
  /** No pin, only a glowing area: the magnifier opens over all of it, so a small one is easy to see on a phone. */
  private overPatch(s: Clay, source: Spot) {
    const a = this.area; if (!a) return null;
    const v = this.seen(a.at), full = Math.max(this.radius * .4, Math.min(120, this.radius * .62)), off = between(a.mid, unit(source.lat, source.lon));
    const reach = off * this.radius < full * 1.2 ? Math.max(a.reach, off) : a.reach, zoom = Math.min(12, full * .74 / (reach * this.radius)); // the recorded source stays inside when it is close by
    if (zoom < 1.35 || v[2] < .5) return null;
    const at = { x: this.cx + v[0] * this.radius, y: this.cy - v[1] * this.radius }, R = this.radius * zoom;
    return this.opening(s, [v[0], v[1]], { ...at, full, lean: 0, cx: at.x - v[0] * R, cy: at.y + v[1] * R, radius: R });
  }
  /** Where a place shows, seen through the magnifier when it is open. Null when it does not show. */
  through(p: Spot): [number, number] | null { const l = this.lens; if (!l) return this.project(p); const s = this.seen(p); if (s[2] <= .06) return null;
    const x = l.cx + l.radius * s[0], y = l.cy - l.radius * s[1]; if (Math.hypot(x - l.x, y - l.y) <= l.r) return [x, y]; const q = this.project(p); return q && Math.hypot(q[0] - l.x, q[1] - l.y) <= l.r ? null : q; } // behind the glass nobody can see it, so nobody can take hold of it
  draw(all: Clay) {
    const gl = this.gl, s = this.waiting.size ? { ...all, waves: all.waves.filter((w) => !this.waiting.has(w.layer)) } : all;
    if (!this.ready || !this.radius || gl.isContextLost()) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const l = (this.lens = this.lensFor(s)), k = this.dpr;
    this.pass(s, this.cx, this.cy, this.radius, null);
    if (!l) return;
    gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor((l.x - l.r) * k), Math.floor(this.canvas.height - (l.y + l.r) * k), Math.ceil(l.r * 2 * k), Math.ceil(l.r * 2 * k));
    gl.clear(gl.DEPTH_BUFFER_BIT); this.pass({ ...s, lift: 0, patch: s.patch * (s.pin ? .85 : 1) }, l.cx, l.cy, l.radius, [l.x * k, this.canvas.height - l.y * k, l.r * k]); gl.disable(gl.SCISSOR_TEST);
  }
  private pass(s: Clay, cx: number, cy: number, radius: number, lens: V3 | null) {
    const gl = this.gl, k = this.dpr, bead = Math.max(3.9, this.radius * .0145) / radius, pin = Math.max(14, this.radius * .052) / radius;
    const base = (p: WebGLProgram) => { gl.useProgram(p); gl.uniform2f(this.u(p, "uSize"), this.canvas.width, this.canvas.height); gl.uniform2f(this.u(p, "uMid"), cx * k, this.canvas.height - cy * k); gl.uniform1f(this.u(p, "uR"), radius * k); gl.uniform3f(this.u(p, "uLens"), ...(lens ?? [0, 0, 0] as const)); };
    const b = this.ball; base(b);
    gl.uniformMatrix3fv(this.u(b, "uTurn"), false, this.turn); gl.uniform1f(this.u(b, "uTexW"), this.reliefW); gl.uniform1f(this.u(b, "uCarve"), .055);
    gl.uniform1f(this.u(b, "uLift"), s.rings || s.waves.length ? s.lift : 0); gl.uniform1f(this.u(b, "uOut"), s.out); gl.uniform1f(this.u(b, "uRings"), s.rings);
    const f = this.press, at = f && (f.deep > 0 || f.splash < 1) ? this.seen(f.at) : null; // the same size on the screen, in the magnifier too
    if (f && at && at[2] > 0) { gl.uniform3f(this.u(b, "uPress"), ...at); gl.uniform3f(this.u(b, "uPush"), f.deep, f.splash, PRESS_PX / radius); } else gl.uniform3f(this.u(b, "uPush"), 0, 1, 0);
    gl.uniform1i(this.u(b, "uN"), Math.min(WAVES, s.waves.length));
    if (s.waves.length) gl.uniform2fv(this.u(b, "uWave[0]"), s.waves.slice(0, WAVES).flatMap((w) => [w.layer, w.hours]));
    const dark: number[] = [], glow: number[] = [];
    for (const [i, m] of s.beads.entries()) { const v = this.seen(m), hit = this.hits[i] ?? 0; if (v[2] > 0) { dark.push(...v, bead * (1.5 + .9 * hit)); glow.push(m.bad ? 0 : Math.max(Math.sin(Math.PI * smooth(0, 1, m.lit)) * (1 - hit), hit) + .22 * m.lit); } }
    if (s.pin) { const v = this.seen(s.pin); if (v[2] > -.1) { dark.push(...v, pin * (.5 + s.fall * 1.6)); glow.push((s.waves.length ? .5 : 0) * Math.max(0, 1 - s.fall * 3)); } }
    if (s.guess) { const v = this.seen(s.guess); if (v[2] > -.1) { dark.push(...v, pin * .5); glow.push(0); } }
    if (s.source) { const v = this.seen(s.source); if (v[2] > 0) { dark.push(...v, bead * 2.2); glow.push(0); } }
    gl.uniform1i(this.u(b, "uSpots"), dark.length / 4); if (dark.length) { gl.uniform4fv(this.u(b, "uSpot[0]"), dark); gl.uniform1fv(this.u(b, "uGlow[0]"), glow); }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.relief); gl.uniform1i(this.u(b, "uRelief"), 0);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.land); gl.uniform1i(this.u(b, "uLand"), 4);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.coast); gl.uniform1i(this.u(b, "uCoast"), 5); gl.uniform1f(this.u(b, "uDots"), k);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, this.waves); gl.uniform1i(this.u(b, "uWater"), 6); gl.uniform1f(this.u(b, "uTime"), this.time); gl.uniform1f(this.u(b, "uDetail"), this.waves ? this.detail : 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.trips); gl.uniform1i(this.u(b, "uTrips"), 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.patchTex); gl.uniform1i(this.u(b, "uPatch"), 2); gl.uniform1f(this.u(b, "uPatchOn"), s.patch);
    const near = lens && this.near; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, near ? near.tex : this.trips); gl.uniform1i(this.u(b, "uNear"), 3);
    if (near) gl.uniform4f(this.u(b, "uBox"), (near.col * WIDE - 180) * RAD, (90 - near.row * WIDE) * RAD, 2 * WIDE * RAD, 2 * WIDE * RAD); else gl.uniform4f(this.u(b, "uBox"), 0, 0, 0, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(this.mesh.vao); gl.drawElements(gl.TRIANGLES, this.mesh.n, gl.UNSIGNED_INT, 0);
    gl.clear(gl.DEPTH_BUFFER_BIT); // or a coast would swallow the ring and the tip of the pin. What is round the back is left out by hand below.
    const p = this.bit; base(p);
    const put = (shape: string, at: V3, high: number, big: number, ink: V3, gloss: number, up: V3 = at) => {
      const o = this.shapes[shape]!, l = Math.hypot(...up), z: V3 = [up[0] / l, up[1] / l, up[2] / l], h = Math.hypot(z[0], z[2]) || 1, x: V3 = [z[2] / h, 0, -z[0] / h];
      const y: V3 = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
      gl.uniform3f(this.u(p, "uAt"), at[0] * high, at[1] * high, at[2] * high); gl.uniformMatrix3fv(this.u(p, "uLean"), false, [...x, ...y, ...z]); gl.uniform1f(this.u(p, "uBig"), big);
      gl.uniform3f(this.u(p, "uInk"), ...ink); gl.uniform1f(this.u(p, "uGloss"), gloss); gl.bindVertexArray(o.vao); gl.drawArrays(gl.TRIANGLES, 0, o.n);
    };
    const rim = this.lens, cut = (at: V3) => !!rim && Math.abs(Math.hypot(cx + at[0] * radius - rim.x, cy - at[1] * radius - rim.y) - rim.r) < bead * radius * 1.7; // no half gauges at the edge of the magnifier
    for (const [i, m] of s.beads.entries()) { const at = this.seen(m), hit = this.hits[i] ?? 0, l = smooth(0, 1, m.lit); if (at[2] < 0 || cut(at)) continue; // an open ring that fills as the wave arrives
      if (m.bad) { put("ring", at, 1, bead * 1.4, [.99, .95, .88], .1); put("bead", at, 1, bead * 1.15, [.17, .09, .07], .1); } else { if (l < 1) put("ring", at, 1, bead * 1.12, [.93, .93, .90], .1); if (l > 0) put("bead", at, 1, bead * l * (1 + .7 * hit), [.99, .95, .88], .1); } }
    if (s.source && s.pin && s.fall < .05 && (lens || !this.lens)) { // small beads from one to the other: that is the miss
      const a = unit(s.source.lat, s.source.lon), z = unit(s.pin.lat, s.pin.lon), arc = Math.acos(Math.min(1, a[0] * z[0] + a[1] * z[1] + a[2] * z[2])), gap = lens ? Math.max(5.2, Math.min(11, arc * radius / 6)) : 13, n = Math.min(60, Math.floor(arc * radius / gap)), dot = lens ? Math.min(bead * .54, gap * .30 / radius) : bead * .42; // a short trail gets smaller dots, so it is still a trail
      for (const edge of [true, false]) { /* each with a dark edge, like the ring */ if (!edge) gl.clear(gl.DEPTH_BUFFER_BIT); for (let i = 1; i < n; i++) { const t = i / n, p = Math.sin((1 - t) * arc) / Math.sin(arc), q = Math.sin(t * arc) / Math.sin(arc), v: V3 = [a[0] * p + z[0] * q, a[1] * p + z[1] * q, a[2] * p + z[2] * q];
        const at: V3 = [v[0] * this.east[0] + v[1] * this.east[1], v[0] * this.north[0] + v[1] * this.north[1] + v[2] * this.north[2], v[0] * this.out[0] + v[1] * this.out[1] + v[2] * this.out[2]];
        if (at[2] > .02 && t * arc > bead * 2.3 + dot + 1.6 / radius) put("bead", at, 1, dot + (edge ? (gap < 8 ? .8 : 1.3) / radius : 0), edge ? [.13, .08, .07] : [.99, .95, .88], edge ? .05 : .1); } } }
    if (s.source && this.seen(s.source)[2] > 0) { const v = this.seen(s.source); put("ring", v, 1, bead * 1.98, [.13, .08, .07], .05); gl.clear(gl.DEPTH_BUFFER_BIT); put("ring", v, 1, bead * 1.58, [.99, .95, .88], .1); } // light with a dark edge: easy to see on the sea and on the glow
    if (s.guess && this.seen(s.guess)[2] > 0) { const v = this.seen(s.guess); put("pin", v, 1, pin, [1, .95, .86], .16, [v[0] * .3 - .25, 1 + v[1] * .4, .55]); }
    if (s.pin && this.seen(s.pin)[2] > 0) { const v = this.seen(s.pin); put("pin", v, 1 + s.fall * .5, pin, [1, .27, .07], .16, lens && this.lens?.lean ? [this.lens.lean * .9, 1, .6] : [v[0] * .3, 1 + v[1] * .4, .55]); }
    gl.bindVertexArray(null);
  }
  close() { this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}
