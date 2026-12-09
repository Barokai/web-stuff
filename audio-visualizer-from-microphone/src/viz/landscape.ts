import { schemeRgb, type ColorScheme } from './colors';
import { SpectrumHistory } from './history';
import { multiply, perspective, rotationX, rotationY, translation } from './mat4';

const VERTEX = `
attribute vec3 position;
attribute vec3 color;
uniform mat4 mvp;
varying vec3 vColor;
void main() {
  vColor = color;
  gl_Position = mvp * vec4(position, 1.0);
}`;
const FRAGMENT = `
precision mediump float;
varying vec3 vColor;
void main() { gl_FragColor = vec4(vColor, 1.0); }`;

/** 3D mode: a slowly rotating landscape of the last spectra, rendered with WebGL into an offscreen canvas. */
export class Landscape {
  private readonly canvas = document.createElement('canvas');
  private gl: WebGLRenderingContext | null;
  private program: WebGLProgram | null = null;
  private buffer: WebGLBuffer | null = null;
  private mvp: WebGLUniformLocation | null = null;
  private angle = 0;
  readonly history = new SpectrumHistory(40, 64);

  constructor() {
    this.gl = this.canvas.getContext('webgl');
    if (this.gl) this.init(this.gl);
  }

  get supported(): boolean {
    return this.gl !== null && this.program !== null;
  }

  private init(gl: WebGLRenderingContext) {
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
    };
    const vs = compile(gl.VERTEX_SHADER, VERTEX);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT);
    if (!vs || !fs) return;
    const program = gl.createProgram()!;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    this.program = program;
    this.buffer = gl.createBuffer();
    this.mvp = gl.getUniformLocation(program, 'mvp');
    gl.enable(gl.DEPTH_TEST);
  }

  reset() {
    this.history.clear();
  }

  /** Renders the spectrum into the offscreen canvas and draws the result onto `target` (the visible 2D context). */
  draw(target: CanvasRenderingContext2D, data: Uint8Array, scheme: ColorScheme) {
    const gl = this.gl;
    if (!gl || !this.program) return;
    const { width, height } = target.canvas;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.history.push(data);
    this.angle += 0.004;

    const rows = this.history.rows;
    const cols = this.history.cols;
    const floatsPerVertex = 6;
    const vertices = new Float32Array(rows.length * cols * floatsPerVertex);
    let offset = 0;
    rows.forEach((row, r) => {
      for (let c = 0; c < cols; c++) {
        const h = row[c];
        const [red, green, blue] = schemeRgb(scheme, h);
        vertices.set([(c / (cols - 1) - 0.5) * 2, h * 0.9 - 0.4, (r / 40) * 2 - 1, red, green, blue], offset);
        offset += floatsPerVertex;
      }
    });

    gl.viewport(0, 0, width, height);
    gl.clearColor(0.07, 0.07, 0.07, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.program);
    const model = multiply(rotationX(0.5), rotationY(Math.sin(this.angle) * 0.8));
    const matrix = multiply(perspective(Math.PI / 3, width / height, 0.1, 20), multiply(translation(0, 0, -3), model));
    gl.uniformMatrix4fv(this.mvp, false, matrix);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
    const stride = floatsPerVertex * 4;
    const position = gl.getAttribLocation(this.program, 'position');
    const color = gl.getAttribLocation(this.program, 'color');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(color);
    gl.vertexAttribPointer(color, 3, gl.FLOAT, false, stride, 12);
    for (let r = 0; r < rows.length; r++) gl.drawArrays(gl.LINE_STRIP, r * cols, cols);

    // Drawn right after rendering, so the drawing buffer is still valid.
    target.drawImage(this.canvas, 0, 0);
  }
}
