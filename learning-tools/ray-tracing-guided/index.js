// =====================================================================
//  Ray tracing, step by step: the engine
// =====================================================================
//
// This file shows the steps in stages.js. Each step has:
//   - the shader code built so far (from shaders.js), with this step's
//     lines highlighted and the lines new in this topic marked,
//   - an explanation, equations with live numbers, and checks,
//   - a 2D side view of the scene (the plane x = 0: y up, -z to the
//     right, x out of the screen), drawn with the Canvas 2D API,
//   - the live image: the topic's real fragment shader, run by WebGL 2.
//
// The side view and the equations use a JavaScript copy of the shader's
// math (section 3), so their numbers match what the shader computes.
//
// ?step=N in the URL opens step N (counting from 1).
//
// Sections:
//   1. Vector math
//   2. State
//   3. Ray tracing in JavaScript (the same math as the shader)
//   4. The side view: canvas and coordinates
//   5. The side view: drawing (5b: the 3D frame view, 5c: number lines,
//      5d: the triangle face on)
//   6. The side view: dragging and clicking
//   7. The live image (WebGL 2)
//   8. The code panel
//   9. The step panel: text, equations, controls, checks
//  10. Saved progress and the completion page
//  11. Navigation and start


// ---------------------------------------------------------------------
// 1. VECTOR MATH
//    Vectors are arrays [x, y, z].
// ---------------------------------------------------------------------
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
];
const len = (a) => Math.sqrt(dot(a, a));
const normalize = (a) => mul(a, 1 / len(a));


// ---------------------------------------------------------------------
// 2. STATE
//    Everything a student can change. Steps can set some of it when
//    they open (step.preset) or with buttons (step.presets).
// ---------------------------------------------------------------------
const ROWS = 12;                      // rays drawn in the side view
const UP = [0, 1, 0];                 // the world's up direction (as in the shader)
const IMAGE_CSS = [320, 240];         // the live image's size on the page

const DEFAULT_STATE = {
    // Topic 1's ray.
    p: [0, -0.6, -0.4],               // origin
    d: [0, 1.2, -1.6],                // direction as set (length 2)
    t: 2,
    unitD: false,                     // use d / |d|?
    // The camera. The eye is at (0, eyeY, 0).
    eyeY: 0.3,
    fovDeg: 50,
    target: [0, 0, -4],
    res: 'full',                      // '16x12', '64x48' or 'full'
    // The sphere (its center stays in the plane x = 0).
    sphereC: [0, 0, -4],
    sphereR: 1,
    // The selected image row (0 at the bottom) and, for the steps that
    // follow one pixel, its column.
    row: 5,
    col: 11,
    // Which number line the "follow one pixel" steps show: 'x' or 'y'.
    axis: 'x',
    // The ground plane y = planeY (topics 4 and 6).
    planeY: -1,
    // The point x in the face-on triangle view (topic 5), in the
    // triangle's plane z = -7.
    triP: [0.8, 0.2],
    // Topic 6: 'naive' (the last object tested wins) or 'closest'.
    variant: 'closest',
    // Topic 7: which shading terms the shader has so far ('ambient',
    // 'diffuse' or 'full'), and the directional light: the angle of l
    // above the horizon, in the plane x = 0 (under 90: from the camera's
    // side; over 90: from behind the scene).
    shade: 'full',
    sunDeg: 55,
    shininess: 32,
    // Topics 8-9: the point light, and whether the shadow ray starts a
    // tiny step off the surface (false shows shadow acne).
    lightPos: [0, 4.4, -3.6],
    shadowOffset: true,
    // Topic 9: how many times a ray may bounce (uMaxDepth).
    maxDepth: 1,
};
// The triangle (shader: uTriA, uTriB, uTriC), counterclockwise as the
// camera sees it. It is upright at z = -7 and crosses the plane x = 0,
// so the side view can show it.
const TRI = { A: [-2.5, -1, -7], B: [2.5, -1, -7], C: [0, 2.2, -7] };

const clone = (o) => JSON.parse(JSON.stringify(o));

let state = clone(DEFAULT_STATE);
let stepIndex = 0;
const seenSteps = new Set();
// Answers to checks, by "step:check": { tried: [option indexes], right }.
const answers = {};


// ---------------------------------------------------------------------
// 3. RAY TRACING IN JAVASCRIPT
//    The same math as the shader, for the side view and the equations.
// ---------------------------------------------------------------------
// The live image's size in pixels.
function imageSize() {
    if (state.res === '16x12') return [16, 12];
    if (state.res === '64x48') return [64, 48];
    const dpr = window.devicePixelRatio || 1;
    return [Math.round(IMAGE_CSS[0] * dpr), Math.round(IMAGE_CSS[1] * dpr)];
}

// The camera's frame and projection plane (shader: cameraRay).
function cameraFrame() {
    const eye = [0, state.eyeY, 0];
    const w = normalize(sub(eye, state.target));   // backward
    const u = normalize(cross(UP, w));             // right
    const v = cross(w, u);                         // up
    const planeH = 2 * Math.tan((state.fovDeg * Math.PI / 180) / 2);
    const [W, H] = imageSize();
    const planeW = planeH * W / H;
    return { eye, target: state.target, w, u, v, planeH, planeW, W, H, fovDeg: state.fovDeg };
}

// Ray-sphere intersection (shader: hitSphere). Returns all the numbers,
// so the equations can show them. tHit is null for a miss.
function hitSphere(origin, dir, center, radius, tMin, tMax) {
    const o = sub(origin, center);
    const A = dot(dir, dir);
    const B = 2 * dot(dir, o);
    const C = dot(o, o) - radius * radius;
    const disc = B * B - 4 * A * C;
    const result = { A, B, C, disc, t1: null, t2: null, tHit: null };
    if (disc < 0) return result;
    const sq = Math.sqrt(disc);
    result.t1 = (-B - sq) / (2 * A);
    result.t2 = (-B + sq) / (2 * A);
    if (result.t1 > tMin && result.t1 < tMax) result.tHit = result.t1;
    else if (result.t2 > tMin && result.t2 < tMax) result.tHit = result.t2;
    return result;
}

// Ray-plane intersection (shader: hitPlane), with all its numbers.
function hitPlane(origin, dir, q, n, tMin, tMax) {
    const denom = dot(n, dir);
    const num = dot(n, sub(q, origin));
    const parallel = Math.abs(denom) < 1e-6;
    const t = parallel ? null : num / denom;
    const tHit = (t !== null && t > tMin && t < tMax) ? t : null;
    return { denom, num, parallel, t, tHit };
}

// The three edge tests of a point x in the triangle's plane (shader:
// the end of hitTriangle). Returns the three values and inside or not.
function edgeTests(x) {
    const { A, B, C } = TRI;
    const n = cross(sub(B, A), sub(C, A));
    const crossAB = cross(sub(B, A), sub(x, A));
    const tests = [dot(crossAB, n), dot(cross(sub(C, B), sub(x, B)), n), dot(cross(sub(A, C), sub(x, C)), n)];
    return { n, crossAB, tests, inside: tests.every((v) => v >= 0) };
}

// Ray-triangle intersection (shader: hitTriangle).
function hitTriangle(origin, dir, tMin, tMax) {
    const n = cross(sub(TRI.B, TRI.A), sub(TRI.C, TRI.A));
    const pl = hitPlane(origin, dir, TRI.A, n, tMin, tMax);
    if (pl.tHit === null) return { planeT: null, x: null, inside: false, tHit: null };
    const x = add(origin, mul(dir, pl.tHit));
    const e = edgeTests(x);
    return { planeT: pl.tHit, x, inside: e.inside, tests: e.tests, tHit: e.inside ? pl.tHit : null };
}

// The scene (shader: traceScene), in the shader's test order. Returns
// every hit (cands), the closest, the one tested last, and the closest-
// hit loop's steps (with tMax = best.t) for the equations.
const OBJECT_ORDER = ['sphere', 'ground', 'triangle'];
function traceScene(origin, dir, objects = OBJECT_ORDER) {
    const testOne = (name, tMax) => {
        if (name === 'sphere') return hitSphere(origin, dir, state.sphereC, state.sphereR, 0, tMax).tHit;
        if (name === 'ground') return hitPlane(origin, dir, [0, state.planeY, 0], UP, 0, tMax).tHit;
        return hitTriangle(origin, dir, 0, tMax).tHit;
    };
    const names = OBJECT_ORDER.filter((n) => objects.includes(n));
    const cands = [];
    for (const name of names) {
        const t = testOne(name, Infinity);
        if (t !== null) cands.push({ name, t });
    }
    const steps = [];
    let best = Infinity;
    for (const name of names) {
        const t = testOne(name, best);
        steps.push({ name, tMax: best, t });
        if (t !== null) best = t;
    }
    const closest = cands.length ? cands.reduce((a, b) => (b.t < a.t ? b : a)) : null;
    return { cands, closest, last: cands.length ? cands[cands.length - 1] : null, steps };
}

// The shader's constants (shaders.js), for the shading math below.
const SPHERE_COLOR = [0.90, 0.35, 0.25];
const TRIANGLE_COLOR = [0.35, 0.75, 0.45];
const AMBIENT = 0.2, SPECULAR = 0.5, EPSILON = 1e-3;
const SPHERE_MIRROR = 0.6, MAX_BOUNCES = 5;

// The ground's checkerboard (shader: checker). GLSL's mod() is never
// negative, so wrap JavaScript's % the same way.
function checker(x) {
    const k = (((Math.floor(x[0]) + Math.floor(x[2])) % 2) + 2) % 2;
    return k ? [0.35, 0.35, 0.35] : [0.85, 0.85, 0.85];
}
// The sky (shader: background).
function background(dir) {
    const k = 0.5 * (dir[1] + 1);
    return [0.85 + (0.35 - 0.85) * k, 0.90 + (0.55 - 0.90) * k, 1.00 + (0.90 - 1.00) * k];
}

// The closest hit with what shading needs (shader: traceScene, topics
// 7-9): the point x, the unit normal n turned to face the ray, the
// color, and the mirror amount. null for a miss.
function closestHit(origin, dir) {
    const c = traceScene(origin, dir).closest;
    if (!c) return null;
    const x = add(origin, mul(dir, c.t));
    let n, color, mirror = 0;
    if (c.name === 'sphere') {
        n = mul(sub(x, state.sphereC), 1 / state.sphereR);
        color = SPHERE_COLOR;
        mirror = SPHERE_MIRROR;
    } else if (c.name === 'ground') {
        n = UP;
        color = checker(x);
    } else {
        n = normalize(cross(sub(TRI.B, TRI.A), sub(TRI.C, TRI.A)));
        color = TRIANGLE_COLOR;
    }
    const flipped = dot(n, dir) > 0;
    if (flipped) n = mul(n, -1);
    return { name: c.name, t: c.t, x, n, flipped, color, mirror };
}

// Topic 7's directional light: l, toward the light, in the plane x = 0.
function sunDir() {
    const a = state.sunDeg * Math.PI / 180;
    return [0, Math.sin(a), Math.cos(a)];
}

// The shading at a hit (shader: shade), with every number the
// equations show. Topic 7: the sun, and the terms of state.shade.
// Topics 8-9: the point light and a shadow ray.
function shadeHit(dir, hit, topic) {
    const r = { n: hit.n, v: mul(dir, -1) };
    if (topic <= 7) {
        r.l = sunDir();
    } else {
        const toLight = sub(state.lightPos, hit.x);
        r.lightDist = len(toLight);
        r.l = mul(toLight, 1 / r.lightDist);
    }
    r.ndotl = dot(r.n, r.l);
    r.diffuse = Math.max(r.ndotl, 0);
    r.h = normalize(add(r.l, r.v));
    r.ndoth = dot(r.n, r.h);
    r.specular = r.diffuse > 0 ? Math.pow(Math.max(r.ndoth, 0), state.shininess) : 0;
    r.inShadow = false;
    r.blocker = null;
    if (topic >= 8 && r.diffuse > 0) {
        // The shadow ray (with the offset; JavaScript's doubles are too
        // precise to show shadow acne, so the diagram always offsets).
        r.shadowStart = add(hit.x, mul(r.n, EPSILON));
        const b = traceScene(r.shadowStart, r.l).closest;
        if (b && b.t < r.lightDist) {
            r.inShadow = true;
            r.blocker = { name: b.name, t: b.t, x: add(r.shadowStart, mul(r.l, b.t)) };
        }
    }
    const terms = topic === 7 ? state.shade : 'full';
    r.ambient = mul(hit.color, AMBIENT);
    r.color = r.ambient;
    if (terms !== 'ambient' && r.diffuse > 0 && !r.inShadow) {
        r.color = add(r.color, mul(hit.color, r.diffuse));
        if (terms === 'full') r.color = add(r.color, mul([1, 1, 1], SPECULAR * r.specular));
    }
    return r;
}

// One pixel's path through the bounce loop (shader: main in topic 9).
// Returns each ray of the path, and the final color.
function tracePath(origin, dir, topic, maxDepth) {
    const segs = [];
    let color = [0, 0, 0], weight = 1, o = origin, d = dir;
    for (let bounce = 0; bounce <= MAX_BOUNCES; bounce++) {
        const hit = closestHit(o, d);
        if (!hit) {
            segs.push({ from: o, dir: d, hit: null, weight });
            color = add(color, mul(background(d), weight));
            break;
        }
        const sh = shadeHit(d, hit, topic);
        segs.push({ from: o, dir: d, hit, weight, shade: sh });
        color = add(color, mul(sh.color, weight * (1 - hit.mirror)));
        if (hit.mirror === 0 || bounce === maxDepth) break;
        weight *= hit.mirror;
        const r = sub(d, mul(hit.n, 2 * dot(d, hit.n)));   // reflectDir
        o = add(hit.x, mul(hit.n, EPSILON));
        d = r;
    }
    return { segs, color };
}

// The ray through the middle of image row j (of ROWS), at a = 0.
function rowRay(cam, j) {
    const b = ((j + 0.5) / ROWS - 0.5) * cam.planeH;
    const s = sub(add(cam.eye, mul(cam.v, b)), cam.w);   // s = e + b v - w
    const dir = normalize(sub(s, cam.eye));
    return { j, b, s, dir };
}

