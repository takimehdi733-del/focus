import { useEffect, useRef } from 'react'
import { audio } from '../lib/audio'
import type { AudioEnergy } from '../lib/audio'

const VERTEX_SHADER = `
attribute vec3 aPos;
attribute vec2 aGrid;

uniform mat4 uProj;
uniform mat4 uView;
uniform float uTime;
uniform float uPointScale;
uniform float uAudio;
uniform float uBass;
uniform float uTreble;

varying float vFade;
varying float vBright;
varying float vDepth;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

void main() {
  vec3 p = aPos;

  float n1 = noise(aGrid * 0.085 + vec2(uTime * 0.065, uTime * 0.04));
  float n2 = noise(aGrid * 0.24 - vec2(uTime * 0.04, -uTime * 0.02));
  float n3 = noise(aGrid * 0.7 + vec2(uTime * 0.02, 0.0));

  p.y += (n1 - 0.5) * (7.4 + uBass * 9.5);
  p.y += (n2 - 0.5) * (2.2 + uTreble * 3.4);
  p.y += sin(aGrid.x * 0.26 + uTime * 0.5) * (0.55 + uBass * 0.55);
  p.y += sin(aGrid.y * 0.3 - uTime * 0.32) * (0.35 + uAudio * 0.45);
  p.x += (n3 - 0.5) * (1.1 + uTreble * 2.6);
  p.z += (n2 - 0.5) * (1.8 + uTreble * 2.9);

  float radius = length(aPos.xz);
  float ripple = sin(radius * 0.42 - uTime * 1.7);
  p.y += ripple * uBass * 1.9 * smoothstep(30.0, 0.0, radius);
  p.y += uAudio * 1.4
    * sin(aGrid.x * 0.18 + uTime * 0.9)
    * sin(aGrid.y * 0.21 - uTime * 0.7);

  vec4 mv = uView * vec4(p, 1.0);
  vDepth = max(0.1, -mv.z);
  vFade = smoothstep(38.0, 12.0, length(p.xz));
  vBright = 0.35 + 0.65 * noise(aGrid * 0.55 + vec2(uTime * 0.05, 2.0))
    + uAudio * 0.45;

  gl_Position = uProj * mv;
  gl_PointSize = clamp(
    uPointScale * (20.0 / vDepth) * (1.0 + uAudio * 1.15 + uBass * 0.5),
    1.0,
    8.0
  );
}
`

const POINT_FRAGMENT = `
precision mediump float;

varying float vFade;
varying float vBright;
varying float vDepth;

void main() {
  vec2 centered = gl_PointCoord - 0.5;
  float distanceToCenter = length(centered);
  if (distanceToCenter > 0.5) discard;
  float edge = smoothstep(0.5, 0.08, distanceToCenter);
  float alpha = edge * vFade * vBright * 0.6;
  gl_FragColor = vec4(vec3(1.0), alpha);
}
`

const LINE_FRAGMENT = `
precision mediump float;

uniform highp float uAudio;

varying float vFade;
varying float vBright;
varying float vDepth;

void main() {
  gl_FragColor = vec4(vec3(1.0), vFade * (0.075 + uAudio * 0.075));
}
`

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)
  if (!shader) throw new Error('Unable to create shader')
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader)
    gl.deleteShader(shader)
    throw new Error(`Shader compile failed: ${log ?? 'unknown'}`)
  }
  return shader
}

function buildProgram(gl: WebGLRenderingContext, fragmentSource: string): WebGLProgram {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource)
  const program = gl.createProgram()
  if (!program) throw new Error('Unable to create program')
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program)
    gl.deleteProgram(program)
    throw new Error(`Program link failed: ${log ?? 'unknown'}`)
  }
  return program
}

function perspective(out: Float32Array, fov: number, aspect: number, near: number, far: number) {
  const f = 1 / Math.tan(fov / 2)
  out.fill(0)
  out[0] = f / aspect
  out[5] = f
  out[10] = (far + near) / (near - far)
  out[11] = -1
  out[14] = (2 * far * near) / (near - far)
}

