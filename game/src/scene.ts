import {makeCar} from './vehicles'
import {buildCity, glowMap} from './city'
import * as THREE from 'three'
import type {BotProfile, RouteChoice} from './race'

export function simulatedSpeed(wpm: number, nitro: boolean, stalled: boolean) {
  const cruise = Math.min(240, 55 + wpm * 2)
  return stalled ? cruise * 0.22 : cruise + (nitro ? 90 : 0)
}

export interface SceneEffects {
  progress: number
  nitro: boolean
  stalled: boolean
  drifting: boolean
}

function makeLabel(text: string, color: string): THREE.Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const context = canvas.getContext('2d')
  if (context) {
    context.fillStyle = '#07101c'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.strokeStyle = color
    context.lineWidth = 8
    context.strokeRect(4, 4, canvas.width - 8, canvas.height - 8)
    context.fillStyle = '#ffffff'
    context.font = '800 54px system-ui, sans-serif'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(text, canvas.width / 2, canvas.height / 2)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.SpriteMaterial({map: texture, transparent: true, depthWrite: false})
  const sprite = new THREE.Sprite(material)
  sprite.scale.set(1.86, 0.465, 1)
  sprite.position.y = 1.87
  return sprite
}

export interface GameScene {
  frame(time: number, animate: boolean, speed: number, botProgress: number[], effects: SceneEffects): number | undefined
  briefing(fraction: number): void
  render(): void
  restoreCity(fraction: number, animate: boolean): void
  setRouteChoice(choice: RouteChoice | null): void
  dispose(): void
}