// One pixel through cameraRay, line by line, with the code's names.
function pixelRay(cam, col, row) {
    const pixel = [col + 0.5, row + 0.5];                 // gl_FragCoord.xy
    const frac = [pixel[0] / cam.W, pixel[1] / cam.H];    // pixel / uResolution
    const a = (frac[0] - 0.5) * cam.planeW;
    const b = (frac[1] - 0.5) * cam.planeH;
    const s = sub(add(add(cam.eye, mul(cam.u, a)), mul(cam.v, b)), cam.w);   // uEye + a u + b v - w
    return { col, row, pixel, frac, a, b, s, dir: normalize(sub(s, cam.eye)) };
}

// All the numbers of this moment (documented at the top of stages.js).
function computeContext() {
    const dir = state.unitD ? normalize(state.d) : state.d.slice();
    const ray1 = {
        p: state.p, d: state.d, dir, dLen: len(dir), t: state.t,
        x: add(state.p, mul(dir, state.t)),
    };
    const cam = cameraFrame();
    const topic = STEPS[stepIndex].topic;
    const sphere = { c: state.sphereC, r: state.sphereR };
    const rows = [];
    for (let j = 0; j < ROWS; j++) {
        const r = rowRay(cam, j);
        r.hit = hitSphere(cam.eye, r.dir, sphere.c, sphere.r, 0, Infinity);
        r.plane = hitPlane(cam.eye, r.dir, [0, state.planeY, 0], UP, 0, Infinity);
        r.planePoint = r.plane.tHit !== null ? add(cam.eye, mul(r.dir, r.plane.tHit)) : null;
        r.tri = hitTriangle(cam.eye, r.dir, 0, Infinity);
        r.scene = traceScene(cam.eye, r.dir);
        if (topic >= 7) {
            // Topics 7-9: the closest hit with its normal, and its shading.
            r.closest = closestHit(cam.eye, r.dir);
            r.shade = r.closest ? shadeHit(r.dir, r.closest, topic) : null;
            if (topic >= 9) r.path = tracePath(cam.eye, r.dir, topic, state.maxDepth);
        }
        rows.push(r);
    }
    const faceX = [state.triP[0], state.triP[1], TRI.A[2]];
    const face = { x: faceX, ...edgeTests(faceX) };
    return {
        ray1, cam, sphere, rows, sel: rows[state.row], pix: pixelRay(cam, state.col, state.row),
        plane: { q: [0, state.planeY, 0], n: UP },
        tri: { ...TRI, n: face.n },
        face,
        light: { sun: sunDir(), pos: state.lightPos },
    };
}


// ---------------------------------------------------------------------
// 4. THE SIDE VIEW: CANVAS AND COORDINATES
//    The diagram shows the plane x = 0. World y goes up the screen and
//    world -z goes to the right, so the camera (looking toward -z)
//    looks to the right. World x points out of the screen.
// ---------------------------------------------------------------------
const diagram = document.getElementById('diagram');
const dc = diagram.getContext('2d');
let view = { scale: 1, ox: 0, oy: 0 };   // world -> CSS pixels

// The world rectangle to show, as h = -z (across) and y (up).
function viewBounds(flags, ctx) {
    if (flags.kind === 'ray') return { h0: -1.5, h1: 7, y0: -2.2, y1: 2.6 };
    if (flags.view === 'near') {
        // Just big enough for the eye and the projection plane.
        const y = ctx.cam.eye[1], half = ctx.cam.planeH / 2 + 0.3;
        return { h0: -0.35, h1: 1.45, y0: y - half, y1: y + half };
    }
    if (flags.kind === 'face') return { h0: -3.6, h1: 3.6, y0: -2.9, y1: 3.0 };   // x and y in the triangle's plane
    if (flags.view === 'lit') return { h0: -1.2, h1: 8.0, y0: -2.4, y1: 4.8 };    // room above for the light
    if (flags.view === 'far') return { h0: -1.2, h1: 8.0, y0: -2.6, y1: 2.8 };    // room for the triangle at z = -7
    if (flags.view === 'wide') return { h0: -3.4, h1: 7.2, y0: -2.6, y1: 2.6 };   // room behind the eye
    return { h0: -1.6, h1: 7.2, y0: -2.6, y1: 2.6 };
}

// Size the canvas for the screen (high-DPI) and fit the bounds in it.
function setupView(bounds) {
    const dpr = window.devicePixelRatio || 1;
    const w = diagram.clientWidth, h = diagram.clientHeight;
    diagram.width = Math.round(w * dpr);
    diagram.height = Math.round(h * dpr);
    dc.setTransform(dpr, 0, 0, dpr, 0, 0);
    const scale = Math.min(w / (bounds.h1 - bounds.h0), h / (bounds.y1 - bounds.y0));
    view = {
        scale,
        ox: (w - scale * (bounds.h1 - bounds.h0)) / 2 - scale * bounds.h0,
        oy: (h - scale * (bounds.y1 - bounds.y0)) / 2 + scale * bounds.y1,
        w, h,
    };
}

const toScreen = (P) => [view.ox + view.scale * (-P[2]), view.oy - view.scale * P[1]];
const toWorld = (sx, sy) => [0, (view.oy - sy) / view.scale, -(sx - view.ox) / view.scale];


// ---------------------------------------------------------------------
// 5. THE SIDE VIEW: DRAWING
// ---------------------------------------------------------------------
const COLORS = {
    grid: '#232323', axis: '#333',
    ray: '#6b7d90', rayHit: '#8fb8de', rayMiss: '#5c5c5c', selected: '#ffd166',
    point: '#ff9f43', hit: '#ff6b6b', sphere: '#e65a40',
    plane: '#4fc1ff', d: '#4fc1ff',
    u: '#ff7b72', v: '#7ee787', w: '#79c0ff',
    label: '#ddd', dim: '#888',
    ground: '#c8c8c8', triangle: '#5fd38a', good: '#7ee787', bad: '#ff8f87',
};
const HIT_COLORS = { sphere: COLORS.hit, ground: COLORS.ground, triangle: COLORS.triangle };

function line(A, B, color, width = 1.5, dash = null) {
    const a = toScreen(A), b = toScreen(B);
    dc.strokeStyle = color; dc.lineWidth = width;
    dc.setLineDash(dash || []);
    dc.beginPath(); dc.moveTo(a[0], a[1]); dc.lineTo(b[0], b[1]); dc.stroke();
    dc.setLineDash([]);
}
function arrow(A, B, color, width = 2.5) {
    line(A, B, color, width);
    const a = toScreen(A), b = toScreen(B);
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    dc.fillStyle = color;
    dc.beginPath();
    dc.moveTo(b[0], b[1]);
    dc.lineTo(b[0] - 11 * Math.cos(ang - 0.4), b[1] - 11 * Math.sin(ang - 0.4));
    dc.lineTo(b[0] - 11 * Math.cos(ang + 0.4), b[1] - 11 * Math.sin(ang + 0.4));
    dc.closePath(); dc.fill();
}
function dot2(P, r, fill, stroke = null) {
    const s = toScreen(P);
    dc.beginPath(); dc.arc(s[0], s[1], r, 0, 2 * Math.PI);
    if (fill) { dc.fillStyle = fill; dc.fill(); }
    if (stroke) { dc.strokeStyle = stroke; dc.lineWidth = 2; dc.stroke(); }
}
// A label next to a world point, offset by (dx, dy) CSS pixels. Text
// may contain <i>..</i> / <b>..</b>-free plain text only.
function label(str, P, color = COLORS.label, dx = 8, dy = -8, align = 'left', font = '13px system-ui, sans-serif') {
    const s = toScreen(P);
    dc.font = font; dc.fillStyle = color; dc.textAlign = align; dc.textBaseline = 'middle';
    dc.fillText(str, s[0] + dx, s[1] + dy);
}
// A screen-space direction (unit) of a world direction.
function screenDir(dir) {
    const v = [-dir[2], -dir[1]];
    const l = Math.hypot(v[0], v[1]) || 1;
    return [v[0] / l, v[1] / l];
}

function drawGrid() {
    dc.fillStyle = '#161616';
    dc.fillRect(0, 0, view.w, view.h);
    const w0 = toWorld(0, view.h), w1 = toWorld(view.w, 0);
    dc.lineWidth = 1;
    for (let h = Math.ceil(-w0[2]); h <= -w1[2]; h++) {
        const x = view.ox + view.scale * h;
        dc.strokeStyle = h === 0 ? COLORS.axis : COLORS.grid;
        dc.beginPath(); dc.moveTo(x, 0); dc.lineTo(x, view.h); dc.stroke();
    }
    for (let y = Math.ceil(w0[1]); y <= w1[1]; y++) {
        const sy = view.oy - view.scale * y;
        dc.strokeStyle = y === 0 ? COLORS.axis : COLORS.grid;
        dc.beginPath(); dc.moveTo(0, sy); dc.lineTo(view.w, sy); dc.stroke();
    }
    // The axes key, bottom left.
    const x0 = 16, y0 = view.h - 16;
    dc.strokeStyle = '#777'; dc.fillStyle = '#999'; dc.lineWidth = 1.5;
    dc.beginPath(); dc.moveTo(x0, y0); dc.lineTo(x0 + 26, y0); dc.moveTo(x0, y0); dc.lineTo(x0, y0 - 26); dc.stroke();
    dc.font = '11px system-ui, sans-serif'; dc.textBaseline = 'middle';
    dc.textAlign = 'left'; dc.fillText('−z', x0 + 29, y0);
    dc.textAlign = 'center'; dc.fillText('y', x0, y0 - 33);
    dc.beginPath(); dc.arc(x0, y0, 3.5, 0, 2 * Math.PI); dc.stroke();
    dc.textAlign = 'left'; dc.fillText('x (out)', x0 + 6, y0 + 9);
}

// Topic 1: one ray, its origin, direction, and the point x(t).
function drawRayDiagram(f, ctx) {
    const { p, dir, t, x } = ctx.ray1;
    if (f.behind) {
        line(p, add(p, mul(dir, -40)), COLORS.dim, 1.5, [6, 5]);
        label('t < 0: not on the ray', add(p, mul(dir, -1.2)), COLORS.dim, 10, 12);
    }
    line(p, add(p, mul(dir, 40)), '#9aa7b4', 2);
    if (f.ticks) {
        const sd = screenDir(dir), perp = [-sd[1], sd[0]];
        for (let k = 1; k <= 12; k++) {
            const s = toScreen(add(p, mul(dir, k)));
            dc.strokeStyle = '#cfd8e0'; dc.lineWidth = 2;
            dc.beginPath();
            dc.moveTo(s[0] - 7 * perp[0], s[1] - 7 * perp[1]);
            dc.lineTo(s[0] + 7 * perp[0], s[1] + 7 * perp[1]);
            dc.stroke();
            if (k <= 4) {
                dc.font = '12px system-ui, sans-serif'; dc.fillStyle = '#aab';
                dc.textAlign = 'center'; dc.textBaseline = 'middle';
                dc.fillText('t = ' + k, s[0] + 20 * perp[0], s[1] + 20 * perp[1]);
            }
        }
    }
    arrow(p, add(p, dir), COLORS.d, 3);
    label('d', add(p, mul(dir, 0.55)), COLORS.d, -14, -4, 'right', 'bold 15px system-ui, sans-serif');
    dot2(p, 6, '#fff');
    label('p', p, '#fff', -10, 12, 'right', 'bold 15px system-ui, sans-serif');
    if (f.point) {
        dot2(x, 7, COLORS.point);
        label('x(' + fmt(t, 1) + ')', x, COLORS.point, 12, -12);
    }
}

// Which of u, v, w a step draws: basis is true (all) or a list.
const basisList = (f) => f.basis === true ? ['u', 'v', 'w'] : (f.basis || []);

