import * as T from 'three'
import {Panels} from './vehicles'

function texture(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

function randomSequence() {
  let state = 71
  return () => (state = (state * 16807) % 2147483647) / 2147483647
}

function sky() {
  const random = randomSequence()
  return texture(1536, 1024, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 500)
    g.addColorStop(0, '#080c2d')
    g.addColorStop(0.52, '#493283')
    g.addColorStop(0.76, '#e660ad')
    g.addColorStop(1, '#ffaf87')
    c.fillStyle = g
    c.fillRect(0, 0, 1536, 1024)
    for (let i = 0; i < 500; i++) {
      c.fillStyle = '#cbeaff99'
      c.fillRect(random() * 1536, random() * 325, 2, 2)
    }
    c.save()
    c.beginPath()
    c.arc(768, 313, 102, 0, Math.PI * 2)
    c.shadowBlur = 70
    c.shadowColor = '#ff9062'
    c.fillStyle = '#ff926b'
    c.fill()
    c.clip()
    const sun = c.createLinearGradient(0, 211, 0, 415)
    sun.addColorStop(0, '#fffbc4')
    sun.addColorStop(1, '#ff588f')
    c.fillStyle = sun
    c.fillRect(660, 200, 220, 220)
    c.fillStyle = '#df5da2'
    for (let i = 0; i < 8; i++) c.fillRect(660, 309 + i * 14, 220, i + 1)
    c.restore()
    for (let layer = 0; layer < 3; layer++) {
      for (let x = 0; x < 1536; x += 12 + random() * 27) {
        const y = 385 + layer * 45 - random() * (65 + Math.abs(x - 768) * 0.34)
        c.fillStyle = ['#87468b', '#503478', '#28235a'][layer]
        c.fillRect(x, y, 41, 570 - y)
        c.fillRect(x + 5, y - 18, 2, 30)
        c.fillStyle = '#ffadcd'
        c.fillRect(x + 5, y - 18, 2, 3)
        for (let j = y + 6; j < 460; j += 7) if (random() > 0.45) c.fillRect(x + 3, j, 14, 2)
      }
    }
  })
}

function asphalt() {
  const random = randomSequence()
  const map = texture(1024, 1024, (c) => {
    const gradient = c.createLinearGradient(0, 0, 1024, 0)
    for (const [x, color] of [
      '#277ab1',
      '#19325e',
      '#121934',
      '#292344',
      '#191835',
      '#32204f',
      '#361f54',
      '#973e85',
    ].entries())
      gradient.addColorStop(x / 7, color)
    c.fillStyle = gradient
    c.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 22000; i++) {
      c.fillStyle = random() > 0.47 ? '#02071c38' : '#adbfff15'
      c.fillRect(random() * 1024, random() * 1024, random() * 6, random() * 14)
    }
    for (const x of [24, 1000]) {
      c.fillStyle = '#e2fcff'
      c.fillRect(x - 3, 0, 6, 1024)
      c.fillStyle = x < 512 ? '#19faff' : '#ff50ce'
      for (let y = 0; y < 1024; y += 64) c.fillRect(x - 9, y, 18, 36)
    }
    for (const x of [277, 512, 747]) {
      c.fillStyle = '#acd1ff'
      for (let y = 0; y < 1024; y += 512) c.fillRect(x - 4, y, 8, 180)
    }
    c.fillStyle = '#070c2244'
    for (let y = 0; y < 1024; y += 256) c.fillRect(0, y, 1024, 3)
  })
  map.wrapT = T.RepeatWrapping
  map.repeat.y = 10
  map.anisotropy = 4
  return map
}

function facade(lit: boolean) {
  const random = randomSequence()
  return texture(256, 512, (c) => {
    c.fillStyle = lit ? '#193464' : '#101431'
    c.fillRect(0, 0, 256, 512)
    for (let y = 4; y < 512; y += 16) {
      c.fillStyle = lit ? '#224c70' : '#1e2143'
      c.fillRect(0, y, 256, 12)
      for (let x = 4; x < 256; x += 16) {
        const r = random()
        c.fillStyle = lit
          ? r > 0.68
            ? '#ffe3a1'
            : r > 0.28
              ? '#59efff'
              : '#23658b'
          : r > 0.94
            ? '#ab98ff'
            : r > 0.8
              ? '#3972a4'
              : '#101632'
        c.fillRect(x, y + 2, 11, 7)
      }
    }
    for (let x = 0; x < 256; x += 64) {
      c.fillStyle = '#0a102b'
      c.fillRect(x, 0, 4, 512)
    }
  })
}

export function glowMap() {
  return texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.38, '#ffffff88')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}

