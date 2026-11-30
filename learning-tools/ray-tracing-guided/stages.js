// =====================================================================
//  Ray tracing guide: the content (topics and steps)
// =====================================================================
//
// Everything a student reads is here. index.js is the engine that
// draws it. To change wording, a check, or which code a step
// highlights, edit this file.
//
// TOPICS: the nine topics, in order. Topics with no steps yet are shown
// greyed out ("coming soon").
//
// STEPS: one object per step, in order. Fields:
//   topic       which topic (1-9) the step belongs to; it also picks the
//               topic's shader from shaders.js ("built so far")
//   title       the step's heading
//   text        HTML paragraphs
//   eq          equation lines (HTML strings), always shown
//   live(ctx)   optional: more equation lines with this moment's numbers.
//               ctx is described below.
//   code        { file: 'frag' | 'vert', highlight: [ { piece, from, to } ] }
//               piece is a piece id in shaders.js; from / to are snippets
//               of the first and last highlighted line (both optional:
//               without them the whole piece is highlighted); span marks
//               one expression inside those lines
//   diagram     what the 2D side view draws (see "diagram flags" below)
//   image       { rowBand: true } outlines the selected row in the image;
//               { pickPixel: true } lets students click a pixel of the image
//               (the step should preset res: '16x12')
//   numberLine  { from, to }: show the number lines 0..to (pixel, fraction,
//               centered, on the plane), with rows from..to bright
//   controls    which controls to show: 't', 'unitD', 'eyeY', 'fov',
//               'res', 'radius', 'planeY', 'variant', 'sun', 'shininess',
//               'lightX', 'offset', 'depth'
//   preset      state values set every time the step is opened
//   presets     buttons that set state values: [{ label, set: {...} }]
//   checks      questions (see "checks" below)
//
// Diagram flags. kind 'ray' (topic 1): ticks (marks at t = 1, 2, ...),
// behind (the dashed line for t < 0), point (the point x(t)).
// kind 'camera': view ('scene'; 'wide', with room behind the eye; or
// 'near', zoomed in on the eye), plane (the projection plane and its rows),
// planeDist (the distance 1), fovArc (the angle θ), target (the
// look-at point), frame3dPlane (the 3D view shows the plane and the walk
// to s for the picked pixel), noRays (no rays), upArrow (the world's up at the eye,
// dashed), eyeToTarget (the vector e − target), frame3d (also draw the
// small 3D view of the frame), basis (true for u, v, w, or a list such as
// ['w', 'u']), select (the selected row's ray is highlighted),
// sphere, hits ('first': rays stop at their hit; 'count': rays are
// colored by hit or miss), roots (t1 and t2 on the selected ray),
// dragSphere.
// Topics 7-9 (also kind 'camera'): view 'lit' (room above for the
// light), normals (the normal at every hit), light ('sun' or 'point'),
// vectors (n and l at the selected hit; 'h' adds v and h), shadowRays,
// dragLight, reflect (the selected ray's bounces).
//
// Checks. No typed answers: every check is a click or a choice.
//   { type: 'choice', prompt, options: [ { text, correct, why } ] }
//   { type: 'pickRow', prompt, test(j, ctx), right, wrong }
//   { type: 'pickPixel', prompt, test(col, row, ctx), right, wrong }
//       the student clicks a pixel in the image
//       the student clicks a ray in the diagram; test says if row j is
//       a right answer
//
// ctx, the numbers of this moment (computed in index.js):
//   ctx.ray1   topic 1's ray: { p, d, dir, dLen, t, x }
//              (d as set, dir as used: d, or d / |d| when unit length)
//   ctx.cam    the camera: { eye, target, w, u, v, planeH, planeW, W, H, fovDeg }
//   ctx.rows   12 rows of the image, row 0 at the bottom; each is
//              { j, b, s, dir, hit } for the ray through the middle of
//              the row. hit = { A, B, C, disc, t1, t2, tHit } (tHit is
//              null for a miss)
//   ctx.sel    the selected row (one of ctx.rows)
//   ctx.pix    the picked pixel: { col, row, pixel, frac, a, b, s, dir }
//              (pixel = gl_FragCoord.xy, frac = pixel / uResolution)
//   ctx.sphere { c, r }
//   ctx.light  { sun: l of topic 7's directional light, pos: the point light }
//   Topics 7-9 add to each row: closest = { name, t, x, n, flipped,
//   color, mirror } (null for a miss); shade = { n, l, v, h, ndotl,
//   diffuse, ndoth, specular, lightDist, inShadow, blocker, color };
//   topic 9: path = { segs: [{ from, dir, hit, weight, shade }], color }.
// Vectors are arrays [x, y, z].


// ---------------------------------------------------------------------
// Notation helpers (also used by index.js).
// ---------------------------------------------------------------------
// A vector's name in bold, e.g. V('d').
const V = (name) => `<b class="v">${name}</b>`;
// A name from the code, e.g. C('planeW').
const C = (name) => `<code class="cv">${name}</code>`;
// A number with 2 decimals and a real minus sign.
function fmt(n, digits = 2) {
    if (!isFinite(n)) return n > 0 ? '∞' : '−∞';
    const s = (Math.abs(n) < 0.5 * Math.pow(10, -digits) ? 0 : n).toFixed(digits);
    return s.replace('-', '−');
}
// A vector as (x, y, z).
const fv = (a, digits = 2) => '(' + a.map((n) => fmt(n, digits)).join(', ') + ')';
// A color swatch for check options.
const swatch = (r, g, b) =>
    `<span class="swatch" style="background:rgb(${r * 255},${g * 255},${b * 255})"></span>`;


// ---------------------------------------------------------------------
// The topics.
// ---------------------------------------------------------------------
const TOPICS = [
    { id: 1, name: 'What is a ray' },
    { id: 2, name: 'Camera and projection plane' },
    { id: 3, name: 'Ray–sphere' },
    { id: 4, name: 'Ray–plane' },
    { id: 5, name: 'Ray–triangle' },
    { id: 6, name: 'Closest hit' },
    { id: 7, name: 'Shading' },
    { id: 8, name: 'Shadow rays' },
    { id: 9, name: 'Reflection' },
];