export function createGameScene(host: HTMLElement, profiles: BotProfile[], initialPower = 0): GameScene | null {
  const canvas = document.createElement('canvas')
  canvas.className = 'td-game__scene'
  canvas.setAttribute('aria-hidden', 'true')
  canvas.tabIndex = -1
  host.append(canvas)
  const fallback = document.createElement('p')
  fallback.className = 'td-game__scene-fallback'
  fallback.textContent = '3D track unavailable. Keyboard play remains available.'
  fallback.hidden = true
  host.append(fallback)

  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: false, powerPreference: 'high-performance'})
  } catch {
    canvas.hidden = true
    fallback.hidden = false
    return null
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25))
  renderer.setClearColor(0x08111f, 1)

  const scene = new THREE.Scene()

  const city = buildCity(scene)
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 165)
  camera.position.set(0, 2.55, 7.4)
  camera.rotation.x = -0.115
  const route = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 55), new THREE.MeshBasicMaterial())
  route.rotation.x = -Math.PI / 2
  route.visible = false
  scene.add(route)

  const glow = glowMap()
  function reflection(color: number, width: number, length: number) {
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(width, length),
      new THREE.MeshBasicMaterial({
        map: glow,
        color,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    plane.rotation.x = -Math.PI / 2
    plane.position.y = 0.018
    return plane
  }
  const bots = profiles.map((profile, i) => {
    const color = [0xff4487, 0xffbc26, 0xab7cff, 0x9dff36][i]
    const car = makeCar(color)
    const label = makeLabel(profile.label, '#' + color.toString(16))
    car.position.set((i - 1.5) * 3.55, 0, -8 - (i % 2) * 4)
    car.add(label, reflection(color, 3, 6))
    scene.add(car)
    return car
  })
  const player = makeCar(0x15e5ff, true)
  const underbody = reflection(0x00dfff, 3.9, 5.6)
  player.add(underbody)
  scene.add(player)
  const jets = [-1, 1].map((side) => {
    const tail = reflection(0xff064d, 1.4, 3.7)
    tail.position.set(side * 0.68, 0.025, 1.82)
    const jet = reflection(0x32efff, 0.76, 5)
    jet.position.set(side * 0.705, 0.23, 3.21)
    jet.visible = false
    player.add(tail, jet)
    return jet
  })
  const streaks: number[] = []
  for (let i = 0; i < 48; i++) {
    const x = (i % 2 ? 1 : -1) * (3.4 + (i % 11) * 0.39)
    const z = -((i * 13) % 37)
    const y = 0.09 + (i % 7) * 0.31
    streaks.push(x, y, z, x, y, z + 2.6)
  }
  const lines = new THREE.BufferGeometry()
  lines.setAttribute('position', new THREE.Float32BufferAttribute(streaks, 3))
  const trails = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({color: 0x82faff, transparent: true}))
  trails.material.opacity = 0
  scene.add(trails)

  let power = initialPower
  let targetPower = power
  let distance = 0
  let routeChoice: RouteChoice | null = null
  let previousFrameTime: number | null = null
  let boost = 0
  let drift = 0
  let velocity = 15
  let still = false
  city.update(distance, power)
  const viewport = new THREE.Vector2()
  const resize = () => {
    const width = host.clientWidth,
      height = host.clientHeight
    if (!width || !height) return
    renderer.getSize(viewport)
    if (width !== viewport.x || height !== viewport.y) renderer.setSize(width, height, false)
    camera.aspect = width / height
    city.resize(camera.aspect)
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)

  return {
    briefing(fraction) {
      // A separate camera pass only. No simulated race time or car progress.
      const t = THREE.MathUtils.clamp(fraction, 0, 1)
      const sweep = 1 - THREE.MathUtils.smootherstep(t, 0, .8)
      camera.position.set(-4.8 * sweep, 2.55 + 5.4 * sweep, 7.4 + 6 * sweep)
      camera.rotation.set(-.115 - .31 * sweep, -.33 * sweep, -.035 * sweep, 'YXZ')
      city.update(54 * (t - 1), power)
      renderer.render(scene, camera)
    },
    frame(time, animate, speed, botProgress, effects) {
      const start = performance.now()
      const bodyColor = effects.stalled ? 0xff1540 : 0x00dfff
      if (!animate && still && power === targetPower && underbody.material.color.getHex() === bodyColor)
        return undefined
      still = !animate
      const dt = previousFrameTime === null ? 0 : THREE.MathUtils.clamp((time - previousFrameTime) / 1000, 0, 0.06)
      previousFrameTime = time
      const ease = 1 - Math.exp(-dt * 7)
      if (animate) {
        boost += (Number(effects.nitro && !effects.stalled) - boost) * ease
        drift += (Number(effects.drifting) - drift) * ease
        velocity += (speed / 3.6 - velocity) * ease
        distance += velocity * dt
        power = Math.min(targetPower, power + dt * 0.48)
        const turn = Math.sin(distance * 0.032)
        const lane = routeChoice ? (routeChoice === 'bold' ? 1.15 : -1.15) : 0
        player.position.x += (lane + turn * 0.56 + drift * 0.85 - player.position.x) * ease
        player.rotation.y = drift * 0.46 - Math.cos(distance * 0.032) * 0.055
        player.rotation.z = drift * 0.065
        camera.position.x += (player.position.x * 0.68 - drift * 0.65 - camera.position.x) * ease * 0.58
        camera.position.y = 2.55 - boost * 0.28 + drift * 0.18
        camera.position.z = 7.4 + boost * 0.36
        camera.rotation.z = -drift * 0.036
      } else {
        power = targetPower
        boost = drift = 0
        player.position.x = 0
        player.rotation.set(0, 0, 0)
        camera.position.set(0, 2.55, 7.4)
        camera.rotation.z = 0
      }
      const fov = 52 + boost * 7
      if (Math.abs(camera.fov - fov) > 0.04) {
        camera.fov = fov
        camera.updateProjectionMatrix()
      }
      city.update(distance, power)
      jets.forEach((jet) => {
        jet.visible = boost > 0.05
        jet.material.opacity = boost
      })
      trails.visible = boost > 0.04 || drift > 0.04
      trails.position.z = distance % 5
      trails.material.opacity = boost * 0.62 + drift * 0.25
      underbody.material.color.setHex(bodyColor)
      bots.forEach((car, i) => {
        const lead = (botProgress[i] ?? 0) - effects.progress
        const z = -8 - (i % 2) * 4 - THREE.MathUtils.clamp(lead * 24, -4, 12)
        if (animate) car.position.z += (z - car.position.z) * ease
      })
      renderer.render(scene, camera)
      return performance.now() - start
    },
    render() {
      previousFrameTime = null
      city.update(distance, power)
      resize()
    },
    restoreCity(fraction, animate) {
      targetPower = fraction
      if (!animate) power = targetPower
      city.update(distance, power)
    },
    setRouteChoice(choice) {
      routeChoice = choice
      route.visible = !!choice
      route.position.set(choice === 'safe' ? -2.5 : 2.5, 0.03, -28)
      route.material.color.setHex(choice === 'safe' ? 0x63f1d0 : 0xffa24f)
    },
    dispose() {
      observer.disconnect()
      const materials = new Set<THREE.Material>(city.materials)
      const geometries = new Set<THREE.BufferGeometry>()
      const maps = new Set<THREE.Texture>()
      scene.traverse((object) => {
        if (object instanceof THREE.InstancedMesh) object.dispose()
        if (object instanceof THREE.Mesh || object instanceof THREE.Line) geometries.add(object.geometry)
        if (object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.Sprite)
          materials.add(object.material)
      })
      for (const material of materials) {
        if ('map' in material && material.map instanceof THREE.Texture) maps.add(material.map)
        material.dispose()
      }
      if (scene.background instanceof THREE.Texture) maps.add(scene.background)
      maps.forEach((map) => map.dispose())
      geometries.forEach((geometry) => geometry.dispose())
      renderer.dispose()
      canvas.remove()
      fallback.remove()
    },
  }
}
