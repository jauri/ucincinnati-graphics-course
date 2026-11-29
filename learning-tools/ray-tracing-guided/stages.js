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
//               'res', 'radius'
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
];