function lookAt(
  out: Float32Array,
  eye: [number, number, number],
  center: [number, number, number],
  up: [number, number, number],
) {
  let z0 = eye[0] - center[0]
  let z1 = eye[1] - center[1]
  let z2 = eye[2] - center[2]
  let length = Math.hypot(z0, z1, z2) || 1
  z0 /= length
  z1 /= length
  z2 /= length

  let x0 = up[1] * z2 - up[2] * z1
  let x1 = up[2] * z0 - up[0] * z2
  let x2 = up[0] * z1 - up[1] * z0
  length = Math.hypot(x0, x1, x2) || 1
  x0 /= length
  x1 /= length
  x2 /= length

  const y0 = z1 * x2 - z2 * x1
  const y1 = z2 * x0 - z0 * x2
  const y2 = z0 * x1 - z1 * x0

  out[0] = x0
  out[1] = y0
  out[2] = z0
  out[3] = 0
  out[4] = x1
  out[5] = y1
  out[6] = z1
  out[7] = 0
  out[8] = x2
  out[9] = y2
  out[10] = z2
  out[11] = 0
  out[12] = -(x0 * eye[0] + x1 * eye[1] + x2 * eye[2])
  out[13] = -(y0 * eye[0] + y1 * eye[1] + y2 * eye[2])
  out[14] = -(z0 * eye[0] + z1 * eye[1] + z2 * eye[2])
  out[15] = 1
}