export function buildCity(scene: T.Scene) {
  const random = randomSequence()
  const backdrop = sky()
  scene.background = backdrop
  scene.fog = new T.Fog(0x9753a0, 14, 126)
  const roadMap = asphalt()
  const road = new T.Mesh(new T.PlaneGeometry(16, 160), new T.MeshBasicMaterial({map: roadMap}))
  road.rotation.x = -Math.PI / 2
  road.position.z = -66
  scene.add(road)
  const walls = [false, true].map((lit) => new T.MeshBasicMaterial({map: facade(lit)}))
  const tower = new T.BoxGeometry()
  const sign = new T.PlaneGeometry(4.1, 1.56)
  const signs = ['NOVA', 'APEX', 'SYNC', 'VOLT'].map(
    (word, i) =>
      new T.MeshBasicMaterial({
        map: texture(512, 192, (c) => {
          const ink = i % 2 ? '#ff59c6' : '#35faff'
          c.fillStyle = '#0a0d26'
          c.fillRect(0, 0, 512, 192)
          c.strokeStyle = ink
          c.lineWidth = 10
          c.strokeRect(5, 5, 502, 182)
          c.fillStyle = '#fff'
          c.shadowBlur = 22
          c.shadowColor = ink
          c.font = 'italic 1000 122px Arial'
          c.textAlign = 'center'
          c.fillText(word, 256, 140)
        }),
      }),
  )
  const glow = glowMap()
  const pools = [0x00bfff, 0xff289b, 0x31ffb9].map(
    (color) =>
      new T.MeshBasicMaterial({
        color,
        map: glow,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        opacity: 0.65,
      }),
  )
  const poolGeometry = new T.PlaneGeometry(7, 17)
  // One instance buffer per power state for all 32 tower facades.
  const towers = walls.map((material) => {
    const mesh = new T.InstancedMesh(tower, material, 32)
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
    return mesh
  })
  const matrix = new T.Matrix4()
  const blocks = Array.from({length: 8}, (_, i) => {
    const group = new T.Group()
    const trim = new Panels()
    const power = new Panels()
    const buildings: T.Matrix4[] = []
    const reflections: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = []
    for (const s of [-1, 1]) {
      const neon = s < 0 ? 0x26faff : 0xff40b9
      for (let j = 0; j < 2; j++) {
        const h = 6 + random() * 22,
          x = s * (13 + random() * 3),
          z = j * 9 - 4.5
        buildings.push(new T.Matrix4().makeScale(8, h, 8.4).setPosition(x, h / 2, z))
        trim.box(0x111332, x, h + 0.45, z, 5, 0.9, 5)
        trim.box(neon, x, h, z, 8.1, 0.12, 8.5)
        trim.box(neon, x - s * 4.03, h / 2, z + 4.1, 0.09, h, 0.09)
        trim.box(0x282453, x + s * 7, 12, z, 7, 24 + random() * 20, 8)
        power.box(0xffcd74, x - s * 4.08, 3, z, 0.12, 0.22, 8.5)
        power.box(0x51ffdf, x, 4, z, 8.25, 0.15, 8.55)
      }
      const board = new T.Mesh(sign, signs[(i * 2 + (s > 0 ? 1 : 0)) % 4])
      board.position.set(s * 9.8, 4.8 + (i % 3), 1)
      board.rotation.y = -s * 0.7
      group.add(board)
      trim.box(0x111935, s * 8.25, 0.39, 0, 0.75, 0.78, 18)
      trim.box(neon, s * 7.86, 0.64, 0, 0.06, 0.095, 18)
      trim.box(0x596388, s * 7.86, 0.17, 0, 0.06, 0.06, 18)
      for (let j = -8; j <= 8; j += 2) trim.box(0x80ace3, s * 7.83, 0.4, j, 0.06, 0.12, 0.55)
      trim.box(0x08142e, s * 8.25, 3, 5, 0.21, 6, 0.24)
      trim.box(0x172046, s * 7.22, 6, 5, 2.28, 0.18, 0.32)
      trim.box(0xe6ffff, s * 7.05, 5.91, 5, 1.95, 0.08, 0.33)
      trim.box(neon, s * 8.12, 3.6, 5, 0.055, 4.7, 0.12)
      power.box(0x64ffdc, s * 7.81, 0.81, 0, 0.11, 0.14, 18)
      power.box(0xffea97, s * 7.9, 3, -4, 0.16, 6, 0.16)
      for (const z of [-6, -4, -2]) {
        for (const y of [1.24, 1.68]) {
          const dy = y < 1.5 ? 0.22 : -0.22
          trim.face(
            neon,
            [s * 7.92, y, z],
            [s * 7.92, y + dy, z - 0.7],
            [s * 7.92, y + dy, z - 0.35],
            [s * 7.92, y, z + 0.35],
          )
        }
      }
      const pool = new T.Mesh(poolGeometry, pools[s < 0 ? 0 : 1])
      pool.rotation.x = -Math.PI / 2
      pool.position.set(s * 6.3, 0.012, 0)
      reflections.push(pool)
      group.add(pool)
    }
    const lights = power.mesh()
    lights.visible = false
    group.add(trim.mesh(), lights)
    group.position.z = -18 * i
    scene.add(group)
    return {group, lights, buildings, reflections}
  })
  return {
    resize(aspect: number) {
      backdrop.repeat.set(Math.min(1, aspect / 1.5), Math.min(1, 1.5 / aspect))
      backdrop.offset.set((1 - backdrop.repeat.x) / 2, (1 - backdrop.repeat.y) * 0.62)
    },
    update(distance: number, restoration: number) {
      roadMap.offset.y = distance / 16
      for (const mesh of towers) mesh.count = 0
      blocks.forEach(({group, lights, buildings, reflections}, i) => {
        group.position.z = 18 - ((18 + i * 18 - (distance % 144) + 144) % 144)
        const active = ((i * 5) % 8) / 8 < restoration
        const mesh = towers[active ? 1 : 0]
        for (const building of buildings) {
          matrix.copy(building)
          matrix.elements[14] += group.position.z
          mesh.setMatrixAt(mesh.count++, matrix)
        }
        if (lights.visible === active) return
        lights.visible = active
        reflections.forEach((r, j) => {
          r.material = pools[active ? 2 : j]
        })
      })
      for (const mesh of towers) mesh.instanceMatrix.needsUpdate = true
    },
    materials: [...walls, ...pools, ...signs],
  }
}
