// =====================================================================
//  Ray tracing guide: the shaders, built up topic by topic
// =====================================================================
//
// The ray tracer runs in a WebGL 2 fragment shader. The program grows
// as the guide goes: topic 2 adds the camera, topic 3 the sphere, and
// so on. Each topic's shader is the pieces below whose range
// [from, until] contains that topic, in this order.
//
// A piece with a short range is replaced later. For example, main() in
// topic 2 colors each pixel by its ray's direction; topic 3's main()
// draws the sphere instead.
//
// The shaders are JavaScript strings, not .glsl files, so the page works
// when opened by double-clicking (browsers block fetch() on file://).
// The "language=GLSL" and "/* glsl */" markers turn on GLSL syntax
// highlighting in JetBrains IDEs and VS Code.
//
// Variants: some topics have more than one version of the shader, so the
// image can show one idea at a time. A piece with a variant is used only
// in that version; pieces without a variant are always used.
//   topic 6: 'naive' (wrong on purpose: the last object tested wins) or
//            'closest'
//   topic 7: 'ambient', 'diffuse' or 'full' (the shading terms so far)
//   topic 8: 'noOffset' (shadow acne, on purpose) or 'closest'
// Every other topic uses 'closest'.
//
// GLSL comments here stay plain ASCII: some drivers reject other
// characters even inside comments.


// ---------------------------------------------------------------------
// The vertex shader: the same in every topic.
// It draws ONE triangle that covers the whole canvas, with no buffers.
// gl_VertexID (0, 1, 2) picks the corner. The corners are at x, y = -1
// and 3 in clip space, so the triangle covers the square from -1 to 1,
// the whole canvas, and the rest is clipped away.
// ---------------------------------------------------------------------
// language=GLSL
const VERTEX_SHADER_SOURCE = /* glsl */ `#version 300 es
// A full-canvas triangle, so the fragment shader runs once per pixel.
// No buffers: gl_VertexID (0, 1 or 2) picks the corner.
void main() {
    vec2 corners[3] = vec2[3](
        vec2(-1.0, -1.0),   // bottom left
        vec2( 3.0, -1.0),   // far to the right
        vec2(-1.0,  3.0)    // far above
    );
    gl_Position = vec4(corners[gl_VertexID], 0.0, 1.0);
}`;


