# Ray tracing, step by step: notes

## 2026-11-29: planned, phase 1 built

Request: a step-by-step guide to ray tracing covering, in order: what a
ray is (x = p + t d) and how rays relate to the camera and projection
plane; ray–sphere, ray–plane and ray–triangle intersection; shading at
the hit point; shadow rays; recursion. Each topic with visuals,
equations and WebGL 2 code.

Decisions, asked in a dialog:
- Code view: "built so far": the shader grows topic by topic, and the
  live image matches the code shown.
- Ray–triangle: plane hit + three cross-product edge tests.
- Recursion: reflection only; refraction is an extension.
- Checks: clicks and choices in each topic (no typed answers).

Plan: build in three phases, with a hand test and commit after each.
1. Layout, navigation, topics 1–3 (ray, camera, sphere). Done.
2. Topics 4–6 (plane, triangle, closest hit).
3. Topics 7–9 (shading, shadows, reflection), plus closing checks.

Phase 1 built: index.html, index.js, shaders.js, stages.js, CLAUDE.md,
this file. 14 steps (4 + 5 + 5). Linked from the root index.html and
learning-tools/README.md. Checked in Chrome through a local server: all
steps load without console errors, the topic 2 and 3 shaders compile, a
`pickRow` click works. Dragging was not tried by hand.

Phase 2 notes for later: the scene uniforms (one sphere) will need to
become a small scene (sphere(s), ground plane, triangle); `main3` and
`uSphere` have until = 99 and will probably be replaced.

## 2026-11-29: topic 2 expanded

- Step 2.1 now says plainly that the ray tracer is the fragment shader,
  and why (no ray tracing API or compute shaders in WebGL 2; it runs once
  per pixel and outputs a color; independent rays run in parallel on the
  GPU). A second check asks why.
- The single camera-frame step became four (asked in a dialog): the
  inputs (eye, look-at, up), w, u, v. Each has its own equation, live
  numbers and checks (w for a simple case; w × up; looking straight up;
  v's length; v vs. up).
- New: a small 3D view of the frame on those four steps (asked in the
  dialog), because the side view can only show u as ⊙. Oblique
  projection from behind the camera; w points at the viewer and looks
  short (the caption says so). Rotating it by drag was offered and not
  chosen.
- Topic 2 is now 8 steps; 17 steps in all.

## 2026-11-29: "follow one pixel" (old step 2.7 split in three)

The instructor found the pixel → plane step confusing and wanted it to
use the code's terms. Offered: follow one pixel through the code, with
three layouts; chosen: B, three steps.
- 2.7 where is it in the image: pixel = gl_FragCoord.xy (the center),
  pixel / uResolution as a fraction.
- 2.8 a and b: − 0.5 centers it, × planeW / planeH scales to the plane.
- 2.9 the point s: the walk uEye → −w → a u → b v, drawn in the 3D view
  with the plane and its 16 × 12 pixels.
- Students click a pixel in the image (16 × 12 on these steps); new check
  type `pickPixel`. Number lines (x → a or y → b) show one value through
  each operation, with the dot in the same place on every line.
- Code highlights can now mark an expression inside a line (`span`).
- 2.6 now uses planeH / planeW / uResolution in place of h, width, W/H.
- Topic 2 is 10 steps; 19 steps in all.

## 2026-11-30: phase 1 committed (a2fa2c9); phase 2 and the completion page

Decisions, asked in a dialog: the completion page unlocks when every
check is right (retries allowed); it shows name + date + topics + first-
try score + a render, downloadable as a PNG, with progress saved in the
browser; topic 6 starts with the wrong image ("last object tested wins");
the inside test is shown face on with a draggable point.

Built:
- Shaders: hitPlane, checker, hitTriangle (plane + 3 edge tests), Hit,
  traceScene (naive and closest variants), main4/5/6. The topic 3
  constants moved to their own piece.
- Topics 4 (4 steps), 5 (5 steps), 6 (4 steps); 32 steps plus the
  completion page.
- Side view: ground (with q, n, x − q), the triangle's slice, hits colored
  by object, all hits on the selected ray, the plane met behind the eye,
  the triangle's plane with inside/outside markers. New face-on view.
- New check type `pickPoint` (face-on view). New controls: ground height,
  "which hit wins".
- Saved progress (localStorage), stable answer keys, first-try tracking,
  the completion page and its PNG.

Checked in Chrome: every step loads without console errors, all shaders
compile (topics 2–6, both topic 6 variants), a face-on click answers its
check, progress survives a reload, the PNG is generated. Test progress
was cleared afterwards.

## 2026-11-30: phase 2 pushed (97a344d); phase 3 built

Decisions, asked in a dialog: a directional light for shading, then a
point light for shadows (so the shadow ray's limit, lightDist, repeats
topic 6's tMax idea); only the sphere reflects; build all three topics,
then review.

Built:
- Shaders: Hit gets a normal (topic 7) and a mirror amount (topic 9);
  shade() in three versions for topic 7 (ambient / diffuse / full), one
  with a point light and shadow ray from topic 8; shadowRay() with and
  without the offset (the acne version); reflectDir() and a bounce loop
  in main() with uMaxDepth.
- Topics 7 (5 steps), 8 (4), 9 (4); 45 steps plus the completion page,
  75 checks.
- Side view: normals at the hits, the sun's parallel light, a draggable
  point light, n / l / v / h at the selected hit, shadow rays (blocked
  ones red with ✗), the selected ray's bounces. A taller view ('lit').
- Controls: sun angle, shininess, light x, shadow-ray start, max depth.

Checked in Chrome: every step loads without console warnings, all six new
shader versions compile, every new click check has at least one right
row with the step's preset, shadow acne is visible without the offset,
the certificate shows 9 topics and a render with reflections. Test
progress was cleared. The default point light was moved from
(0, 4, −5) to (0, 4.4, −3.6): from behind, the sphere's visible side was
dark.
