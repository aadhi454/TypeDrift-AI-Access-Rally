import * as THREE from 'three'
import type {BotProfile} from './race'
import type {RouteChoice} from './race'

export interface SceneEffects {
  nitro: boolean
  stalled: boolean
  drifting: boolean
}

function makeCar(color: number, accent: number): THREE.Group {
  const car = new THREE.Group()
  const body = new THREE.MeshStandardMaterial({color, roughness: .62, metalness: .12})
  const glass = new THREE.MeshStandardMaterial({color: 0x8ed9ed, roughness: .35, metalness: .18})
  const tire = new THREE.MeshStandardMaterial({color: 0x0b111a, roughness: .95})
  const light = new THREE.MeshBasicMaterial({color: accent})
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.5, .42, 2.45), body)
  chassis.position.y = .45
  car.add(chassis)
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.28, .18, .66), body)
  hood.position.set(0, .68, .76)
  car.add(hood)
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.02, .48, .94), glass)
  cabin.position.set(0, .84, -.18)
  car.add(cabin)
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.32, .13, .12), light)
  bumper.position.set(0, .34, 1.24)
  car.add(bumper)
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.22, .11, .22), light)
  spoiler.position.set(0, .82, -1.02)
  car.add(spoiler)
  for (const x of [-.47, .47]) {
    const spoilerSupport = new THREE.Mesh(new THREE.BoxGeometry(.07, .2, .08), body)
    spoilerSupport.position.set(x, .71, -1.02)
    car.add(spoilerSupport)
    const headlight = new THREE.Mesh(new THREE.BoxGeometry(.2, .1, .055), new THREE.MeshBasicMaterial({color: 0xfff0bd}))
    headlight.position.set(x, .56, 1.22)
    car.add(headlight)
  }
  for (const x of [-.75, .75]) {
    for (const z of [-.77, .79]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.31, .31, .18, 12), tire)
      wheel.rotation.z = Math.PI / 2
      wheel.position.set(x, .3, z)
      car.add(wheel)
    }
  }
  return car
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
  sprite.scale.set(2.45, .62, 1)
  sprite.position.y = 2.45
  return sprite
}

export interface GameScene {
  frame(time: number, animate: boolean, speed: number, botProgress: number[], effects: SceneEffects): number
  render(): void
  restoreCity(): void
  setRouteChoice(choice: RouteChoice | null): void
  dispose(): void
}