// Topics 2-3: the eye, the projection plane, the rays of the 12 rows,
// and (topic 3) the sphere.
function drawCameraDiagram(f, ctx) {
    const cam = ctx.cam;
    const near = f.view === 'near';

    const objects = f.objects || [];
    if (objects.includes('plane')) drawGround(f, ctx);
    if (objects.includes('tri')) drawTriangleSlice(f, ctx);
    if (f.sphere || objects.includes('sphere')) {
        const c = toScreen(ctx.sphere.c);
        dc.beginPath(); dc.arc(c[0], c[1], ctx.sphere.r * view.scale, 0, 2 * Math.PI);
        dc.fillStyle = 'rgba(230, 90, 64, 0.18)'; dc.fill();
        dc.strokeStyle = COLORS.sphere; dc.lineWidth = 2; dc.stroke();
        dot2(ctx.sphere.c, 3, COLORS.sphere);
        label('c', ctx.sphere.c, COLORS.sphere, 7, -8, 'left', 'bold 14px system-ui, sans-serif');
    }
    if (f.target) {
        const s = toScreen(cam.target);
        dc.strokeStyle = '#bbb'; dc.lineWidth = 1.5;
        dc.beginPath();
        dc.moveTo(s[0] - 5, s[1] - 5); dc.lineTo(s[0] + 5, s[1] + 5);
        dc.moveTo(s[0] - 5, s[1] + 5); dc.lineTo(s[0] + 5, s[1] - 5);
        dc.stroke();
        label('look-at', cam.target, '#bbb', 8, 12);
    }

    // The rays. The selected one is drawn last, on top.
    const order = f.noRays ? [] : ctx.rows.filter((r) => !(f.select && r.j === state.row));
    if (f.select && !f.noRays) order.push(ctx.sel);
    if (objects.length) drawSceneRays(f, ctx, order, objects);
    else for (const r of order) {
        const isSel = f.select && r.j === state.row;
        const h = r.hit;
        let color = COLORS.ray, dash = null, tEnd = 40;
        if (f.hits === 'count') {
            color = h.disc >= 0 ? COLORS.rayHit : COLORS.rayMiss;
            if (h.disc < 0) dash = [5, 5];
        } else if (f.hits === 'first' && h.tHit !== null) {
            tEnd = h.tHit;
        }
        if (isSel) color = COLORS.selected;
        line(cam.eye, add(cam.eye, mul(r.dir, tEnd)), color, isSel ? 2.5 : 1.2, dash);
        if (f.hits === 'count') {
            for (const t of [h.t1, h.t2]) if (t !== null && t > 0) dot2(add(cam.eye, mul(r.dir, t)), isSel ? 5 : 3.5, COLORS.hit);
        } else if (f.hits === 'first' && h.tHit !== null && !(isSel && f.roots)) {
            dot2(add(cam.eye, mul(r.dir, h.tHit)), isSel ? 5 : 3.5, COLORS.hit);
        }
    }

    // t1 and t2 on the selected ray, and which one is the hit.
    if (f.roots && f.select && ctx.sel.hit.disc >= 0) {
        const h = ctx.sel.hit, dir = ctx.sel.dir;
        if (h.t1 < 0) line(cam.eye, add(cam.eye, mul(dir, h.t1 - 0.6)), COLORS.dim, 1.5, [6, 5]);
        if (h.tHit !== null && h.tHit < 40) line(add(cam.eye, mul(dir, h.tHit)), add(cam.eye, mul(dir, 40)), COLORS.selected, 1, [3, 5]);
        const sd = screenDir(dir);
        [['t₁', h.t1], ['t₂', h.t2]].forEach(([name, t]) => {
            const P = add(cam.eye, mul(dir, t));
            const chosen = h.tHit === t;
            dot2(P, chosen ? 7 : 5, chosen ? COLORS.hit : null, chosen ? '#fff' : COLORS.hit);
            // Centered just above the ray.
            label(name + ' = ' + fmt(t), P, chosen ? '#fff' : '#ccc', 18 * sd[1], -18 * sd[0], 'center');
        });
    }

    // The projection plane: a segment of height planeH at distance 1.
    const center = sub(cam.eye, cam.w);
    const top = add(center, mul(cam.v, cam.planeH / 2));
    const bottom = add(center, mul(cam.v, -cam.planeH / 2));
    if (f.plane) {
        line(bottom, top, COLORS.plane, 3);
        // Ticks at the row boundaries.
        const perp = screenDir(cam.w);
        for (let k = 0; k <= ROWS; k++) {
            const s = toScreen(add(bottom, mul(cam.v, cam.planeH * k / ROWS)));
            dc.strokeStyle = COLORS.plane; dc.lineWidth = 1;
            dc.beginPath();
            dc.moveTo(s[0] - 5 * perp[0], s[1] - 5 * perp[1]);
            dc.lineTo(s[0] + 5 * perp[0], s[1] + 5 * perp[1]);
            dc.stroke();
        }
        label('projection plane', top, COLORS.plane, 6, -12);
    }
    if (f.planeDist) {
        line(cam.eye, center, '#ccc', 1, [4, 4]);
        label('1', add(cam.eye, mul(cam.w, -0.5)), '#ccc', 0, 12, 'center');
    }
    if (f.fovArc) {
        line(cam.eye, top, '#aaa', 1, [2, 4]);
        line(cam.eye, bottom, '#aaa', 1, [2, 4]);
        const e = toScreen(cam.eye), a = toScreen(top), b = toScreen(bottom);
        const a1 = Math.atan2(a[1] - e[1], a[0] - e[0]);
        const a2 = Math.atan2(b[1] - e[1], b[0] - e[0]);
        const rad = 0.35 * view.scale;
        dc.strokeStyle = '#ffd98a'; dc.lineWidth = 1.5;
        dc.beginPath(); dc.arc(e[0], e[1], rad, a1, a2); dc.stroke();
        const mid = (a1 + a2) / 2;
        dc.font = '14px system-ui, sans-serif'; dc.fillStyle = '#ffd98a';
        dc.textAlign = 'center'; dc.textBaseline = 'middle';
        dc.fillText('θ', e[0] + (rad + 12) * Math.cos(mid), e[1] + (rad + 12) * Math.sin(mid));
        if (f.plane) label('h = ' + fmt(cam.planeH), bottom, COLORS.plane, 6, 14);
    }

    // e - target: from the look-at point to the eye.
    if (f.eyeToTarget) {
        arrow(cam.target, cam.eye, '#bbb', 1.5);
        label('e − target', add(cam.target, mul(sub(cam.eye, cam.target), 0.5)), '#bbb', 0, -14, 'center');
    }
    // The world's up direction, dashed, at the eye.
    if (f.upArrow) {
        const L = near ? 0.45 : 1.0;
        line(cam.eye, add(cam.eye, mul(UP, L)), '#ccc', 1.5, [5, 4]);
        label('up', add(cam.eye, mul(UP, L)), '#ccc', -8, -6, 'right');
    }
    const basis = basisList(f);
    if (basis.length) {
        const L = near ? 0.45 : 1.0;
        if (basis.includes('v')) {
            arrow(cam.eye, add(cam.eye, mul(cam.v, L)), COLORS.v);
            label('v', add(cam.eye, mul(cam.v, L)), COLORS.v, 8, 0, 'left', 'bold 15px system-ui, sans-serif');
        }
        if (basis.includes('w')) {
            arrow(cam.eye, add(cam.eye, mul(cam.w, L)), COLORS.w);
            label('w', add(cam.eye, mul(cam.w, L)), COLORS.w, -4, -12, 'right', 'bold 15px system-ui, sans-serif');
            arrow(cam.eye, add(cam.eye, mul(cam.w, -L)), 'rgba(121, 192, 255, 0.45)', 1.5);
            label('−w (looking)', add(cam.eye, mul(cam.w, -L)), 'rgba(121, 192, 255, 0.8)', 6, 12);
        }
        if (basis.includes('u')) {
            // u points out of the screen: a circle with a dot.
            const e = toScreen(cam.eye);
            dc.strokeStyle = COLORS.u; dc.fillStyle = COLORS.u; dc.lineWidth = 2;
            dc.beginPath(); dc.arc(e[0] - 48, e[1] + 22, 7, 0, 2 * Math.PI); dc.stroke();
            dc.beginPath(); dc.arc(e[0] - 48, e[1] + 22, 2, 0, 2 * Math.PI); dc.fill();
            dc.font = 'bold 14px system-ui, sans-serif'; dc.textAlign = 'right'; dc.textBaseline = 'middle';
            dc.fillText('u', e[0] - 60, e[1] + 22);
        }
    }

    if (f.light || f.normals || f.reflect) drawLighting(f, ctx);

    dot2(cam.eye, 6, '#fff');
    if (basis.length) label('eye e', cam.eye, '#fff', 0, 20, 'center');   // clear of the arrows
    else label('eye e', cam.eye, '#fff', -10, 14, 'right');

    if (f.select && !f.roots && !f.vectors && !f.reflect) {   // (the t labels / vectors need the room)
        label('row ' + state.row, ctx.sel.s, COLORS.selected, 10, 0);
    }
}

// The ground: the line y = planeY across the view, shaded below.
function drawGround(f, ctx) {
    const y = state.planeY;
    const L = toScreen([0, y, 10]), R = toScreen([0, y, -20]);
    dc.fillStyle = 'rgba(200, 200, 200, 0.06)';
    dc.fillRect(0, L[1], view.w, view.h - L[1]);
    line([0, y, 10], [0, y, -20], COLORS.ground, 2);
    label('ground (y = ' + fmt(y) + ')', [0, y, -6.2], COLORS.ground, 0, 12);
    if (f.planeQN) {
        const q = ctx.plane.q, x = [0, y, -4];
        dot2(q, 5, COLORS.ground);
        label('q', q, COLORS.ground, -8, 14, 'right', 'bold 14px system-ui, sans-serif');
        arrow(q, add(q, mul(UP, 0.9)), '#ffd98a');
        label('n', add(q, mul(UP, 0.9)), '#ffd98a', 8, 0, 'left', 'bold 14px system-ui, sans-serif');
        arrow(q, x, '#aaa', 1.5);
        label('x − q', add(q, mul(sub(x, q), 0.5)), '#aaa', 0, -12, 'center');
        dot2(x, 4, '#fff');
        label('x', x, '#fff', 6, -10);
    }
}

// The triangle's slice by the plane x = 0: a vertical segment at
// z = -7, from its base up to its top corner C. With triPlane, also the
// triangle's whole plane (dashed).
function drawTriangleSlice(f, ctx) {
    const z = TRI.A[2];
    if (f.triPlane) {
        line([0, -10, z], [0, 10, z], 'rgba(95, 211, 138, 0.5)', 1.5, [6, 5]);
        label('the triangle’s plane', [0, 2.6, z], 'rgba(95, 211, 138, 0.8)', -6, 0, 'right');
    }
    line([0, TRI.A[1], z], [0, TRI.C[1], z], COLORS.triangle, 5);
    label('C', TRI.C, COLORS.triangle, 8, -4, 'left', 'bold 13px system-ui, sans-serif');
    label('triangle', [0, 0.6, z], COLORS.triangle, 8, 0);
}

// Rays in a scene with objects (topics 4-6). Each ray stops at the hit
// it sees: the closest one, or in topic 6's naive version the one
// tested last (that ray is drawn on through, since it is wrong).
function drawSceneRays(f, ctx, order, objects) {
    const cam = ctx.cam;
    const names = { sphere: 'sphere', plane: 'ground', tri: 'triangle' };
    const wanted = objects.map((o) => names[o]);
    const naive = STEPS[stepIndex].topic === 6 && state.variant === 'naive';
    for (const r of order) {
        const isSel = f.select && r.j === state.row;
        const sc = traceScene(cam.eye, r.dir, wanted);
        const win = naive ? sc.last : sc.closest;
        let tEnd = 40;
        if (f.triPlane) {
            // Step 1 of hitTriangle: every ray that reaches the plane.
            if (r.tri.planeT !== null && r.tri.inside) tEnd = r.tri.planeT;
        } else if (f.hits === 'first' && win && !naive) {
            tEnd = win.t;
        }
        line(cam.eye, add(cam.eye, mul(r.dir, tEnd)), isSel ? COLORS.selected : COLORS.ray, isSel ? 2.5 : 1.2);
        if (f.triPlane && r.tri.planeT !== null) {
            const P = add(cam.eye, mul(r.dir, r.tri.planeT));
            if (r.tri.inside) dot2(P, isSel ? 5.5 : 4, COLORS.triangle);
            else dot2(P, isSel ? 5.5 : 4, null, '#999');
        }
        if (f.hits === 'first' && win && !(isSel && f.allHits)) {
            dot2(add(cam.eye, mul(r.dir, win.t)), isSel ? 5 : 3.5, HIT_COLORS[win.name]);
        }
        if (isSel && f.allHits) {
            // Every hit on the selected ray, labeled; the winner ringed.
            sc.cands.forEach((c, k) => {
                const P = add(cam.eye, mul(r.dir, c.t));
                const isWin = win && c.name === win.name;
                dot2(P, isWin ? 7 : 5, HIT_COLORS[c.name], isWin ? '#fff' : null);
                label(c.name + ' ' + fmt(c.t), P, isWin ? '#fff' : '#bbb', 0, k % 2 ? 18 : -16, 'center', '12px system-ui, sans-serif');
            });
        }
        if (isSel && f.planeBehind && !r.plane.parallel && r.plane.t !== null && r.plane.t < 0) {
            // The plane is met behind the eye: show where, dashed.
            const P = add(cam.eye, mul(r.dir, r.plane.t));
            line(cam.eye, P, COLORS.dim, 1.5, [6, 5]);
            dot2(P, 5, null, COLORS.ground);
            label('t = ' + fmt(r.plane.t) + ' (behind)', P, '#bbb', 0, -14, 'center', '12px system-ui, sans-serif');
        }
    }
}

// Topics 7-9: normals at the hits, the light, the vectors at the
// selected hit, shadow rays, and the selected ray's bounces.
function drawLighting(f, ctx) {
    const cam = ctx.cam, sel = ctx.sel;
    const LIGHT = '#ffe066';
    const bold = 'bold 14px system-ui, sans-serif';

    // The light.
    if (f.light === 'sun') {
        // Parallel sunlight, coming in along -l.
        const l = ctx.light.sun;
        for (let k = 0; k < 5; k++) {
            const P = [0, 4.2, 0.8 - 1.7 * k];
            arrow(add(P, mul(l, 0.6)), add(P, mul(l, -0.6)), 'rgba(255, 224, 102, 0.55)', 1.5);
        }
        label('sunlight: the same direction everywhere', [0, 3.3, -7.8], LIGHT, 0, 0, 'right');
    } else if (f.light === 'point') {
        const L = ctx.light.pos, s = toScreen(L);
        dc.strokeStyle = LIGHT; dc.lineWidth = 1.5;
        for (let k = 0; k < 8; k++) {
            const a = k * Math.PI / 4;
            dc.beginPath();
            dc.moveTo(s[0] + 10 * Math.cos(a), s[1] + 10 * Math.sin(a));
            dc.lineTo(s[0] + 16 * Math.cos(a), s[1] + 16 * Math.sin(a));
            dc.stroke();
        }
        dot2(L, 7, LIGHT);
        label(Math.abs(L[0]) > 0.01 ? 'light (x = ' + fmt(L[0]) + ', drawn at its y, z)' : 'light', L, LIGHT, 20, -4);
    }

    // Shadow rays from every hit that faces the light.
    if (f.shadowRays) {
        const order = ctx.rows.filter((r) => r.j !== state.row).concat([sel]);
        for (const r of order) {
            if (!r.shade || r.shade.diffuse <= 0) continue;
            const isSel = r.j === state.row;
            const sh = r.shade;
            if (sh.inShadow) {
                line(r.closest.x, sh.blocker.x, COLORS.bad, isSel ? 2.5 : 1.2);
                const b = toScreen(sh.blocker.x);
                dc.strokeStyle = COLORS.bad; dc.lineWidth = 2;
                dc.beginPath();
                dc.moveTo(b[0] - 5, b[1] - 5); dc.lineTo(b[0] + 5, b[1] + 5);
                dc.moveTo(b[0] - 5, b[1] + 5); dc.lineTo(b[0] + 5, b[1] - 5);
                dc.stroke();
                line(sh.blocker.x, ctx.light.pos, 'rgba(255, 143, 135, 0.35)', 1, [3, 5]);
            } else {
                line(r.closest.x, ctx.light.pos, isSel ? LIGHT : 'rgba(255, 224, 102, 0.45)', isSel ? 2.5 : 1.2, [6, 4]);
            }
        }
    }

    // A short normal at every hit; the selected one brighter.
    if (f.normals) {
        for (const r of ctx.rows) {
            if (!r.closest) continue;
            const isSel = r.j === state.row;
            arrow(r.closest.x, add(r.closest.x, mul(r.closest.n, isSel ? 0.8 : 0.45)),
                isSel ? '#fff' : 'rgba(255, 255, 255, 0.45)', isSel ? 2.5 : 1.2);
        }
    }

    // The vectors at the selected hit: n, l (and v, h).
    if (f.vectors && sel.closest) {
        const x = sel.closest.x, sh = sel.shade, L = 0.9;
        const vecs = [['n', sh.n, '#fff'], ['l', sh.l, LIGHT]];
        if (f.vectors === 'h') vecs.push(['v', sh.v, COLORS.w], ['h', sh.h, '#d2a8ff']);
        for (const [name, vec, color] of vecs) {
            arrow(x, add(x, mul(vec, L)), color, 2.5);
            const sd = screenDir(vec);
            label(name, add(x, mul(vec, L)), color, 10 * sd[0], 10 * sd[1] - 2, 'center', bold);
        }
        dot2(x, 5, '#fff');
    }

    // The selected ray's bounces (topic 9).
    if (f.reflect && sel.path) {
        const segs = sel.path.segs;
        segs.forEach((sg, k) => {
            if (k === 0) return;   // the first ray is the selected ray itself
            const end = sg.hit ? sg.hit.x : add(sg.from, mul(sg.dir, 12));
            arrow(sg.from, end, '#ff9ff3', 2.5);
            label('bounce ' + k, add(sg.from, mul(sub(end, sg.from), 0.5)), '#ff9ff3', 8, -10);
            if (sg.hit) dot2(sg.hit.x, 5, HIT_COLORS[sg.hit.name], '#fff');
        });
        const first = segs[0];
        if (first && first.hit && first.hit.mirror > 0 && segs.length === 1) {
            label('depth limit: no bounce', first.hit.x, '#ff9ff3', 10, 16);
        }
        if (first && first.hit && first.hit.mirror > 0) {
            // n at the first mirror hit.
            arrow(first.hit.x, add(first.hit.x, mul(first.hit.n, 0.8)), '#fff', 2.5);
            label('n', add(first.hit.x, mul(first.hit.n, 0.8)), '#fff', 0, -10, 'center', bold);
        }
    }
}

