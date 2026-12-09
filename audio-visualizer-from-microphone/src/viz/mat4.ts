/** Minimal column-major 4x4 matrix helpers (as used by WebGL) for the 3D mode. */
export type Mat4 = Float32Array;

export function identity(): Mat4 {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

export function perspective(fovY: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovY / 2);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) / (near - far);
  m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  return m;
}

/** a * b (apply b first, then a). */
export function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += a[k * 4 + row] * b[col * 4 + k];
      out[col * 4 + row] = sum;
    }
  }
  return out;
}

export function translation(x: number, y: number, z: number): Mat4 {
  const m = identity();
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
}

export function rotationX(angle: number): Mat4 {
  const m = identity();
  m[5] = Math.cos(angle);
  m[6] = Math.sin(angle);
  m[9] = -Math.sin(angle);
  m[10] = Math.cos(angle);
  return m;
}

export function rotationY(angle: number): Mat4 {
  const m = identity();
  m[0] = Math.cos(angle);
  m[2] = -Math.sin(angle);
  m[8] = Math.sin(angle);
  m[10] = Math.cos(angle);
  return m;
}

/** Transforms the point (x, y, z, 1). */
export function transformPoint(m: Mat4, x: number, y: number, z: number): [number, number, number, number] {
  return [0, 1, 2, 3].map(r => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]) as [number, number, number, number];
}
