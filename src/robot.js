import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const v = (x, y, z) => new THREE.Vector3(x, y, z)
const up = v(0, 1, 0)

function footShadow() {
  const geo = new THREE.PlaneGeometry(2.36, 1.72, 22, 16).rotateX(-Math.PI / 2)
  const pos = geo.attributes.position, colors = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i)
    const foot = ((Math.abs(x) - .29) / .48) ** 2 + ((z - .08) / .68) ** 2
    const body = (x / 1.17) ** 2 + (z / .85) ** 2
    colors.push(.07, .035, .02, .44 * Math.max(0, 1 - foot) ** 2 + .23 * Math.max(0, 1 - body))
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4))
  const shade = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false
  }))
  shade.position.y = .005
  return shade
}

export function createRobot() {
  const robot = new THREE.Group()
  robot.name = 'Aufziehroboter'
  const finish = (color, metalness, roughness) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness })
  const teal = finish(0x086479, .37, .30)
  const red = finish(0xd73525, .26, .27)
  const ivory = finish(0xfff0cc, .08, .27)
  const dark = finish(0x111c29, .16, .37)
  const steel = finish(0xc8d3d5, .76, .28)
  const brass = finish(0xe5a344, .62, .29)
  const amber = new THREE.MeshStandardMaterial({
    color: 0xffcb50, emissive: 0xff7c18, emissiveIntensity: 1.65, roughness: .23
  })

  const parts = new Map()
  let frame = new THREE.Matrix4()
  function add(mat, geo, pos, rotation) {
    if (rotation) geo.applyQuaternion(rotation)
    geo.translate(pos.x, pos.y, pos.z).applyMatrix4(frame)
    geo.deleteAttribute('uv')
    if (!parts.has(mat)) parts.set(mat, [])
    parts.get(mat).push(geo.index ? geo.toNonIndexed() : geo)
  }
  function box(mat, w, h, d, x, y, z, bevel = 0, tilt = 0) {
    const geo = bevel ? new RoundedBoxGeometry(w, h, d, 2, bevel) : new THREE.BoxGeometry(w, h, d)
    add(mat, geo.rotateZ(tilt), v(x, y, z))
  }
  function ball(mat, radius, pos, depth = 1) {
    add(mat, new THREE.SphereGeometry(radius, 16, 10).scale(1, 1, depth), pos)
  }
  function rod(mat, radius, a, b) {
    const direction = b.clone().sub(a)
    const tube = new THREE.CylinderGeometry(radius, radius, direction.length(), 16)
    add(mat, tube, a.clone().lerp(b, .5), new THREE.Quaternion().setFromUnitVectors(up, direction.normalize()))
  }
  function ring(mat, radius, thickness, pos, start = 0, arc = Math.PI * 2) {
    add(mat, new THREE.TorusGeometry(radius, thickness, 7, 24, arc).rotateZ(start), pos)
  }
  function bellows(a, b, r, count) {
    rod(dark, .88 * r, a, b)
    for (let i = 0; i < count; i++) {
      rod(steel, r, a.clone().lerp(b, i / count), a.clone().lerp(b, (i + .83) / count))
    }
  }

  // Flat red slippers, corrugated tin legs and a raised collar around the body.
  for (const s of [-1, 1]) {
    const x = s * .29
    box(dark, .48, .084, .74, x, .042, .08, .039)
    box(red, .50, .245, .76, x, .163, .08, .087)
    box(ivory, .38, .029, .01, x, .14, .461)
    bellows(v(x, .26, 0), v(x, .645, 0), .163, 4)
    rod(red, .193, v(x, .263, 0), v(x, .336, 0))
  }
  box(dark, 1.01, .16, .72, 0, .66, 0, .07)
  box(teal, 1.09, .984, .8, 0, 1.134, 0, .119)
  box(brass, 1.092, .04, .804, 0, .769, 0, .017)
  rod(steel, .285, v(0, 1.58, 0), v(0, 1.82, 0))
  rod(red, .325, v(0, 1.62, 0), v(0, 1.696, 0))

  // Enamel dial, needle and a toggle switch on the front plate.
  box(dark, .845, .702, .08, 0, 1.159, .4, .037)
  box(ivory, .77, .626, .056, 0, 1.159, .444, .027)
  for (let i = -3; i <= 3; i++) {
    const angle = i * .38
    box(i === 3 ? red : dark, .024, .077, .018,
      .262 * Math.sin(angle), 1.136 + .262 * Math.cos(angle), .477, 0, -angle)
  }
  rod(red, .019, v(0, 1.14, .49), v(.134, 1.324, .49))
  ball(brass, .056, v(0, 1.14, .49))
  box(dark, .682, .14, .044, 0, .98, .476, .019)
  for (const x of [-.24, -.1, .04]) ball(x === -.1 ? red : amber, .045, v(x, .98, .5), .7)
  rod(steel, .028, v(.212, .98, .498), v(.252, 1.035, .625))
  ball(red, .059, v(.252, 1.035, .626))

  // The key projects from the back so the two brass loops catch the light.
  rod(dark, .125, v(.375, 1.34, -.4), v(.375, 1.34, -.49))
  rod(brass, .054, v(.375, 1.34, -.49), v(.375, 1.34, -1.31))
  for (const s of [-1, 1]) ring(brass, .153, .043, v(.375 + .17 * s, 1.34 + .073 * s, -1.31))

  // One arm waves while the other hangs at the robot's side.
  for (const s of [-1, 1]) {
    const shoulder = v(.67 * s, 1.405, 0)
    const elbow = v(.824 * s, 1.109, .093)
    const wrist = s === 1 ? v(.96, 1.65, .61) : v(-.821, .765, .228)
    rod(steel, .184, v(.51 * s, 1.405, 0), shoulder)
    ball(red, .156, shoulder)
    bellows(shoulder, elbow, .136, 4)
    ball(teal, .15, elbow)
    bellows(elbow, elbow.clone().lerp(wrist, .85), .124, 5)
    rod(red, .145, elbow.clone().lerp(wrist, .82), wrist)
    rod(steel, .063, elbow.clone().lerp(wrist, .94), wrist.clone().add(v(0, .051 * s, .072)))
    const claw = wrist.clone().add(v(0, .151 * s, .072))
    ring(steel, .128, .047, claw, s === 1 ? 2.44 : -.702, 4.55)
  }

  // The face tilts up towards the player.
  frame = new THREE.Matrix4().makeRotationX(-.34).setPosition(0, 2.078, 0)
  box(teal, 1.3, .837, .806, 0, 0, 0, .158)
  box(brass, 1.165, .698, .176, 0, 0, .352, .083)
  box(ivory, 1.105, .638, .136, 0, 0, .397, .067)
  for (const s of [-1, 1]) {
    rod(steel, .197, v(.62 * s, 0, 0), v(.705 * s, 0, 0))
    rod(red, .155, v(.705 * s, 0, 0), v(.775 * s, 0, 0))
    const x = .254 * s
    ball(dark, .211, v(x, .056, .467), .50)
    ball(ivory, .178, v(x, .061, .524), .70)
    ball(dark, .106, v(x - .022, .081, .627), .64)
    ball(ivory, .035, v(x - .056, .121, .685), .48)
    ball(red, .062, v(s * .417, -.147, .464), .32)
    const tip = v(s * .457, s < 0 ? .776 : .854, .024)
    rod(brass, .086, v(s * .282, .394, 0), v(s * .282, .478, 0))
    rod(steel, .027, v(s * .282, .428, 0), tip)
    ball(red, .111, tip)
    ball(amber, .072, tip.clone().add(v(0, .027, .073)))
  }
  ring(dark, .188, .024, v(0, -.048, .465), 3.739, 1.947)

  for (const [mat, geometries] of parts) {
    const mesh = new THREE.Mesh(mergeGeometries(geometries), mat)
    mesh.castShadow = mesh.receiveShadow = true
    robot.add(mesh)
  }
  robot.add(footShadow())
  return robot
}