function drawDiagram(ctx) {
    const f = STEPS[stepIndex].diagram;
    document.getElementById('diagramTitle').innerHTML = f.kind === 'face'
        ? 'The triangle face on (you look along −<i>z</i>, like the camera)'
        : 'Side view (the plane <i>x</i> = 0)';
    if (f.kind === 'none') return;
    setupView(viewBounds(f, ctx));
    if (f.kind === 'face') drawFaceDiagram(f, ctx);
    else {
        drawGrid();
        if (f.kind === 'ray') drawRayDiagram(f, ctx);
        else drawCameraDiagram(f, ctx);
    }
    frameCanvas.hidden = !f.frame3d;
    const note3d = document.getElementById('frame3dNote');
    note3d.hidden = !f.frame3d;
    note3d.innerHTML = f.frame3dPlane
        ? '3D view, from behind the camera: the projection plane with its 16 × 12 pixels, and the walk from <code>uEye</code> to <code>s</code>: <code>-w</code> to the plane’s center, then <code>a * u</code> right, then <code>b * v</code> up. Dashed: the ray through <code>s</code>.'
        : '3D view: the camera seen from behind, looking into the picture. Here you can see <b>u</b>, which points out of the screen in the side view. <b>w</b> points back toward you, so it looks short.';
    document.querySelector('.imageWrap').style.cursor =
        (STEPS[stepIndex].image && STEPS[stepIndex].image.pickPixel) ? 'pointer' : 'default';
    if (f.frame3d) drawFrame3D(f, ctx);
}


// ---------------------------------------------------------------------
// 5b. THE 3D VIEW OF THE CAMERA'S FRAME
//    The side view cannot show u (it points out of the screen), so the
//    camera-frame steps also draw a small 3D sketch: the camera seen
//    from behind and a little to the side, looking into the picture.
//    It is an oblique projection: world x goes right, y goes up, and
//    -z (into the scene) goes steeply up and to the right, shortened.
// ---------------------------------------------------------------------
const frameCanvas = document.getElementById('frame3d');
const fc = frameCanvas.getContext('2d');
const OBLIQUE = { k: 0.7, angle: 65 * Math.PI / 180 };   // steep, so u (right) and the view direction stay apart

function drawFrame3D(f, ctx) {
    const cam = ctx.cam;
    const dpr = window.devicePixelRatio || 1;
    const W = frameCanvas.clientWidth, H = frameCanvas.clientHeight;
    frameCanvas.width = Math.round(W * dpr); frameCanvas.height = Math.round(H * dpr);
    fc.setTransform(dpr, 0, 0, dpr, 0, 0);
    fc.fillStyle = '#161616'; fc.fillRect(0, 0, W, H);

    // World point -> 2D, before fitting.
    const kx = OBLIQUE.k * Math.cos(OBLIQUE.angle), ky = OBLIQUE.k * Math.sin(OBLIQUE.angle);
    const raw = (P) => [P[0] + kx * (-P[2]), P[1] + ky * (-P[2])];
    // Fit the eye's surroundings and the target in the canvas.
    const FLOOR = -1.2;
    // With the plane shown, fit just the eye and the plane (it is small).
    const center = sub(cam.eye, cam.w);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) =>
        add(add(center, mul(cam.u, i * cam.planeW / 2)), mul(cam.v, j * cam.planeH / 2)));
    const pts = (f.frame3dPlane
        ? [...corners, add(cam.eye, [-0.3, -0.3, 0.3]), add(cam.eye, [0, 0.3, 0])]
        : [cam.target, [-1.2, FLOOR, 0.4], [1.2, FLOOR, 0.4], [-1.2, FLOOR, -4.4], [1.2, FLOOR, -4.4],
            add(cam.eye, [0, 1.25, 0]), add(cam.eye, [1.25, 0, 0]), add(cam.eye, [-0.4, 0, 1.1])]).map(raw);
    const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0]));
    const y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
    const sc = Math.min((W - 40) / (x1 - x0), (H - 44) / (y1 - y0));   // room for labels
    const ox = (W - sc * (x1 - x0)) / 2 - sc * x0, oy = (H - sc * (y1 - y0)) / 2 + sc * y1 + 6;
    const S = (P) => { const r = raw(P); return [ox + sc * r[0], oy - sc * r[1]]; };

    const seg = (A, B, color, width = 1, dash = null) => {
        const a = S(A), b = S(B);
        fc.strokeStyle = color; fc.lineWidth = width; fc.setLineDash(dash || []);
        fc.beginPath(); fc.moveTo(a[0], a[1]); fc.lineTo(b[0], b[1]); fc.stroke();
        fc.setLineDash([]);
    };
    // name is drawn past the tip, or beside the middle when mid is true.
    const arr = (A, B, color, name, mid = false) => {
        seg(A, B, color, 2.5);
        const a = S(A), b = S(B);
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
        fc.fillStyle = color; fc.beginPath();
        fc.moveTo(b[0], b[1]);
        fc.lineTo(b[0] - 10 * Math.cos(ang - 0.4), b[1] - 10 * Math.sin(ang - 0.4));
        fc.lineTo(b[0] - 10 * Math.cos(ang + 0.4), b[1] - 10 * Math.sin(ang + 0.4));
        fc.closePath(); fc.fill();
        if (name) {
            fc.font = 'bold 14px system-ui, sans-serif'; fc.textBaseline = 'middle'; fc.textAlign = 'center';
            if (mid) {
                const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
                fc.fillText(name, m[0] + 14 * Math.sin(ang), m[1] - 14 * Math.cos(ang));
            } else {
                fc.fillText(name, b[0] + 12 * Math.cos(ang), b[1] + 12 * Math.sin(ang));
            }
        }
    };

    if (f.frame3dPlane) { drawPlaneWalk(cam, ctx.pix, corners, S, seg, arr); return; }

    // A floor grid for depth.
    for (let x = -1; x <= 1.01; x += 0.5) seg([x, FLOOR, 0.4], [x, FLOOR, -4.4], '#2a2a2a');
    for (let z = 0; z >= -4.01; z -= 0.5) seg([-1.2, FLOOR, z], [1.2, FLOOR, z], '#2a2a2a');
    // Drop lines from the eye and target to the floor, so their heights read.
    seg(cam.eye, [cam.eye[0], FLOOR, cam.eye[2]], '#3a3a3a', 1, [3, 3]);
    seg(cam.target, [cam.target[0], FLOOR, cam.target[2]], '#3a3a3a', 1, [3, 3]);

    // Where the camera looks.
    seg(cam.eye, cam.target, '#777', 1, [4, 4]);
    const t = S(cam.target);
    fc.strokeStyle = '#bbb'; fc.lineWidth = 1.5; fc.beginPath();
    fc.moveTo(t[0] - 4, t[1] - 4); fc.lineTo(t[0] + 4, t[1] + 4);
    fc.moveTo(t[0] - 4, t[1] + 4); fc.lineTo(t[0] + 4, t[1] - 4); fc.stroke();
    fc.font = '12px system-ui, sans-serif'; fc.fillStyle = '#bbb'; fc.textAlign = 'left'; fc.textBaseline = 'middle';
    fc.fillText('look-at', t[0] + 7, t[1] - 8);

    if (f.upArrow) {
        seg(cam.eye, add(cam.eye, UP), '#ccc', 1.5, [5, 4]);
        const u = S(add(cam.eye, UP));
        fc.font = '12px system-ui, sans-serif'; fc.fillStyle = '#ccc'; fc.textAlign = 'right';
        fc.fillText('up', u[0] - 6, u[1]);
    }
    const basis = basisList(f);
    if (basis.includes('w')) arr(cam.eye, add(cam.eye, cam.w), COLORS.w, 'w');
    if (basis.includes('u')) arr(cam.eye, add(cam.eye, cam.u), COLORS.u, 'u');
    if (basis.includes('v')) arr(cam.eye, add(cam.eye, cam.v), COLORS.v, 'v');

    const e = S(cam.eye);
    fc.fillStyle = '#fff'; fc.beginPath(); fc.arc(e[0], e[1], 5, 0, 2 * Math.PI); fc.fill();
    fc.font = '12px system-ui, sans-serif'; fc.textAlign = 'right';
    fc.fillText('eye e', e[0] - 10, e[1] - 10);
}

// The 3D view for "the point s": the projection plane with its 16 x 12
// pixels, and the walk uEye -> -w -> a u -> b v that ends at s.
function drawPlaneWalk(cam, pix, corners, S, seg, arr) {
    const [W, H] = [cam.W, cam.H];
    // The plane, filled, with its pixel grid.
    const c = corners.map(S);
    fc.fillStyle = 'rgba(79, 193, 255, 0.10)';
    fc.beginPath(); c.forEach((p, i) => (i ? fc.lineTo(p[0], p[1]) : fc.moveTo(p[0], p[1]))); fc.closePath(); fc.fill();
    const at = (fx, fy) => add(add(corners[0], mul(sub(corners[1], corners[0]), fx)), mul(sub(corners[3], corners[0]), fy));
    for (let i = 0; i <= W; i++) seg(at(i / W, 0), at(i / W, 1), 'rgba(79, 193, 255, 0.18)');
    for (let j = 0; j <= H; j++) seg(at(0, j / H), at(1, j / H), 'rgba(79, 193, 255, 0.18)');
    fc.strokeStyle = COLORS.plane; fc.lineWidth = 1.5;
    fc.beginPath(); c.forEach((p, i) => (i ? fc.lineTo(p[0], p[1]) : fc.moveTo(p[0], p[1]))); fc.closePath(); fc.stroke();
    // The picked pixel's square.
    const q = [at(pix.col / W, pix.row / H), at((pix.col + 1) / W, pix.row / H),
        at((pix.col + 1) / W, (pix.row + 1) / H), at(pix.col / W, (pix.row + 1) / H)].map(S);
    fc.fillStyle = 'rgba(255, 209, 102, 0.35)';
    fc.beginPath(); q.forEach((p, i) => (i ? fc.lineTo(p[0], p[1]) : fc.moveTo(p[0], p[1]))); fc.closePath(); fc.fill();

    // The ray from the eye through s, continuing past the plane.
    seg(cam.eye, add(cam.eye, mul(pix.dir, 3)), 'rgba(255, 209, 102, 0.5)', 1, [4, 4]);
    // The walk.
    const center = sub(cam.eye, cam.w);
    const p1 = add(center, mul(cam.u, pix.a));
    arr(cam.eye, center, COLORS.w, '−w', true);
    if (Math.abs(pix.a) > 0.02) arr(center, p1, COLORS.u, 'a u', true);
    if (Math.abs(pix.b) > 0.02) arr(p1, pix.s, COLORS.v, 'b v', true);
    const ss = S(pix.s);
    fc.fillStyle = COLORS.selected; fc.beginPath(); fc.arc(ss[0], ss[1], 5, 0, 2 * Math.PI); fc.fill();
    fc.font = 'bold 14px system-ui, sans-serif'; fc.textAlign = 'left'; fc.textBaseline = 'middle';
    fc.fillText('s', ss[0] + 9, ss[1] + 2);
    const e = S(cam.eye);
    fc.fillStyle = '#fff'; fc.beginPath(); fc.arc(e[0], e[1], 5, 0, 2 * Math.PI); fc.fill();
    fc.font = '12px system-ui, sans-serif'; fc.textAlign = 'right';
    fc.fillText('uEye', e[0] - 9, e[1] + 4);
}


// ---------------------------------------------------------------------
// 5c. THE NUMBER LINES ("follow one pixel" steps)
//    One coordinate of the picked pixel, after each operation of the
//    a / b line of cameraRay. The rows share one horizontal position for
//    the dot: each operation only re-labels the scale under it.
// ---------------------------------------------------------------------
const numberBox = document.getElementById('numberLineBox');
const numberCanvas = document.getElementById('numberLine');
const nc = numberCanvas.getContext('2d');