export function ParticleMesh() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    let gl: WebGLRenderingContext
    try {
      const context = canvas.getContext('webgl', {
        antialias: false,
        alpha: false,
        depth: false,
        powerPreference: 'high-performance',
      })
      if (!context) throw new Error('WebGL unavailable')
      gl = context
    } catch {
      canvas.classList.add('is-fallback')
      return
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const mobile = window.innerWidth < 760
    const nx = mobile ? 68 : 96
    const nz = mobile ? 50 : 64
    const spacing = mobile ? 0.78 : 0.64

    const positions = new Float32Array(nx * nz * 3)
    const grids = new Float32Array(nx * nz * 2)
    const indices: number[] = []

    for (let j = 0; j < nz; j += 1) {
      for (let i = 0; i < nx; i += 1) {
        const index = j * nx + i
        positions[index * 3] = (i - (nx - 1) / 2) * spacing
        positions[index * 3 + 1] = 0
        positions[index * 3 + 2] = (j - (nz - 1) / 2) * spacing
        grids[index * 2] = i
        grids[index * 2 + 1] = j
      }
    }

    for (let j = 0; j < nz; j += 1) {
      for (let i = 0; i < nx - 1; i += 1) {
        const index = j * nx + i
        indices.push(index, index + 1)
      }
    }
    for (let j = 0; j < nz - 1; j += 1) {
      for (let i = 0; i < nx; i += 1) {
        const index = j * nx + i
        indices.push(index, index + nx)
      }
    }

    const indexData = new Uint16Array(indices)

    const positionBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW)

    const gridBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, gridBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, grids, gl.STATIC_DRAW)

    const indexBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indexData, gl.STATIC_DRAW)

    let pointProgram: WebGLProgram
    let lineProgram: WebGLProgram
    try {
      pointProgram = buildProgram(gl, POINT_FRAGMENT)
      lineProgram = buildProgram(gl, LINE_FRAGMENT)
    } catch (error) {
      console.error(error)
      canvas.classList.add('is-fallback')
      return
    }

    const pointLocations = {
      pos: gl.getAttribLocation(pointProgram, 'aPos'),
      grid: gl.getAttribLocation(pointProgram, 'aGrid'),
      proj: gl.getUniformLocation(pointProgram, 'uProj'),
      view: gl.getUniformLocation(pointProgram, 'uView'),
      time: gl.getUniformLocation(pointProgram, 'uTime'),
      scale: gl.getUniformLocation(pointProgram, 'uPointScale'),
      audio: gl.getUniformLocation(pointProgram, 'uAudio'),
      bass: gl.getUniformLocation(pointProgram, 'uBass'),
      treble: gl.getUniformLocation(pointProgram, 'uTreble'),
    }
    const lineLocations = {
      pos: gl.getAttribLocation(lineProgram, 'aPos'),
      grid: gl.getAttribLocation(lineProgram, 'aGrid'),
      proj: gl.getUniformLocation(lineProgram, 'uProj'),
      view: gl.getUniformLocation(lineProgram, 'uView'),
      time: gl.getUniformLocation(lineProgram, 'uTime'),
      scale: gl.getUniformLocation(lineProgram, 'uPointScale'),
      audio: gl.getUniformLocation(lineProgram, 'uAudio'),
      bass: gl.getUniformLocation(lineProgram, 'uBass'),
      treble: gl.getUniformLocation(lineProgram, 'uTreble'),
    }

    const projection = new Float32Array(16)
    const view = new Float32Array(16)
    const eye: [number, number, number] = [0, 11.5, 27]
    const center: [number, number, number] = [0, -2, 0]
    const up: [number, number, number] = [0, 1, 0]

    let width = 1
    let height = 1
    let dpr = 1

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      gl.viewport(0, 0, canvas.width, canvas.height)
      perspective(projection, (55 * Math.PI) / 180, width / Math.max(1, height), 0.1, 200)
    }
    resize()

    let pointerX = 0
    let pointerY = 0
    let targetX = 0
    let targetY = 0

    const onPointerMove = (event: PointerEvent) => {
      targetX = (event.clientX / window.innerWidth) * 2 - 1
      targetY = (event.clientY / window.innerHeight) * 2 - 1
    }
    const onPointerLeave = () => {
      targetX = 0
      targetY = 0
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', onPointerLeave)
    window.addEventListener('resize', resize)

    let frame = 0
    let lastTime = performance.now()
    let elapsed = 0
    const speed = reducedMotion ? 0.18 : 1
    const reactivity = reducedMotion ? 0.25 : 1
    const energy: AudioEnergy = { level: 0, bass: 0, mid: 0, treble: 0 }
    let audioLevel = 0
    let audioBass = 0
    let audioTreble = 0

    const render = (now: number) => {
      frame = window.requestAnimationFrame(render)
      const delta = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now

      if (document.hidden) return

      elapsed += delta * 0.42 * speed
      pointerX += (targetX - pointerX) * 0.035
      pointerY += (targetY - pointerY) * 0.035

      audio.readEnergy(energy)
      const ease = 1 - Math.exp(-delta * 10)
      const levelTarget = Math.min(1, Math.pow(energy.level, 0.8) * 1.15) * reactivity
      const bassTarget = Math.min(1, Math.pow(energy.bass, 0.8) * 1.15) * reactivity
      const trebleTarget = Math.min(1, Math.pow(energy.treble, 0.8) * 1.25) * reactivity
      audioLevel += (levelTarget - audioLevel) * ease
      audioBass += (bassTarget - audioBass) * ease
      audioTreble += (trebleTarget - audioTreble) * ease

      eye[0] = Math.sin(elapsed * 0.09) * 1.3 + pointerX * 3.1
      eye[1] = 11.5 + pointerY * 1.7 + Math.cos(elapsed * 0.06) * 0.4
      eye[2] = 27
      lookAt(view, eye, center, up)

      gl.clearColor(0, 0, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.disable(gl.DEPTH_TEST)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)

      gl.useProgram(pointProgram)
      gl.uniformMatrix4fv(pointLocations.proj, false, projection)
      gl.uniformMatrix4fv(pointLocations.view, false, view)
      gl.uniform1f(pointLocations.time, elapsed)
      gl.uniform1f(pointLocations.scale, dpr * 1.55)
      gl.uniform1f(pointLocations.audio, audioLevel)
      gl.uniform1f(pointLocations.bass, audioBass)
      gl.uniform1f(pointLocations.treble, audioTreble)

      gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
      gl.enableVertexAttribArray(pointLocations.pos)
      gl.vertexAttribPointer(pointLocations.pos, 3, gl.FLOAT, false, 0, 0)
      gl.bindBuffer(gl.ARRAY_BUFFER, gridBuffer)
      gl.enableVertexAttribArray(pointLocations.grid)
      gl.vertexAttribPointer(pointLocations.grid, 2, gl.FLOAT, false, 0, 0)
      gl.drawArrays(gl.POINTS, 0, nx * nz)

      gl.useProgram(lineProgram)
      gl.uniformMatrix4fv(lineLocations.proj, false, projection)
      gl.uniformMatrix4fv(lineLocations.view, false, view)
      gl.uniform1f(lineLocations.time, elapsed)
      gl.uniform1f(lineLocations.scale, dpr * 1.55)
      gl.uniform1f(lineLocations.audio, audioLevel)
      gl.uniform1f(lineLocations.bass, audioBass)
      gl.uniform1f(lineLocations.treble, audioTreble)

      gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
      gl.enableVertexAttribArray(lineLocations.pos)
      gl.vertexAttribPointer(lineLocations.pos, 3, gl.FLOAT, false, 0, 0)
      gl.bindBuffer(gl.ARRAY_BUFFER, gridBuffer)
      gl.enableVertexAttribArray(lineLocations.grid)
      gl.vertexAttribPointer(lineLocations.grid, 2, gl.FLOAT, false, 0, 0)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
      gl.drawElements(gl.LINES, indexData.length, gl.UNSIGNED_SHORT, 0)
    }
    frame = window.requestAnimationFrame(render)

    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('resize', resize)
      gl.deleteBuffer(positionBuffer)
      gl.deleteBuffer(gridBuffer)
      gl.deleteBuffer(indexBuffer)
      gl.deleteProgram(pointProgram)
      gl.deleteProgram(lineProgram)
    }
  }, [])

  return <canvas ref={canvasRef} className="mesh" aria-hidden="true" />
}