// ---------------------------------------------------------------------
// The fragment shader's pieces.
// id:    the name steps use to highlight a piece
// from:  the first topic that has this piece
// until: the last topic that has it
// ---------------------------------------------------------------------
const FRAGMENT_PIECES = [
    {
        id: 'header', from: 1, until: 99,
        // language=GLSL
        code: /* glsl */ `#version 300 es
// Ray tracing fragment shader.
// It runs once for every pixel, and each run traces one ray.
precision highp float;

out vec4 fragColor;   // this pixel's color`,
    },
    {
        id: 'uCamera', from: 2, until: 99,
        // language=GLSL
        code: /* glsl */ `// The camera (set from JavaScript).
uniform vec2  uResolution;  // the canvas size in pixels: (W, H)
uniform vec3  uEye;         // the eye position e
uniform vec3  uTarget;      // the point the camera looks at
uniform float uFovY;        // the vertical field of view, in radians`,
    },
    {
        id: 'uSphere', from: 3, until: 99,
        // language=GLSL
        code: /* glsl */ `// The sphere (set from JavaScript).
uniform vec3  uSphereCenter;  // the center c
uniform float uSphereRadius;  // the radius r`,
    },
    {
        id: 'uPlane', from: 4, until: 99,
        // language=GLSL
        code: /* glsl */ `// The ground plane (set from JavaScript).
uniform vec3 uPlanePoint;   // a point q on the plane
uniform vec3 uPlaneNormal;  // its normal n`,
    },
    {
        id: 'uTriangle', from: 5, until: 99,
        // language=GLSL
        code: /* glsl */ `// The triangle (set from JavaScript), counterclockwise seen from the camera.
uniform vec3 uTriA;
uniform vec3 uTriB;
uniform vec3 uTriC;`,
    },
    {
        id: 'uSun', from: 7, until: 7,
        // language=GLSL
        code: /* glsl */ `// The light (set from JavaScript): a directional light, like the sun.
uniform vec3  uLightDir;    // the unit vector l, pointing TOWARD the light
uniform float uShininess;   // the highlight's shininess exponent`,
    },
    {
        id: 'uLight', from: 8, until: 99,
        // language=GLSL
        code: /* glsl */ `// The light (set from JavaScript): a point light, like a lamp.
uniform vec3  uLightPos;    // where the light is
uniform float uShininess;   // the highlight's shininess exponent`,
    },
    {
        id: 'uDepth', from: 9, until: 99,
        // language=GLSL
        code: /* glsl */ `uniform int uMaxDepth;      // how many times a ray may bounce`,
    },
    {
        id: 'ray', from: 1, until: 99,
        // language=GLSL
        code: /* glsl */ `// A ray: x(t) = origin + t * dir.
struct Ray {
    vec3 origin;  // the origin p: the point the ray starts from
    vec3 dir;     // the direction d (kept unit length, so t is a distance)
};

// The point at parameter t along the ray.
vec3 rayAt(Ray ray, float t) {
    return ray.origin + t * ray.dir;
}`,
    },
    {
        id: 'cameraRay', from: 2, until: 99,
        // language=GLSL
        code: /* glsl */ `const vec3 UP = vec3(0.0, 1.0, 0.0);  // the world's up direction

// The ray from the eye through the center of one pixel.
// pixel = gl_FragCoord.xy = (i + 0.5, j + 0.5) for column i, row j.
Ray cameraRay(vec2 pixel) {
    // The camera's frame: three unit vectors at right angles.
    vec3 w = normalize(uEye - uTarget);  // backward: the camera looks along -w
    vec3 u = normalize(cross(UP, w));    // right
    vec3 v = cross(w, u);                // up (already unit length)

    // The projection plane, at distance 1 in front of the eye.
    float planeH = 2.0 * tan(uFovY / 2.0);                    // its height
    float planeW = planeH * (uResolution.x / uResolution.y);  // height * aspect

    // How far right (a) and up (b) of the plane's center the pixel is.
    float a = (pixel.x / uResolution.x - 0.5) * planeW;
    float b = (pixel.y / uResolution.y - 0.5) * planeH;

    // The pixel's point s on the plane, and the ray through it.
    vec3 s = uEye + a * u + b * v - w;
    return Ray(uEye, normalize(s - uEye));
}`,
    },
    {
        id: 'background', from: 3, until: 99,
        // language=GLSL
        code: /* glsl */ `// What a ray that hits nothing sees: a sky, lighter near the horizon.
vec3 background(vec3 dir) {
    float k = 0.5 * (dir.y + 1.0);  // 0 straight down, 1 straight up
    return mix(vec3(0.85, 0.90, 1.00), vec3(0.35, 0.55, 0.90), k);
}`,
    },
    {
        id: 'consts', from: 3, until: 99,
        // language=GLSL
        code: /* glsl */ `const vec3  SPHERE_COLOR = vec3(0.90, 0.35, 0.25);
const float T_FAR = 1.0e30;  // tMax with no real limit`,
    },
    {
        id: 'triColor', from: 5, until: 99,
        // language=GLSL
        code: /* glsl */ `const vec3  TRIANGLE_COLOR = vec3(0.35, 0.75, 0.45);`,
    },
    {
        id: 'shadeConsts', from: 7, until: 99,
        // language=GLSL
        code: /* glsl */ `const float AMBIENT  = 0.2;  // how much light reaches everything
const float SPECULAR = 0.5;  // how bright the highlight is`,
    },
    {
        id: 'epsilon', from: 8, until: 99,
        // language=GLSL
        code: /* glsl */ `const float EPSILON = 1.0e-3;  // a tiny step off a surface`,
    },
    {
        id: 'mirrorConsts', from: 9, until: 99,
        // language=GLSL
        code: /* glsl */ `const float SPHERE_MIRROR = 0.6;  // the sphere reflects 60% of what it sees
const int   MAX_BOUNCES = 5;      // the loop's fixed limit (uMaxDepth <= 5)`,
    },
    {
        id: 'checker', from: 4, until: 99,
        // language=GLSL
        code: /* glsl */ `// A checkerboard on the ground, from the hit point's x and z.
vec3 checker(vec3 x) {
    float k = mod(floor(x.x) + floor(x.z), 2.0);  // 0 or 1, alternating
    return mix(vec3(0.85), vec3(0.35), k);
}`,
    },
    {
        id: 'hitSphere', from: 3, until: 99,
        // language=GLSL
        code: /* glsl */ `// Ray-sphere intersection.
// Returns true if the ray hits the sphere at some t with tMin < t < tMax,
// and puts the first such t in tHit.
bool hitSphere(Ray ray, vec3 center, float radius,
               float tMin, float tMax, out float tHit) {
    // Put x(t) into dot(x - c, x - c) = r^2 to get A t^2 + B t + C = 0.
    vec3  o = ray.origin - center;          // o = p - c
    float A = dot(ray.dir, ray.dir);        // dot(d, d), 1 for a unit d
    float B = 2.0 * dot(ray.dir, o);        // 2 dot(d, o)
    float C = dot(o, o) - radius * radius;  // dot(o, o) - r^2

    // The discriminant: < 0 no hit, = 0 one hit, > 0 two hits.
    float disc = B * B - 4.0 * A * C;
    if (disc < 0.0) return false;

    // The two roots, t1 <= t2: where the ray enters and leaves.
    float sq = sqrt(disc);
    float t1 = (-B - sq) / (2.0 * A);
    float t2 = (-B + sq) / (2.0 * A);

    // The first root in range is the hit the ray sees.
    if (t1 > tMin && t1 < tMax) { tHit = t1; return true; }
    if (t2 > tMin && t2 < tMax) { tHit = t2; return true; }
    return false;
}`,
    },
    {
        id: 'hitPlane', from: 4, until: 99,
        // language=GLSL
        code: /* glsl */ `// Ray-plane intersection: the plane through q with normal n.
// Returns true if the ray hits it at some t with tMin < t < tMax.
bool hitPlane(Ray ray, vec3 q, vec3 n,
              float tMin, float tMax, out float tHit) {
    float denom = dot(n, ray.dir);                // dot(n, d)
    if (abs(denom) < 1.0e-6) return false;        // parallel: no hit (and no divide by 0)
    float t = dot(n, q - ray.origin) / denom;     // t = dot(n, q - p) / dot(n, d)
    if (t <= tMin || t >= tMax) return false;     // behind the origin, or out of range
    tHit = t;
    return true;
}`,
    },
    {
        id: 'hitTriangle', from: 5, until: 99,
        // language=GLSL
        code: /* glsl */ `// Ray-triangle intersection: hit the triangle's plane, then check that
// the hit point is on the inner side of all three edges.
bool hitTriangle(Ray ray, vec3 A, vec3 B, vec3 C,
                 float tMin, float tMax, out float tHit) {
    vec3 n = cross(B - A, C - A);       // the triangle's normal (not unit length)

    // Step 1: hit the triangle's plane (through A, with normal n).
    float t;
    if (!hitPlane(ray, A, n, tMin, tMax, t)) return false;
    vec3 x = rayAt(ray, t);             // the hit point on the plane

    // Step 2: the edge tests. x is inside if it is on the inner side of
    // every edge: the cross product points the same way as n.
    if (dot(cross(B - A, x - A), n) < 0.0) return false;  // edge AB
    if (dot(cross(C - B, x - B), n) < 0.0) return false;  // edge BC
    if (dot(cross(A - C, x - C), n) < 0.0) return false;  // edge CA

    tHit = t;
    return true;
}`,
    },
    {
        id: 'hitStruct', from: 6, until: 6, variant: 'closest',
        // language=GLSL
        code: /* glsl */ `// What a ray hit: how far along it, and the color there.
struct Hit {
    float t;      // the distance along the ray
    vec3 color;   // the color at the hit point
};`,
    },
    {
        id: 'hitStruct', from: 7, until: 8,
        // language=GLSL
        code: /* glsl */ `// What a ray hit: how far along it, the color there, and the normal.
struct Hit {
    float t;      // the distance along the ray
    vec3 color;   // the color at the hit point
    vec3 normal;  // the unit normal there, facing the ray
};`,
    },
    {
        id: 'hitStruct', from: 9, until: 99,
        // language=GLSL
        code: /* glsl */ `// What a ray hit: how far along it, the color there, the normal, and
// how much of a mirror the surface is.
struct Hit {
    float t;       // the distance along the ray
    vec3 color;    // the color at the hit point
    vec3 normal;   // the unit normal there, facing the ray
    float mirror;  // 0 = not a mirror, 1 = a perfect mirror
};`,
    },
    {
        id: 'traceNaive', from: 6, until: 6, variant: 'naive',
        // language=GLSL
        code: /* glsl */ `// WRONG ON PURPOSE: test each object in turn, and let every hit
// overwrite the color. The object tested LAST wins, even if it is
// behind another one.
vec3 traceScene(Ray ray) {
    vec3 color = background(ray.dir);
    float t;
    if (hitSphere(ray, uSphereCenter, uSphereRadius, 0.0, T_FAR, t)) {
        color = SPHERE_COLOR;
    }
    if (hitPlane(ray, uPlanePoint, uPlaneNormal, 0.0, T_FAR, t)) {
        color = checker(rayAt(ray, t));
    }
    if (hitTriangle(ray, uTriA, uTriB, uTriC, 0.0, T_FAR, t)) {
        color = TRIANGLE_COLOR;
    }
    return color;
}`,
    },
    {
        id: 'traceScene', from: 6, until: 6, variant: 'closest',
        // language=GLSL
        code: /* glsl */ `// Test every object and keep the closest hit. Each test only accepts
// hits closer than the closest so far: tMax = best.t.
bool traceScene(Ray ray, out Hit best) {
    best.t = T_FAR;
    bool hitAnything = false;
    float t;
    if (hitSphere(ray, uSphereCenter, uSphereRadius, 0.0, best.t, t)) {
        best.t = t;
        best.color = SPHERE_COLOR;
        hitAnything = true;
    }
    if (hitPlane(ray, uPlanePoint, uPlaneNormal, 0.0, best.t, t)) {
        best.t = t;
        best.color = checker(rayAt(ray, t));
        hitAnything = true;
    }
    if (hitTriangle(ray, uTriA, uTriB, uTriC, 0.0, best.t, t)) {
        best.t = t;
        best.color = TRIANGLE_COLOR;
        hitAnything = true;
    }
    return hitAnything;
}`,
    },
    {
        id: 'traceScene', from: 7, until: 8,
        // language=GLSL
        code: /* glsl */ `// Test every object and keep the closest hit. Each test only accepts
// hits closer than the closest so far: tMax = best.t.
bool traceScene(Ray ray, out Hit best) {
    best.t = T_FAR;
    bool hitAnything = false;
    float t;
    if (hitSphere(ray, uSphereCenter, uSphereRadius, 0.0, best.t, t)) {
        best.t = t;
        best.color = SPHERE_COLOR;
        best.normal = (rayAt(ray, t) - uSphereCenter) / uSphereRadius;  // |x - c| = r, so unit
        hitAnything = true;
    }
    if (hitPlane(ray, uPlanePoint, uPlaneNormal, 0.0, best.t, t)) {
        best.t = t;
        best.color = checker(rayAt(ray, t));
        best.normal = normalize(uPlaneNormal);
        hitAnything = true;
    }
    if (hitTriangle(ray, uTriA, uTriB, uTriC, 0.0, best.t, t)) {
        best.t = t;
        best.color = TRIANGLE_COLOR;
        best.normal = normalize(cross(uTriB - uTriA, uTriC - uTriA));
        hitAnything = true;
    }
    // Turn the normal to face the ray: toward the side the ray came from.
    if (hitAnything && dot(best.normal, ray.dir) > 0.0) best.normal = -best.normal;
    return hitAnything;
}`,
    },
    {
        id: 'traceScene', from: 9, until: 99,
        // language=GLSL
        code: /* glsl */ `// Test every object and keep the closest hit. Each test only accepts
// hits closer than the closest so far: tMax = best.t.
bool traceScene(Ray ray, out Hit best) {
    best.t = T_FAR;
    bool hitAnything = false;
    float t;
    if (hitSphere(ray, uSphereCenter, uSphereRadius, 0.0, best.t, t)) {
        best.t = t;
        best.color = SPHERE_COLOR;
        best.normal = (rayAt(ray, t) - uSphereCenter) / uSphereRadius;  // |x - c| = r, so unit
        best.mirror = SPHERE_MIRROR;
        hitAnything = true;
    }
    if (hitPlane(ray, uPlanePoint, uPlaneNormal, 0.0, best.t, t)) {
        best.t = t;
        best.color = checker(rayAt(ray, t));
        best.normal = normalize(uPlaneNormal);
        best.mirror = 0.0;
        hitAnything = true;
    }
    if (hitTriangle(ray, uTriA, uTriB, uTriC, 0.0, best.t, t)) {
        best.t = t;
        best.color = TRIANGLE_COLOR;
        best.normal = normalize(cross(uTriB - uTriA, uTriC - uTriA));
        best.mirror = 0.0;
        hitAnything = true;
    }
    // Turn the normal to face the ray: toward the side the ray came from.
    if (hitAnything && dot(best.normal, ray.dir) > 0.0) best.normal = -best.normal;
    return hitAnything;
}`,
    },
    {
        id: 'shadowRay', from: 8, until: 99, variant: 'closest',
        // language=GLSL
        code: /* glsl */ `// The shadow ray: from the hit point x toward the light. It starts a
// tiny step off the surface, along n, so it cannot hit the surface it
// starts on (that would be shadow acne).
Ray shadowRay(vec3 x, vec3 n, vec3 l) {
    return Ray(x + EPSILON * n, l);
}`,
    },
    {
        id: 'shadowRay', from: 8, until: 8, variant: 'noOffset',
        // language=GLSL
        code: /* glsl */ `// NO OFFSET, ON PURPOSE: the shadow ray starts exactly at x. Rounding
// puts x a hair above or below the surface, so about half the shadow
// rays hit the surface they start on: shadow acne.
Ray shadowRay(vec3 x, vec3 n, vec3 l) {
    return Ray(x, l);
}`,
    },
    {
        id: 'shade', from: 7, until: 7, variant: 'ambient',
        // language=GLSL
        code: /* glsl */ `// The color at a hit point. So far: ambient light only.
vec3 shade(Ray ray, Hit hit) {
    return AMBIENT * hit.color;
}`,
    },
    {
        id: 'shade', from: 7, until: 7, variant: 'diffuse',
        // language=GLSL
        code: /* glsl */ `// The color at a hit point. So far: ambient + diffuse.
vec3 shade(Ray ray, Hit hit) {
    vec3 n = hit.normal;                  // unit, facing the ray
    vec3 l = uLightDir;                   // unit, toward the light
    float diffuse = max(dot(n, l), 0.0);  // cos of the angle; 0 if facing away
    return AMBIENT * hit.color + diffuse * hit.color;
}`,
    },
    {
        id: 'shade', from: 7, until: 7, variant: 'full',
        // language=GLSL
        code: /* glsl */ `// The color at a hit point: ambient + diffuse + specular (Blinn-Phong).
vec3 shade(Ray ray, Hit hit) {
    vec3 n = hit.normal;                  // unit, facing the ray
    vec3 l = uLightDir;                   // unit, toward the light
    vec3 v = -ray.dir;                    // unit, toward the eye
    vec3 h = normalize(l + v);            // the half vector, between l and v

    float diffuse = max(dot(n, l), 0.0);  // cos of the angle; 0 if facing away
    float specular = 0.0;
    if (diffuse > 0.0) specular = pow(max(dot(n, h), 0.0), uShininess);

    return AMBIENT * hit.color              // ambient
         + diffuse * hit.color              // diffuse
         + SPECULAR * specular * vec3(1.0); // specular: the light's color, white
}`,
    },
    {
        id: 'shade', from: 8, until: 99,
        // language=GLSL
        code: /* glsl */ `// The color at a hit point, lit by a point light, with a shadow ray.
vec3 shade(Ray ray, Hit hit) {
    vec3 x = rayAt(ray, hit.t);           // the hit point
    vec3 n = hit.normal;                  // unit, facing the ray
    vec3 toLight = uLightPos - x;
    float lightDist = length(toLight);    // how far away the light is
    vec3 l = toLight / lightDist;         // unit, toward the light (new for each x)

    vec3 ambient = AMBIENT * hit.color;
    float diffuse = max(dot(n, l), 0.0);
    if (diffuse == 0.0) return ambient;   // facing away: no shadow ray needed

    // Is anything between x and the light? Only a hit CLOSER than the
    // light blocks it.
    Hit blocker;
    if (traceScene(shadowRay(x, n, l), blocker) && blocker.t < lightDist) {
        return ambient;                   // in shadow: ambient only
    }

    vec3 v = -ray.dir;                    // unit, toward the eye
    vec3 h = normalize(l + v);            // the half vector
    float specular = pow(max(dot(n, h), 0.0), uShininess);
    return ambient + diffuse * hit.color + SPECULAR * specular * vec3(1.0);
}`,
    },
    {
        id: 'main2', from: 2, until: 2,
        // language=GLSL
        code: /* glsl */ `void main() {
    Ray ray = cameraRay(gl_FragCoord.xy);

    // For now, show each pixel's ray direction as a color:
    // 0.5 * d + 0.5 maps each component from [-1, 1] to [0, 1].
    fragColor = vec4(0.5 * ray.dir + 0.5, 1.0);
}`,
    },
    {
        id: 'main3', from: 3, until: 3,
        // language=GLSL
        code: /* glsl */ `void main() {
    Ray ray = cameraRay(gl_FragCoord.xy);

    // Hit: the sphere's color (no shading yet). Miss: the sky.
    float t;
    if (hitSphere(ray, uSphereCenter, uSphereRadius, 0.0, T_FAR, t)) {
        fragColor = vec4(SPHERE_COLOR, 1.0);
    } else {
        fragColor = vec4(background(ray.dir), 1.0);
    }
}`,
    },
    {
        id: 'main4', from: 4, until: 4,
        // language=GLSL
        code: /* glsl */ `void main() {
    Ray ray = cameraRay(gl_FragCoord.xy);

    // The plane alone, for now (topic 6 puts the scene together).
    float t;
    if (hitPlane(ray, uPlanePoint, uPlaneNormal, 0.0, T_FAR, t)) {
        fragColor = vec4(checker(rayAt(ray, t)), 1.0);
    } else {
        fragColor = vec4(background(ray.dir), 1.0);
    }
}`,
    },
    {
        id: 'main5', from: 5, until: 5,
        // language=GLSL
        code: /* glsl */ `void main() {
    Ray ray = cameraRay(gl_FragCoord.xy);

    // The triangle alone, for now (topic 6 puts the scene together).
    float t;
    if (hitTriangle(ray, uTriA, uTriB, uTriC, 0.0, T_FAR, t)) {
        fragColor = vec4(TRIANGLE_COLOR, 1.0);
    } else {
        fragColor = vec4(background(ray.dir), 1.0);
    }
}`,
    },
    {
        id: 'mainNaive', from: 6, until: 6, variant: 'naive',
        // language=GLSL
        code: /* glsl */ `void main() {
    Ray ray = cameraRay(gl_FragCoord.xy);
    fragColor = vec4(traceScene(ray), 1.0);
}`,
    },
    {
        id: 'main6', from: 6, until: 6, variant: 'closest',
        // language=GLSL
        code: /* glsl */ `void main() {
    Ray ray = cameraRay(gl_FragCoord.xy);

    // The closest hit's color, or the sky if the ray hits nothing.
    Hit hit;
    if (traceScene(ray, hit)) {
        fragColor = vec4(hit.color, 1.0);
    } else {
        fragColor = vec4(background(ray.dir), 1.0);
    }
}`,
    },
    {
        id: 'main7', from: 7, until: 8,
        // language=GLSL
        code: /* glsl */ `void main() {
    Ray ray = cameraRay(gl_FragCoord.xy);

    // The closest hit, lit by shade(); or the sky.
    Hit hit;
    if (traceScene(ray, hit)) {
        fragColor = vec4(shade(ray, hit), 1.0);
    } else {
        fragColor = vec4(background(ray.dir), 1.0);
    }
}`,
    },
    {
        id: 'reflectDir', from: 9, until: 99,
        // language=GLSL
        code: /* glsl */ `// The mirror direction: d with its part along n turned around.
// (GLSL's built-in reflect(d, n) computes the same thing.)
vec3 reflectDir(vec3 d, vec3 n) {
    return d - 2.0 * dot(d, n) * n;
}`,
    },
    {
        id: 'main9', from: 9, until: 99,
        // language=GLSL
        code: /* glsl */ `void main() {
    Ray ray = cameraRay(gl_FragCoord.xy);

    // GLSL has no recursion, so the bounces are a loop. weight is how
    // much the current ray still counts toward this pixel's color.
    vec3 color = vec3(0.0);
    float weight = 1.0;
    for (int bounce = 0; bounce <= MAX_BOUNCES; bounce++) {
        Hit hit;
        if (!traceScene(ray, hit)) {
            color += weight * background(ray.dir);    // the sky: done
            break;
        }
        // The surface's own light, for the part that is not mirror.
        color += weight * (1.0 - hit.mirror) * shade(ray, hit);

        // Stop at a surface that is not a mirror, or at the depth limit.
        if (hit.mirror == 0.0 || bounce == uMaxDepth) break;

        // Follow the reflected ray. What it sees counts mirror times as much.
        weight *= hit.mirror;
        vec3 x = rayAt(ray, hit.t);
        ray = Ray(x + EPSILON * hit.normal, reflectDir(ray.dir, hit.normal));
    }
    fragColor = vec4(color, 1.0);
}`,
    },
];


// The fragment shader for one topic (and variant: 'closest' or 'naive'):
// its text, and where each piece is.
// Returns { lines: [...], pieces: { id: { start, end, from } } } with
// 1-based, inclusive line numbers.
function buildFragmentShader(topic, variant = 'closest') {
    const lines = [];
    const pieces = {};
    for (const piece of FRAGMENT_PIECES) {
        if (topic < piece.from || topic > piece.until) continue;
        if (piece.variant && piece.variant !== variant) continue;
        if (lines.length > 0) lines.push('');           // a blank line between pieces
        const pieceLines = piece.code.split('\n');
        const start = lines.length + 1;
        lines.push(...pieceLines);
        pieces[piece.id] = { start, end: lines.length, from: piece.from };
    }
    return { lines, pieces };
}