function drawNumberLine(ctx) {
    const nl = STEPS[stepIndex].numberLine;
    numberBox.hidden = !nl;
    if (!nl) return;
    document.getElementById('axisX').classList.toggle('current', state.axis === 'x');
    document.getElementById('axisY').classList.toggle('current', state.axis === 'y');

    const i = state.axis === 'x' ? 0 : 1;
    const c = i === 0 ? 'x' : 'y';
    const N = i === 0 ? ctx.cam.W : ctx.cam.H;
    const size = i === 0 ? ctx.cam.planeW : ctx.cam.planeH;
    const sizeName = i === 0 ? 'planeW' : 'planeH';
    const pix = ctx.pix;
    const rows = [
        { label: `pixel.${c}`, note: 'in pixels', lo: 0, hi: N, val: pix.pixel[i], ticks: [0, N / 2, N], cells: N },
        { label: `pixel.${c} / uResolution.${c}`, note: 'fraction of the image', lo: 0, hi: 1, val: pix.frac[i], ticks: [0, 0.5, 1] },
        { label: `pixel.${c} / uResolution.${c} - 0.5`, note: 'center is 0', lo: -0.5, hi: 0.5, val: pix.frac[i] - 0.5, ticks: [-0.5, 0, 0.5] },
        { label: `(… - 0.5) * ${sizeName}  =  ${i === 0 ? 'a' : 'b'}`, note: 'distance on the plane', lo: -size / 2, hi: size / 2, val: i === 0 ? pix.a : pix.b, ticks: [-size / 2, 0, size / 2] },
    ].slice(0, nl.to + 1);

    const dpr = window.devicePixelRatio || 1;
    const ROW_H = 50, TOP = 6;
    const W = numberCanvas.clientWidth, H = TOP + rows.length * ROW_H + 4;
    numberCanvas.style.height = H + 'px';
    numberCanvas.width = Math.round(W * dpr); numberCanvas.height = Math.round(H * dpr);
    nc.setTransform(dpr, 0, 0, dpr, 0, 0);
    nc.fillStyle = '#161616'; nc.fillRect(0, 0, W, H);
    const L = 22, R = W - 22;
    const X = (row, v) => L + (v - row.lo) / (row.hi - row.lo) * (R - L);
    const dotX = X(rows[0], rows[0].val);   // the same in every row

    // A guide line through every row at the dot.
    nc.strokeStyle = 'rgba(255, 209, 102, 0.35)'; nc.lineWidth = 1; nc.setLineDash([3, 4]);
    nc.beginPath(); nc.moveTo(dotX, TOP + 14); nc.lineTo(dotX, TOP + rows.length * ROW_H - 10); nc.stroke();
    nc.setLineDash([]);

    rows.forEach((row, k) => {
        const bright = k >= nl.from;
        nc.globalAlpha = bright ? 1 : 0.45;
        const y = TOP + k * ROW_H + 30;
        // The label (in the code's words) and the value.
        nc.font = '12px ui-monospace, Menlo, Consolas, monospace'; nc.textBaseline = 'middle';
        nc.textAlign = 'left'; nc.fillStyle = '#dcdcaa';
        nc.fillText(row.label, L, y - 19);
        nc.textAlign = 'right'; nc.fillStyle = COLORS.selected;
        nc.fillText('= ' + fmt(row.val, 3), R, y - 19);
        const labelW = (nc.font = '12px ui-monospace, Menlo, Consolas, monospace', nc.measureText(row.label).width);
        nc.font = '11px system-ui, sans-serif'; nc.fillStyle = '#888'; nc.textAlign = 'left';
        nc.fillText('(' + row.note + ')', L + labelW + 10, y - 19);
        // The line.
        nc.strokeStyle = '#888'; nc.lineWidth = 1.5;
        nc.beginPath(); nc.moveTo(L, y); nc.lineTo(R, y); nc.stroke();
        // Pixel cells on the first line, with the picked one filled.
        if (row.cells) {
            const cw = (R - L) / row.cells, pick = i === 0 ? pix.col : pix.row;
            nc.fillStyle = 'rgba(255, 209, 102, 0.3)';
            nc.fillRect(L + pick * cw, y - 6, cw, 12);
            nc.strokeStyle = '#555'; nc.lineWidth = 1;
            for (let m = 0; m <= row.cells; m++) {
                nc.beginPath(); nc.moveTo(L + m * cw, y - 4); nc.lineTo(L + m * cw, y + 4); nc.stroke();
            }
        }
        // Tick labels.
        nc.font = '11px system-ui, sans-serif'; nc.fillStyle = '#aaa'; nc.textAlign = 'center';
        for (const t of row.ticks) {
            nc.strokeStyle = '#aaa'; nc.beginPath(); nc.moveTo(X(row, t), y - 6); nc.lineTo(X(row, t), y + 6); nc.stroke();
            nc.fillText(fmt(t, Number.isInteger(t) ? 0 : 2), X(row, t), y + 14);
        }
        // The dot.
        nc.fillStyle = COLORS.selected;
        nc.beginPath(); nc.arc(dotX, y, 5, 0, 2 * Math.PI); nc.fill();
        nc.globalAlpha = 1;
    });
}

document.getElementById('axisX').addEventListener('click', () => { state.axis = 'x'; redraw(); });
document.getElementById('axisY').addEventListener('click', () => { state.axis = 'y'; redraw(); });


// ---------------------------------------------------------------------
// 5d. THE TRIANGLE FACE ON (topic 5)
//    Looking along -z at the triangle's plane z = -7: world x to the
//    right, y up. n points toward the viewer. The point x can be dragged.
// ---------------------------------------------------------------------
const faceS = (P) => [view.ox + view.scale * P[0], view.oy - view.scale * P[1]];
const faceW = (sx, sy) => [(sx - view.ox) / view.scale, (view.oy - sy) / view.scale, TRI.A[2]];

function drawFaceDiagram(f, ctx) {
    const { A, B, C } = TRI;
    const face = ctx.face;
    dc.fillStyle = '#161616'; dc.fillRect(0, 0, view.w, view.h);
    // Grid.
    dc.lineWidth = 1;
    for (let x = -3; x <= 3; x++) { const a = faceS([x, -5]), b = faceS([x, 5]); dc.strokeStyle = x ? COLORS.grid : COLORS.axis; dc.beginPath(); dc.moveTo(a[0], a[1]); dc.lineTo(b[0], b[1]); dc.stroke(); }
    for (let y = -2; y <= 3; y++) { const a = faceS([-5, y]), b = faceS([5, y]); dc.strokeStyle = y ? COLORS.grid : COLORS.axis; dc.beginPath(); dc.moveTo(a[0], a[1]); dc.lineTo(b[0], b[1]); dc.stroke(); }

    const poly = (pts, fill) => {
        dc.fillStyle = fill; dc.beginPath();
        pts.map(faceS).forEach((p, i) => (i ? dc.lineTo(p[0], p[1]) : dc.moveTo(p[0], p[1])));
        dc.closePath(); dc.fill();
    };
    const seg2 = (P, Q, color, width, dash) => {
        const a = faceS(P), b = faceS(Q);
        dc.strokeStyle = color; dc.lineWidth = width; dc.setLineDash(dash || []);
        dc.beginPath(); dc.moveTo(a[0], a[1]); dc.lineTo(b[0], b[1]); dc.stroke(); dc.setLineDash([]);
    };
    const arr2 = (P, Q, color, name, width = 2.5) => {
        seg2(P, Q, color, width);
        const a = faceS(P), b = faceS(Q), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
        dc.fillStyle = color; dc.beginPath(); dc.moveTo(b[0], b[1]);
        dc.lineTo(b[0] - 10 * Math.cos(ang - 0.4), b[1] - 10 * Math.sin(ang - 0.4));
        dc.lineTo(b[0] - 10 * Math.cos(ang + 0.4), b[1] - 10 * Math.sin(ang + 0.4));
        dc.closePath(); dc.fill();
        if (name) {
            const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
            dc.font = 'bold 13px system-ui, sans-serif'; dc.textAlign = 'center'; dc.textBaseline = 'middle';
            dc.fillText(name, m[0] + 14 * Math.sin(ang), m[1] - 14 * Math.cos(ang));
        }
    };
    const text = (str, P, color, dx, dy, align = 'center', font = 'bold 14px system-ui, sans-serif') => {
        const p = faceS(P); dc.font = font; dc.fillStyle = color; dc.textAlign = align; dc.textBaseline = 'middle';
        dc.fillText(str, p[0] + dx, p[1] + dy);
    };
    // The half-plane on one side of the line through P and Q, toward R.
    const halfPlane = (P, Q, R, fill) => {
        const e = normalize(sub(Q, P));
        let nrm = [-e[1], e[0], 0];
        if (dot(nrm, sub(R, P)) < 0) nrm = mul(nrm, -1);
        poly([add(P, mul(e, -50)), add(P, mul(e, 50)), add(add(P, mul(e, 50)), mul(nrm, 50)), add(add(P, mul(e, -50)), mul(nrm, 50))], fill);
    };

    if (f.edge === 'AB') {
        halfPlane(A, B, C, 'rgba(126, 231, 135, 0.08)');
        halfPlane(A, B, add(A, mul(sub(C, A), -1)), 'rgba(255, 143, 135, 0.08)');
        seg2(add(A, mul(sub(B, A), -5)), add(A, mul(sub(B, A), 5)), 'rgba(255, 255, 255, 0.25)', 1, [4, 4]);
    }
    // The triangle.
    poly([A, B, C], f.edge === 'all' && face.inside ? 'rgba(95, 211, 138, 0.28)' : 'rgba(95, 211, 138, 0.13)');
    const edges = [[A, B], [B, C], [C, A]];
    edges.forEach(([P, Q], k) => {
        let color = COLORS.triangle;
        if (f.edge === 'all') color = face.tests[k] >= 0 ? COLORS.good : COLORS.bad;
        if (f.edge === 'AB' && k === 0) color = '#fff';
        seg2(P, Q, color, f.edge === 'all' || (f.edge === 'AB' && k === 0) ? 3 : 2);
        if (f.edge === 'all') {
            // A small arrow at the middle: the edge's direction (A → B → C → A).
            const M = add(P, mul(sub(Q, P), 0.55)), M0 = add(P, mul(sub(Q, P), 0.45));
            arr2(M0, M, color, '', 3);
        }
    });
    if (f.edges0) {
        arr2(A, B, '#ffd98a', 'B − A');
        arr2(A, C, '#79c0ff', 'C − A');
    }
    if (f.edge === 'AB') {
        arr2(A, B, '#ffd98a', 'B − A');
        arr2(A, face.x, '#ff9f43', 'x − A');
        // The cross product points toward you (⊙) or away (⊗).
        const p = faceS(A), out = face.tests[0] >= 0;
        const cx = p[0] + 34, cy = p[1] - 30;
        dc.strokeStyle = out ? COLORS.good : COLORS.bad; dc.lineWidth = 2;
        dc.beginPath(); dc.arc(cx, cy, 8, 0, 2 * Math.PI); dc.stroke();
        if (out) { dc.fillStyle = COLORS.good; dc.beginPath(); dc.arc(cx, cy, 2.5, 0, 2 * Math.PI); dc.fill(); }
        else { dc.beginPath(); dc.moveTo(cx - 5, cy - 5); dc.lineTo(cx + 5, cy + 5); dc.moveTo(cx - 5, cy + 5); dc.lineTo(cx + 5, cy - 5); dc.stroke(); }
        dc.font = '12px system-ui, sans-serif'; dc.textAlign = 'left'; dc.fillStyle = out ? COLORS.good : COLORS.bad;
        dc.fillText('(B − A) × (x − A) points ' + (out ? 'toward you' : 'away') + ';  · n = ' + fmt(face.tests[0], 1), cx + 13, cy);
    }
    if (f.normal) {
        const G = mul(add(add(A, B), C), 1 / 3);
        const p = faceS(G);
        dc.strokeStyle = '#ffd98a'; dc.fillStyle = '#ffd98a'; dc.lineWidth = 2;
        dc.beginPath(); dc.arc(p[0], p[1], 9, 0, 2 * Math.PI); dc.stroke();
        dc.beginPath(); dc.arc(p[0], p[1], 3, 0, 2 * Math.PI); dc.fill();
        dc.font = '12px system-ui, sans-serif'; dc.textAlign = 'left'; dc.textBaseline = 'middle';
        dc.fillText('n (toward you)', p[0] + 14, p[1]);
    }
    text('A', A, '#fff', -12, 10); text('B', B, '#fff', 12, 10); text('C', C, '#fff', 0, -14);
    if (!f.edges0) {
        // The point x, draggable.
        const p = faceS(face.x);
        dc.fillStyle = face.inside ? '#ff9f43' : '#ff9f43'; dc.beginPath(); dc.arc(p[0], p[1], 7, 0, 2 * Math.PI); dc.fill();
        dc.strokeStyle = '#fff'; dc.lineWidth = 1.5; dc.stroke();
        dc.font = 'bold 14px system-ui, sans-serif'; dc.fillStyle = '#ff9f43'; dc.textAlign = 'left';
        dc.fillText('x', p[0] + 10, p[1] - 10);
    }
    // Axes key.
    dc.font = '11px system-ui, sans-serif'; dc.fillStyle = '#999'; dc.textAlign = 'left';
    dc.fillText('x →, y ↑, z = −7 (n toward you)', 10, view.h - 12);
}


// ---------------------------------------------------------------------
// 6. THE SIDE VIEW: DRAGGING AND CLICKING
//    Drag: topic 1's p and the tip of d; the sphere.
//    Click (press and release without moving): select a row's ray.
// ---------------------------------------------------------------------
let press = null;   // { what, sx, sy, moved }

function eventPos(ev) {
    const r = diagram.getBoundingClientRect();
    return [ev.clientX - r.left, ev.clientY - r.top];
}