// ---------------------------------------------------------------------
// The steps.
// ---------------------------------------------------------------------
const STEPS = [

    // ================= Topic 1: what is a ray =================
    {
        topic: 1,
        title: 'A ray: a starting point and a direction',
        text: `
<p>A ray tracer makes an image by asking, for every pixel: <em>what does
the eye see in this direction?</em> To ask that, we need a <b>ray</b>.</p>
<p>A ray has an <b>origin</b> ${V('p')}, the point it starts from, and a
<b>direction</b> ${V('d')}, the way it goes. Every point on the ray is the
origin plus some amount <i>t</i> of the direction.</p>
<p>The diagram is a side view: you look at the plane <i>x</i> = 0, with
<i>y</i> up and −<i>z</i> to the right. Drag ${V('p')} or the tip of
${V('d')}.</p>`,
        eq: [
            `${V('x')}(<i>t</i>) = ${V('p')} + <i>t</i> ${V('d')}`,
            `<span class="eqnote">${V('p')}: the origin (a point) · ${V('d')}: the direction (a vector) · <i>t</i>: a number</span>`,
        ],
        live: (ctx) => [
            `${V('p')} = ${fv(ctx.ray1.p)}, &nbsp; ${V('d')} = ${fv(ctx.ray1.dir)}`,
        ],
        code: { file: 'frag', highlight: [{ piece: 'ray', from: 'struct Ray', to: '};' }] },
        diagram: { kind: 'ray' },
        controls: [],
        checks: [{
            type: 'choice',
            prompt: 'In <i>x</i>(<i>t</i>) = <b>p</b> + <i>t</i> <b>d</b>, which part is a single number, not a vector?',
            options: [
                { text: '<b>p</b>', correct: false, why: '<b>p</b> is a point, with three coordinates.' },
                { text: '<b>d</b>', correct: false, why: '<b>d</b> is a vector, with three components.' },
                { text: '<i>t</i>', correct: true, why: 'Yes. <i>t</i> scales <b>d</b>: it says how far along the ray to go.' },
            ],
        }],
    },
    {
        topic: 1,
        title: 'Moving along the ray with t',
        text: `
<p>Choose a value of <i>t</i>, and the equation gives one point on the
ray. Move the <i>t</i> slider.</p>
<p>At <i>t</i> = 0 the point is the origin ${V('p')}. At <i>t</i> = 1 it is
${V('p')} + ${V('d')}, the tip of the arrow. Larger <i>t</i> goes further
along the ray.</p>
<p>In the shader, <code>rayAt</code> computes this point. Later, when a
ray hits something at some <i>t</i>, <code>rayAt</code> gives the hit
point.</p>`,
        eq: [`${V('x')}(<i>t</i>) = ${V('p')} + <i>t</i> ${V('d')}`],
        live: (ctx) => [
            `${V('x')}(${fmt(ctx.ray1.t, 1)}) = ${fv(ctx.ray1.p)} + ${fmt(ctx.ray1.t, 1)} · ${fv(ctx.ray1.dir)}`,
            `&emsp;&emsp;&emsp; = ${fv(ctx.ray1.x)}`,
        ],
        code: { file: 'frag', highlight: [{ piece: 'ray', from: 'vec3 rayAt', to: '}' }] },
        diagram: { kind: 'ray', point: true },
        controls: ['t'],
        checks: [{
            type: 'choice',
            prompt: 'Where is <b>x</b>(1)?',
            options: [
                { text: 'At the origin <b>p</b>', correct: false, why: 'That is <b>x</b>(0) = <b>p</b> + 0 <b>d</b>.' },
                { text: 'At the tip of the arrow <b>d</b> drawn from <b>p</b>', correct: true, why: 'Yes: <b>x</b>(1) = <b>p</b> + <b>d</b>.' },
                { text: 'Twice as far as the tip of the arrow', correct: false, why: 'That is <b>x</b>(2) = <b>p</b> + 2<b>d</b>.' },
            ],
        }],
    },
    {
        topic: 1,
        title: 'Negative t is behind the origin',
        text: `
<p>A ray goes one way only. Negative values of <i>t</i> give points on
the line <em>behind</em> ${V('p')} (dashed in the diagram). They are on
the line, but not on the ray.</p>
<p>When ${V('p')} is the eye, something at a negative <i>t</i> is behind
the camera, so the ray tracer must ignore it. That is why the
intersection code later accepts only hits with <i>t</i> greater than a
lower limit <i>t</i><sub>min</sub> (0, or a little more than 0).</p>
<p>Move <i>t</i> below 0.</p>`,
        eq: [
            `<i>t</i> > 0: in front of ${V('p')} (on the ray)`,
            `<i>t</i> = 0: ${V('p')} itself`,
            `<i>t</i> &lt; 0: behind ${V('p')} (not on the ray)`,
        ],
        live: (ctx) => [`<i>t</i> = ${fmt(ctx.ray1.t, 1)}: ${ctx.ray1.t > 0 ? 'in front of' : ctx.ray1.t < 0 ? 'behind' : 'at'} ${V('p')}`],
        code: { file: 'frag', highlight: [{ piece: 'ray', from: 'vec3 rayAt', to: '}' }] },
        diagram: { kind: 'ray', point: true, behind: true },
        controls: ['t'],
        checks: [{
            type: 'choice',
            prompt: 'The eye is at <b>p</b> and looks along <b>d</b>. The math finds an object at <i>t</i> = −2. What should the ray tracer do?',
            options: [
                { text: 'Draw it: it is 2 units away', correct: false, why: 'It is on the line, but behind the eye. The eye cannot see it.' },
                { text: 'Ignore it: it is behind the eye', correct: true, why: 'Yes. Only <i>t</i> > 0 is in front of the eye.' },
                { text: 'Draw it upside down', correct: false, why: 'Nothing behind the eye appears in the image.' },
            ],
        }],
    },
    {
        topic: 1,
        title: 'A unit-length direction makes t a distance',
        text: `
<p>The distance from ${V('p')} to ${V('x')}(<i>t</i>) is
|<i>t</i> ${V('d')}| = <i>t</i> |${V('d')}| (for <i>t</i> ≥ 0). The marks on the ray are at
<i>t</i> = 1, 2, 3, …, so they are |${V('d')}| apart.</p>
<p>If ${V('d')} has length 1 (a <b>unit vector</b>), the distance is just
<i>t</i>. A ray tracer usually <b>normalizes</b> the direction,
${V('d')} / |${V('d')}|, so that <i>t</i> is a distance. Our shader does
this when it makes each ray (topic 2).</p>
<p>Turn “Unit-length <b>d</b>” on and off and watch the marks.</p>`,
        eq: [
            `distance from ${V('p')} to ${V('x')}(<i>t</i>) = <i>t</i> |${V('d')}| &emsp;(<i>t</i> ≥ 0)`,
            `normalized: ${V('d')} / |${V('d')}|, length 1`,
        ],
        live: (ctx) => [
            `|${V('d')}| = ${fmt(ctx.ray1.dLen)} &emsp; distance to ${V('x')}(${fmt(ctx.ray1.t, 1)}) = ${fmt(ctx.ray1.t, 1)} · ${fmt(ctx.ray1.dLen)} = ${fmt(Math.abs(ctx.ray1.t) * ctx.ray1.dLen)}`,
        ],
        code: { file: 'frag', highlight: [{ piece: 'ray', from: 'vec3 dir;', to: 'vec3 dir;' }] },
        diagram: { kind: 'ray', point: true, ticks: true },
        controls: ['t', 'unitD'],
        preset: { unitD: false, d: [0, 1.2, -1.6] },
        checks: [{
            type: 'choice',
            prompt: '|<b>d</b>| = 2. How far from <b>p</b> is <b>x</b>(3)?',
            options: [
                { text: '1.5', correct: false, why: 'Each step of 1 in <i>t</i> moves |<b>d</b>| = 2, so the distance grows faster than <i>t</i>.' },
                { text: '3', correct: false, why: 'That would be right only if |<b>d</b>| = 1.' },
                { text: '6', correct: true, why: 'Yes: <i>t</i> |<b>d</b>| = 3 · 2 = 6.' },
            ],
        }],
    },

    // ================= Topic 2: camera and projection plane =================
    {
        topic: 2,
        title: 'One ray per pixel, in the fragment shader',
        text: `
<p>Rasterization goes object by object: for each triangle, find the
pixels it covers. A ray tracer goes pixel by pixel: for each pixel, send
a ray from the eye through that pixel and find what it hits.</p>
<p><b>In WebGL 2, our ray tracer is the fragment shader.</b> We draw one
triangle that covers the whole canvas, so the rasterizer makes one
fragment for every pixel, and each run of the fragment shader traces
one ray and outputs that pixel's color.</p>
<p>Why the fragment shader? WebGL 2 has no ray tracing API and no
compute shaders, so the fragment shader is the only programmable stage
that runs once per pixel and writes a color. It is also a good fit:
each pixel's ray is independent of every other pixel's, so the GPU can
trace thousands of them at the same time, the way it shades thousands
of fragments at once. (A ray tracer in plain JavaScript would trace the
rays one after another on the CPU, and be much slower.)</p>
<p>The vertex shader needs no buffers: <code>gl_VertexID</code> picks the
triangle's three corners. The JavaScript calls
<code>gl.drawArrays(gl.TRIANGLES, 0, 3)</code>.</p>
<p>The image here is 16 × 12 pixels, so you can see each pixel. The
diagram shows the rays through the middle of its 12 rows.</p>`,
        eq: [
            `for each pixel: &nbsp; ray from the eye through the pixel → what does it hit?`,
            `<span class="eqnote">“for each pixel” = one run of the fragment shader per pixel, on the GPU, in parallel</span>`,
        ],
        code: { file: 'vert', highlight: [{ piece: 'vert' }] },
        diagram: { kind: 'camera', view: 'scene', plane: true, target: true },
        controls: ['res'],
        preset: { res: '16x12' },
        checks: [{
            type: 'choice',
            prompt: 'The canvas is 640 × 480 pixels. How many times does the fragment shader run to draw one image?',
            options: [
                { text: '3', correct: false, why: 'The <em>vertex</em> shader runs 3 times, once per corner.' },
                { text: '640', correct: false, why: 'That is one row of pixels.' },
                { text: '307,200', correct: true, why: 'Yes: 640 × 480, once per pixel, so one ray per pixel.' },
            ],
        }, {
            type: 'choice',
            prompt: 'Why does this ray tracer run in the fragment shader?',
            options: [
                { text: 'It runs once per pixel and outputs a color, and the pixels’ rays are independent, so the GPU traces many at once', correct: true, why: 'Yes. And WebGL 2 has no ray tracing API or compute shaders, so the fragment shader is the stage that fits.' },
                { text: 'The vertex shader cannot do math with vectors', correct: false, why: 'It can: the vertex shader has the same vector math. But it runs once per vertex (3 here), not once per pixel.' },
                { text: 'Fragments are already sorted from front to back', correct: false, why: 'No sorting is involved: each fragment traces its own ray and finds the first hit itself.' },
            ],
        }],
    },
    {
        topic: 2,
        title: 'What the camera needs to know',
        text: `
<p>To make a ray for each pixel, we first need to say where the camera
is and how it is turned. We give it three things:</p>
<p>the <b>eye</b> ${V('e')}, where the camera is;<br>
a <b>look-at</b> point (the target), what it points at;<br>
an <b>up</b> direction, which way is up in the picture. Here up = (0, 1, 0),
the world's up.</p>
<p>Why up? The eye and the look-at point fix where the camera points, but
the camera could still spin (roll) around that direction, like tilting
your head. The up direction fixes the roll.</p>
<p>The 3D view below the side view shows the camera from behind: the
camera looks into the picture. Change the eye height.</p>`,
        eq: [
            `eye ${V('e')}, &nbsp; look-at point (target), &nbsp; up`,
        ],
        live: (ctx) => [
            `${V('e')} = ${fv(ctx.cam.eye)}, &nbsp; target = ${fv(ctx.cam.target)}, &nbsp; up = (0.00, 1.00, 0.00)`,
        ],
        code: { file: 'frag', highlight: [
            { piece: 'uCamera', from: 'uEye;', to: 'uTarget;' },
            { piece: 'cameraRay', from: 'const vec3 UP', to: 'const vec3 UP' },
        ] },
        diagram: { kind: 'camera', view: 'scene', noRays: true, target: true, upArrow: true, frame3d: true },
        controls: ['eyeY'],
        checks: [{
            type: 'choice',
            prompt: 'Keep the eye and the look-at point, but tip <b>up</b> a little to the right. What happens to the image?',
            options: [
                { text: 'It rotates (rolls) around its center', correct: true, why: 'Yes. The camera still points at the same place, but it is turned around that direction.' },
                { text: 'It zooms in', correct: false, why: 'Zooming is the field of view (a later step). Up only sets the roll.' },
                { text: 'The camera points somewhere else', correct: false, why: 'Where it points is set by the eye and the look-at point, which did not change.' },
            ],
        }],
    },
    {
        topic: 2,
        title: 'w: pointing backward',
        text: `
<p>From the three inputs we build the camera's <b>frame</b>: three unit
vectors at right angles, ${V('u')} (right), ${V('v')} (up) and ${V('w')}.
The first is ${V('w')}.</p>
<p>${V('e')} − target is the vector from the look-at point to the eye.
Dividing by its length makes it unit length. So ${V('w')} points
<em>backward</em>, from what the camera looks at toward the camera, and
the camera looks along −${V('w')}.</p>
<p>Why backward? It is the same convention as WebGL's camera, which
looks along −<i>z</i>: with ${V('u')} to the right and ${V('v')} up, a
right-handed frame has its third axis pointing back at the viewer.</p>`,
        eq: [
            `${V('w')} = (${V('e')} − target) / |${V('e')} − target|`,
        ],
        live: (ctx) => {
            const diff = ctx.cam.eye.map((c, i) => c - ctx.cam.target[i]);
            const L = Math.hypot(...diff);
            return [
                `${V('e')} − target = ${fv(diff)}`,
                `|${V('e')} − target| = ${fmt(L)}`,
                `${V('w')} = ${fv(diff)} / ${fmt(L)} = ${fv(ctx.cam.w)}`,
            ];
        },
        code: { file: 'frag', highlight: [{ piece: 'cameraRay', from: 'vec3 w =', to: 'vec3 w =' }] },
        diagram: { kind: 'camera', view: 'scene', noRays: true, target: true, eyeToTarget: true, basis: ['w'], frame3d: true },
        controls: ['eyeY'],
        checks: [{
            type: 'choice',
            prompt: 'The eye is at (0, 0, 0) and the look-at point is (0, 0, −4). What is <b>w</b>?',
            options: [
                { text: '(0, 0, 1)', correct: true, why: 'Yes: <b>e</b> − target = (0, 0, 4), with length 4, so <b>w</b> = (0, 0, 1). The camera looks along −<b>w</b> = (0, 0, −1).' },
                { text: '(0, 0, −1)', correct: false, why: 'That is the direction the camera looks, −<b>w</b>. <b>w</b> points backward.' },
                { text: '(0, 0, 4)', correct: false, why: 'That is <b>e</b> − target before dividing by its length. <b>w</b> must be unit length.' },
            ],
        }],
    },
    {
        topic: 2,
        title: 'u: to the right, from a cross product',
        text: `
<p>The cross product of two vectors is perpendicular to both. So
up × ${V('w')} is perpendicular to up (it is level) and to ${V('w')} (it is
sideways to the viewing direction): it points to the camera's right.</p>
<p><b>Order matters.</b> With your right hand, point your fingers along
up and curl them toward ${V('w')}: your thumb points along up × ${V('w')},
to the right. ${V('w')} × up points the opposite way, to the left.</p>
<p><b>Why normalize?</b> |up × ${V('w')}| = |up| |${V('w')}| sin φ, where φ is
the angle between them. Up and ${V('w')} are at right angles only when
the camera looks level, so the length is usually less than 1. Raise
the eye and watch |up × ${V('w')}|.</p>
<p>In the side view ${V('u')} points out of the screen (⊙); in the 3D
view you can see it.</p>`,
        eq: [
            `${V('u')} = (up × ${V('w')}) / |up × ${V('w')}|`,
            `|up × ${V('w')}| = sin φ &emsp; (φ: the angle between up and ${V('w')})`,
        ],
        live: (ctx) => {
            const c = [ctx.cam.w[2], 0, -ctx.cam.w[0]];   // (0,1,0) × w
            const L = Math.hypot(...c);
            const phi = Math.acos(Math.max(-1, Math.min(1, ctx.cam.w[1]))) * 180 / Math.PI;
            return [
                `up × ${V('w')} = ${fv(c)}`,
                `φ = ${fmt(phi, 1)}°, &nbsp; |up × ${V('w')}| = sin φ = ${fmt(L, 3)}`,
                `${V('u')} = ${fv(ctx.cam.u)}`,
            ];
        },
        code: { file: 'frag', highlight: [{ piece: 'cameraRay', from: 'vec3 u =', to: 'vec3 u =' }] },
        diagram: { kind: 'camera', view: 'scene', noRays: true, target: true, upArrow: true, basis: ['w', 'u'], frame3d: true },
        controls: ['eyeY'],
        checks: [
            {
                type: 'choice',
                prompt: 'What is <b>w</b> × up (the other order)?',
                options: [
                    { text: '<b>u</b>', correct: false, why: 'Swapping the order of a cross product flips its direction.' },
                    { text: '−<b>u</b> (pointing left), before normalizing', correct: true, why: 'Yes: <b>a</b> × <b>b</b> = −(<b>b</b> × <b>a</b>). The image would come out mirrored.' },
                    { text: 'The zero vector', correct: false, why: 'Only parallel vectors give zero. Up and <b>w</b> are not parallel here.' },
                ],
            },
            {
                type: 'choice',
                prompt: 'You aim the camera straight up: the look-at point is directly above the eye. What goes wrong?',
                options: [
                    { text: 'up × <b>w</b> = 0, so <b>u</b> cannot be normalized', correct: true, why: 'Yes: up and <b>w</b> are parallel (φ = 180°), sin φ = 0, and normalizing divides by 0. You would need a different up direction.' },
                    { text: '<b>u</b> points left instead of right', correct: false, why: 'Look at the length: sin φ when up and <b>w</b> are parallel.' },
                    { text: 'Nothing: the frame still works', correct: false, why: 'The cross product of parallel vectors is the zero vector, which has no direction.' },
                ],
            },
        ],
    },
    {
        topic: 2,
        title: 'v: up in the image',
        text: `
<p>The last vector is ${V('v')} = ${V('w')} × ${V('u')}, perpendicular to
both: it points up in the image.</p>
<p><b>Why not just use up?</b> When the camera looks level, ${V('v')} and up
are the same. But when the camera tilts (raise the eye), up is no longer
at right angles to ${V('w')}. ${V('v')} is “up” tilted along with the
camera. Compare the dashed up arrow with ${V('v')}.</p>
<p>Now ${V('u')}, ${V('v')}, ${V('w')} are three unit vectors at right
angles. The next steps use them to place the projection plane and each
pixel on it.</p>`,
        eq: [
            `${V('v')} = ${V('w')} × ${V('u')}`,
        ],
        live: (ctx) => {
            const ang = Math.acos(Math.max(-1, Math.min(1, ctx.cam.v[1]))) * 180 / Math.PI;
            return [
                `${V('v')} = ${fv(ctx.cam.v)}, &nbsp; |${V('v')}| = ${fmt(Math.hypot(...ctx.cam.v))}`,
                `angle between up and ${V('v')}: ${fmt(ang, 1)}°`,
            ];
        },
        code: { file: 'frag', highlight: [{ piece: 'cameraRay', from: 'vec3 v =', to: 'vec3 v =' }] },
        diagram: { kind: 'camera', view: 'scene', noRays: true, target: true, upArrow: true, basis: ['w', 'u', 'v'], frame3d: true },
        controls: ['eyeY'],
        checks: [
            {
                type: 'choice',
                prompt: 'The code normalizes <b>w</b> and <b>u</b>, but not <b>v</b> = <b>w</b> × <b>u</b>. Why is that fine?',
                options: [
                    { text: 'It is a mistake; <b>v</b> should be normalized too', correct: false, why: 'Check the length of a cross product: |<b>a</b> × <b>b</b>| = |<b>a</b>| |<b>b</b>| sin φ.' },
                    { text: '<b>w</b> and <b>u</b> are unit length and at right angles, so their cross product has length 1', correct: true, why: 'Yes: |<b>w</b> × <b>u</b>| = 1 · 1 · sin 90° = 1.' },
                    { text: 'The length of <b>v</b> does not matter', correct: false, why: 'It does: <b>v</b> is scaled by <i>b</i> to find the pixel’s point, so its length sets the image height.' },
                ],
            },
            {
                type: 'choice',
                prompt: 'The eye is raised, and the camera tilts down to see the look-at point. Is <b>v</b> the same as up?',
                options: [
                    { text: 'Yes, always', correct: false, why: 'Compare the dashed up arrow and <b>v</b> with the eye raised.' },
                    { text: 'No: <b>v</b> tilts forward with the camera, so it stays at right angles to <b>w</b>', correct: true, why: 'Yes. Up is only a hint for which way is up; <b>v</b> is the camera’s real up.' },
                ],
            },
        ],
    },
    {
        topic: 2,
        title: 'The projection plane',
        text: `
<p>The image is a rectangle in front of the eye, on the <b>projection
plane</b> (also called the image plane). We put it at distance 1 along
−${V('w')}.</p>
<p>Its height, ${C('planeH')} in the code, comes from the vertical
<b>field of view</b> θ (${C('uFovY')}): half the height, over the distance
1, is tan(θ/2).</p>
<p>Its width, ${C('planeW')}, is the height times the image's aspect
ratio, ${C('uResolution.x / uResolution.y')} (width over height, in
pixels), so the plane has the same shape as the image.</p>
<p>The diagram is zoomed in on the eye. Change the field of view.</p>`,
        eq: [
            `${C('planeH')} = 2 tan(θ / 2)`,
            `${C('planeW')} = ${C('planeH')} · ${C('uResolution.x')} / ${C('uResolution.y')}`,
        ],
        live: (ctx) => [
            `θ = ${fmt(ctx.cam.fovDeg, 0)}°: &nbsp; ${C('planeH')} = 2 tan(${fmt(ctx.cam.fovDeg / 2, 1)}°) = ${fmt(ctx.cam.planeH)}`,
            `${C('planeW')} = ${fmt(ctx.cam.planeH)} · ${ctx.cam.W} / ${ctx.cam.H} = ${fmt(ctx.cam.planeW)}`,
        ],
        code: { file: 'frag', highlight: [{ piece: 'cameraRay', from: 'float planeH', to: 'float planeW' }] },
        diagram: { kind: 'camera', view: 'near', plane: true, planeDist: true, fovArc: true },
        controls: ['fov', 'res'],
        checks: [{
            type: 'choice',
            prompt: 'You make the field of view smaller. What happens to the image?',
            options: [
                { text: 'It shows a smaller part of the scene, so things look bigger (zoom in)', correct: true, why: 'Yes. The plane gets shorter, the rays get closer together, and the same pixels cover less of the scene.' },
                { text: 'Things look smaller', correct: false, why: 'Watch the rays in the side view: they get closer together.' },
                { text: 'Nothing: the plane stays at distance 1', correct: false, why: 'The distance stays 1, but the plane’s height changes.' },
            ],
        }],
    },
    {
        topic: 2,
        title: 'Follow one pixel: where is it in the image?',
        text: `
<p>The next three steps follow one pixel through <code>cameraRay</code>,
line by line, until we have its point on the projection plane.
<b>Click a pixel in the image</b> to choose it. The image is 16 × 12
pixels here, so you can see each one.</p>
<p>${C('main()')} calls ${C('cameraRay(gl_FragCoord.xy)')}, so inside
<code>cameraRay</code>, ${C('pixel')} is ${C('gl_FragCoord.xy')}: the
<em>center</em> of the pixel, in pixels. Column 11 has its center at
<i>x</i> = 11.5, because the column covers 11 to 12. Rows count up from
the bottom.</p>
<p>The first thing the code does with ${C('pixel.x')} is divide it by
${C('uResolution.x')}, the image's width in pixels. That gives how far
across the image the pixel is, as a fraction: 0 at the left edge, 1 at the
right edge. The same for ${C('pixel.y')} and the height.</p>
<p>The number lines show this: the pixel's dot stays put while the scale
under it changes. Switch between <i>x</i> and <i>y</i>.</p>`,
        eq: [
            `${C('pixel')} = ${C('gl_FragCoord.xy')}`,
            `&emsp;= (column + 0.5, row + 0.5)`,
            `${C('pixel.x / uResolution.x')}: from 0 (left) to 1 (right)`,
        ],
        live: (ctx) => [
            `column ${ctx.pix.col}, row ${ctx.pix.row}: &nbsp; ${C('pixel')} = ${fv(ctx.pix.pixel, 1)}`,
            `${C('pixel.x / uResolution.x')} = ${fmt(ctx.pix.pixel[0], 1)} / ${ctx.cam.W} = ${fmt(ctx.pix.frac[0], 3)}`,
            `${C('pixel.y / uResolution.y')} = ${fmt(ctx.pix.pixel[1], 1)} / ${ctx.cam.H} = ${fmt(ctx.pix.frac[1], 3)}`,
        ],
        code: { file: 'frag', highlight: [
            { piece: 'main2', from: 'cameraRay(gl_FragCoord.xy)', to: 'cameraRay(gl_FragCoord.xy)', span: 'gl_FragCoord.xy' },
            { piece: 'cameraRay', from: 'Ray cameraRay(vec2 pixel)', to: 'Ray cameraRay(vec2 pixel)', span: 'vec2 pixel' },
            { piece: 'cameraRay', from: 'float a =', to: 'float a =', span: 'pixel.x / uResolution.x' },
            { piece: 'cameraRay', from: 'float b =', to: 'float b =', span: 'pixel.y / uResolution.y' },
        ] },
        diagram: { kind: 'camera', view: 'near', plane: true, select: true },
        image: { pickPixel: true },
        numberLine: { to: 1, from: 0 },
        controls: [],
        preset: { res: '16x12' },
        checks: [
            {
                type: 'choice',
                prompt: 'What is <code>gl_FragCoord.xy</code> for the pixel in column 0, row 0 (bottom left)?',
                options: [
                    { text: '(0, 0)', correct: false, why: 'That is the pixel’s bottom-left corner. <code>gl_FragCoord</code> gives its center.' },
                    { text: '(0.5, 0.5)', correct: true, why: 'Yes: the center of the square from 0 to 1 in each direction.' },
                    { text: '(1, 1)', correct: false, why: 'That is the pixel’s top-right corner.' },
                ],
            },
            {
                type: 'pickPixel',
                prompt: 'Click a pixel whose <code>pixel.x / uResolution.x</code> is more than 0.9.',
                test: (col) => (col + 0.5) / 16 > 0.9,
                right: 'Yes: it is in the last tenth of the image, at the right edge.',
                wrong: 'Not that one. Check its value in the equations: more than 0.9 means near the right edge.',
            },
        ],
    },
    {
        topic: 2,
        title: 'Follow one pixel: a and b on the plane',
        text: `
<p>The rest of the same two lines turns that fraction into a distance on
the projection plane.</p>
<p><b>${C('- 0.5')}</b> moves 0 to the center of the image: now the left
edge is −0.5, the center 0, and the right edge +0.5. Pixels left of the
center get negative numbers.</p>
<p><b>${C('* planeW')}</b> scales from “fraction of the image” to “distance
on the plane”: the image is ${C('planeW')} wide on the plane, so the
edges are at ±${C('planeW')}/2.</p>
<p>The results are ${C('a')}, how far <em>right</em> of the plane's center
the pixel is, and ${C('b')}, how far <em>up</em> (the same with
${C('pixel.y')}, ${C('uResolution.y')} and ${C('planeH')}). Click other
pixels and watch the signs.</p>`,
        eq: [
            `${C('a')} = (${C('pixel.x / uResolution.x')} − 0.5) · ${C('planeW')}`,
            `${C('b')} = (${C('pixel.y / uResolution.y')} − 0.5) · ${C('planeH')}`,
        ],
        live: (ctx) => [
            `column ${ctx.pix.col}, row ${ctx.pix.row}:`,
            `${C('a')} = (${fmt(ctx.pix.frac[0], 3)} − 0.5) · ${fmt(ctx.cam.planeW)} = ${fmt(ctx.pix.frac[0] - 0.5, 3)} · ${fmt(ctx.cam.planeW)} = ${fmt(ctx.pix.a, 3)}`,
            `${C('b')} = (${fmt(ctx.pix.frac[1], 3)} − 0.5) · ${fmt(ctx.cam.planeH)} = ${fmt(ctx.pix.frac[1] - 0.5, 3)} · ${fmt(ctx.cam.planeH)} = ${fmt(ctx.pix.b, 3)}`,
        ],
        code: { file: 'frag', highlight: [
            { piece: 'cameraRay', from: 'float a =', to: 'float a =', span: '- 0.5) * planeW' },
            { piece: 'cameraRay', from: 'float b =', to: 'float b =', span: '- 0.5) * planeH' },
        ] },
        diagram: { kind: 'camera', view: 'near', plane: true, select: true },
        image: { pickPixel: true },
        numberLine: { to: 3, from: 2 },
        controls: [],
        preset: { res: '16x12' },
        checks: [
            {
                type: 'pickPixel',
                prompt: 'Click a pixel with <code>a</code> &gt; 0 and <code>b</code> &lt; 0.',
                test: (col, row) => col >= 8 && row <= 5,
                right: 'Yes: right of the center (a &gt; 0) and below it (b &lt; 0), the bottom-right quarter.',
                wrong: 'Not that one. a &gt; 0 is right of the center; b &lt; 0 is below it.',
            },
            {
                type: 'choice',
                prompt: 'What are <code>a</code> and <code>b</code> for a point at the exact center of the image?',
                options: [
                    { text: 'a = 0, b = 0', correct: true, why: 'Yes: the fraction is 0.5 in both directions, and 0.5 − 0.5 = 0.' },
                    { text: 'a = 0.5, b = 0.5', correct: false, why: 'That is the fraction before 0.5 is subtracted.' },
                    { text: 'a = planeW / 2, b = planeH / 2', correct: false, why: 'That is the top-right corner of the plane.' },
                ],
            },
        ],
    },
    {
        topic: 2,
        title: 'Follow one pixel: the point s',
        text: `
<p>Now ${C('a')} and ${C('b')} say where the pixel is on the plane, but only
as two numbers. To get a 3D point we walk there using the camera's
frame:</p>
<p>start at the eye, ${C('uEye')};<br>
go ${C('- w')}: distance 1 forward, to the center of the plane;<br>
go ${C('a * u')}: ${C('a')} to the right;<br>
go ${C('b * v')}: ${C('b')} up.</p>
<p>Where you end up is ${C('s')}, the pixel's point on the plane. The 3D
view draws the walk; the side view shows the same from the side (there,
${C('u')} points out of the screen, so the ${C('a * u')} part is hidden).
Click other pixels.</p>`,
        eq: [
            `${C('s')} = ${C('uEye')} + ${C('a')} ${C('u')} + ${C('b')} ${C('v')} − ${C('w')}`,
        ],
        live: (ctx) => [
            `${C('uEye')} = ${fv(ctx.cam.eye)}`,
            `− ${C('w')} = ${fv(ctx.cam.w.map((c) => -c))}`,
            `${C('a')} ${C('u')} = ${fmt(ctx.pix.a, 3)} · ${fv(ctx.cam.u)}`,
            `${C('b')} ${C('v')} = ${fmt(ctx.pix.b, 3)} · ${fv(ctx.cam.v)}`,
            `${C('s')} = ${fv(ctx.pix.s)}`,
        ],
        code: { file: 'frag', highlight: [{ piece: 'cameraRay', from: 'vec3 s =', to: 'vec3 s =' }] },
        diagram: { kind: 'camera', view: 'near', plane: true, select: true, frame3d: true, frame3dPlane: true },
        image: { pickPixel: true },
        controls: ['eyeY'],
        preset: { res: '16x12' },
        checks: [
            {
                type: 'choice',
                prompt: 'Why does <code>s</code> use <code>- w</code>, not <code>+ w</code>?',
                options: [
                    { text: 'The camera looks along −w, so the plane is in the −w direction from the eye', correct: true, why: 'Yes: w points backward. +w would put the plane behind the eye.' },
                    { text: 'To flip the image upside down', correct: false, why: 'Up and down come from b and v. w only says how far forward the plane is.' },
                    { text: 'It does not matter', correct: false, why: 'With +w the plane, and every ray, would point behind the camera.' },
                ],
            },
            {
                type: 'choice',
                prompt: 'For a point at the exact center of the image (a = 0, b = 0), what is <code>s</code>?',
                options: [
                    { text: 'uEye − w, the center of the plane', correct: true, why: 'Yes: the a u and b v terms are zero, so the walk stops at the plane’s center.' },
                    { text: 'uEye', correct: false, why: 'The −w term still moves 1 forward, onto the plane.' },
                    { text: 'The look-at point', correct: false, why: 'The plane is at distance 1, not at the look-at point.' },
                ],
            },
        ],
    },
    {
        topic: 2,
        title: 'The ray through the pixel',
        text: `
<p>The ray starts at the eye and goes through ${V('s')}:
${V('p')} = ${V('e')} and ${V('d')} = normalize(${V('s')} − ${V('e')}).
Normalizing makes <i>t</i> a distance (topic 1).</p>
<p>To show that every pixel gets its own ray, this topic's shader colors
each pixel by its ray's direction. 0.5 ${V('d')} + 0.5 maps each
component from [−1, 1] to [0, 1]: red is <i>x</i>, green is <i>y</i>, blue
is <i>z</i>.</p>
<p>Try the image sizes, the field of view and the eye height.</p>`,
        eq: [
            `${V('p')} = ${V('e')}, &nbsp; ${V('d')} = (${V('s')} − ${V('e')}) / |${V('s')} − ${V('e')}|`,
            `color = 0.5 ${V('d')} + 0.5`,
        ],
        live: (ctx) => [
            `row ${ctx.sel.j}: ${V('d')} = ${fv(ctx.sel.dir)}`,
            `color = ${fv(ctx.sel.dir.map((c) => 0.5 * c + 0.5))}`,
        ],
        code: { file: 'frag', highlight: [
            { piece: 'cameraRay', from: 'return Ray', to: 'return Ray' },
            { piece: 'main2' },
        ] },
        diagram: { kind: 'camera', view: 'scene', plane: true, select: true, target: true },
        image: { rowBand: true },
        controls: ['res', 'fov', 'eyeY'],
        checks: [
            {
                type: 'choice',
                prompt: 'The top of the image is greener than the bottom. Why?',
                options: [
                    { text: 'Rays at the top point more upward: their <i>d<sub>y</sub></i> is larger', correct: true, why: 'Yes: green = 0.5 <i>d<sub>y</sub></i> + 0.5.' },
                    { text: 'The top pixels are closer to the eye', correct: false, why: 'The color here depends only on the direction, not on any distance.' },
                    { text: 'The fragment shader runs on the top pixels first', correct: false, why: 'The order does not change a pixel’s color.' },
                ],
            },
            {
                type: 'choice',
                prompt: 'A ray straight ahead has <b>d</b> = (0, 0, −1). What color does its pixel get?',
                options: [
                    { text: `${swatch(0.5, 0.5, 0)} (0.5, 0.5, 0)`, correct: true, why: 'Yes: 0.5 · 0 + 0.5 = 0.5 for red and green, 0.5 · (−1) + 0.5 = 0 for blue.' },
                    { text: `${swatch(0, 0, 1)} (0, 0, 1)`, correct: false, why: 'Map each component: 0.5 · (−1) + 0.5 = 0 for blue.' },
                    { text: `${swatch(0, 0, 0)} (0, 0, 0)`, correct: false, why: 'A component of 0 maps to 0.5, not 0.' },
                ],
            },
        ],
    },

    // ================= Topic 3: ray–sphere intersection =================
    {
        topic: 3,
        title: 'A sphere',
        text: `
<p>A sphere with <b>center</b> ${V('c')} and <b>radius</b> <i>r</i> is all
the points ${V('x')} at distance <i>r</i> from ${V('c')}.</p>
<p>Distances need a square root, so we use the squared distance
instead. The dot product of a vector with itself is its squared length:
(${V('x')} − ${V('c')}) · (${V('x')} − ${V('c')}) = |${V('x')} − ${V('c')}|².</p>
<p>The JavaScript sends ${V('c')} and <i>r</i> to the shader as uniforms.
Drag the sphere in the diagram, or change its radius.</p>`,
        eq: [`(${V('x')} − ${V('c')}) · (${V('x')} − ${V('c')}) = <i>r</i>²`],
        live: (ctx) => [`${V('c')} = ${fv(ctx.sphere.c)}, &nbsp; <i>r</i> = ${fmt(ctx.sphere.r)}`],
        code: { file: 'frag', highlight: [{ piece: 'uSphere' }] },
        diagram: { kind: 'camera', view: 'scene', sphere: true, dragSphere: true },
        controls: ['radius'],
        checks: [{
            type: 'choice',
            prompt: 'A point <b>x</b> has (<b>x</b> − <b>c</b>) · (<b>x</b> − <b>c</b>) = 4, and <i>r</i> = 1. Where is <b>x</b>?',
            options: [
                { text: 'Inside the sphere', correct: false, why: 'Inside means a squared distance less than <i>r</i>² = 1.' },
                { text: 'On the sphere', correct: false, why: 'On the sphere means exactly <i>r</i>² = 1.' },
                { text: 'Outside, at distance 2 from the center', correct: true, why: 'Yes: the distance is √4 = 2 > 1.' },
            ],
        }],
    },
    {
        topic: 3,
        title: 'Put the ray into the sphere’s equation',
        text: `
<p>The ray hits the sphere at a <i>t</i> where ${V('x')}(<i>t</i>) is on the
sphere. So replace ${V('x')} with ${V('p')} + <i>t</i> ${V('d')}, and name
${V('o')} = ${V('p')} − ${V('c')}, the vector from the center to the ray's
origin.</p>
<p>Expanding the dot product gives a <b>quadratic</b> in <i>t</i>,
<i>A t</i>² + <i>B t</i> + <i>C</i> = 0. The code computes <i>A</i>,
<i>B</i> and <i>C</i> directly.</p>
<p>Since ${V('d')} is unit length, <i>A</i> = 1, but the code keeps
<i>A</i> so it works for any ${V('d')}. Click a ray to see its numbers.</p>`,
        eq: [
            `(${V('p')} + <i>t</i> ${V('d')} − ${V('c')}) · (${V('p')} + <i>t</i> ${V('d')} − ${V('c')}) = <i>r</i>²`,
            `(${V('o')} + <i>t</i> ${V('d')}) · (${V('o')} + <i>t</i> ${V('d')}) = <i>r</i>² &emsp; with ${V('o')} = ${V('p')} − ${V('c')}`,
            `(${V('d')}·${V('d')}) <i>t</i>² + 2(${V('d')}·${V('o')}) <i>t</i> + (${V('o')}·${V('o')} − <i>r</i>²) = 0`,
            `<i>A</i> = ${V('d')}·${V('d')}, &nbsp; <i>B</i> = 2 ${V('d')}·${V('o')}, &nbsp; <i>C</i> = ${V('o')}·${V('o')} − <i>r</i>²`,
        ],
        live: (ctx) => [
            `row ${ctx.sel.j}: <i>A</i> = ${fmt(ctx.sel.hit.A)}, &nbsp; <i>B</i> = ${fmt(ctx.sel.hit.B)}, &nbsp; <i>C</i> = ${fmt(ctx.sel.hit.C)}`,
        ],
        code: { file: 'frag', highlight: [{ piece: 'hitSphere', from: 'vec3  o =', to: 'float C =' }] },
        diagram: { kind: 'camera', view: 'scene', sphere: true, dragSphere: true, select: true },
        controls: ['radius'],
        checks: [{
            type: 'choice',
            prompt: 'Which of these tells you that the ray’s origin is <em>inside</em> the sphere?',
            options: [
                { text: '<i>C</i> &lt; 0', correct: true, why: 'Yes: <i>C</i> = <b>o</b>·<b>o</b> − <i>r</i>² &lt; 0 means the origin is closer to the center than <i>r</i>.' },
                { text: '<i>B</i> &lt; 0', correct: false, why: '<i>B</i> &lt; 0 means <b>d</b> points toward the center (from wherever the origin is).' },
                { text: '<i>A</i> = 1', correct: false, why: '<i>A</i> = 1 only says that <b>d</b> has length 1.' },
            ],
        }],
    },
    {
        topic: 3,
        title: 'The discriminant: 0, 1 or 2 hits',
        text: `
<p>The quadratic formula gives the roots. The number under the square
root, the <b>discriminant</b> Δ, says how many there are:</p>
<p>Δ &lt; 0: no real roots, so the ray misses the sphere.<br>
Δ = 0: one root, so the ray just touches the sphere.<br>
Δ > 0: two roots, where the ray enters and leaves.</p>
<p>In the diagram, rays that hit are drawn solid, with their hit points;
rays that miss are dashed. Drag the sphere and click rays.</p>`,
        eq: [
            `<i>t</i> = (−<i>B</i> ± √Δ) / (2<i>A</i>), &emsp; Δ = <i>B</i>² − 4<i>AC</i>`,
        ],
        live: (ctx) => {
            const h = ctx.sel.hit;
            const n = h.disc < 0 ? 'no hit' : h.disc === 0 ? 'one hit' : 'two hits';
            return [`row ${ctx.sel.j}: Δ = ${fmt(h.B)}² − 4 · ${fmt(h.A)} · ${fmt(h.C)} = ${fmt(h.disc, 3)} &nbsp; → ${n}`];
        },
        code: { file: 'frag', highlight: [{ piece: 'hitSphere', from: 'float disc', to: 'if (disc < 0.0)' }] },
        diagram: { kind: 'camera', view: 'scene', sphere: true, dragSphere: true, select: true, hits: 'count' },
        controls: ['radius'],
        checks: [
            {
                type: 'pickRow',
                prompt: 'Click a ray that misses the sphere.',
                test: (j, ctx) => ctx.rows[j].hit.disc < 0,
                right: 'Yes: its discriminant is negative.',
                wrong: 'That ray’s discriminant is not negative: it hits the sphere. If every ray hits, drag the sphere.',
            },
            {
                type: 'choice',
                prompt: 'Δ is exactly 0. What does the ray do?',
                options: [
                    { text: 'It misses the sphere', correct: false, why: 'A miss is Δ &lt; 0. With Δ = 0 there is one real root.' },
                    { text: 'It touches the sphere at one point', correct: true, why: 'Yes: the two roots are the same, (−<i>B</i> ± 0) / 2<i>A</i>. The ray is tangent to the sphere.' },
                    { text: 'It goes through the center', correct: false, why: 'A ray through the center has two roots, a diameter apart.' },
                ],
            },
        ],
    },
    {
        topic: 3,
        title: 'Which t does the eye see?',
        text: `
<p>With two roots, the minus sign gives the smaller one, <i>t</i>₁ (where
the ray enters), and the plus sign gives <i>t</i>₂ (where it leaves). This
needs <i>A</i> > 0, which is true for any nonzero ${V('d')}.</p>
<p>The eye sees the first hit in front of it. The code accepts a hit only
in a range <i>t</i><sub>min</sub> &lt; <i>t</i> &lt; <i>t</i><sub>max</sub>: here
<i>t</i><sub>min</sub> = 0 (in front of the eye) and <i>t</i><sub>max</sub> has no
real limit. Topics 6 and 8 use other ranges.</p>
<p>So: <i>t</i>₁ if it is in range; otherwise <i>t</i>₂ (the eye is inside the
sphere); otherwise no hit. Try the three buttons.</p>`,
        eq: [
            `<i>t</i>₁ = (−<i>B</i> − √Δ) / (2<i>A</i>) &nbsp; ≤ &nbsp; <i>t</i>₂ = (−<i>B</i> + √Δ) / (2<i>A</i>)`,
            `hit = <i>t</i>₁ if <i>t</i><sub>min</sub> &lt; <i>t</i>₁ &lt; <i>t</i><sub>max</sub>, else <i>t</i>₂ if in range, else none`,
        ],
        live: (ctx) => {
            const h = ctx.sel.hit;
            if (h.disc < 0) return [`row ${ctx.sel.j}: Δ &lt; 0, no roots`];
            return [
                `row ${ctx.sel.j}: <i>t</i>₁ = ${fmt(h.t1)}, &nbsp; <i>t</i>₂ = ${fmt(h.t2)}`,
                `hit: ${h.tHit === null ? 'none' : (h.tHit === h.t1 ? '<i>t</i>₁' : '<i>t</i>₂') + ' = ' + fmt(h.tHit)}`,
            ];
        },
        code: { file: 'frag', highlight: [{ piece: 'hitSphere', from: 'float sq', to: 'return false;' }] },
        diagram: { kind: 'camera', view: 'wide', sphere: true, dragSphere: true, select: true, hits: 'first', roots: true },
        controls: ['radius'],
        presets: [
            { label: 'In front of the eye', set: { sphereC: [0, 0, -4], sphereR: 1, row: 5 } },
            { label: 'Eye inside the sphere', set: { sphereC: [0, 0.1, -0.6], sphereR: 1.3, row: 5 } },
            { label: 'Behind the eye', set: { sphereC: [0, 0.7, 2.0], sphereR: 0.8, row: 5 } },
        ],
        checks: [
            {
                type: 'choice',
                prompt: '<i>t</i>₁ = −0.8 and <i>t</i>₂ = 1.6. Which hit does the eye see?',
                options: [
                    { text: '<i>t</i>₁', correct: false, why: '<i>t</i>₁ is negative: behind the eye.' },
                    { text: '<i>t</i>₂', correct: true, why: 'Yes. The eye is inside the sphere and sees where the ray leaves it.' },
                    { text: 'Neither', correct: false, why: '<i>t</i>₂ = 1.6 is in front of the eye.' },
                ],
            },
            {
                type: 'choice',
                prompt: '<i>t</i>₁ = −3 and <i>t</i>₂ = −1. Which hit does the eye see?',
                options: [
                    { text: '<i>t</i>₂, the one closer to 0', correct: false, why: 'Both are negative, so both are behind the eye.' },
                    { text: 'Neither: the sphere is behind the eye', correct: true, why: 'Yes: <code>hitSphere</code> returns false.' },
                ],
            },
        ],
    },
    {
        topic: 3,
        title: 'The sphere in the image',
        text: `
<p><code>main()</code> now tests each pixel's ray against the sphere. A hit
gets the sphere's color; a miss gets the <code>background</code>, a sky
that depends on ${V('d')}<sub><i>y</i></sub>.</p>
<p>There is no shading yet, so the sphere looks like a flat disk.
Topic 7 adds light.</p>
<p>The selected row is outlined in the image. Drag the sphere and watch
both views.</p>`,
        eq: [
            `color = sphere color if a hit with 0 &lt; <i>t</i> &lt; <i>t</i><sub>max</sub>, else background(${V('d')})`,
        ],
        live: (ctx) => [`row ${ctx.sel.j}: ${ctx.sel.hit.tHit === null ? 'miss → background' : 'hit at <i>t</i> = ' + fmt(ctx.sel.hit.tHit) + ' → sphere color'}`],
        code: { file: 'frag', highlight: [{ piece: 'main3' }, { piece: 'background' }] },
        diagram: { kind: 'camera', view: 'scene', sphere: true, dragSphere: true, select: true, hits: 'first', plane: true },
        image: { rowBand: true },
        controls: ['radius', 'res', 'fov', 'eyeY'],
        preset: { res: 'full' },
        checks: [
            {
                type: 'pickRow',
                prompt: 'Click the highest ray that hits the sphere. Then look at the outlined row in the image.',
                test: (j, ctx) => {
                    const hits = ctx.rows.filter((r) => r.hit.tHit !== null).map((r) => r.j);
                    return hits.length > 0 && j === Math.max(...hits);
                },
                right: 'Yes: the top edge of the sphere in the image is in this row.',
                wrong: 'Not quite: that one either misses, or there is a higher ray that hits. If no ray hits, drag the sphere in front of the eye.',
            },
            {
                type: 'choice',
                prompt: 'Why does the sphere look like a flat disk?',
                options: [
                    { text: 'Every pixel that hits gets the same color', correct: true, why: 'Yes. Nothing depends on where the ray hits. Topic 7 uses the hit point and the normal there.' },
                    { text: 'The projection plane is flat', correct: false, why: 'A sphere still looks round and 3D when it is shaded, with the same flat plane.' },
                    { text: 'The image is too small', correct: false, why: 'More pixels make the edge smoother, but the inside stays one color.' },
                ],
            },
        ],
    },

    // ================= Topic 4: ray–plane intersection =================
    {
        topic: 4,
        title: 'A plane: a point and a normal',
        text: `
<p>A plane is flat and goes on forever. We describe it with one point
${V('q')} on it and a <b>normal</b> ${V('n')}, a vector perpendicular to
the plane.</p>
<p>A point ${V('x')} is on the plane exactly when the vector from
${V('q')} to ${V('x')} lies in the plane, so it is perpendicular to
${V('n')}. Perpendicular means the dot product is 0:</p>
<p class="center">${V('n')} · (${V('x')} − ${V('q')}) = 0</p>
<p>Our ground is the plane <i>y</i> = height, with ${V('q')} = (0, height, 0)
and ${V('n')} = (0, 1, 0), straight up. The diagram shows ${V('q')},
${V('n')}, and ${V('x')} − ${V('q')} for one point ${V('x')} on the plane.
Change the plane's height.</p>`,
        eq: [`${V('n')} · (${V('x')} − ${V('q')}) = 0`],
        live: (ctx) => [`${C('uPlanePoint')} = ${V('q')} = ${fv(ctx.plane.q)}, &nbsp; ${C('uPlaneNormal')} = ${V('n')} = ${fv(ctx.plane.n)}`],
        code: { file: 'frag', highlight: [{ piece: 'uPlane' }] },
        diagram: { kind: 'camera', view: 'scene', objects: ['plane'], noRays: true, planeQN: true },
        controls: ['planeY'],
        checks: [{
            type: 'choice',
            prompt: '<b>n</b> = (0, 1, 0) and <b>q</b> = (0, −1, 0). Is <b>x</b> = (5, −1, −3) on the plane?',
            options: [
                { text: 'Yes', correct: true, why: 'Yes: <b>x</b> − <b>q</b> = (5, 0, −3), and (0, 1, 0) · (5, 0, −3) = 0.' },
                { text: 'No: its <i>x</i> and <i>z</i> are different from <b>q</b>’s', correct: false, why: 'Moving in <i>x</i> and <i>z</i> stays in this plane. Only the height (<i>y</i>) matters here.' },
                { text: 'Only if <b>n</b> is normalized', correct: false, why: 'Whether a dot product is 0 does not depend on the lengths.' },
            ],
        }],
    },
    {
        topic: 4,
        title: 'Put the ray into the plane’s equation',
        text: `
<p>As with the sphere, replace ${V('x')} with the ray, ${V('p')} + <i>t</i> ${V('d')},
and solve for <i>t</i>.</p>
<p>The dot product splits into two parts, and only one has <i>t</i> in it.
So the equation is <b>linear</b> in <i>t</i>: one solution, no quadratic.
That makes sense: a straight line crosses a flat plane at most once.</p>
<p>In the code, <code>denom</code> is ${V('n')} · ${V('d')}. Click rays to see
their numbers.</p>`,
        eq: [
            `${V('n')} · (${V('p')} + <i>t</i> ${V('d')} − ${V('q')}) = 0`,
            `${V('n')} · (${V('p')} − ${V('q')}) + <i>t</i> (${V('n')} · ${V('d')}) = 0`,
            `<i>t</i> = ${V('n')} · (${V('q')} − ${V('p')}) / (${V('n')} · ${V('d')})`,
        ],
        live: (ctx) => {
            const h = ctx.sel.plane;
            return [
                `row ${ctx.sel.j}: ${C('denom')} = ${V('n')} · ${V('d')} = ${fmt(h.denom, 3)}`,
                `${V('n')} · (${V('q')} − ${V('p')}) = ${fmt(h.num, 3)}`,
                `<i>t</i> = ${fmt(h.num, 3)} / ${fmt(h.denom, 3)} = ${h.parallel ? '(parallel)' : fmt(h.t)}`,
            ];
        },
        code: { file: 'frag', highlight: [
            { piece: 'hitPlane', from: 'float denom', to: 'float denom' },
            { piece: 'hitPlane', from: 'float t =', to: 'float t =' },
        ] },
        diagram: { kind: 'camera', view: 'scene', objects: ['plane'], select: true, hits: 'first', planeQN: true },
        controls: ['planeY'],
        checks: [{
            type: 'choice',
            prompt: 'Why does the plane give one <i>t</i>, when the sphere gave a quadratic with two?',
            options: [
                { text: 'The equation is linear in <i>t</i>: a line crosses a flat plane at most once', correct: true, why: 'Yes. A sphere is curved, so a line can go in and out of it.' },
                { text: 'The plane’s second hit is always behind the eye', correct: false, why: 'There is no second hit: <i>t</i> appears only to the first power.' },
                { text: 'Because <b>n</b> is a unit vector', correct: false, why: 'The length of <b>n</b> cancels: it is on the top and the bottom of the fraction.' },
            ],
        }],
    },
    {
        topic: 4,
        title: 'When the ray misses the plane',
        text: `
<p>Two cases have no hit.</p>
<p><b>${V('n')} · ${V('d')} = 0:</b> the ray is parallel to the plane, so it
never reaches it, and the formula would divide by 0. The code checks
<code>abs(denom) &lt; 1.0e-6</code>, “almost 0”, instead of
<code>denom == 0.0</code>: with floating-point numbers, a nearly parallel
ray gives a tiny denominator and a huge, unreliable <i>t</i>.</p>
<p><b><i>t</i> ≤ <i>t</i><sub>min</sub>:</b> the plane is behind the ray's
origin. For the ground, these are the rays pointing above the horizon:
the line meets the plane, but behind the eye (dashed on the selected ray).</p>`,
        eq: [
            `${V('n')} · ${V('d')} ≈ 0: parallel, no hit`,
            `<i>t</i> ≤ <i>t</i><sub>min</sub> or <i>t</i> ≥ <i>t</i><sub>max</sub>: out of range, no hit`,
        ],
        live: (ctx) => {
            const h = ctx.sel.plane;
            const why = h.parallel ? 'parallel → no hit' : h.tHit === null ? (h.t <= 0 ? 'behind the eye → no hit' : 'out of range → no hit') : 'hit';
            return [`row ${ctx.sel.j}: ${C('denom')} = ${fmt(h.denom, 3)}, <i>t</i> = ${h.parallel ? '—' : fmt(h.t)} → ${why}`];
        },
        code: { file: 'frag', highlight: [
            { piece: 'hitPlane', from: 'if (abs(denom)', to: 'if (abs(denom)' },
            { piece: 'hitPlane', from: 'if (t <= tMin', to: 'if (t <= tMin' },
        ] },
        diagram: { kind: 'camera', view: 'scene', objects: ['plane'], select: true, hits: 'first', planeBehind: true },
        controls: ['planeY', 'eyeY'],
        checks: [
            {
                type: 'pickRow',
                prompt: 'Click a ray that does not hit the ground.',
                test: (j, ctx) => ctx.rows[j].plane.tHit === null,
                right: 'Yes: it points above the horizon, so the plane is behind the eye along this line.',
                wrong: 'That ray hits the ground. Try one that points higher.',
            },
            {
                type: 'choice',
                prompt: 'Why test <code>abs(denom) &lt; 1.0e-6</code> and not <code>denom == 0.0</code>?',
                options: [
                    { text: 'Rounding: a nearly parallel ray gives a tiny denom and a huge, unreliable t', correct: true, why: 'Yes. Floating-point results are rarely exactly 0, and dividing by a tiny number blows up.' },
                    { text: 'GLSL cannot compare floats with ==', correct: false, why: 'It can; the problem is that exact 0 almost never happens.' },
                    { text: 'To skip planes facing away from the camera', correct: false, why: 'A plane facing away has a negative denom, not a tiny one.' },
                ],
            },
        ],
    },
    {
        topic: 4,
        title: 'The ground in the image',
        text: `
<p>This topic's <code>main()</code> draws the plane alone; the sphere comes
back in topic 6.</p>
<p>To color the ground we need the hit point: <code>rayAt(ray, t)</code>,
from topic 1. <code>checker</code> turns its <i>x</i> and <i>z</i> into a
checkerboard: <code>floor(x) + floor(z)</code> is even or odd, one unit
square at a time.</p>
<p>The squares get smaller toward the horizon without any extra code:
that is perspective, and it comes from the rays spreading out from the
eye.</p>`,
        eq: [
            `${V('x')} = ${C('rayAt(ray, t)')}`,
            `${C('mod(floor(x.x) + floor(x.z), 2.0)')} = 0 or 1`,
        ],
        live: (ctx) => {
            const h = ctx.sel.plane;
            if (h.tHit === null) return [`row ${ctx.sel.j}: misses the ground → background`];
            const x = ctx.sel.planePoint;
            const k = ((Math.floor(x[0]) + Math.floor(x[2])) % 2 + 2) % 2;
            return [`row ${ctx.sel.j}: ${V('x')} = ${fv(x)}, &nbsp; floor(${fmt(x[0])}) + floor(${fmt(x[2])}) = ${Math.floor(x[0]) + Math.floor(x[2])} → ${k === 0 ? 'light' : 'dark'}`];
        },
        code: { file: 'frag', highlight: [{ piece: 'checker' }, { piece: 'main4' }] },
        diagram: { kind: 'camera', view: 'scene', objects: ['plane'], select: true, hits: 'first', plane: true },
        image: { rowBand: true },
        controls: ['planeY', 'eyeY', 'fov', 'res'],
        preset: { res: 'full' },
        checks: [
            {
                type: 'pickRow',
                prompt: 'Click the lowest ray that misses the ground. Its row in the image is just above the horizon.',
                test: (j, ctx) => ctx.rows[j].plane.tHit === null && ctx.rows.slice(0, j).every((r) => r.plane.tHit !== null),
                right: 'Yes: below this row the rays hit the ground; from here up they see the sky.',
                wrong: 'Not quite: either that ray hits the ground, or a lower ray already misses it.',
            },
            {
                type: 'choice',
                prompt: 'Where is the horizon in the image?',
                options: [
                    { text: 'Where the rays turn from pointing down (d<sub>y</sub> &lt; 0) to pointing up', correct: true, why: 'Yes: a ray with d<sub>y</sub> = 0 is parallel to the ground. Raise the eye: the horizon does not move with the plane height, only with the direction the camera looks.' },
                    { text: 'Always across the middle of the image', correct: false, why: 'Only when the camera looks level. Raise the eye: the camera tilts down and the horizon moves up.' },
                    { text: 'Where the ground is 10 units away', correct: false, why: 'The ground goes on forever; there is no fixed distance.' },
                ],
            },
        ],
    },

    // ================= Topic 5: ray–triangle intersection =================
    {
        topic: 5,
        title: 'A triangle and its plane',
        text: `
<p>A triangle is given by its three corners ${V('A')}, ${V('B')} and
${V('C')}. The three corners lie in one plane, so we can reuse
<code>hitPlane</code>: we only need the plane's point and normal.</p>
<p>The point: any corner, say ${V('A')}. The normal: the cross product of
two edges, (${V('B')} − ${V('A')}) × (${V('C')} − ${V('A')}), which is
perpendicular to both edges, so to the triangle.</p>
<p>The order of the corners sets which way ${V('n')} points. Ours go
counterclockwise as the camera sees them, so ${V('n')} points toward the
camera (out of the screen in this face-on view, ⊙).</p>
<p>${V('n')} is not unit length, and that is fine: in
<i>t</i> = ${V('n')} · (${V('q')} − ${V('p')}) / (${V('n')} · ${V('d')}), its length
cancels.</p>`,
        eq: [
            `${V('n')} = (${V('B')} − ${V('A')}) × (${V('C')} − ${V('A')}), &nbsp; ${V('q')} = ${V('A')}`,
        ],
        live: (ctx) => [
            `${V('B')} − ${V('A')} = ${fv(sub(ctx.tri.B, ctx.tri.A))}, &nbsp; ${V('C')} − ${V('A')} = ${fv(sub(ctx.tri.C, ctx.tri.A))}`,
            `${V('n')} = ${fv(ctx.tri.n)}`,
        ],
        code: { file: 'frag', highlight: [
            { piece: 'uTriangle' },
            { piece: 'hitTriangle', from: 'vec3 n =', to: 'vec3 n =' },
        ] },
        diagram: { kind: 'face', edges0: true, normal: true },
        controls: [],
        checks: [{
            type: 'choice',
            prompt: 'You list the corners in the other order: A, C, B. What happens to <b>n</b>?',
            options: [
                { text: 'It points the opposite way (away from the camera)', correct: true, why: 'Yes: (C − A) × (B − A) = −(B − A) × (C − A).' },
                { text: 'Nothing: it is the same triangle', correct: false, why: 'Swapping the two vectors of a cross product flips it.' },
                { text: 'It becomes the zero vector', correct: false, why: 'Only parallel edges give zero; the edges are the same, just swapped.' },
            ],
        }],
    },
    {
        topic: 5,
        title: 'Step 1: hit the triangle’s plane',
        text: `
<p><code>hitTriangle</code> first calls <code>hitPlane</code> with the
triangle's point ${V('A')} and normal ${V('n')}, then finds the hit point
${V('x')} with <code>rayAt</code>.</p>
<p>Hitting the plane is not enough: the plane goes on forever, and the
triangle is only a small part of it. In the side view, the triangle's
plane is the dashed line, and the triangle is the solid green part.
Rays that hit the plane outside the triangle get a hollow marker.</p>
<p>Next: how to tell whether ${V('x')} is inside the triangle.</p>`,
        eq: [
            `<i>t</i> from ${C('hitPlane(ray, A, n, ...)')}, &nbsp; ${V('x')} = ${C('rayAt(ray, t)')}`,
        ],
        live: (ctx) => {
            const h = ctx.sel.tri;
            if (h.planeT === null) return [`row ${ctx.sel.j}: misses the triangle's plane`];
            return [
                `row ${ctx.sel.j}: <i>t</i> = ${fmt(h.planeT)}, &nbsp; ${V('x')} = ${fv(h.x)}`,
                `inside the triangle? ${h.inside ? 'yes' : 'no'}`,
            ];
        },
        code: { file: 'frag', highlight: [
            { piece: 'hitTriangle', from: 'float t;', to: 'vec3 x =' },
        ] },
        diagram: { kind: 'camera', view: 'far', objects: ['tri'], select: true, triPlane: true },
        controls: ['eyeY'],
        checks: [{
            type: 'pickRow',
            prompt: 'Click a ray that hits the triangle’s plane but misses the triangle.',
            test: (j, ctx) => ctx.rows[j].tri.planeT !== null && !ctx.rows[j].tri.inside,
            right: 'Yes: it reaches the plane above the triangle’s top corner.',
            wrong: 'That ray hits the triangle itself. Try a higher one.',
        }],
    },
    {
        topic: 5,
        title: 'Step 2: one edge test',
        text: `
<p>This view looks straight at the triangle. Drag ${V('x')}, or click to
put it somewhere.</p>
<p>Take the edge from ${V('A')} to ${V('B')}. The cross product
(${V('B')} − ${V('A')}) × (${V('x')} − ${V('A')}) is perpendicular to the
triangle, so it points either the same way as ${V('n')} (toward you, ⊙) or
the opposite way (away, ⊗). Which one depends on which side of the edge
${V('x')} is on.</p>
<p>The dot product with ${V('n')} turns that into a sign: ≥ 0 means the
inner side (the side where ${V('C')} is), &lt; 0 the outer side. The
shading shows the edge's inner side.</p>`,
        eq: [
            `((${V('B')} − ${V('A')}) × (${V('x')} − ${V('A')})) · ${V('n')} ≥ 0 &nbsp; ⇔ &nbsp; inner side of edge AB`,
        ],
        live: (ctx) => [
            `${V('x')} − ${V('A')} = ${fv(sub(ctx.face.x, ctx.tri.A))}`,
            `(${V('B')} − ${V('A')}) × (${V('x')} − ${V('A')}) = ${fv(ctx.face.crossAB)}`,
            `· ${V('n')} = ${fmt(ctx.face.tests[0], 1)} → ${ctx.face.tests[0] >= 0 ? 'inner side' : 'outer side'}`,
        ],
        code: { file: 'frag', highlight: [{ piece: 'hitTriangle', from: '// edge AB', to: '// edge AB' }] },
        diagram: { kind: 'face', edge: 'AB' },
        controls: [],
        checks: [
            {
                type: 'pickPoint',
                prompt: 'Click a point <em>outside</em> the triangle that still passes the edge AB test.',
                test: (x, y, ctx) => ctx.face.tests[0] >= 0 && !ctx.face.inside,
                right: 'Yes: one edge test only says which side of that one edge’s line the point is on.',
                wrong: 'Not that one: either it is inside the triangle, or it fails the AB test (below the line through A and B).',
            },
            {
                type: 'choice',
                prompt: '<b>x</b> is exactly on the edge AB. What is the test value?',
                options: [
                    { text: '0, so it counts as inside (the code rejects only &lt; 0)', correct: true, why: 'Yes: <b>x</b> − <b>A</b> is parallel to <b>B</b> − <b>A</b>, and the cross product of parallel vectors is 0.' },
                    { text: 'Negative', correct: false, why: 'Look at the cross product of two parallel vectors.' },
                    { text: 'It cannot be computed', correct: false, why: 'It can: the cross product is just the zero vector.' },
                ],
            },
        ],
    },
    {
        topic: 5,
        title: 'Step 2, for all three edges',
        text: `
<p>${V('x')} is inside the triangle when it is on the inner side of
<em>all three</em> edges: AB, BC and CA. Each test has the same form:
from one corner to the next, crossed with ${V('x')} minus the first
corner, dotted with ${V('n')}.</p>
<p>The code returns <code>false</code> as soon as one test fails. Only if
all three pass does it set <code>tHit</code> and return
<code>true</code>.</p>
<p>Edges whose test passes are green; failing ones are red. Drag ${V('x')}
around, including past a corner.</p>`,
        eq: [
            `AB: ((${V('B')} − ${V('A')}) × (${V('x')} − ${V('A')})) · ${V('n')} ≥ 0`,
            `BC: ((${V('C')} − ${V('B')}) × (${V('x')} − ${V('B')})) · ${V('n')} ≥ 0`,
            `CA: ((${V('A')} − ${V('C')}) × (${V('x')} − ${V('C')})) · ${V('n')} ≥ 0`,
        ],
        live: (ctx) => {
            const t = ctx.face.tests;
            const s = (v) => `${fmt(v, 1)} ${v >= 0 ? '✓' : '✗'}`;
            return [`AB: ${s(t[0])} &nbsp; BC: ${s(t[1])} &nbsp; CA: ${s(t[2])} &nbsp; → ${ctx.face.inside ? 'inside' : 'outside'}`];
        },
        code: { file: 'frag', highlight: [{ piece: 'hitTriangle', from: '// edge AB', to: 'return true;' }] },
        diagram: { kind: 'face', edge: 'all' },
        controls: [],
        checks: [
            {
                type: 'pickPoint',
                prompt: 'Click a point that fails exactly <em>one</em> edge test.',
                test: (x, y, ctx) => ctx.face.tests.filter((v) => v < 0).length === 1,
                right: 'Yes: it is just outside one edge.',
                wrong: 'Count the red edges: you need exactly one.',
            },
            {
                type: 'pickPoint',
                prompt: 'Now click a point that fails <em>two</em> edge tests.',
                test: (x, y, ctx) => ctx.face.tests.filter((v) => v < 0).length === 2,
                right: 'Yes: past a corner, outside two edges at once. (No point fails all three.)',
                wrong: 'Count the red edges: you need two. Try beyond a corner.',
            },
        ],
    },
    {
        topic: 5,
        title: 'The triangle in the image',
        text: `
<p>This topic's <code>main()</code> draws the triangle alone, in one flat
color. Every pixel runs <code>hitTriangle</code>: hit the plane, then the
three edge tests.</p>
<p>The triangle is upright, behind where the sphere was, at
<i>z</i> = −7. Raise the eye or change the field of view.</p>`,
        eq: [`color = triangle color if ${C('hitTriangle(...)')}, else background`],
        live: (ctx) => [`row ${ctx.sel.j}: ${ctx.sel.tri.tHit === null ? 'miss → background' : 'hit at <i>t</i> = ' + fmt(ctx.sel.tri.tHit)}`],
        code: { file: 'frag', highlight: [{ piece: 'main5' }] },
        diagram: { kind: 'camera', view: 'far', objects: ['tri'], select: true, hits: 'first', plane: true },
        image: { rowBand: true },
        controls: ['eyeY', 'fov', 'res'],
        preset: { res: 'full' },
        checks: [
            {
                type: 'pickRow',
                prompt: 'Click the highest ray that hits the triangle.',
                test: (j, ctx) => {
                    const hits = ctx.rows.filter((r) => r.tri.tHit !== null).map((r) => r.j);
                    return hits.length > 0 && j === Math.max(...hits);
                },
                right: 'Yes: the triangle’s top corner is in this row of the image.',
                wrong: 'Not quite: that one misses, or a higher ray still hits.',
            },
            {
                type: 'choice',
                prompt: 'With the corners in the other order (A, C, B), would the triangle still be drawn?',
                options: [
                    { text: 'Yes: n and all three edge tests flip together, so inside points still pass', correct: true, why: 'Yes. This code has no “back side”: it finds the triangle from either side.' },
                    { text: 'No: n points away, so every test fails', correct: false, why: 'The edge vectors reverse too, and the two sign changes cancel.' },
                ],
            },
        ],
    },

    // ================= Topic 6: closest hit =================
    {
        topic: 6,
        title: 'Several objects: which one does the ray see?',
        text: `
<p>Now the scene has all three objects: the sphere, the ground and the
triangle. One ray can hit several of them. Which color should its pixel
get?</p>
<p>A first try (on purpose, it is wrong): test each object in turn, and
let every hit overwrite the color. Look at the image: the triangle covers
the sphere, and the ground shows through it.</p>
<p>The problem: the color comes from the object tested <em>last</em>, not
the one the ray reaches <em>first</em>. In the side view, the selected
ray shows every hit, and which one wins. Switch to “closest hit wins” to
compare.</p>`,
        eq: [`the eye sees the hit with the smallest <i>t</i> in range`],
        live: (ctx) => {
            const sc = ctx.sel.scene;
            const list = sc.cands.map((c) => `${c.name} ${fmt(c.t)}`).join(', ') || 'none';
            return [
                `row ${ctx.sel.j}: hits at <i>t</i> = ${list}`,
                `last tested: ${sc.last ? sc.last.name : '—'} &nbsp; closest: ${sc.closest ? sc.closest.name : '—'}`,
            ];
        },
        code: { file: 'frag', highlight: [{ piece: 'traceNaive' }, { piece: 'traceScene' }] },
        diagram: { kind: 'camera', view: 'far', objects: ['sphere', 'plane', 'tri'], select: true, hits: 'first', allHits: true },
        image: { rowBand: true },
        controls: ['variant'],
        preset: { variant: 'naive', res: 'full' },
        checks: [{
            type: 'choice',
            prompt: 'With “last object tested wins”, why does the triangle cover the sphere?',
            options: [
                { text: 'It is tested after the sphere, so its hit overwrites the sphere’s color', correct: true, why: 'Yes, even though it is farther away (larger t).' },
                { text: 'The triangle is closer to the eye', correct: false, why: 'Compare the t values on the selected ray: the triangle is at z = −7, behind the sphere.' },
                { text: 'Triangles are always drawn on top', correct: false, why: 'Nothing here knows about “on top”: only the order of the tests matters in this version.' },
            ],
        }],
    },
    {
        topic: 6,
        title: 'Keep the closest hit: shrink tMax',
        text: `
<p>The fix: remember the closest hit so far in <code>best.t</code>, and
pass it as <code>tMax</code> to the next test. A test then accepts only
hits <em>closer</em> than the best so far.</p>
<p>So if the sphere is hit at <i>t</i> = 3.2, the ground test only accepts
<i>t</i> &lt; 3.2: the ground behind the sphere is rejected, and the
sphere's color stays.</p>
<p>This is why every hit function has the range
<i>t</i><sub>min</sub> &lt; <i>t</i> &lt; <i>t</i><sub>max</sub>. Click rays and
follow <code>best.t</code>.</p>`,
        eq: [
            `${C('best.t')} = ${C('T_FAR')}`,
            `for each object: hit with ${C('0.0 < t < best.t')} → ${C('best.t = t')}`,
        ],
        live: (ctx) => {
            const steps = ctx.sel.scene.steps;
            return steps.map((s) => `${s.name}: range (0, ${fmt(s.tMax)}) → ${s.t === null ? 'no hit in range' : 'hit at ' + fmt(s.t) + ', best.t = ' + fmt(s.t)}`);
        },
        code: { file: 'frag', highlight: [{ piece: 'traceScene' }] },
        diagram: { kind: 'camera', view: 'far', objects: ['sphere', 'plane', 'tri'], select: true, hits: 'first', allHits: true },
        image: { rowBand: true },
        controls: ['radius'],
        preset: { variant: 'closest' },
        checks: [
            {
                type: 'pickRow',
                prompt: 'Click a ray that hits the ground, but where the ground is <em>not</em> the closest hit.',
                test: (j, ctx) => ctx.rows[j].scene.cands.some((c) => c.name === 'ground') && ctx.rows[j].scene.closest.name !== 'ground',
                right: 'Yes: the ground test ran with a smaller tMax and rejected that hit.',
                wrong: 'Not that one: either it misses the ground, or the ground is its closest hit.',
            },
            {
                type: 'choice',
                prompt: 'Does the order of the three tests in <code>traceScene</code> change the image now?',
                options: [
                    { text: 'No: the closest hit wins in any order', correct: true, why: 'Yes. The order only changes how many hits get rejected along the way. (Exact ties are the only exception.)' },
                    { text: 'Yes: the last test still wins', correct: false, why: 'A later test cannot overwrite unless its t is smaller than best.t.' },
                ],
            },
        ],
    },
    {
        topic: 6,
        title: 'The Hit struct and main()',
        text: `
<p><code>traceScene</code> needs to return two things: whether the ray
hit anything, and if so, what it hit. GLSL functions return one value,
so it returns the <code>bool</code> and fills in an <code>out</code>
parameter, a <code>Hit</code>.</p>
<p>For now a <code>Hit</code> holds the distance <code>t</code> and the
<code>color</code> at the hit point. Topic 7 adds the normal there, for
shading.</p>
<p><code>main()</code> is now short: trace the ray; use the hit's color,
or the sky.</p>`,
        eq: [`${C('Hit')} = { ${C('t')}, ${C('color')} }`],
        live: (ctx) => {
            const c = ctx.sel.scene.closest;
            return [`row ${ctx.sel.j}: ${c ? `hit.t = ${fmt(c.t)}, hit.color = ${c.name}’s color` : 'traceScene returns false → background'}`];
        },
        code: { file: 'frag', highlight: [{ piece: 'hitStruct' }, { piece: 'main6' }] },
        diagram: { kind: 'camera', view: 'far', objects: ['sphere', 'plane', 'tri'], select: true, hits: 'first' },
        image: { rowBand: true },
        controls: [],
        preset: { variant: 'closest' },
        checks: [{
            type: 'choice',
            prompt: 'Why does <code>traceScene</code> return a bool and fill in <code>out Hit best</code>?',
            options: [
                { text: 'A GLSL function returns one value; the out parameter carries the second result', correct: true, why: 'Yes. The same pattern is used by every hit function (out float tHit).' },
                { text: 'Structs cannot be returned in GLSL', correct: false, why: 'They can. But then “no hit” would need a special value; the bool says it directly.' },
                { text: 'To make it faster', correct: false, why: 'It is about returning two results, not speed.' },
            ],
        }],
    },
    {
        topic: 6,
        title: 'The whole scene in the image',
        text: `
<p>The image now shows every object in front of or behind the right
things: the sphere in front of the triangle, the ground below both.</p>
<p>Nothing sorts the objects and there is no depth buffer: each pixel's
ray simply keeps its closest hit. That is how a ray tracer gets
visibility.</p>
<p>Drag the sphere, change its size, the ground's height and the camera.
Everything is still one flat color per object; topic 7 adds light.</p>`,
        eq: [`each pixel: the color of the closest hit along its ray`],
        live: (ctx) => {
            const c = ctx.sel.scene.closest;
            return [`row ${ctx.sel.j}: ${c ? `${c.name} at <i>t</i> = ${fmt(c.t)}` : 'nothing → background'}`];
        },
        code: { file: 'frag', highlight: [{ piece: 'traceScene' }, { piece: 'main6' }] },
        diagram: { kind: 'camera', view: 'far', objects: ['sphere', 'plane', 'tri'], select: true, hits: 'first', dragSphere: true, plane: true },
        image: { rowBand: true },
        controls: ['radius', 'planeY', 'eyeY', 'fov', 'res'],
        preset: { variant: 'closest' },
        checks: [
            {
                type: 'pickRow',
                prompt: 'Click a ray whose first hit is the ground.',
                test: (j, ctx) => ctx.rows[j].scene.closest && ctx.rows[j].scene.closest.name === 'ground',
                right: 'Yes: its row shows the checkerboard at the middle of the image.',
                wrong: 'That ray’s first hit is something else (or nothing).',
            },
            {
                type: 'choice',
                prompt: 'Rasterization uses a depth buffer to keep the nearest triangle at each pixel. What does this ray tracer use instead?',
                options: [
                    { text: 'For each pixel’s ray, the smallest t found (best.t)', correct: true, why: 'Yes: tMax = best.t does the job of the depth test.' },
                    { text: 'It sorts the objects from back to front', correct: false, why: 'The order of the tests does not matter any more (previous step).' },
                    { text: 'It also uses a depth buffer', correct: false, why: 'The shader writes only fragColor; nothing reads or writes depth.' },
                ],
            },
        ],
    },

    // ================= Topic 7: shading =================
    {
        topic: 7,
        title: 'The normal at the hit point',
        text: `
<p>So far every object has one flat color. Real surfaces are brighter
where they face the light. To know which way a surface faces at the hit
point ${V('x')}, we need its <b>unit normal</b> ${V('n')}.</p>
<p>Each object computes its own, in <code>traceScene</code>:</p>
<ul>
<li><b>Sphere:</b> (${V('x')} − ${V('c')}) / <i>r</i>, straight out from the
center. It is already unit length, because ${V('x')} is on the sphere, so
|${V('x')} − ${V('c')}| = <i>r</i>. Dividing by <i>r</i> is cheaper than
<code>normalize</code>.</li>
<li><b>Ground:</b> the plane's normal, the same everywhere.</li>
<li><b>Triangle:</b> the cross product from topic 5, normalized.</li>
</ul>
<p>Last, ${V('n')} is turned to face the ray: if ${V('n')} · ${V('d')}
&gt; 0, the normal points away from the side the ray came from, so it is
flipped. Shading is about the side the eye sees.</p>
<p>The image already shows where this topic is going. The next steps
build it one term at a time.</p>`,
        eq: [
            `sphere: ${V('n')} = (${V('x')} − ${V('c')}) / <i>r</i> &nbsp; · &nbsp; ground: ${V('n')} = (0, 1, 0) &nbsp; · &nbsp; triangle: ${V('n')} = normalize((${V('B')} − ${V('A')}) × (${V('C')} − ${V('A')}))`,
            `if ${V('n')} · ${V('d')} &gt; 0: ${V('n')} = −${V('n')}`,
        ],
        live: (ctx) => {
            const h = ctx.sel.closest;
            if (!h) return [`row ${ctx.sel.j}: misses everything, so no normal`];
            return [
                `row ${ctx.sel.j}: hits the ${h.name} at ${V('x')} = ${fv(h.x)}`,
                `${V('n')} = ${fv(h.n)}${h.flipped ? ' (flipped to face the ray)' : ''}, &nbsp; |${V('n')}| = ${fmt(len(h.n))}`,
            ];
        },
        code: { file: 'frag', highlight: [
            { piece: 'hitStruct', from: 'vec3 normal', to: 'vec3 normal' },
            { piece: 'traceScene', from: 'best.normal = (rayAt', to: 'best.normal = (rayAt' },
            { piece: 'traceScene', from: 'best.normal = normalize(uPlaneNormal)', to: 'best.normal = normalize(uPlaneNormal)' },
            { piece: 'traceScene', from: 'best.normal = normalize(cross', to: 'best.normal = normalize(cross' },
            { piece: 'traceScene', from: 'if (hitAnything && dot', to: 'if (hitAnything && dot' },
        ] },
        diagram: { kind: 'camera', view: 'far', objects: ['sphere', 'plane', 'tri'], select: true, hits: 'first', normals: true },
        image: { rowBand: true },
        controls: ['radius'],
        preset: { shade: 'full', res: 'full' },
        checks: [
            {
                type: 'pickRow',
                prompt: 'Click a ray whose hit point has a normal pointing straight up.',
                test: (j, ctx) => !!(ctx.rows[j].closest && ctx.rows[j].closest.name === 'ground'),
                right: 'Yes: it hits the ground, whose normal is (0, 1, 0) everywhere.',
                wrong: 'Look at the white arrow at that ray’s hit: it does not point straight up.',
            },
            {
                type: 'choice',
                prompt: 'Why is (<b>x</b> − <b>c</b>) / <i>r</i> already unit length?',
                options: [
                    { text: '<b>x</b> is on the sphere, so its distance from <b>c</b> is <i>r</i>', correct: true, why: 'Yes: |x − c| = r, so dividing by r gives length 1.' },
                    { text: 'Every normal is unit length', correct: false, why: 'Not by itself: the triangle’s cross product is not, which is why the code normalizes it.' },
                    { text: 'Because the sphere’s radius is 1', correct: false, why: 'It works for any radius: try the slider and watch |n|.' },
                ],
            },
        ],
    },
    {
        topic: 7,
        title: 'Ambient light',
        text: `
<p>We build <code>shade()</code>, the function that turns a hit into a
color, one term at a time. The image always shows the code as it is.</p>
<p>The first term is <b>ambient</b> light: a small, constant fraction of
the object's color, everywhere. It stands in for light that bounces
around the room and reaches every surface a little.</p>
<p>Look at the image: the sphere is a flat disk. Nothing in the
ambient term depends on ${V('n')}, so nothing shows the shape.</p>`,
        eq: [`color = ${C('AMBIENT')} · ${C('hit.color')}, &nbsp; ${C('AMBIENT')} = 0.2`],
        live: (ctx) => {
            const h = ctx.sel.closest;
            if (!h) return [`row ${ctx.sel.j}: misses → the sky`];
            return [`row ${ctx.sel.j}: ${C('hit.color')} = ${fv(h.color)} → color = ${fv(ctx.sel.shade.color)}`];
        },
        code: { file: 'frag', highlight: [{ piece: 'shadeConsts', from: 'AMBIENT', to: 'AMBIENT' }, { piece: 'shade' }, { piece: 'main7', from: 'shade(ray, hit)', to: 'shade(ray, hit)' }] },
        diagram: { kind: 'camera', view: 'far', objects: ['sphere', 'plane', 'tri'], select: true, hits: 'first', normals: true },
        image: { rowBand: true },
        controls: [],
        preset: { shade: 'ambient' },
        checks: [{
            type: 'choice',
            prompt: 'With ambient light only, why does the sphere look like a flat disk?',
            options: [
                { text: 'Every point gets the same color: the ambient term does not use the normal', correct: true, why: 'Yes. Shape shows when brightness changes with the direction the surface faces.' },
                { text: 'The normals are wrong', correct: false, why: 'The normals are fine (white arrows); this term just does not use them.' },
                { text: 'AMBIENT is too small', correct: false, why: 'A larger AMBIENT gives a brighter disk, but still a flat one.' },
            ],
        }],
    },
    {
        topic: 7,
        title: 'Diffuse: facing the light',
        text: `
<p>First, a light. Here it is <b>directional</b>, like the sun: so far
away that its light comes from the same direction everywhere. The unit
vector ${V('l')} points <em>toward</em> the light, and is the same for
every hit point.</p>
<p><b>Diffuse</b> light (Lambert's law): a surface facing the light gets
all of it; a surface at an angle θ gets cos θ of it, because the same
light is spread over more area. For unit vectors, cos θ = ${V('n')} ·
${V('l')}.</p>
<p>A surface facing away (${V('n')} · ${V('l')} &lt; 0) gets none:
<code>max(…, 0.0)</code> keeps the negative value from <em>removing</em>
light.</p>
<p>Turn the sun with the slider and watch the sphere.</p>`,
        eq: [
            `diffuse = max(${V('n')} · ${V('l')}, 0)`,
            `color = ${C('AMBIENT')} · ${C('hit.color')} + diffuse · ${C('hit.color')}`,
        ],
        live: (ctx) => {
            const h = ctx.sel.closest, sh = ctx.sel.shade;
            if (!h) return [`row ${ctx.sel.j}: misses → the sky`];
            return [
                `row ${ctx.sel.j} (${h.name}): ${V('n')} = ${fv(sh.n)}, &nbsp; ${V('l')} = ${fv(sh.l)}`,
                `${V('n')} · ${V('l')} = ${fmt(sh.ndotl)} → diffuse = ${fmt(sh.diffuse)} → color = ${fv(sh.color)}`,
            ];
        },
        code: { file: 'frag', highlight: [{ piece: 'uSun', from: 'uLightDir', to: 'uLightDir' }, { piece: 'shade' }] },
        diagram: { kind: 'camera', view: 'lit', objects: ['sphere', 'plane', 'tri'], select: true, hits: 'first', light: 'sun', vectors: true },
        image: { rowBand: true },
        controls: ['sun'],
        preset: { shade: 'diffuse' },
        checks: [
            {
                type: 'pickRow',
                prompt: 'Click the ray whose hit point gets the <em>most</em> diffuse light.',
                test: (j, ctx) => {
                    const vals = ctx.rows.map((r) => (r.shade ? r.shade.diffuse : -1));
                    return vals[j] >= 0 && vals[j] >= Math.max(...vals) - 1e-9;
                },
                right: 'Yes: there n points closest to l, so n · l is the largest.',
                wrong: 'Not the largest n · l. Look for the hit whose normal (white) points most nearly along l (yellow).',
            },
            {
                type: 'choice',
                prompt: 'Why must <b>n</b> and <b>l</b> both be unit length here?',
                options: [
                    { text: 'Only then is n · l the cosine of the angle between them', correct: true, why: 'Yes: n · l = |n| |l| cos θ, which is cos θ only when both lengths are 1.' },
                    { text: 'dot() only works on unit vectors', correct: false, why: 'It works on any vectors; but then the result is not just cos θ.' },
                    { text: 'They do not need to be', correct: false, why: 'A normal of length 2 would make that point twice as bright.' },
                ],
            },
        ],
    },
    {
        topic: 7,
        title: 'Specular: the highlight (Blinn–Phong)',
        text: `
<p>Shiny surfaces also have a <b>highlight</b>: a bright spot where the
light would reflect toward the eye. Blinn–Phong finds it with two more
unit vectors:</p>
<ul>
<li>${V('v')} = −${V('d')}: from the hit point toward the eye.</li>
<li>${V('h')} = normalize(${V('l')} + ${V('v')}): the <b>half vector</b>,
halfway between ${V('l')} and ${V('v')}.</li>
</ul>
<p>When ${V('n')} lines up with ${V('h')}, the surface is turned just
right to mirror the light into the eye. (${V('n')} · ${V('h')})<sup><i>s</i></sup>
is 1 there and drops off around it; a larger shininess <i>s</i> makes it
drop faster, so the highlight is smaller and sharper.</p>
<p>The highlight uses the light's color (white), not the object's: that
gives the plastic look.</p>`,
        eq: [
            `${V('v')} = −${V('d')}, &nbsp; ${V('h')} = normalize(${V('l')} + ${V('v')})`,
            `specular = (max(${V('n')} · ${V('h')}, 0))<sup><i>s</i></sup> (0 if diffuse = 0)`,
            `color = ${C('AMBIENT')} · ${C('hit.color')} + diffuse · ${C('hit.color')} + ${C('SPECULAR')} · specular · white`,
        ],
        live: (ctx) => {
            const h = ctx.sel.closest, sh = ctx.sel.shade;
            if (!h) return [`row ${ctx.sel.j}: misses → the sky`];
            return [
                `row ${ctx.sel.j} (${h.name}): ${V('h')} = ${fv(sh.h)}, &nbsp; ${V('n')} · ${V('h')} = ${fmt(sh.ndoth, 3)}`,
                `specular = ${fmt(Math.max(sh.ndoth, 0), 3)}<sup>${state.shininess}</sup> = ${fmt(sh.specular, 3)}`,
            ];
        },
        code: { file: 'frag', highlight: [{ piece: 'shade', from: 'vec3 v = -ray.dir', to: 'vec3 h = normalize' }, { piece: 'shade', from: 'float specular', to: 'vec3(1.0)' }] },
        diagram: { kind: 'camera', view: 'lit', objects: ['sphere', 'plane', 'tri'], select: true, hits: 'first', light: 'sun', vectors: 'h' },
        image: { rowBand: true },
        controls: ['shininess', 'sun'],
        preset: { shade: 'full' },
        checks: [
            {
                type: 'choice',
                prompt: 'You raise the shininess from 10 to 100. What happens to the highlight?',
                options: [
                    { text: 'It gets smaller and sharper', correct: true, why: 'Yes: a number below 1 to a higher power drops toward 0 faster, so only points with n very close to h stay bright.' },
                    { text: 'It gets bigger', correct: false, why: 'Try the slider: (n · h) is at most 1, and higher powers of it are smaller.' },
                    { text: 'It gets brighter in the middle', correct: false, why: 'At the center n · h = 1, and 1 to any power is 1: the peak stays the same.' },
                ],
            },
            {
                type: 'choice',
                prompt: 'Why is the highlight on the red sphere white?',
                options: [
                    { text: 'The specular term uses the light’s color, vec3(1.0), not hit.color', correct: true, why: 'Yes. Metals would tint it with their own color; plastic-like surfaces do not.' },
                    { text: 'The color is too bright and gets clipped', correct: false, why: 'Some clipping happens, but the term itself is white.' },
                    { text: 'Because of the ambient term', correct: false, why: 'Ambient is a fraction of the red color; it cannot add white.' },
                ],
            },
        ],
    },
    {
        topic: 7,
        title: 'The shaded scene',
        text: `
<p>That is the whole <code>shade()</code> for now: ambient + diffuse +
specular. <code>main()</code> calls it for the closest hit of each
pixel's ray.</p>
<p>The scene finally looks 3D. But move the sun and look under the
sphere: there is no shadow. <code>shade()</code> only looks at
${V('n')}, ${V('l')} and ${V('v')} at the hit point. It never asks
whether something is <em>between</em> the point and the light.
That is topic 8.</p>`,
        eq: [`color = ${C('AMBIENT')} · <i>c</i> + max(${V('n')} · ${V('l')}, 0) · <i>c</i> + ${C('SPECULAR')} · (${V('n')} · ${V('h')})<sup><i>s</i></sup>`],
        live: (ctx) => {
            const h = ctx.sel.closest, sh = ctx.sel.shade;
            if (!h) return [`row ${ctx.sel.j}: misses → the sky`];
            return [`row ${ctx.sel.j} (${h.name}): diffuse = ${fmt(sh.diffuse)}, specular = ${fmt(sh.specular, 3)} → color = ${fv(sh.color)}`];
        },
        code: { file: 'frag', highlight: [{ piece: 'shade' }, { piece: 'main7' }] },
        diagram: { kind: 'camera', view: 'lit', objects: ['sphere', 'plane', 'tri'], select: true, hits: 'first', light: 'sun', normals: true, dragSphere: true },
        image: { rowBand: true },
        controls: ['sun', 'shininess', 'radius', 'eyeY', 'res'],
        preset: { shade: 'full' },
        checks: [
            {
                type: 'choice',
                prompt: 'Turn the sun past 90°, so the light comes from behind the scene. Why does the triangle go dark?',
                options: [
                    { text: 'Its normal faces the camera, so n · l &lt; 0 and diffuse is 0', correct: true, why: 'Yes: only the ambient term is left. The light shines on its back.' },
                    { text: 'The sphere blocks the light', correct: false, why: 'Nothing blocks light yet: there are no shadows in this shader.' },
                    { text: 'The normal was flipped', correct: false, why: 'The normal still faces the ray (the camera); it is the light that moved behind.' },
                ],
            },
            {
                type: 'choice',
                prompt: 'Why is there no shadow under the sphere?',
                options: [
                    { text: 'shade() never checks whether something is between the hit point and the light', correct: true, why: 'Yes. Topic 8 adds that check: a shadow ray.' },
                    { text: 'The ground’s normal is wrong', correct: false, why: 'It is (0, 1, 0), which is right.' },
                    { text: 'Directional lights cannot make shadows', correct: false, why: 'They can (the sun does). This shader just does not test for them.' },
                ],
            },
        ],
    },

    // ================= Topic 8: shadow rays =================
    {
        topic: 8,
        title: 'A point light',
        text: `
<p>For shadows we change the light: from a sun to a <b>point light</b>, like
a lamp at the position <code>uLightPos</code>.</p>
<p>Now ${V('l')} is different at every hit point: it points from
${V('x')} toward the light, so the code computes it for each
${V('x')}. It also keeps <code>lightDist</code>, the distance to the
light: the next step needs it.</p>
<p>(A directional light is a point light that is infinitely far away:
then every ${V('l')} is the same.)</p>
<p>Drag the light, or move it out of the side view with the slider. The
image already has shadows; the next step explains them.</p>`,
        eq: [
            `${C('toLight')} = ${C('uLightPos')} − ${V('x')}, &nbsp; ${C('lightDist')} = |${C('toLight')}|`,
            `${V('l')} = ${C('toLight')} / ${C('lightDist')}`,
        ],
        live: (ctx) => {
            const h = ctx.sel.closest, sh = ctx.sel.shade;
            if (!h) return [`row ${ctx.sel.j}: misses → the sky`];
            return [
                `row ${ctx.sel.j} (${h.name}): ${V('x')} = ${fv(h.x)}, &nbsp; ${C('lightDist')} = ${fmt(sh.lightDist)}`,
                `${V('l')} = ${fv(sh.l)}, &nbsp; ${V('n')} · ${V('l')} = ${fmt(sh.ndotl)}`,
            ];
        },
        code: { file: 'frag', highlight: [{ piece: 'uLight', from: 'uLightPos', to: 'uLightPos' }, { piece: 'shade', from: 'vec3 x = rayAt', to: 'vec3 l = toLight' }] },
        diagram: { kind: 'camera', view: 'lit', objects: ['sphere', 'plane', 'tri'], select: true, hits: 'first', light: 'point', vectors: true, dragLight: true },
        image: { rowBand: true },
        controls: ['lightX'],
        preset: { shadowOffset: true, lightPos: [0, 4.4, -3.6] },
        checks: [
            {
                type: 'choice',
                prompt: 'Why is <b>l</b> computed inside shade() now, for each hit point?',
                options: [
                    { text: 'The light is at a point, so the direction toward it depends on where x is', correct: true, why: 'Yes. Click different rays: l changes from hit to hit.' },
                    { text: 'The light moves while the image is drawn', correct: false, why: 'It is fixed for the whole image (one uniform).' },
                    { text: 'GLSL cannot pass a vector as a uniform', correct: false, why: 'uLightPos itself is a vec3 uniform.' },
                ],
            },
            {
                type: 'choice',
                prompt: 'Why divide <code>toLight</code> by <code>lightDist</code> instead of calling normalize()?',
                options: [
                    { text: 'It gives the same unit vector, and the length is needed later anyway', correct: true, why: 'Yes: normalize() would compute the same length a second time.' },
                    { text: 'normalize() would give a different direction', correct: false, why: 'It gives exactly the same vector.' },
                    { text: 'To make l point away from the light', correct: false, why: 'Dividing by a positive number keeps the direction: l points toward the light.' },
                ],
            },
        ],
    },
    {
        topic: 8,
        title: 'The shadow ray',
        text: `
<p>Is the hit point ${V('x')} lit? Ask the scene: send a second ray, the
<b>shadow ray</b>, from ${V('x')} toward the light, and trace it with the
same <code>traceScene</code>.</p>
<p>If it hits something <em>closer than the light</em>
(<code>blocker.t &lt; lightDist</code>), that object blocks the light:
${V('x')} is in shadow and gets only ambient light. A hit beyond the
light does not count: the light is in front of it. This is the same idea
as <i>t</i><sub>max</sub> in topic 6.</p>
<p>Points that face away from the light (diffuse = 0) are dark anyway,
so the code returns early and skips their shadow ray.</p>
<p>Drag the light and watch the shadow rays.</p>`,
        eq: [
            `shadow ray: ${V('x')} + <i>t</i> ${V('l')}`,
            `in shadow if it hits something with <i>t</i> &lt; ${C('lightDist')} → color = ${C('AMBIENT')} · ${C('hit.color')}`,
        ],
        live: (ctx) => {
            const h = ctx.sel.closest, sh = ctx.sel.shade;
            if (!h) return [`row ${ctx.sel.j}: misses → the sky`];
            if (sh.diffuse <= 0) return [`row ${ctx.sel.j} (${h.name}): faces away from the light (n · l = ${fmt(sh.ndotl)}): no shadow ray, ambient only`];
            return [
                `row ${ctx.sel.j} (${h.name}): ${C('lightDist')} = ${fmt(sh.lightDist)}`,
                sh.inShadow
                    ? `shadow ray hits the ${sh.blocker.name} at <i>t</i> = ${fmt(sh.blocker.t)} &lt; ${fmt(sh.lightDist)} → <b>in shadow</b>`
                    : `shadow ray reaches the light → <b>lit</b>`,
            ];
        },
        code: { file: 'frag', highlight: [{ piece: 'shade', from: 'if (diffuse == 0.0)', to: 'return ambient;                   // in shadow' }] },
        diagram: { kind: 'camera', view: 'lit', objects: ['sphere', 'plane', 'tri'], select: true, hits: 'first', light: 'point', shadowRays: true, dragLight: true },
        image: { rowBand: true },
        controls: ['lightX'],
        preset: { shadowOffset: true, lightPos: [0, 4.4, -3.6] },
        checks: [
            {
                type: 'pickRow',
                prompt: 'Click a ray whose hit point is in shadow.',
                test: (j, ctx) => !!(ctx.rows[j].shade && ctx.rows[j].shade.inShadow),
                right: 'Yes: its shadow ray is blocked before it reaches the light.',
                wrong: 'That hit point is lit, faces away from the light, or the ray misses. Look for a red shadow ray.',
            },
            {
                type: 'choice',
                prompt: 'A shadow ray hits an object at <i>t</i> = 7, and the light is 5 away. Is the point in shadow?',
                options: [
                    { text: 'No: the object is beyond the light', correct: true, why: 'Yes: only blockers with t < lightDist are between x and the light.' },
                    { text: 'Yes: the shadow ray hit something', correct: false, why: 'The object is behind the light, so it cannot block it.' },
                ],
            },
            {
                type: 'choice',
                prompt: 'Why are the shadows not black?',
                options: [
                    { text: 'A point in shadow still gets the ambient term', correct: true, why: 'Yes: return ambient.' },
                    { text: 'The light gets through a little', correct: false, why: 'The blocked point gets no diffuse or specular light at all.' },
                ],
            },
        ],
    },
    {
        topic: 8,
        title: 'Shadow acne: start off the surface',
        text: `
<p>This version starts the shadow ray exactly at ${V('x')}. Look at the
image: the lit surfaces are covered in dark speckles. This is
<b>shadow acne</b>.</p>
<p>Why? ${V('x')} is computed in floating point, so it is rounded: often
a hair <em>below</em> the surface. Then the shadow ray hits the very
surface it starts on, at a tiny <i>t</i> &gt; 0, and the point is
“in shadow” of itself. Whether that happens depends on the rounding at
each point, so the pattern looks random.</p>
<p>The fix: start the shadow ray a tiny step off the surface,
${V('x')} + ε ${V('n')} (<code>EPSILON</code> = 0.001). ${V('n')} faces the
side the light is on here (diffuse &gt; 0), so the step goes outward.
Switch between the two versions.</p>`,
        eq: [
            `no offset: shadow ray from ${V('x')} &nbsp; → &nbsp; acne`,
            `offset: shadow ray from ${V('x')} + ε ${V('n')}, ε = ${C('EPSILON')} = 0.001`,
        ],
        code: { file: 'frag', highlight: [{ piece: 'shadowRay' }, { piece: 'epsilon' }] },
        diagram: { kind: 'camera', view: 'lit', objects: ['sphere', 'plane', 'tri'], select: true, hits: 'first', light: 'point', shadowRays: true },
        image: { rowBand: false },
        controls: ['offset', 'res'],
        preset: { shadowOffset: false, res: 'full', lightPos: [0, 4.4, -3.6] },
        checks: [
            {
                type: 'choice',
                prompt: 'Why is the shadow acne a random-looking pattern of speckles?',
                options: [
                    { text: 'Each point’s rounding error is different: some land below the surface, some above', correct: true, why: 'Yes. The ones below hit their own surface; the ones above do not.' },
                    { text: 'The light flickers', correct: false, why: 'The light is fixed; the pattern stays the same as long as nothing moves.' },
                    { text: 'The checkerboard texture', correct: false, why: 'The sphere and the triangle have no texture, and they get speckles too.' },
                ],
            },
            {
                type: 'choice',
                prompt: 'Why does the offset go along <b>n</b>?',
                options: [
                    { text: 'n points out of the surface on the light’s side, so x + ε n is just outside it', correct: true, why: 'Yes: off the surface, so the shadow ray cannot hit it at a tiny t.' },
                    { text: 'To make the shadows softer', correct: false, why: 'The shadows stay sharp: ε is far too small to move them visibly.' },
                    { text: 'Any direction would work', correct: false, why: 'A step into the surface (−n) would make the acne worse.' },
                ],
            },
        ],
    },
    {
        topic: 8,
        title: 'The scene with shadows',
        text: `
<p>Now every pixel traces up to two rays: the camera ray, and, if its
hit point faces the light, a shadow ray.</p>
<p>Move the light and the sphere. Watch the shadow on the ground, and
see when the sphere's shadow falls on the triangle. With the light low
behind the sphere, the shadow stretches toward you.</p>`,
        eq: [`each pixel: camera ray → closest hit → shadow ray toward the light → ambient only, or ambient + diffuse + specular`],
        live: (ctx) => {
            const h = ctx.sel.closest, sh = ctx.sel.shade;
            if (!h) return [`row ${ctx.sel.j}: misses → the sky`];
            const state_ = sh.diffuse <= 0 ? 'faces away (ambient only)' : sh.inShadow ? `in shadow of the ${sh.blocker.name}` : 'lit';
            return [`row ${ctx.sel.j} (${h.name}): ${state_} → color = ${fv(sh.color)}`];
        },
        code: { file: 'frag', highlight: [{ piece: 'shade' }] },
        diagram: { kind: 'camera', view: 'lit', objects: ['sphere', 'plane', 'tri'], select: true, hits: 'first', light: 'point', shadowRays: true, dragLight: true, dragSphere: true },
        image: { rowBand: true },
        controls: ['lightX', 'radius', 'eyeY', 'res'],
        preset: { shadowOffset: true },
        checks: [
            {
                type: 'pickRow',
                prompt: 'Click a ray whose hit point is lit: its shadow ray reaches the light.',
                test: (j, ctx) => !!(ctx.rows[j].shade && ctx.rows[j].shade.diffuse > 0 && !ctx.rows[j].shade.inShadow),
                right: 'Yes: nothing is between that point and the light.',
                wrong: 'Not that one: it is in shadow, faces away from the light, or misses.',
            },
            {
                type: 'choice',
                prompt: 'How many rays does one pixel trace now, at most?',
                options: [
                    { text: 'Two: the camera ray and one shadow ray', correct: true, why: 'Yes. With more lights, one shadow ray per light.' },
                    { text: 'One: shadows come from the light', correct: false, why: 'The shadow test is a second traceScene call, from the hit point.' },
                    { text: 'One per object in the scene', correct: false, why: 'traceScene tests all the objects with one ray.' },
                ],
            },
        ],
    },

    // ================= Topic 9: reflection =================
    {
        topic: 9,
        title: 'The mirror direction',
        text: `
<p>Now the sphere is partly a mirror. When a ray hits it, the eye also
sees what lies in the <b>reflected direction</b> ${V('r')}.</p>
<p>Split ${V('d')} into a part along ${V('n')} and a part along the
surface. A mirror turns the part along ${V('n')} around and keeps the
rest:</p>
<p style="text-align:center">${V('r')} = ${V('d')} − 2 (${V('d')} · ${V('n')}) ${V('n')}</p>
<p>(${V('d')} · ${V('n')}) ${V('n')} is the part along ${V('n')}.
Subtracting it once would leave only the part along the surface;
subtracting it twice turns it around. GLSL's built-in
<code>reflect(d, n)</code> computes the same thing.</p>
<p>Click rays that hit the sphere; the pink arrow is ${V('r')}.</p>`,
        eq: [`${V('r')} = ${V('d')} − 2 (${V('d')} · ${V('n')}) ${V('n')}`],
        live: (ctx) => {
            const p = ctx.sel.path, h = ctx.sel.closest;
            if (!h) return [`row ${ctx.sel.j}: misses → the sky`];
            if (h.mirror === 0) return [`row ${ctx.sel.j}: hits the ${h.name}, which is not a mirror: no reflected ray`];
            const d = ctx.sel.dir, dn = dot(d, h.n);
            const r = sub(d, mul(h.n, 2 * dn));
            const next = p.segs[1];
            return [
                `${V('d')} = ${fv(d)}, &nbsp; ${V('n')} = ${fv(h.n)}, &nbsp; ${V('d')} · ${V('n')} = ${fmt(dn)}`,
                `${V('r')} = ${fv(r)}, &nbsp; |${V('r')}| = ${fmt(len(r))}${next ? ' → it ' + (next.hit ? 'hits the ' + next.hit.name : 'sees the sky') : ''}`,
            ];
        },
        code: { file: 'frag', highlight: [{ piece: 'reflectDir' }, { piece: 'hitStruct', from: 'float mirror', to: 'float mirror' }, { piece: 'mirrorConsts', from: 'SPHERE_MIRROR', to: 'SPHERE_MIRROR' }] },
        diagram: { kind: 'camera', view: 'lit', objects: ['sphere', 'plane', 'tri'], select: true, hits: 'first', light: 'point', reflect: true },
        image: { rowBand: true },
        controls: [],
        preset: { maxDepth: 1, shadowOffset: true, row: 5 },
        checks: [
            {
                type: 'pickRow',
                prompt: 'Click a ray whose reflection off the sphere hits the ground.',
                test: (j, ctx) => {
                    const s = ctx.rows[j].path && ctx.rows[j].path.segs[1];
                    return !!(s && s.hit && s.hit.name === 'ground');
                },
                right: 'Yes: that part of the sphere shows the checkerboard.',
                wrong: 'Not that one: it does not hit the sphere, or its reflection goes somewhere else.',
            },
            {
                type: 'choice',
                prompt: '<b>d</b> is unit length. How long is <b>r</b>?',
                options: [
                    { text: 'Also 1: a mirror changes the direction, not the length', correct: true, why: 'Yes: the part along the surface stays, the part along n only changes sign.' },
                    { text: 'Shorter, because some light is absorbed', correct: false, why: 'Absorption is in the color (mirror = 0.6), not in the direction’s length.' },
                    { text: '2, because of the 2 in the formula', correct: false, why: 'Check |r| in the numbers above.' },
                ],
            },
        ],
    },
    {
        topic: 9,
        title: 'Recursion: what the reflected ray sees',
        text: `
<p>What color does the reflected ray see? Exactly what any ray sees: trace
it, find its closest hit, shade it. And if <em>that</em> hit is a mirror
too, trace its reflected ray, and so on.</p>
<p>So the color of a ray is defined using the color of another ray: a
<b>recursive</b> definition. With <i>m</i> = how much of a mirror the
surface is (0.6 for the sphere):</p>
<p style="text-align:center">color(ray) = (1 − <i>m</i>) · shade(hit) + <i>m</i> · color(reflected ray)</p>
<p>A recursion needs a stop. Here it is a <b>maximum depth</b>: after that
many bounces, the reflected part is dropped (it counts as black). The
reflected ray also starts at ${V('x')} + ε ${V('n')}, for the same reason
as the shadow ray.</p>`,
        eq: [
            `color(ray, depth) = (1 − <i>m</i>) · shade(ray, hit) + <i>m</i> · color(reflected ray, depth − 1)`,
            `at depth 0: color = (1 − <i>m</i>) · shade(ray, hit)`,
        ],
        live: (ctx) => {
            const p = ctx.sel.path;
            if (!p) return [];
            return p.segs.map((sg, k) => `ray ${k} (weight ${fmt(sg.weight)}): ${sg.hit ? sg.hit.name + (sg.hit.mirror ? ', mirror ' + fmt(sg.hit.mirror, 1) : '') : 'the sky'}`)
                .concat([`pixel color = ${fv(p.color)}`]);
        },
        code: { file: 'frag', highlight: [{ piece: 'main9', from: 'color += weight * (1.0', to: 'reflectDir(ray.dir' }] },
        diagram: { kind: 'camera', view: 'lit', objects: ['sphere', 'plane', 'tri'], select: true, hits: 'first', light: 'point', reflect: true },
        image: { rowBand: true },
        controls: ['depth'],
        preset: { maxDepth: 1 },
        checks: [
            {
                type: 'choice',
                prompt: 'Set the max depth to 0. Why does the sphere get darker?',
                options: [
                    { text: 'Its mirror part (60%) is dropped, so only 40% of its own shading is left', correct: true, why: 'Yes: (1 − 0.6) · shade, and nothing for the reflection.' },
                    { text: 'The light is turned off', correct: false, why: 'The ground and triangle do not change: only the mirror does.' },
                    { text: 'The normal flips', correct: false, why: 'The normal is the same; the reflected ray is just not traced.' },
                ],
            },
            {
                type: 'choice',
                prompt: 'Why does the reflected ray start at <b>x</b> + ε <b>n</b>, not at <b>x</b>?',
                options: [
                    { text: 'Otherwise it can hit the sphere it starts on, like shadow acne', correct: true, why: 'Yes: same rounding problem, same fix.' },
                    { text: 'To make the reflection blurry', correct: false, why: 'ε is far too small to blur anything.' },
                ],
            },
        ],
    },
    {
        topic: 9,
        title: 'No recursion in GLSL: a loop',
        text: `
<p>On the CPU we could write <code>trace()</code> as a function that calls
itself. GLSL <b>does not allow recursion</b>: a function may not call
itself (GPUs have no call stack for it).</p>
<p>So <code>main()</code> unrolls it into a loop. <code>weight</code> is
how much the current ray still counts toward the pixel. Each pass:</p>
<ol>
<li>trace the ray; if it misses, add weight × the sky and stop;</li>
<li>add weight × (1 − <i>m</i>) × the hit's own shading;</li>
<li>stop if the surface is not a mirror, or at the depth limit;</li>
<li>otherwise weight *= <i>m</i>, and the reflected ray becomes the ray.</li>
</ol>
<p>A GLSL loop needs a fixed upper limit, <code>MAX_BOUNCES</code>; the
slider's <code>uMaxDepth</code> ends it earlier with <code>break</code>.</p>`,
        eq: [
            `${C('color += weight * (1.0 - hit.mirror) * shade(ray, hit)')}`,
            `${C('weight *= hit.mirror')} → after <i>k</i> mirror bounces, weight = <i>m</i><sup><i>k</i></sup>`,
        ],
        live: (ctx) => {
            const p = ctx.sel.path;
            if (!p) return [];
            return p.segs.map((sg, k) => `bounce ${k}: weight = ${fmt(sg.weight)}, ${sg.hit ? 'hits the ' + sg.hit.name : 'the sky'}`);
        },
        code: { file: 'frag', highlight: [{ piece: 'main9' }, { piece: 'mirrorConsts', from: 'MAX_BOUNCES', to: 'MAX_BOUNCES' }] },
        diagram: { kind: 'camera', view: 'lit', objects: ['sphere', 'plane', 'tri'], select: true, hits: 'first', light: 'point', reflect: true },
        image: { rowBand: true },
        controls: ['depth'],
        preset: { maxDepth: 1 },
        checks: [
            {
                type: 'choice',
                prompt: 'Why is the reflection a loop and not a function that calls itself?',
                options: [
                    { text: 'GLSL does not allow a function to call itself', correct: true, why: 'Yes. A loop with a running weight computes the same sum.' },
                    { text: 'Loops are always faster', correct: false, why: 'On a CPU, recursion would be fine here. In GLSL it is simply not allowed.' },
                    { text: 'Only main() can call traceScene()', correct: false, why: 'Any function can: shade() calls it for the shadow ray.' },
                ],
            },
            {
                type: 'choice',
                prompt: 'A ray bounces off two mirrors, each with <i>m</i> = 0.6. How much does the third ray count?',
                options: [
                    { text: '0.36', correct: true, why: 'Yes: weight = 0.6 × 0.6.' },
                    { text: '1.2', correct: false, why: 'The weights multiply, they do not add: each mirror passes on only part.' },
                    { text: '0.6', correct: false, why: 'That is after one mirror. The second mirror multiplies by 0.6 again.' },
                ],
            },
        ],
    },
    {
        topic: 9,
        title: 'How deep? The finished ray tracer',
        text: `
<p>This is the whole ray tracer: one ray per pixel, the closest hit,
shading with a shadow ray, and reflections.</p>
<p>Move the depth slider from 0 to 5. From 0 to 1 the sphere changes a lot.
From 1 to 5, nothing changes. The sphere is <b>convex</b>: a ray
reflected off it leaves and never comes back to it. It hits the ground,
the triangle or the sky, none of which is a mirror, so the loop stops
there anyway.</p>
<p>Deeper bounces matter when mirrors face each other. Ideas to try on
your own: make the ground a mirror too, add a second sphere, or add
refraction for glass.</p>`,
        eq: [`each pixel: camera ray → closest hit → shade (with a shadow ray) → reflected ray → …`],
        live: (ctx) => {
            const p = ctx.sel.path;
            if (!p) return [];
            return [`row ${ctx.sel.j}: ${p.segs.length} ray${p.segs.length > 1 ? 's' : ''} traced (plus shadow rays) → color = ${fv(p.color)}`];
        },
        code: { file: 'frag', highlight: [{ piece: 'main9' }] },
        diagram: { kind: 'camera', view: 'lit', objects: ['sphere', 'plane', 'tri'], select: true, hits: 'first', light: 'point', reflect: true, dragLight: true, dragSphere: true },
        image: { rowBand: true },
        controls: ['depth', 'lightX', 'radius', 'eyeY', 'fov', 'res'],
        preset: { maxDepth: 3 },
        checks: [
            {
                type: 'choice',
                prompt: 'Why do max depth 1 and max depth 5 give the same image here?',
                options: [
                    { text: 'The only mirror is a convex sphere: a reflected ray never hits it again', correct: true, why: 'Yes. After one bounce the ray hits something that is not a mirror, and the loop stops.' },
                    { text: 'MAX_BOUNCES is 1', correct: false, why: 'It is 5; the loop could go on, but it breaks at a surface that is not a mirror.' },
                    { text: 'The reflections are too dark to see', correct: false, why: 'A second bounce would still count 0.36: easy to see. There just is none.' },
                ],
            },
            {
                type: 'pickRow',
                prompt: 'Click a ray that sees the sky in the sphere’s reflection.',
                test: (j, ctx) => {
                    const p = ctx.rows[j].path;
                    return !!(p && p.segs.length > 1 && !p.segs[p.segs.length - 1].hit);
                },
                right: 'Yes: it bounces off the sphere and misses everything.',
                wrong: 'Not that one: it does not hit the sphere, or its reflection hits something.',
            },
        ],
    },

    // ================= The end =================
    {
        kind: 'complete',
        title: 'Completed!',
        text: '',
        code: { file: 'frag', highlight: [] },
        diagram: { kind: 'none' },
        controls: [],
    },
];
