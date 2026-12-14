import {describe, expect, it} from 'vitest'
import {simulatedSpeed} from './scene'
import {makeCar} from './vehicles'

describe('race presentation', () => {
  it('bounds the initial WPM spike and applies the same boost and stall units to the HUD and track', () => {
    expect(simulatedSpeed(0, false, false)).toBe(55)
    expect(simulatedSpeed(55, true, false)).toBe(255)
    expect(simulatedSpeed(9000, true, false)).toBe(330)
    expect(simulatedSpeed(55, true, true)).toBeCloseTo(165 * 0.22)
  })

  it('keeps each car in one draw with finite geometry, grounded wheels and clearance inside a lane', () => {
    for (const player of [true, false]) {
      const car = makeCar(0x15e5ff, player)
      const geometry = car.geometry
      geometry.computeBoundingBox()
      const {min, max} = geometry.boundingBox!
      expect(min.y).toBeCloseTo(0)
      expect(max.y).toBeGreaterThan(1)
      expect(max.x - min.x).toBeLessThan(3.55)
      expect(max.z - min.z).toBeGreaterThan(3.5)
      expect(geometry.attributes.position.count).toBe(geometry.attributes.color.count)
      expect(geometry.groups).toHaveLength(0)
      expect(car.children).toHaveLength(0)
      geometry.dispose()
      car.material.dispose()
    }
  })
})