// What is under the mouse: 'p', 'tip', 'sphere', or null.
function handleAt(sx, sy, ctx) {
    const f = STEPS[stepIndex].diagram;
    const near = (P, r) => { const s = toScreen(P); return Math.hypot(s[0] - sx, s[1] - sy) <= r; };
    if (f.kind === 'ray') {
        if (near(add(ctx.ray1.p, ctx.ray1.dir), 12)) return 'tip';
        if (near(ctx.ray1.p, 12)) return 'p';
    }
    if (f.dragLight && near(ctx.light.pos, 16)) return 'light';
    if (f.dragSphere && near(ctx.sphere.c, ctx.sphere.r * view.scale + 3)) return 'sphere';
    if (f.kind === 'face' && !f.edges0) return 'facePoint';   // anywhere: drag or click moves x
    return null;
}

// The row whose ray passes closest to the mouse, within 14 pixels.
function rowAt(sx, sy, ctx) {
    const f = STEPS[stepIndex].diagram;
    if (f.kind !== 'camera') return null;
    let best = null, bestDist = 14;
    for (const r of ctx.rows) {
        const tEnd = (f.hits === 'first' && r.hit.tHit !== null) ? r.hit.tHit : 40;
        const a = toScreen(ctx.cam.eye), b = toScreen(add(ctx.cam.eye, mul(r.dir, tEnd)));
        // Distance from the mouse to the segment a-b.
        const ab = [b[0] - a[0], b[1] - a[1]];
        const k = Math.max(0, Math.min(1, ((sx - a[0]) * ab[0] + (sy - a[1]) * ab[1]) / (ab[0] ** 2 + ab[1] ** 2)));
        const dist = Math.hypot(sx - (a[0] + k * ab[0]), sy - (a[1] + k * ab[1]));
        if (dist < bestDist) { best = r.j; bestDist = dist; }
    }
    return best;
}

function canSelectRows() {
    const step = STEPS[stepIndex];
    return step.diagram.select || (step.checks || []).some((c) => c.type === 'pickRow');
}

diagram.addEventListener('pointerdown', (ev) => {
    const [sx, sy] = eventPos(ev);
    press = { what: handleAt(sx, sy, computeContext()), sx, sy, moved: false };
    diagram.setPointerCapture(ev.pointerId);
});

diagram.addEventListener('pointermove', (ev) => {
    const [sx, sy] = eventPos(ev);
    const ctx = computeContext();
    if (!press) {
        // Hover: show what a press would do.
        const h = handleAt(sx, sy, ctx);
        diagram.style.cursor = h ? 'grab' : (canSelectRows() && rowAt(sx, sy, ctx) !== null ? 'pointer' : 'default');
        return;
    }
    if (!press.moved && Math.hypot(sx - press.sx, sy - press.sy) < 4) return;
    press.moved = true;
    if (!press.what) return;
    diagram.style.cursor = 'grabbing';
    if (press.what === 'facePoint') {
        const P = faceW(sx, sy);
        state.triP = [Math.max(-3.5, Math.min(3.5, P[0])), Math.max(-2.8, Math.min(2.9, P[1]))];
        redraw();
        return;
    }
    const P = toWorld(sx, sy);
    const clampH = (h) => Math.max(-1.2, Math.min(7, h));
    const clampY = (y) => Math.max(-2.3, Math.min(2.3, y));
    if (press.what === 'p') {
        state.p = [0, clampY(P[1]), -clampH(-P[2])];
    } else if (press.what === 'tip') {
        let d = sub(P, state.p);
        if (len(d) < 0.2) return;
        // With "unit-length d" on, dragging sets the direction only.
        if (state.unitD) d = mul(normalize(d), len(state.d));
        state.d = d;
    } else if (press.what === 'sphere') {
        state.sphereC = [0, clampY(P[1]), -clampH(-P[2])];
    } else if (press.what === 'light') {
        // The light keeps its x; drag moves its y and z.
        state.lightPos = [state.lightPos[0], Math.max(-0.5, Math.min(4.5, P[1])), -clampH(-P[2])];
    }
    redraw();
});

diagram.addEventListener('pointerup', (ev) => {
    if (press && press.what === 'facePoint') {
        // A click (or the end of a drag) puts x here and answers a check.
        const [sx, sy] = eventPos(ev);
        const P = faceW(sx, sy);
        state.triP = [Math.max(-3.5, Math.min(3.5, P[0])), Math.max(-2.8, Math.min(2.9, P[1]))];
        answerPick('pickPoint', [state.triP[0], state.triP[1]], computeContext());
        redraw();
        press = null;
        return;
    }
    if (press && !press.moved) {
        const [sx, sy] = eventPos(ev);
        const ctx = computeContext();
        const j = canSelectRows() ? rowAt(sx, sy, ctx) : null;
        if (j !== null) {
            state.row = j;
            answerPick('pickRow', [j], computeContext());
            redraw();
        }
    }
    press = null;
    diagram.style.cursor = 'default';
});


// ---------------------------------------------------------------------
// 7. THE LIVE IMAGE (WEBGL 2)
//    Each topic's fragment shader is compiled once, when first needed.
//    One draw call: 3 vertices, no buffers (see the vertex shader).
// ---------------------------------------------------------------------
const imageCanvas = document.getElementById('image');
const overlay = document.getElementById('overlay');
const placeholder = document.getElementById('imagePlaceholder');
const gl = imageCanvas.getContext('webgl2');
const vao = gl ? gl.createVertexArray() : null;   // empty: no attributes
const programs = {};                               // by "topic:variant"

// Which version of a topic's shader to use (see the top of shaders.js).
function variantFor(topic) {
    if (topic === 6) return state.variant;
    if (topic === 7) return state.shade;
    if (topic === 8) return state.shadowOffset ? 'closest' : 'noOffset';
    return 'closest';
}

function compileShader(type, source) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(sh));
    }
    return sh;
}

function programFor(topic) {
    const variant = variantFor(topic);
    const key = topic + ':' + variant;
    if (programs[key]) return programs[key];
    try {
        const prog = gl.createProgram();
        gl.attachShader(prog, compileShader(gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE));
        gl.attachShader(prog, compileShader(gl.FRAGMENT_SHADER, buildFragmentShader(topic, variant).lines.join('\n')));
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
        const loc = {};
        for (const name of ['uResolution', 'uEye', 'uTarget', 'uFovY', 'uSphereCenter', 'uSphereRadius',
            'uPlanePoint', 'uPlaneNormal', 'uTriA', 'uTriB', 'uTriC',
            'uLightDir', 'uLightPos', 'uShininess', 'uMaxDepth']) {
            loc[name] = gl.getUniformLocation(prog, name);   // null if this topic does not use it
        }
        programs[key] = { prog, loc };
    } catch (err) {
        console.error('Topic ' + topic + ' (' + variant + ') shader:', err.message);
        programs[key] = { error: err.message };
    }
    return programs[key];
}

// Every uniform the shaders use. A topic's shader may not have all of
// them; setting a missing one (location null) does nothing.
function setUniforms(p, ctx, W, H) {
    gl.uniform2f(p.loc.uResolution, W, H);
    gl.uniform3fv(p.loc.uEye, ctx.cam.eye);
    gl.uniform3fv(p.loc.uTarget, ctx.cam.target);
    gl.uniform1f(p.loc.uFovY, ctx.cam.fovDeg * Math.PI / 180);
    gl.uniform3fv(p.loc.uSphereCenter, ctx.sphere.c);
    gl.uniform1f(p.loc.uSphereRadius, ctx.sphere.r);
    gl.uniform3fv(p.loc.uPlanePoint, ctx.plane.q);
    gl.uniform3fv(p.loc.uPlaneNormal, ctx.plane.n);
    gl.uniform3fv(p.loc.uTriA, TRI.A);
    gl.uniform3fv(p.loc.uTriB, TRI.B);
    gl.uniform3fv(p.loc.uTriC, TRI.C);
    gl.uniform3fv(p.loc.uLightDir, ctx.light.sun);
    gl.uniform3fv(p.loc.uLightPos, ctx.light.pos);
    gl.uniform1f(p.loc.uShininess, state.shininess);
    gl.uniform1i(p.loc.uMaxDepth, state.maxDepth);
}

function showPlaceholder(html) {
    placeholder.innerHTML = html;
    placeholder.hidden = false;
    imageCanvas.style.visibility = 'hidden';
}

function drawImage(ctx) {
    const topic = STEPS[stepIndex].topic;
    if (!gl) return showPlaceholder('This browser does not support WebGL 2.');
    if (topic < 2) return showPlaceholder('The image starts in topic 2.<br>First we need a camera, to make one ray per pixel.');
    const p = programFor(topic);
    if (p.error) return showPlaceholder('The shader did not compile (see the console).');
    placeholder.hidden = true;
    imageCanvas.style.visibility = 'visible';

    const [W, H] = imageSize();
    if (imageCanvas.width !== W || imageCanvas.height !== H) {
        imageCanvas.width = W; imageCanvas.height = H;
    }
    gl.viewport(0, 0, W, H);
    gl.useProgram(p.prog);
    setUniforms(p, ctx, W, H);
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
}

// On top of the image: the selected row, as a band 1/12 of the height.
function drawOverlay() {
    const dpr = window.devicePixelRatio || 1;
    const [w, h] = IMAGE_CSS;
    overlay.width = Math.round(w * dpr); overlay.height = Math.round(h * dpr);
    const oc = overlay.getContext('2d');
    oc.setTransform(dpr, 0, 0, dpr, 0, 0);
    oc.clearRect(0, 0, w, h);
    const step = STEPS[stepIndex];
    if (step.image && step.image.pickPixel && step.topic >= 2) {
        // The picked pixel, on the 16 x 12 grid.
        const [W, H] = imageSize();
        const pw = w / W, ph = h / H;
        const x0 = state.col * pw, y0 = (H - 1 - state.row) * ph;
        oc.strokeStyle = 'rgba(0, 0, 0, 0.7)'; oc.lineWidth = 4;
        oc.strokeRect(x0 + 1, y0 + 1, pw - 2, ph - 2);
        oc.strokeStyle = COLORS.selected; oc.lineWidth = 2;
        oc.strokeRect(x0 + 1, y0 + 1, pw - 2, ph - 2);
        oc.fillStyle = COLORS.selected;
        oc.beginPath(); oc.arc(x0 + pw / 2, y0 + ph / 2, 2.5, 0, 2 * Math.PI); oc.fill();
        return;
    }
    if (!(step.image && step.image.rowBand) || step.topic < 2) return;
    const y0 = h * (1 - (state.row + 1) / ROWS);
    oc.strokeStyle = COLORS.selected; oc.lineWidth = 2;
    oc.strokeRect(1, y0 + 1, w - 2, h / ROWS - 2);
    oc.fillStyle = COLORS.selected;
    oc.beginPath(); oc.arc(w / 2, y0 + h / ROWS / 2, 3, 0, 2 * Math.PI); oc.fill();
}


// Clicking the image picks a pixel (on the steps that follow one pixel).
document.querySelector('.imageWrap').addEventListener('click', (ev) => {
    const step = STEPS[stepIndex];
    if (!(step.image && step.image.pickPixel)) return;
    const r = imageCanvas.getBoundingClientRect();
    const [W, H] = imageSize();
    const col = Math.floor((ev.clientX - r.left) / r.width * W);
    const row = Math.floor((r.bottom - ev.clientY) / r.height * H);   // rows count up from the bottom
    if (col < 0 || col >= W || row < 0 || row >= H) return;
    state.col = col;
    state.row = Math.min(row, ROWS - 1);
    answerPick('pickPixel', [col, row], computeContext());
    redraw();
});


// ---------------------------------------------------------------------
// 8. THE CODE PANEL
//    The topic's shader, built so far. Lines new in this topic have a
//    colored bar; the step's lines are highlighted.
// ---------------------------------------------------------------------
const codeEl = document.getElementById('code');
let codeFile = 'frag';

const GLSL_KEYWORDS = new Set(['void', 'if', 'else', 'return', 'for', 'while', 'break', 'continue',
    'struct', 'uniform', 'in', 'out', 'inout', 'const', 'precision', 'highp', 'mediump', 'lowp', 'true', 'false']);
const GLSL_TYPES = new Set(['float', 'int', 'bool', 'vec2', 'vec3', 'vec4', 'mat3', 'mat4', 'Ray', 'Hit']);
const GLSL_BUILTINS = new Set(['dot', 'cross', 'normalize', 'length', 'sqrt', 'tan', 'mix', 'max', 'min',
    'clamp', 'pow', 'reflect', 'abs', 'gl_FragCoord', 'gl_Position', 'gl_VertexID']);

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Simple GLSL coloring: comments, keywords, types, built-ins, numbers.
function colorGLSL(text) {
    if (text.trim().startsWith('#')) return `<span class="tk-pp">${escapeHtml(text)}</span>`;
    const at = text.indexOf('//');
    const codeText = at < 0 ? text : text.slice(0, at);
    const comment = at < 0 ? '' : text.slice(at);
    const tokens = codeText.match(/[A-Za-z_]\w*|\d+(?:\.\d*)?(?:e[+-]?\d+)?|\.\d+|\s+|./g) || [];
    let html = '';
    for (const tok of tokens) {
        const e = escapeHtml(tok);
        if (GLSL_KEYWORDS.has(tok)) html += `<span class="tk-kw">${e}</span>`;
        else if (GLSL_TYPES.has(tok)) html += `<span class="tk-ty">${e}</span>`;
        else if (GLSL_BUILTINS.has(tok)) html += `<span class="tk-fn">${e}</span>`;
        else if (/^[\d.]/.test(tok) && /\d/.test(tok)) html += `<span class="tk-nm">${e}</span>`;
        else html += e;
    }
    if (comment) html += `<span class="tk-cm">${escapeHtml(comment)}</span>`;
    return html;
}

// The first line from `from` to `to` (1-based) that contains `snippet`,
// skipping comment-only lines.
function findLine(lines, snippet, from, to) {
    for (let n = from; n <= to; n++) {
        const text = lines[n - 1];
        if (text.trim().startsWith('//')) continue;
        if (text.includes(snippet)) return n;
    }
    console.warn('Snippet not found:', snippet);
    return null;
}

