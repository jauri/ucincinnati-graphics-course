# Tool: Ray tracing, step by step (ray-tracing-guided)

A step-by-step guide to ray tracing. The ray tracer is a WebGL 2
fragment shader that grows topic by topic ("built so far"). History is
in `NOTES.md`.

**Main teaching point: a ray tracer asks, for each pixel, what the ray
from the eye through that pixel hits first, and colors the pixel from
there.**

## Topics
1. What is a ray: x(t) = p + t d, t < 0 behind, unit d makes t a distance.
2. Camera and projection plane (10 steps): one ray per pixel, in the
   fragment shader (and why: no ray tracing API or compute shaders in
   WebGL 2; independent rays run in parallel); the camera's inputs (eye,
   look-at, up: up fixes the roll); w = normalize(e − target), backward;
   u = normalize(up × w) (order, why normalize, looking straight up
   breaks it); v = w × u (why not up); planeH = 2 tan(θ/2) at distance
   1, planeW = planeH · aspect; then three "follow one pixel" steps
   (click a pixel in the 16 × 12 image): pixel = gl_FragCoord.xy and
   pixel / uResolution; − 0.5 and × planeW / planeH give a and b; the
   walk s = uEye − w + a u + b v; then d = normalize(s − e). The image
   shows 0.5 d + 0.5. The frame steps and the "s" step add a small 3D
   view (oblique, from behind the camera).
3. Ray–sphere: the sphere equation, substituting the ray (A, B, C), the
   discriminant, choosing t1 / t2 in (tMin, tMax), the flat sphere.
4. Ray–plane (4 steps): point + normal, t = n·(q − p)/(n·d), the
   parallel and behind cases, the checkerboard ground (uses rayAt).
5. Ray–triangle (5 steps): n = (B − A) × (C − A); hit the plane; one
   edge test, then all three, in a face-on view with a draggable point x
   (checks: click points); the triangle in the image.
6. Closest hit (4 steps): starts with a deliberately wrong shader ("the
   last object tested wins", a toggle), then tMax = best.t, the Hit
   struct, the whole scene.
7. Shading (5 steps): the normal at the hit (flipped to face the ray);
   then shade() one term at a time, each its own shader version:
   ambient, + diffuse max(n·l, 0) with a directional light (sun angle
   slider), + Blinn–Phong specular (shininess slider); the shaded scene
   (no shadows yet).
8. Shadow rays (4 steps): a point light (l and lightDist per hit; drag
   the light, x slider); the shadow ray (blocker.t < lightDist); shadow
   acne (a toggle between the no-offset and x + EPSILON n versions); the
   scene with shadows.
9. Reflection (4 steps): r = d − 2(d·n)n (only the sphere is a mirror,
   0.6); the recursive definition; GLSL has no recursion, so main() is a
   loop with a weight; the depth slider (why 1 and 5 look the same: a
   convex mirror never sees itself). Refraction is an extension.
Completed: a final page that unlocks when every check is answered right
(retries allowed). Students type their name and download a PNG with the
date, topics, first-try score and a render of their scene.

## Files
- `index.html`: the layout (code | explanation | pictures; stacks on
  narrower screens) and all CSS.
- `shaders.js`: the vertex shader, and the fragment shader as pieces,
  each with a topic range [from, until] and, in topics 6-8, a variant
  (listed at the top of the file; `variantFor` in index.js picks it).
  Some ids have several pieces with different ranges (`hitStruct`,
  `traceScene`, `shade`, `shadowRay`): only one is in any topic. `buildFragmentShader(topic, variant)` joins the
  pieces for one topic.
- `stages.js`: all content: `TOPICS`, `STEPS` (text, equations, live
  equations, code highlights, diagram flags, controls, presets, checks).
  Its header documents every field and the `ctx` object.
- `index.js`: the engine, in 11 sections (vector math, state, ray tracing
  in JS, side view coordinates / drawing (5b: 3D frame view, 5c: number
  lines, 5d: triangle face on) / input, live WebGL 2 image, code panel,
  step panel, saved progress and the completion page, navigation).

## Rules for this tool
- Content changes go in `stages.js`; shader changes go in `shaders.js`.
- The JS math in `index.js` section 3 must match the shader (same
  formulas, same names where possible), so the diagram and equations
  show what the shader computes.
- Steps name highlighted lines by a piece id plus snippets, never line
  numbers. A missing snippet is reported in the console.
- GLSL comments stay ASCII (some drivers reject other characters).
- The side view is the plane x = 0 (y up, −z right, x out of the screen).
  Its rays are the 12 rows' rays through the middle column; the sphere's
  center stays at x = 0 so the slice shows its true radius.
- No scores during the guide and no typed answers: checks are choices or
  clicks (`pickRow`, `pickPixel`, `pickPoint`). The only typing is the
  student's name on the completion page.
- Progress (answers, steps seen, name) is saved in localStorage under
  `rayTracingGuide.v1`, keyed by each step's topic and **title**:
  renaming a step's title drops saved answers for it.
- The scene: sphere (0, 0, −4) r 1, ground y = −1 (slider), triangle
  A (−2.5, −1, −7), B (2.5, −1, −7), C (0, 2.2, −7) (`TRI`). Everything
  crosses x = 0 so the side view can show it. Topic 7's sun direction
  stays in the plane x = 0; the point light starts at (0, 4.4, −3.6) and
  its x slider moves it out of the side view (the diagram then draws it
  at its y, z and says so).
- The shading constants (AMBIENT, SPECULAR, EPSILON, SPHERE_MIRROR,
  colors) are in both shaders.js and index.js section 3: keep them equal.
- The diagram's shadow rays always use the offset: JavaScript's doubles
  do not show shadow acne. Only the image shows it.
- From 2.6 on, topic 2's text and equations use the code's names
  (`planeW`, `uResolution.x`, `pixel.x`, …, via `C()` in stages.js), not
  separate math symbols. Highlights can mark one expression in a line
  (`span`).
- Use "fragment" for what the shader runs on; "pixel" for the image.
  Here each pixel gets exactly one fragment (one full-canvas triangle).

## Open issues
- Not yet tried by a person: dragging p, d, the sphere and the triangle
  point by hand; clicking pixels in the image; downloading the PNG.
- Phase 3 (topics 7–9) pushed 2026-11-30 (d04b8de), not yet reviewed by the
  instructor. Dragging the light by hand not tried.