export function createGameScene(host: HTMLElement, profiles: BotProfile[], restoredCheckpoints = 0, animateRestoration = false): GameScene | null {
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
  scene.background = new THREE.Color(0x08111f)
  scene.fog = new THREE.Fog(0x08111f, 48, 140)
  const camera = new THREE.PerspectiveCamera(52, 1, .1, 180)
  camera.position.set(0, 7.2, 11.5)
  camera.lookAt(0, .4, -14)
  scene.add(new THREE.HemisphereLight(0xc0e1ff, 0x243044, 2.2))
  const sun = new THREE.DirectionalLight(0xffe8bf, 2.3)
  sun.position.set(-5, 12, 10)
  scene.add(sun)

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 210),
    new THREE.MeshStandardMaterial({color: 0x15283a, roughness: 1}),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.set(0, -.16, -72)
  scene.add(ground)
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 180),
    new THREE.MeshStandardMaterial({color: 0x2b3948, roughness: .95}),
  )
  road.rotation.x = -Math.PI / 2
  road.position.set(0, -.06, -66)
  scene.add(road)
  const edgeMaterial = new THREE.MeshBasicMaterial({color: 0x63f1d0})
  for (const x of [-5.76, 5.76]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(.12, .035, 180), edgeMaterial)
    edge.position.set(x, .01, -66)
    scene.add(edge)
  }
  const dashMaterial = new THREE.MeshBasicMaterial({color: 0xd6e2ed})
  const dashes: THREE.Mesh[] = []
  for (let z = 10; z > -150; z -= 8) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(.12, .025, 3.1), dashMaterial)
    dash.position.set(0, .015, z)
    scene.add(dash)
    dashes.push(dash)
  }
  const laneMaterial = new THREE.MeshBasicMaterial({color: 0x8da2b8, transparent: true, opacity: .35})
  const laneGeometry = new THREE.BoxGeometry(.045, .018, 180)
  for (const x of [-2.7, 2.7]) {
    const laneLine = new THREE.Mesh(laneGeometry, laneMaterial)
    laneLine.position.set(x, .012, -66)
    scene.add(laneLine)
  }
  const buildingMaterial = new THREE.MeshStandardMaterial({color: 0x1d344a, roughness: 1})
  const darkWindowMaterial = new THREE.MeshBasicMaterial({color: 0x233347})
  const litWindowMaterial = new THREE.MeshBasicMaterial({color: 0xffdf86})
  const windows: THREE.Mesh[] = []
  for (const side of [-1, 1]) {
    for (let index = 0; index < 14; index++) {
      const height = 2 + (index * 7 % 5) * .55
      const building = new THREE.Mesh(new THREE.BoxGeometry(2, height, 3), buildingMaterial)
      building.position.set(side * (8.5 + index % 3), height / 2 - .12, -index * 11 - 12)
      scene.add(building)
      for (let floor = 0; floor < Math.floor(height / .8); floor++) {
        const windowMesh = new THREE.Mesh(new THREE.BoxGeometry(.055, .18, .34), darkWindowMaterial)
        windowMesh.position.set(building.position.x - side * 1.02, .35 + floor * .65, building.position.z + (index % 2 ? .68 : -.68))
        scene.add(windowMesh)
        windows.push(windowMesh)
      }
    }
  }
  const restoredWindowCount = Math.ceil(windows.length * Math.min(1, restoredCheckpoints / 3))
  windows.forEach((windowMesh, index) => { windowMesh.material = index < restoredWindowCount && !animateRestoration ? litWindowMaterial : darkWindowMaterial })
  let restorationStarted = animateRestoration && restoredWindowCount > 0
  let restorationStart: number | null = null
  if (restorationStarted) windows.forEach((windowMesh, index) => { if (index < restoredWindowCount) windowMesh.material = darkWindowMaterial })

  const routeSafeMaterial = new THREE.MeshBasicMaterial({color: 0x63f1d0})
  const routeBoldMaterial = new THREE.MeshBasicMaterial({color: 0xffa24f})
  const routeSafe = new THREE.Mesh(new THREE.BoxGeometry(.16, .04, 18), routeSafeMaterial)
  const routeBold = new THREE.Mesh(new THREE.BoxGeometry(.16, .04, 18), routeBoldMaterial)
  routeSafe.position.set(-2.6, .025, -25)
  routeBold.position.set(2.6, .025, -25)
  routeSafe.visible = false
  routeBold.visible = false
  scene.add(routeSafe, routeBold)

  const lanePositions = [-4.15, -1.4, 1.4, 4.15]
  const botCars = profiles.map((profile, index) => {
    const color = [0x517ec4, 0xffa24f, 0xa575d4, 0x44a98d][index]
    const car = makeCar(color, 0xffe082)
    car.position.set(lanePositions[index], 0, -42)
    const label = makeLabel(profile.label, '#63f1d0')
    label.position.x = lanePositions[index]
    scene.add(car, label)
    return {profile, car, label}
  })
  const player = makeCar(0xed4e6c, 0x63f1d0)
  player.position.set(0, 0, 4)
  const playerLabel = makeLabel('YOU', '#ffd166')
  playerLabel.position.set(0, 2.45, 4)
  scene.add(player, playerLabel)

  const resize = () => {
    const width = Math.max(1, host.clientWidth)
    const height = Math.max(1, host.clientHeight)
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()

  let routeChoice: RouteChoice | null = null
  let previousFrameTime: number | null = null
  let activeSceneMs = 0
  return {
    frame(time, animate, speed, botProgress, effects) {
      const frameStart = performance.now()
      const deltaMs = previousFrameTime === null ? 0 : Math.min(50, Math.max(0, time - previousFrameTime))
      previousFrameTime = time
      if (animate) activeSceneMs += deltaMs
      if (restorationStarted) {
        if (restorationStart === null) restorationStart = activeSceneMs
        const progress = Math.min(1, (activeSceneMs - restorationStart) / 850)
        if (progress >= 1) restorationStarted = false
        const litThrough = Math.ceil(restoredWindowCount * progress)
        windows.forEach((windowMesh, index) => { if (index < restoredWindowCount) windowMesh.material = index < litThrough ? litWindowMaterial : darkWindowMaterial })
      }
      if (animate) {
        const actualSpeed = effects.stalled ? speed * .25 : effects.nitro ? speed * 1.8 : speed
        const offset = activeSceneMs * (.001 + actualSpeed * .00007) % 8
        for (let index = 0; index < dashes.length; index++) dashes[index].position.z = 10 - index * 8 + offset
        player.position.x = Math.sin(activeSceneMs * .00045) * Math.min(.2, speed / 1_200)
      }
      const cameraTargetX = player.position.x * .35 + (effects.drifting ? .24 : 0)
      const cameraEase = 1 - Math.exp(-deltaMs * .006)
      camera.position.x += (cameraTargetX - camera.position.x) * cameraEase
      camera.lookAt(camera.position.x * .25, .4, -14)
      player.rotation.z = effects.drifting ? .24 : effects.stalled ? -.08 : 0
      player.position.x += effects.drifting ? .12 : 0
      playerLabel.material.color.set(effects.stalled ? 0xff8996 : effects.nitro ? 0x63f1d0 : 0xffd166)
      routeSafe.visible = routeChoice === 'safe'
      routeBold.visible = routeChoice === 'bold'
      botCars.forEach((bot, index) => {
        const progress = botProgress[index] ?? 0
        bot.car.position.z = -42 + progress * 38
        bot.label.position.z = bot.car.position.z
      })
      renderer.render(scene, camera)
      const renderMs = Math.max(0, performance.now() - frameStart)
      return renderMs
    },
    render: () => renderer.render(scene, camera),
    restoreCity() {
      windows.forEach(windowMesh => { windowMesh.material = litWindowMaterial })
    },
    setRouteChoice(choice) { routeChoice = choice },
    dispose() {
      observer.disconnect()
      scene.traverse(object => {
        if (!(object instanceof THREE.Mesh) && !(object instanceof THREE.Sprite)) return
        if (object instanceof THREE.Mesh) object.geometry.dispose()
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        for (const material of materials) {
          if (material instanceof THREE.SpriteMaterial && material.map) material.map.dispose()
          material.dispose()
        }
      })
      darkWindowMaterial.dispose()
      litWindowMaterial.dispose()
      routeSafeMaterial.dispose()
      routeBoldMaterial.dispose()
      laneGeometry.dispose()
      laneMaterial.dispose()
      renderer.dispose()
      canvas.remove()
      fallback.remove()
    },
  }
}