function renderCode() {
    const step = STEPS[stepIndex];
    const topic = step.topic;
    let lines, isNew, highlighted = new Set();
    const spans = {};   // line number -> an expression to mark inside it

    if (codeFile === 'vert') {
        lines = VERTEX_SHADER_SOURCE.split('\n');
        isNew = () => topic === 2;
        if (step.code.file === 'vert') lines.forEach((_, i) => highlighted.add(i + 1));
    } else {
        const built = buildFragmentShader(topic, variantFor(topic));
        lines = built.lines;
        const newLines = new Set();
        for (const id in built.pieces) {
            const pc = built.pieces[id];
            if (pc.from === topic) for (let n = pc.start; n <= pc.end; n++) newLines.add(n);
        }
        isNew = (n) => newLines.has(n);
        if (step.code.file === 'frag') {
            for (const h of step.code.highlight) {
                const pc = built.pieces[h.piece];
                if (!pc) {
                    // A piece of the other topic-6 version is simply not shown.
                    const def = FRAGMENT_PIECES.find((x) => x.id === h.piece);
                    if (!(def && def.variant)) console.warn('No piece', h.piece, 'in topic', topic);
                    continue;
                }
                const a = h.from ? findLine(lines, h.from, pc.start, pc.end) : pc.start;
                const b = h.to ? findLine(lines, h.to, a || pc.start, pc.end) : pc.end;
                if (a && b) for (let n = a; n <= b; n++) {
                    highlighted.add(n);
                    if (h.span && lines[n - 1].includes(h.span)) spans[n] = h.span;
                }
            }
        }
    }

    let html = '';
    if (isComplete(step)) {
        html += '<div id="codeNote">Your ray tracer so far: the whole fragment shader.</div>';
    }
    if (codeFile === 'frag' && topic === 1) {
        html += '<div id="codeNote">Not a whole program yet: <code>main()</code> comes in topic 2.</div>';
    }
    lines.forEach((text, i) => {
        const n = i + 1;
        const cls = ['line'];
        if (isNew(n)) cls.push('new');
        if (highlighted.has(n)) cls.push('step');
        let src = colorGLSL(text);
        if (spans[n]) {
            // Color the three parts separately and mark the middle one.
            const at = text.indexOf(spans[n]);
            src = colorGLSL(text.slice(0, at)) +
                `<mark class="expr">${colorGLSL(spans[n])}</mark>` +
                colorGLSL(text.slice(at + spans[n].length));
        }
        html += `<div class="${cls.join(' ')}"><span class="ln">${n}</span><span class="src">${src || ' '}</span></div>`;
    });
    codeEl.innerHTML = html;

    document.getElementById('fileFrag').classList.toggle('current', codeFile === 'frag');
    document.getElementById('fileVert').classList.toggle('current', codeFile === 'vert');
    document.getElementById('fileVert').disabled = topic < 2;
    document.getElementById('codeLegend').innerHTML =
        `<span class="bar" style="background:#4a5e78;width:12px"></span>this step` +
        `<span class="bar" style="background:var(--new)"></span>new in topic ${topic}`;

    // Scroll the first highlighted line to about a third of the way down.
    const first = codeEl.querySelector('.line.step');
    if (first) codeEl.scrollTop = Math.max(0, first.offsetTop - codeEl.clientHeight / 3);
    else codeEl.scrollTop = 0;
}

document.getElementById('fileFrag').addEventListener('click', () => { codeFile = 'frag'; renderCode(); });
document.getElementById('fileVert').addEventListener('click', () => { codeFile = 'vert'; renderCode(); });


// ---------------------------------------------------------------------
// 9. THE STEP PANEL: TEXT, EQUATIONS, CONTROLS, CHECKS
// ---------------------------------------------------------------------
const CONTROL_DEFS = {
    t:      { label: '<i>t</i>', min: -2, max: 6, step: 0.1, key: 't', show: (v) => fmt(v, 1) },
    eyeY:   { label: 'eye height <i>e<sub>y</sub></i>', min: -0.8, max: 2, step: 0.05, key: 'eyeY', show: (v) => fmt(v) },
    fov:    { label: 'field of view θ', min: 15, max: 100, step: 1, key: 'fovDeg', show: (v) => v + '°' },
    radius: { label: 'sphere radius <i>r</i>', min: 0.2, max: 2, step: 0.05, key: 'sphereR', show: (v) => fmt(v) },
    planeY: { label: 'ground height', min: -2, max: -0.9, step: 0.05, key: 'planeY', show: (v) => fmt(v) },
    sun:    { label: 'sun angle (above the horizon)', min: 10, max: 170, step: 1, key: 'sunDeg', show: (v) => v + '°' },
    shininess: { label: 'shininess', min: 2, max: 200, step: 1, key: 'shininess', show: (v) => String(v) },
    lightX: { label: 'light <i>x</i> (out of the side view)', min: -3, max: 3, step: 0.1,
              get: () => state.lightPos[0], set: (v) => { state.lightPos = [v, state.lightPos[1], state.lightPos[2]]; }, show: (v) => fmt(v, 1) },
    depth:  { label: 'max depth (bounces)', min: 0, max: 5, step: 1, key: 'maxDepth', show: (v) => String(v) },
};

function renderControls() {
    const step = STEPS[stepIndex];
    const box = document.getElementById('controls');
    box.innerHTML = '';
    for (const name of step.controls || []) {
        const row = document.createElement('div');
        row.className = 'row';
        if (CONTROL_DEFS[name]) {
            const def = CONTROL_DEFS[name];
            // Most controls are one state value (key); some use get / set.
            const get = def.get || (() => state[def.key]);
            const set = def.set || ((v) => { state[def.key] = v; });
            row.innerHTML = `<label class="name">${def.label}</label>` +
                `<input type="range" min="${def.min}" max="${def.max}" step="${def.step}" value="${get()}">` +
                `<span class="val">${def.show(get())}</span>`;
            const input = row.querySelector('input'), val = row.querySelector('.val');
            input.addEventListener('input', () => {
                set(Number(input.value));
                val.textContent = def.show(get());
                redraw();
            });
        } else if (name === 'unitD') {
            row.innerHTML = `<label><input type="checkbox" ${state.unitD ? 'checked' : ''}> Unit-length <b>d</b> (use <b>d</b> / |<b>d</b>|)</label>`;
            row.querySelector('input').addEventListener('change', (ev) => { state.unitD = ev.target.checked; redraw(); });
        } else if (name === 'variant') {
            row.innerHTML = `<label class="name">which hit wins</label><span class="presets">` +
                `<button data-v="naive">Last object tested wins</button><button data-v="closest">Closest hit wins</button></span>`;
            row.querySelectorAll('button').forEach((b) => {
                if (b.dataset.v === state.variant) b.classList.add('current');
                b.addEventListener('click', () => { state.variant = b.dataset.v; renderControls(); renderCode(); redraw(); });
            });
        } else if (name === 'offset') {
            row.innerHTML = `<label class="name">shadow ray start</label><span class="presets">` +
                `<button data-v="off">Exactly at x (no offset)</button><button data-v="on">x + EPSILON n</button></span>`;
            row.querySelectorAll('button').forEach((b) => {
                if ((b.dataset.v === 'on') === state.shadowOffset) b.classList.add('current');
                b.addEventListener('click', () => { state.shadowOffset = b.dataset.v === 'on'; renderControls(); renderCode(); redraw(); });
            });
        } else if (name === 'res') {
            row.innerHTML = `<label class="name">image size</label><select>` +
                ['16x12', '64x48', 'full'].map((r) =>
                    `<option value="${r}" ${state.res === r ? 'selected' : ''}>${r === 'full' ? 'full (one pixel per screen pixel)' : r.replace('x', ' × ') + ' pixels'}</option>`).join('') +
                `</select>`;
            row.querySelector('select').addEventListener('change', (ev) => { state.res = ev.target.value; redraw(); });
        }
        box.appendChild(row);
    }
    if (step.presets) {
        const row = document.createElement('div');
        row.className = 'row presets';
        step.presets.forEach((pr) => {
            const b = document.createElement('button');
            b.textContent = pr.label;
            b.addEventListener('click', () => { Object.assign(state, clone(pr.set)); renderControls(); redraw(); });
            row.appendChild(b);
        });
        box.appendChild(row);
    }
}

function renderEquations(ctx) {
    const step = STEPS[stepIndex];
    let html = (step.eq || []).map((e) => `<div class="eq">${e}</div>`).join('');
    if (step.live) html += `<div class="liveEq">${step.live(ctx).map((e) => `<div class="eq">${e}</div>`).join('')}</div>`;
    const box = document.getElementById('eqBox');
    box.innerHTML = html;
    box.hidden = html === '';
}

// --- Checks ---
// Answers are saved by the step's topic and title (not its number), so
// saved progress survives steps being added.
const checkKey = (i, k) => (STEPS[i].topic + '|' + STEPS[i].title + '|' + k);
const answerKey = (k) => checkKey(stepIndex, k);

function renderChecks() {
    const step = STEPS[stepIndex];
    const box = document.getElementById('checks');
    box.innerHTML = '';
    const active = Math.max(activePick('pickRow'), activePick('pickPixel'), activePick('pickPoint'));
    (step.checks || []).forEach((c, k) => {
        const a = answers[answerKey(k)] || { tried: [], right: false, feedback: null };
        const div = document.createElement('div');
        div.className = 'check' + (k === active ? ' active' : '');
        const tag = (c.type === 'pickRow' || c.type === 'pickPoint') ? 'Click in the diagram' : c.type === 'pickPixel' ? 'Click in the image' : 'Check';
        div.innerHTML = `<div class="q"><span class="tag">${tag}</span>${c.prompt}</div>`;
        if (c.type === 'choice') {
            const opts = document.createElement('div');
            opts.className = 'opts';
            c.options.forEach((o, i) => {
                const b = document.createElement('button');
                b.innerHTML = o.text;
                if (a.tried.includes(i)) b.classList.add(o.correct ? 'right' : 'wrong');
                b.addEventListener('click', () => {
                    // first: was the first answer right? (for the score on the completion page)
                    const rec = answers[answerKey(k)] || { tried: [], right: false, first: o.correct };
                    if (!rec.tried.includes(i)) rec.tried.push(i);
                    if (o.correct) rec.right = true;
                    rec.feedback = { ok: o.correct, html: o.why };
                    answers[answerKey(k)] = rec;
                    saveProgress();
                    renderChecks();
                });
                opts.appendChild(b);
            });
            div.appendChild(opts);
        }
        if (a.feedback) {
            const fb = document.createElement('div');
            fb.className = 'fb ' + (a.feedback.ok ? 'right' : 'wrong');
            fb.innerHTML = (a.feedback.ok ? '✓ ' : '✗ ') + a.feedback.html;
            div.appendChild(fb);
        }
        box.appendChild(div);
    });
}

// The click check (type 'pickRow' or 'pickPixel') that the next click
// answers: the first of that type not yet answered right. Returns its
// index, or -1.
function activePick(type) {
    const checks = STEPS[stepIndex].checks || [];
    for (let k = 0; k < checks.length; k++) {
        if (checks[k].type !== type) continue;
        const a = answers[answerKey(k)];
        if (!a || !a.right) return k;
    }
    return -1;
}

// args: [row] for pickRow, [col, row] for pickPixel.
function answerPick(type, args, ctx) {
    const k = activePick(type);
    if (k < 0) return;
    const c = STEPS[stepIndex].checks[k];
    const ok = c.test(...args, ctx);
    const before = answers[answerKey(k)];
    answers[answerKey(k)] = { tried: [], right: ok, first: before ? before.first : ok, feedback: { ok, html: ok ? c.right : c.wrong } };
    saveProgress();
    renderChecks();
}

// --- Notes under the pictures ---
function renderNotes() {
    const step = STEPS[stepIndex];
    const f = step.diagram;
    let d = '';
    if (f.kind === 'none') {
        d = '';
    } else if (f.kind === 'face') {
        d = f.edges0 ? 'The triangle seen straight on, from the camera’s side. The normal n points out of the screen, toward you.'
            : 'Drag x, or click to put it somewhere. Its edge tests update as it moves.';
    } else if (f.kind === 'ray') {
        d = 'Drag <b>p</b> or the tip of the arrow <b>d</b>.';
    } else if (f.noRays) {
        d = 'The eye, the look-at point and the camera’s frame, from the side. Change the eye height with the slider.';
    } else {
        d = `The 12 rays go through the middle of the image’s 12 rows (row 0 at the bottom), in the middle column.`;
        if (f.hits === 'count') d += ' Solid: the ray hits the sphere (dots at the hits in front of the eye). Dashed: it misses.';
        if (f.hits === 'first') d += ' Each ray stops at its first hit.';
        if (f.dragSphere) d += ' Drag the sphere.';
        if (f.normals) d += ' White arrows: the normal at each hit.';
        if (f.shadowRays) d += ' Dashed yellow: a shadow ray that reaches the light. Red, ending in ✗: one that is blocked. (Hits facing away from the light send none.)';
        if (f.dragLight) d += ' Drag the light.';
        if (f.reflect) d += ' Pink: the selected ray’s bounces.';
        if (canSelectRows()) d += ' Click a ray to select its row.';
        if (STEPS[stepIndex].image && STEPS[stepIndex].image.pickPixel) d += ' The highlighted ray is the picked pixel’s row (seen from the side, every pixel in a row lines up).';
    }
    document.getElementById('diagramNote').innerHTML = d;

    let n = '';
    if (step.topic === 2) n = 'Each pixel is colored by its ray’s direction, 0.5 <b>d</b> + 0.5.';
    if (step.topic === 3) n = 'A ray that hits the sphere: the sphere’s color. A miss: the sky.';
    if (step.topic === 4) n = 'A ray that hits the ground: the checkerboard. A miss: the sky.';
    if (step.topic === 5) n = 'A ray that hits the triangle: its color. A miss: the sky.';
    if (step.topic === 6) n = state.variant === 'naive'
        ? '<b>Wrong on purpose:</b> each pixel shows the object tested last.'
        : 'Each pixel shows the closest object its ray hits.';
    if (step.topic === 7) n = {
        ambient: 'Ambient light only: every surface gets the same, small amount of light.',
        diffuse: 'Ambient + diffuse: surfaces facing the light are brighter.',
        full: 'Ambient + diffuse + specular (Blinn–Phong), with a directional light.',
    }[state.shade];
    if (step.topic === 8) n = state.shadowOffset
        ? 'A point light, with a shadow ray for every hit.'
        : '<b>Wrong on purpose:</b> the shadow rays start exactly on the surface.';
    if (step.topic === 9) n = `Reflection, with at most ${state.maxDepth} bounce${state.maxDepth === 1 ? '' : 's'}.`;
    if (step.topic >= 2) {
        const [W, H] = imageSize();
        n += ` The image is ${W} × ${H} pixels, so the shader traces ${(W * H).toLocaleString('en-US')} rays.`;
        if (step.image && step.image.rowBand) n += ' Outlined: the selected row (one of 12 bands).';
        if (step.image && step.image.pickPixel) n = `<b>Click a pixel</b> to follow it. Outlined: column ${state.col}, row ${state.row}. ` + n;
    }
    document.getElementById('imageNote').innerHTML = n;
}

