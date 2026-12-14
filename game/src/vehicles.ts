import * as T from 'three'

type Point = [number, number, number]

// Bake flat-shaded panels and trim into a single vertex-coloured draw.
export class Panels {
  private vertices: number[] = []
  private colors: number[] = []
  private tint = new T.Color()

  face(color: number, a: Point, b: Point, c: Point, d: Point) {
    this.tint.setHex(color)
    this.vertices.push(...a, ...b, ...c, ...a, ...c, ...d)
    for (let i = 0; i < 6; i++) this.colors.push(this.tint.r, this.tint.g, this.tint.b)
  }

  box(color: number, x: number, y: number, z: number, w: number, h: number, l: number) {
    const a = x - w / 2,
      b = x + w / 2,
      u = y + h / 2,
      v = y - h / 2,
      f = z - l / 2,
      r = z + l / 2
    this.face(color, [a, v, r], [b, v, r], [b, u, r], [a, u, r])
    this.face(color, [a, v, f], [b, v, f], [b, u, f], [a, u, f])
    this.face(color, [a, u, f], [b, u, f], [b, u, r], [a, u, r])
    this.face(color, [a, v, f], [b, v, f], [b, v, r], [a, v, r])
    for (const i of [a, b]) this.face(color, [i, v, f], [i, v, r], [i, u, r], [i, u, f])
  }

  mesh() {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    return new T.Mesh(geometry, new T.MeshBasicMaterial({vertexColors: true, side: T.DoubleSide}))
  }
}

export function makeCar(paint: number, player = false) {
  const p = new Panels()
  const black = 0x06091b,
    rim = 0x60688e,
    led = player ? 0x54ffff : 0xffb237
  const shade = (amount: number) => new T.Color(paint).multiplyScalar(amount).getHex()
  // Cross sections run from splitter (-Z) through the wheel arches to the rear deck.
  const sections = [
    [-1.92, 0.85, 0.46],
    [-1.56, 0.98, 0.63],
    [-1.14, 1, 0.72],
    [-0.65, 0.95, 0.69],
    [0.48, 0.96, 0.71],
    [1.1, 1.04, 0.79],
    [1.62, 1, 0.77],
    [1.81, 0.94, 0.68],
  ]
  for (const s of [-1, 1]) {
    const profile = ([z, w, h]: number[]): Point[] => [
      [0, h, z],
      [s * w * 0.74, h, z],
      [s * w * 0.95, h + 0.035, z],
      [s * w, h - 0.08, z],
      [s * w, 0.34, z],
      [s * w * 0.93, 0.16, z],
      [0, 0.16, z],
    ]
    const colors = [paint, shade(0.72), shade(1.6), shade(0.32), black, black]
    for (let i = 1; i < sections.length; i++) {
      const a = profile(sections[i - 1]),
        b = profile(sections[i])
      colors.forEach((color, j) => p.face(color, a[j], a[j + 1], b[j + 1], b[j]))
    }
    p.face(0x192344, [s * 0.83, 0.65, -0.95], [s * 0.61, 1.16, -0.24], [s * 0.59, 1.14, 0.5], [s * 0.83, 0.71, 1.18])
    p.face(paint, [s * 0.59, 1.14, 0.5], [s * 0.68, 1.13, 0.48], [s * 0.89, 0.77, 1.27], [s * 0.73, 0.77, 1.27])
    if (player) {
      const a = s * 0.055,
        b = s * 0.195
      p.face(black, [a, 1.177, -0.25], [b, 1.177, -0.25], [b, 1.157, 0.51], [a, 1.157, 0.51])
      p.face(black, [a, 0.795, 1.22], [b, 0.795, 1.22], [b, 0.775, 1.62], [a, 0.775, 1.62])
      p.face(black, [a, 0.775, 1.62], [b, 0.775, 1.62], [b, 0.685, 1.81], [a, 0.685, 1.81])
    }
    p.box(black, s * 0.96, 0.74, -0.69, 0.23, 0.09, 0.17)
    p.box(led, s * 0.98, 0.19, 0, 0.055, 0.042, 1.92)
    for (const z of [-1.18, 1.17]) {
      const circle = (i: number, radius: number, x: number): Point => [
        s * x,
        0.35 + Math.sin((i * Math.PI) / 8) * radius,
        z + Math.cos((i * Math.PI) / 8) * radius,
      ]
      for (let i = 0; i < 16; i++) {
        p.face(
          black,
          circle(i, 0.35, 0.77),
          circle(i, 0.35, 1.055),
          circle(i + 1, 0.35, 1.055),
          circle(i + 1, 0.35, 0.77),
        )
        p.face(black, circle(i, 0.35, 1.055), circle(i + 1, 0.35, 1.055), circle(i + 1, 0, 1.055), circle(i, 0, 1.055))
        p.face(
          i % 2 ? rim : 0x26283f,
          circle(i, 0.24, 1.06),
          circle(i + 1, 0.24, 1.06),
          circle(i + 1, 0.08, 1.06),
          circle(i, 0.08, 1.06),
        )
      }
    }
    p.box(0xf0ffff, s * 0.58, 0.42, -1.935, 0.49, 0.075, 0.04)
    p.box(black, s * 0.62, 0.87, 1.53, 0.062, 0.32, 0.13)
    p.box(paint, s * 0.967, 1.03, 1.54, 0.055, 0.16, 0.32)
    p.box(0xff1246, s * 0.63, 0.553, 1.835, 0.55, 0.123, 0.034)
    p.box(0xffd2ca, s * 0.63, 0.575, 1.858, 0.49, 0.038, 0.02)
    p.box(0xff245d, s * 0.865, 0.49, 1.853, 0.06, 0.15, 0.018)
    p.box(rim, s * 0.705, 0.236, 1.84, 0.265, 0.134, 0.05)
    p.box(black, s * 0.705, 0.236, 1.87, 0.23, 0.106, 0.02)
    p.box(led, s * 0.705, 0.236, 1.89, 0.19, 0.044, 0.02)
    for (const x of [0.2, 0.42]) p.box(0x272a46, s * x, 0.2, 1.84, 0.035, 0.16, 0.12)
  }
  p.face(0x415283, [-0.84, 0.67, -1], [0.84, 0.67, -1], [0.61, 1.16, -0.24], [-0.61, 1.16, -0.24])
  p.face(paint, [-0.65, 1.17, -0.25], [0.65, 1.17, -0.25], [0.65, 1.15, 0.51], [-0.65, 1.15, 0.51])
  p.face(0x101534, [-0.6, 1.15, 0.51], [0.6, 1.15, 0.51], [0.74, 0.77, 1.32], [-0.74, 0.77, 1.32])
  for (let i = 0; i < 5; i++) p.box(0x344669, 0, 1.122 - i * 0.07, 0.59 + i * 0.15, 1.2 + i * 0.05, 0.02, 0.04)
  p.box(black, 0, 0.31, -1.91, 1.68, 0.31, 0.03)
  p.box(black, 0, 0.415, 1.805, 1.85, 0.51, 0.038)
  p.box(shade(0.56), 0, 0.38, 1.832, 1.86, 0.078, 0.03)
  p.box(0xff1749, 0, 0.57, 1.84, 1.63, 0.029, 0.02)
  p.box(black, 0, 1.028, 1.54, 1.95, 0.066, 0.236)
  p.box(led, 0, 1.047, 1.665, 1.91, 0.024, 0.016)
  p.box(led, 0, 0.454, 1.86, 0.18, 0.042, 0.02)
  return p.mesh()
}