// Redraw everything that depends on the state.
function redraw() {
    if (isComplete(STEPS[stepIndex])) { renderEquations(computeContext()); drawCertificate(); return; }
    const ctx = computeContext();
    drawDiagram(ctx);
    drawImage(ctx);
    drawOverlay();
    drawNumberLine(ctx);
    renderEquations(ctx);
    renderNotes();
}


// ---------------------------------------------------------------------
// 10. SAVED PROGRESS AND THE COMPLETION PAGE
//    Answers, the steps seen, and the student's name are saved in this
//    browser (localStorage), so a reload does not lose them. If storage
//    is blocked, everything still works for the visit.
//    The completion page unlocks when every check is answered right
//    (retries allowed). Then it draws an image with the student's name,
//    the date, the topics, the first-try score and a render of their
//    scene, which they can download and submit.
// ---------------------------------------------------------------------
const STORAGE_KEY = 'rayTracingGuide.v1';
let studentName = '';

// The completion step's shader is the last topic's.
const LAST_TOPIC = Math.max(...STEPS.filter((s) => s.kind !== 'complete').map((s) => s.topic));
STEPS.forEach((s) => { if (s.kind === 'complete') s.topic = LAST_TOPIC; });
const isComplete = (step) => step.kind === 'complete';

function saveProgress() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            answers, seen: [...seenSteps].map((i) => STEPS[i].title), name: studentName,
        }));
    } catch (e) { /* storage blocked: progress lasts for this visit only */ }
}

function loadProgress() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
        if (!saved) return;
        Object.assign(answers, saved.answers || {});
        for (const title of saved.seen || []) {
            const i = STEPS.findIndex((st) => st.title === title);
            if (i >= 0) seenSteps.add(i);
        }
        studentName = saved.name || '';
    } catch (e) { /* nothing saved, or storage blocked */ }
}

function clearProgress() {
    for (const k of Object.keys(answers)) delete answers[k];
    seenSteps.clear();
    studentName = '';
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
}

// Every check in the guide, with whether it is done and right first time.
function allChecks() {
    const list = [];
    STEPS.forEach((st, i) => {
        if (isComplete(st)) return;
        (st.checks || []).forEach((c, k) => {
            const a = answers[checkKey(i, k)];
            list.push({ i, k, right: !!(a && a.right), first: !!(a && a.right && a.first) });
        });
    });
    return list;
}

// The completion page's text: what is left to do, or the name box.
function renderComplete() {
    const checks = allChecks();
    const missing = checks.filter((c) => !c.right);
    let html = '';
    if (missing.length) {
        html += `<p>You have answered <b>${checks.length - missing.length}</b> of <b>${checks.length}</b> checks.
            Your completion image unlocks when every check is answered right (retries are fine).</p>
            <p>Still to do:</p><ul class="todo">`;
        const byStep = new Map();
        for (const c of missing) byStep.set(c.i, (byStep.get(c.i) || 0) + 1);
        for (const [i, n] of byStep) {
            const st = STEPS[i];
            const inTopic = STEPS.filter((x) => x.topic === st.topic && !isComplete(x));
            html += `<li><button data-step="${i}">Topic ${st.topic}, step ${inTopic.indexOf(st) + 1}: ${st.title}</button>
                ${n > 1 ? n + ' checks' : '1 check'}</li>`;
        }
        html += '</ul>';
    } else {
        html += `<p><b>Congratulations!</b> You worked through every step and answered every check.</p>
            <p><label>Your name: <input id="certName" maxlength="60" value="${escapeHtml(studentName)}" placeholder="First and last name"></label></p>
            <p><button id="downloadCert">Download the image</button></p>
            <p class="small">Submit the downloaded PNG to show that you finished.</p>`;
    }
    html += `<p class="small"><button id="startOver">Start over</button> clears your saved progress in this browser.</p>`;
    const box = document.getElementById('stepText');
    box.innerHTML = html;

    box.querySelectorAll('button[data-step]').forEach((b) => b.addEventListener('click', () => goToStep(Number(b.dataset.step))));
    const nameInput = document.getElementById('certName');
    if (nameInput) nameInput.addEventListener('input', () => { studentName = nameInput.value; saveProgress(); drawCertificate(); });
    const dl = document.getElementById('downloadCert');
    if (dl) dl.addEventListener('click', downloadCertificate);
    const so = document.getElementById('startOver');
    so.addEventListener('click', () => {
        // Two clicks, so it is not cleared by accident.
        if (so.dataset.armed) { clearProgress(); goToStep(0); return; }
        so.dataset.armed = '1';
        so.textContent = 'Click again to clear everything';
    });
}

// The student's scene, rendered by the last topic's shader into a new
// canvas (copied right after drawing, while the WebGL image is fresh).
function renderThumbnail(W, H) {
    const out = document.createElement('canvas');
    out.width = W; out.height = H;
    if (!gl) return out;
    const saved = { variant: state.variant, shadowOffset: state.shadowOffset, shade: state.shade };
    Object.assign(state, { variant: 'closest', shadowOffset: true, shade: 'full' });
    const p = programFor(LAST_TOPIC);
    Object.assign(state, saved);
    if (p.error) return out;
    const ctx = computeContext();
    imageCanvas.width = W; imageCanvas.height = H;
    gl.viewport(0, 0, W, H);
    gl.useProgram(p.prog);
    setUniforms(p, ctx, W, H);
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    out.getContext('2d').drawImage(imageCanvas, 0, 0);
    return out;
}

const certCanvas = document.getElementById('certificate');
let certDate = new Date();

function drawCertificate() {
    const checks = allChecks();
    const unlocked = checks.every((c) => c.right);
    const W = certCanvas.width, H = certCanvas.height;   // fixed 1000 x 640: the downloaded size
    const g = certCanvas.getContext('2d');
    // Background and border.
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#13233a'); bg.addColorStop(1, '#2a1838');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#e7c35a'; g.lineWidth = 6; g.strokeRect(18, 18, W - 36, H - 36);
    g.strokeStyle = 'rgba(231, 195, 90, 0.4)'; g.lineWidth = 1.5; g.strokeRect(30, 30, W - 60, H - 60);

    // A small ray-tracing motif: an eye sending rays to a sphere.
    g.save();
    g.globalAlpha = 0.35;
    for (let k = -3; k <= 3; k++) {
        g.strokeStyle = '#ffd166'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(70, 90); g.lineTo(190, 90 + k * 14); g.stroke();
    }
    g.fillStyle = '#e65a40'; g.beginPath(); g.arc(205, 90, 26, 0, 2 * Math.PI); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(70, 90, 5, 0, 2 * Math.PI); g.fill();
    g.restore();

    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#e7c35a'; g.font = '600 22px system-ui, sans-serif';
    g.fillText('RAY TRACING, STEP BY STEP', 260, 82);
    g.fillStyle = '#fff'; g.font = 'bold 64px Georgia, serif';
    g.fillText(unlocked ? 'Completed!' : 'Not finished yet', 260, 150);

    g.font = '20px system-ui, sans-serif'; g.fillStyle = '#ccd';
    g.fillText('This is to show that', 70, 215);
    g.font = 'bold 40px Georgia, serif'; g.fillStyle = unlocked ? '#ffd98a' : '#888';
    g.fillText(studentName.trim() || (unlocked ? '(type your name)' : '—'), 70, 265);
    g.strokeStyle = 'rgba(255, 255, 255, 0.3)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(70, 280); g.lineTo(560, 280); g.stroke();

    g.font = '19px system-ui, sans-serif'; g.fillStyle = '#ccd';
    g.fillText('worked through these topics and wrote a ray tracer in a', 70, 320);
    g.fillText('WebGL 2 fragment shader:', 70, 346);
    const topics = TOPICS.filter((t) => t.id <= LAST_TOPIC);
    // Two columns, room for all 9 topics (5 rows).
    g.font = '15px system-ui, sans-serif'; g.fillStyle = '#fff';
    const perCol = Math.ceil(topics.length / 2);
    topics.forEach((t, k) => {
        const col = k < perCol ? 0 : 1;
        const row = col ? k - perCol : k;
        g.fillText('✓  ' + t.id + '. ' + t.name, 80 + col * 270, 384 + row * 26);
    });

    const firsts = checks.filter((c) => c.first).length;
    g.font = '18px system-ui, sans-serif'; g.fillStyle = '#ccd';
    g.fillText(unlocked
        ? `All ${checks.length} checks answered · ${firsts} right on the first try`
        : `${checks.filter((c) => c.right).length} of ${checks.length} checks answered so far`, 70, 548);
    g.fillText(certDate.toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' }), 70, 576);

    // The student's render.
    const thumb = renderThumbnail(320, 240);
    const tx = W - 70 - 320, ty = 200;
    g.fillStyle = '#000'; g.fillRect(tx - 4, ty - 4, 328, 248);
    g.drawImage(thumb, tx, ty);
    g.font = '15px system-ui, sans-serif'; g.fillStyle = '#ccd'; g.textAlign = 'center';
    g.fillText('My ray tracer’s image', tx + 160, ty + 270);

    if (!unlocked) {
        g.fillStyle = 'rgba(0, 0, 0, 0.45)'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#fff'; g.font = 'bold 28px system-ui, sans-serif'; g.textAlign = 'center';
        g.fillText('Answer every check to unlock', W / 2, H - 70);
    }
}

function downloadCertificate() {
    certDate = new Date();
    drawCertificate();
    const safe = (studentName.trim() || 'student').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
    certCanvas.toBlob((blob) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'ray-tracing-completed-' + safe + '.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }, 'image/png');
}


// ---------------------------------------------------------------------
// 11. NAVIGATION AND START
// ---------------------------------------------------------------------
function renderNav() {
    const nav = document.getElementById('topicNav');
    nav.innerHTML = '';
    const current = isComplete(STEPS[stepIndex]) ? 'done' : STEPS[stepIndex].topic;
    const groups = TOPICS.map((t) => ({ id: t.id, label: t.id + '. ' + t.name }));
    groups.push({ id: 'done', label: '✓ Completed' });
    for (const topic of groups) {
        const steps = STEPS.map((s, i) => ({ s, i }))
            .filter((x) => (topic.id === 'done' ? isComplete(x.s) : !isComplete(x.s) && x.s.topic === topic.id));
        const box = document.createElement('div');
        box.className = 'sec' + (topic.id === current ? ' current' : '') + (steps.length ? '' : ' coming');
        box.innerHTML = `<span class="name">${topic.label}</span>`;
        const dots = document.createElement('div');
        dots.className = 'dots';
        if (steps.length === 0) {
            dots.innerHTML = '<span class="soon">coming soon</span>';
        }
        for (const { i } of steps) {
            const b = document.createElement('button');
            b.className = 'dot' + (i === stepIndex ? ' current' : seenSteps.has(i) ? ' seen' : '');
            b.title = STEPS[i].title;
            b.addEventListener('click', (ev) => { ev.stopPropagation(); goToStep(i); });
            dots.appendChild(b);
        }
        box.appendChild(dots);
        if (steps.length) box.addEventListener('click', () => goToStep(steps[0].i));
        nav.appendChild(box);
    }
}

function goToStep(i) {
    stepIndex = Math.max(0, Math.min(STEPS.length - 1, i));
    const step = STEPS[stepIndex];
    if (step.preset) Object.assign(state, clone(step.preset));
    seenSteps.add(stepIndex);
    codeFile = step.code.file;

    const inTopic = STEPS.filter((s) => s.topic === step.topic && !isComplete(s));
    const k = inTopic.indexOf(step) + 1;
    document.getElementById('stepWhere').textContent = isComplete(step) ? 'The end'
        : `Topic ${step.topic}: ${TOPICS[step.topic - 1].name} · step ${k} of ${inTopic.length}`;
    document.getElementById('stepTitle').textContent = step.title;
    document.body.classList.toggle('complete', isComplete(step));
    if (isComplete(step)) renderComplete();
    else document.getElementById('stepText').innerHTML = step.text;
    for (const id of ['prev', 'prevTop']) document.getElementById(id).disabled = stepIndex === 0;
    for (const id of ['next', 'nextTop']) document.getElementById(id).disabled = stepIndex === STEPS.length - 1;
    document.getElementById('explain').scrollTop = 0;

    renderNav();
    renderCode();
    renderControls();
    renderChecks();
    redraw();
    saveProgress();
    history.replaceState(null, '', '?step=' + (stepIndex + 1));
}

for (const id of ['prev', 'prevTop']) document.getElementById(id).addEventListener('click', () => goToStep(stepIndex - 1));
for (const id of ['next', 'nextTop']) document.getElementById(id).addEventListener('click', () => goToStep(stepIndex + 1));
document.addEventListener('keydown', (ev) => {
    if (ev.target.closest('input, select, textarea')) return;
    if (ev.key === 'ArrowLeft') goToStep(stepIndex - 1);
    if (ev.key === 'ArrowRight') goToStep(stepIndex + 1);
});
document.getElementById('resetView').addEventListener('click', () => {
    state = clone(DEFAULT_STATE);
    const step = STEPS[stepIndex];
    if (step.preset) Object.assign(state, clone(step.preset));
    renderControls();
    redraw();
});
window.addEventListener('resize', redraw);

// Start at ?step=N, or the first step, with any saved progress.
loadProgress();
const startStep = parseInt(new URLSearchParams(window.location.search).get('step'), 10);
goToStep(isFinite(startStep) ? startStep - 1 : 0);
