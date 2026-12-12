import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const PI = Math.PI
const TAU = 2 * PI

function randomSource(seed) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
}

function texture(width, height, paint, tile = false) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d'), width, height)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  if (tile) tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

// Draw each plank all the way around the texture boundary. Growth rings bend
// around knots, while the much finer pores follow individual wood fibres.
function oak() {
  const rand = randomSource(5371)
  return texture(2048, 1536, (ctx, w, h) => {
    const img = ctx.createImageData(w, h)
    const data = img.data
    const noise = Float32Array.from({ length: 4096 }, () => rand() - 0.5)
    function n(t) {
      const i = Math.floor(t)
      const f = t - i
      return noise[i & 4095] * (1 - f) + noise[(i + 1) & 4095] * f
    }
    const rows = 12, size = h / rows
    // Sample one-dimensional growth profiles instead of generating fresh
    // trigonometric noise for every pixel of the floor.
    const grain = new Float32Array(4096)
    const ringSin = new Float32Array(4096), ringCos = new Float32Array(4096)
    const curve = new Float32Array(size)
    let speck = 649
    for (let row = 0; row < rows; row++) {
      let start = (row * 773 + Math.floor(190 * rand())) % w
      const cut = Math.floor(872 + 305 * rand())
      for (const width of [cut, w - cut]) {
        const tone = 23 * (rand() - 0.5), tint = 8 * (rand() - .5)
        const phase = rand() * 500, bend = 5 + rand() * 13
        const freq = .38 + .47 * rand()
        const knotX = width * (.12 + rand() * .76)
        const knotY = (rand() * 2 - .5) * size
        const knotSize = 5 + 9 * rand()
        for (let i = 0; i < grain.length; i++) {
          const v = phase + i / 16 - 64
          const a = v * freq + n(v * .055) * 4
          grain[i] = n(v * .06) * 12 + n(v * .6) * 11 + n(v * 2.6) * 9
          ringSin[i] = Math.sin(a)
          ringCos[i] = Math.cos(a)
        }
        for (let y = 0; y < size; y++) curve[y] = Math.sin((y + phase) * .019)
        for (let x = 0; x < width; x++) {
          const wave = bend * Math.sin(x * .006 + phase) + n(phase + x / 98) * 4
          const drift = n(phase + x / 23) * 1.7 + n(phase + x / 5) * .46
          const dx = (x - knotX) * .38
          const col = (start + x) % w
          const sa = Math.sin(x * .004), ca = Math.cos(x * .004)
          for (let y = 0; y < size; y++) {
            let v = y + wave * curve[y] + drift, knot = 0
            if (Math.abs(dx) < knotSize * 4) {
              const dy = y - knotY + .15 * dx
              const r = Math.sqrt(dx * dx + dy * dy)
              const f = Math.max(0, 1 - r / (knotSize * 4))
              v -= Math.sign(dy) * f * f * knotSize * 1.8
              if (r < knotSize) knot = (1 - r / knotSize) * 54 + Math.sin(r * 2.1) * 12
            }
            const g = ((v + 64) * 16) | 0
            const rings = ringSin[g] * ca + ringCos[g] * sa
            const pores = noise[(Math.floor(v * 1.3) * 73 + (x >> 3)) & 4095]
            speck = Math.imul(speck, 1664525) + 1013904223 | 0
            let d = tone + grain[g] + speck * 3.26e-9 - knot +
              rings * 2.8 - Math.max(0, rings - .77) * 30
            if (pores > .42) d -= 13
            if (x === 0 || y === 0) d = d * .35 - 74
            else if (x === 1 || y === 1) d -= 21
            else if (x === width - 1 || y === size - 1) d += 11
            const i = ((row * size + y) * w + col) * 4
            data[i] = 169 + d + tint * .6
            data[i + 1] = 119 + d
            data[i + 2] = 81 + d - tint
            data[i + 3] = 255
          }
        }
        start += width
      }
    }
    ctx.putImageData(img, 0, 0)
  }, true)
}

function thread(ctx, w, h, rand, amount) {
  const img = ctx.getImageData(0, 0, w, h)
  for (let i = 0; i < w * h; i++) {
    const weave = ((i & 3) < 2) === ((Math.floor(i / w) & 3) < 2) ? 1 : -1
    const d = (rand() - .5 + weave * .19) * amount
    for (let k = 0; k < 3; k++) img.data[i * 4 + k] += d
  }
  ctx.putImageData(img, 0, 0)
}

function rug() {
  return texture(1536, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#34636c'
    ctx.fillRect(0, 0, w, h)
    const rect = (inset, weight, color) => {
      ctx.lineWidth = weight
      ctx.strokeStyle = color
      ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2)
    }
    rect(6, 11, '#284e59')
    rect(22, 6, '#eadbb8')
    rect(51, 24, '#40747a')
    rect(76, 5, '#d6d1b3')
    for (let j = 0; j < 5; j++) {
      for (let i = 0; i < 8; i++) {
        ctx.save()
        ctx.translate(180 + 168 * i, 176 + 168 * j)
        ctx.rotate(PI / 4)
        ctx.lineWidth = 9
        ctx.strokeStyle = '#d9d3b5'
        ctx.strokeRect(-58, -58, 116, 116)
        ctx.fillStyle = '#477982'
        ctx.fillRect(-34, -34, 68, 68)
        ctx.fillStyle = (i + j) % 3 ? '#e5d7b6' : '#de924b'
        ctx.fillRect(-17, -17, 34, 34)
        ctx.restore()
      }
    }
    thread(ctx, w, h, randomSource(907), 64)
  })
}

function blockPrinting() {
  return texture(768, 256, (ctx, w, h) => {
    ctx.fillStyle = '#efc68d'
    ctx.fillRect(0, 0, w, h)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 218px Georgia, serif'
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = ctx.fillStyle = ['#b52e26', '#1d618d', '#2d805f'][i]
      ctx.lineWidth = 15
      ctx.strokeRect(256 * i + 14, 14, 228, 228)
      ctx.fillText('ABC'[i], 256 * i + 128, 137)
    }
    thread(ctx, w, h, randomSource(310), 16)
  })
}

function shadowMap() {
  return texture(96, 96, ctx => {
    const grad = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
    grad.addColorStop(0, 'rgba(255,255,255,.92)')
    grad.addColorStop(.4, 'rgba(255,255,255,.7)')
    grad.addColorStop(.7, 'rgba(255,255,255,.24)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 96, 96)
  })
}

export function createRoom() {
  const room = new THREE.Group()
  room.name = 'Kinderzimmer'
  const rand = randomSource(171)
  const planks = oak()
  const fleece = texture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f2eee9'
    ctx.fillRect(0, 0, w, h)
    thread(ctx, w, h, rand, 55)
  }, true)
  fleece.repeat.set(3, 3)

  // The camera backs away for tall screens. Keep the same board size and
  // extend the floor and walls past the edge of even a portrait viewport.
  const floor = new THREE.PlaneGeometry(38.1, 87.1)
  const uv = floor.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.67, 2 - (1 - uv.getY(i)) * 87.1 / 17.05)
  const ground = new THREE.Mesh(floor, new THREE.MeshStandardMaterial({
    map: planks, bumpMap: planks, bumpScale: .024, roughness: .66
  }))
  ground.name = 'Eiche'
  floor.rotateX(-PI / 2).translate(0,0,28.5)
  ground.receiveShadow = true
  room.add(ground)

  // Everything in the room is static. Group meshes by material and area
  // so the entire scene only adds a handful of draw calls.
  const standard = opts => new THREE.MeshStandardMaterial({ vertexColors: true, ...opts })
  const paint = standard({ roughness: .51 })
  const timber = standard({ map: planks, roughness: .65 })
  const fabric = standard({ map: fleece, bumpMap: fleece, bumpScale: .012, roughness: .99 })
  const satin = standard({ roughness: .32 })
  const letters = standard({ map: blockPrinting(), roughness: .58 })
  const wall = new THREE.MeshLambertMaterial({ vertexColors: true })
  const soft = new THREE.MeshBasicMaterial({
    map: shadowMap(), vertexColors: true, transparent: true, depthWrite: false
  })
  let batches = new Map()
  const frame = new THREE.Matrix4()
  const matrix = new THREE.Matrix4()
  const euler = new THREE.Euler()
  const rgb = new THREE.Color()

  function at(x, y, z, angle, build) {
    const outer = frame.clone()
    frame.multiply(matrix.makeRotationY(angle).setPosition(x, y, z))
    build()
    frame.copy(outer)
  }
  const toys=room.userData.toys=[]
  function collect(group){
    for (const [material, meshes] of batches) {
      const mesh = new THREE.Mesh(mergeGeometries(meshes), material)
      mesh.castShadow = !material.isMeshBasicMaterial && material !== wall
      mesh.receiveShadow = !material.isMeshBasicMaterial
      group.add(mesh)
    }
  }
  function toy(name,size,x,y,z,angle,build){
    const saved=batches, parent=frame.clone(), item=new THREE.Group()
    batches=new Map()
    frame.identity()
    build()
    collect(item)
    batches=saved
    frame.copy(parent)
    parent.multiply(matrix.makeRotationY(angle).setPosition(x,y,z))
    parent.decompose(item.position,item.quaternion,item.scale)
    item.name=name
    item.userData.size=size
    toys.push(item)
    room.add(item)
  }
  function add(geo, mat, color, x, y, z, rot = [0, 0, 0], opacity = 1) {
    matrix.makeRotationFromEuler(euler.set(...rot)).setPosition(x, y, z)
    geo.applyMatrix4(matrix.premultiply(frame))
    const count = geo.attributes.position.count
    const components = mat === soft ? 4 : 3
    const colors = new THREE.BufferAttribute(new Float32Array(count * components), components)
    rgb.set(color)
    if (mat === timber) {
      rgb.multiplyScalar(1.83)
      const uv = geo.attributes.uv
      const u = rand() * .35, v = (Math.floor(rand() * 12) + .1) / 12
      for (let i = 0; i < count; i++) uv.setXY(i, u + uv.getX(i) * .27, v + uv.getY(i) * .065)
    }
    for (let i = 0; i < count; i++) {
      if (components === 4) colors.setXYZW(i, rgb.r, rgb.g, rgb.b, opacity)
      else colors.setXYZ(i, rgb.r, rgb.g, rgb.b)
    }
    geo.setAttribute('color', colors)
    if (!geo.index) {
      const indices = new Uint16Array(count)
      for (let i = 0; i < count; i++) indices[i] = i
      geo.setIndex(new THREE.BufferAttribute(indices, 1))
    }
    if (!batches.has(mat)) batches.set(mat, [])
    batches.get(mat).push(geo)
  }
  function box(x, y, z, w, h, d, color, radius = 0, mat = paint, rot) {
    const geo = radius ? new RoundedBoxGeometry(w, h, d, 1, radius) : new THREE.BoxGeometry(w, h, d)
    add(geo, mat, color, x, y, z, rot)
  }
  function egg(x, y, z, w, h, d, color, mat = paint, rot, detail = 16) {
    add(new THREE.SphereGeometry(1, detail, detail / 2).scale(w, h, d), mat, color, x, y, z, rot)
  }
  function cylinder(x, y, z, r, h, color, mat = paint, rot, top = r) {
    add(new THREE.CylinderGeometry(top, r, h, 22), mat, color, x, y, z, rot)
  }
  function shadow(x, z, w, d, opacity = .55, y = .007) {
    add(new THREE.PlaneGeometry(w, d), soft, 0x311807, x, y, z, [-PI / 2, 0, 0], opacity)
  }
  // The opacity profile at the edge of a long object is independent of its
  // aspect ratio. A fading mesh strip keeps the penumbra even on all sides.
  function boxShadow(x, z, w, d, blur, opacity) {
    const geo = new THREE.PlaneGeometry(1, 1, 9, 9)
    const edge = [1, .7, .4, .14, -.08, -.08, .14, .4, .7, 1]
    const fade = [0, .057, .23, .6, 1, 1, .6, .23, .057, 0]
    const coord = (i, size) => (i < 5 ? -1 : 1) * (size * .5 + edge[i] * blur)
    const { position, uv } = geo.attributes
    for (let i = 0; i < position.count; i++) {
      position.setXY(i, coord(i % 10, w), -coord(Math.floor(i / 10), d))
      uv.setXY(i, .5, .5)
    }
    add(geo, soft, 0x26130a, x, .008, z, [-PI / 2, 0, 0])
    for (let i = 0; i < position.count; i++) {
      geo.attributes.color.setW(i, opacity * fade[i % 10] * fade[Math.floor(i / 10)])
    }
  }
  function seam(points, radius, color) {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)))
    add(new THREE.TubeGeometry(path, points.length * 3, radius, 6, false), fabric, color, 0, 0, 0)
  }
  const ivory = 0xf3ebd7, blue = 0x236b91, red = 0xc13e29, yellow = 0xf4b12c
  const green = 0x318978, navy = 0x1e3854, wood = 0xfff6eb, black = 0x211c1b
  const horizontal = [0, 0, PI / 2], forward = [PI / 2, 0, 0]

  // Baseboards and painted walls.
  function panel(w) {
    box(0, 27, -.12, w, 54, .24, 0x95afb3, 0, wall)
    box(0, .39, .077, w, .78, .154, ivory, .027, wall)
    box(0, .77, .08, w, .1, .2, 0xfff7e6, .04, wall)
    box(0, .055, .106, w, .11, .26, 0xdcd3c0, .025, wall)
    boxShadow(0, 0, w, .29, 1.3, .56)
  }
  at(0, 0, -15, 0, () => panel(38))
  for (const side of [-1, 1]) at(19 * side, 0, 28.5, -side * PI / 2, () => panel(87))

  // Higher parts of the room become visible on tall screens. Keep the
  // decorations flush with the wall so they do not cast shadows on the road.
  const mural = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  const stars = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? .46 : 1, a = i * PI / 5 + PI / 2
    stars[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r)
  }
  function star(x, y, size, color = 0xf3cb76) {
    const geo = new THREE.ShapeGeometry(stars).scale(size, size, 1)
    add(geo, mural, color, x, y, .045, [0, 0, Math.sin(x) * .44])
  }
  function cloud(x, y, size) {
    const shape = new THREE.Shape()
    shape.moveTo(-1.37, 0)
    shape.bezierCurveTo(-2, .08, -1.72, .94, -.94, .79)
    shape.bezierCurveTo(-.87, 1.77, .57, 1.83, .78, .94)
    shape.bezierCurveTo(1.72, 1.22, 2.03, .14, 1.35, 0)
    shape.closePath()
    const geo = new THREE.ShapeGeometry(shape).scale(size, size, 1)
    add(geo, mural, 0xc3d2cb, x, y, .034)
  }
  at(0, 0, -15, 0, () => {
    const flag = new THREE.Shape()
    flag.moveTo(-.85, 0)
    flag.lineTo(0, -1.84)
    flag.lineTo(.85, 0)
    flag.closePath()
    const palette = [0xe3aa49, 0xca6651, 0x5ca39b, 0xeee2be, 0x669ec0]
    const height = x => 13.23 + .0125 * x * x + x * .027
    for (let i = -9; i <= 9; i++) {
      const x = i * 2
      const rot = [0, 0, Math.atan(.025 * x + .027)]
      box(x, height(x), .11, 2.34, .071, .07, 0xcabc9c, 0, mural, rot)
      add(new THREE.ShapeGeometry(flag), mural, palette[(i + 9) % 5], x, height(x), .18, rot)
    }

    // A small framed screen print of an open-wheel racing car.
    const picture = texture(512, 320, ctx => {
      const disc = (x, y, r, color) => {
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.arc(x, y, r, 0, TAU)
        ctx.fill()
      }
      ctx.fillStyle = '#72a9b5'
      ctx.fillRect(0, 0, 512, 320)
      disc(383, 92, 63, '#edc371')
      ctx.fillStyle = '#365978'
      ctx.beginPath()
      ctx.moveTo(0, 178)
      for (const [x, y] of [[85, 83], [132, 120], [174, 76], [314, 179], [456, 95], [512, 139],
        [512, 320], [0, 320]]) ctx.lineTo(x, y)
      ctx.fill()
      ctx.fillStyle = '#f2deaa'
      ctx.fillRect(0, 219, 512, 101)
      ctx.fillStyle = '#bda574'
      ctx.fillRect(28, 268, 456, 9)
      disc(206, 154, 39, '#1b344c')
      disc(208, 149, 32, '#f2b943')
      ctx.fillStyle = '#14243b'
      ctx.fillRect(204, 139, 34, 15)
      ctx.fillStyle = '#d8412a'
      ctx.beginPath()
      ctx.moveTo(63, 209)
      ctx.quadraticCurveTo(68, 115, 177, 129)
      ctx.lineTo(216, 177)
      ctx.lineTo(263, 137)
      ctx.quadraticCurveTo(473, 141, 469, 234)
      ctx.lineTo(73, 234)
      ctx.fill()
      for (const x of [133, 382]) {
        disc(x, 221, 52, '#172335')
        disc(x, 221, 32, '#eee2bc')
        disc(x, 221, 21, '#be3522')
        disc(x, 221, 9, '#e8b764')
      }
      disc(278, 187, 39, '#ffebbe')
      ctx.font = 'italic 900 61px Arial'
      ctx.fillStyle = '#263349'
      ctx.fillText('7', 257, 209)
      thread(ctx, 512, 320, randomSource(364), 24)
    })
    const print = new THREE.MeshBasicMaterial({ map: picture, toneMapped: false })
    box(-2.87, 8.16, .046, 7.72, 5.19, .09, 0x384040, 0, mural)
    box(-3, 8.34, .116, 7.68, 5.14, .16, 0xb68252, .035, mural)
    box(-3, 8.34, .205, 7.37, 4.84, .047, 0xe7dabc, 0, mural)
    add(new THREE.PlaneGeometry(6.54, 4.09), print, 0xffffff, -3, 8.34, .236)
    cloud(-12.2, 8.86, 1.51)
    cloud(8.7, 7.15, 1.41)
    star(-14.86, 6.42, .55)
    star(-9.16, 7.72, .42, 0xf0dfbb)
    star(-15.53, 12.09, .43)
    star(4.5, 9.78, .62)
    star(5.47, 6.03, .32, 0xf0dfbb)
    star(13.38, 10.93, .53)
    star(15.91, 6.57, .41, 0xf0dfbb)
  })
  for (const side of [-1, 1]) at(19 * side, 0, 0, -side * PI / 2, () => {
    for (let i = 0; i < 4; i++) {
      const x = side * (-10.45 + i * 7.22)
      const y = 3.03 + (i % 2) * 1.49
      cloud(x, y, 1.09)
      star(x + 2.41, y + 1.75, .41)
      star(x - 2.02, y - .96, .3, 0xe6d89f)
    }
  })

  // Birch shelving with a painted frame, books and woven storage baskets.
  at(-1.5, 0, -13.37, 0, () => {
    const palette = [red, 0x7eaa9b, ivory, navy, yellow, 0x547994, 0xe7a364]
    shadow(0, .7, 23, 4.5, .57)
    boxShadow(0, .03, 14.6, 2.44, 1.42, .88)
    box(0, 1.67, -1.16, 14.8, 3.3, .11, 0x8e8477)
    box(0, .14, 0, 14.43, .28, 2.19, 0xac9f87, .04)
    box(0, .37, 0, 14.8, .23, 2.5, ivory, .04)
    box(0, 3.37, 0, 14.94, .24, 2.59, wood, .05, timber)
    for (let i = 0; i <= 5; i++) {
      box((i - 2.5) * 2.91, 1.86, 0, .23, 2.81, 2.5, ivory, .035)
    }
    for (let i = -2; i <= 2; i++) {
      at(i * 2.91, .49, 0, 0, () => {
        if (i === -1 || i === 2 || i === -2) {
          const color = i === 2 ? 0x5c827d : i === -2 ? 0xb98956 : 0x576e85
          box(0, 1.08, .11, 2.5, 2.16, 2.3, color, .09, fabric)
          box(0, 2.13, .11, 2.54, .12, 2.34, color, .045, fabric)
          box(0, 2.194, .11, 2.35, .012, 2.15, 0x393834)
          box(0, 1.71, 1.27, .93, .26, .07, 0xcbbfa7, .034, fabric)
          box(0, 1.71, 1.31, .75, .14, .016, 0x3e322b, .007)
        } else if (i === 0) {
          let left = -1.27
          for (let k = 0; k < 10; k++) {
            const w = .14 + rand() * .24, h = 1.58 + rand() * .96
            if (left + w > 1.3) break
            const face = .89 + rand() * .23
            const x = left + w / 2
            const color = palette[k % palette.length]
            box(x, h / 2, face - .74, w, h, 1.48, color, .02)
            box(x, h, face - .8, w - .045, .007, 1.37, 0xe4d8c3)
            for (const y of [.23, h - .24]) {
              box(x, y, face, w - .04, .045, .012, 0xe7cb90)
            }
            left += w + .017
          }
        } else {
          let bottom = 0
          for (let k = 0; k < 6; k++) {
            const h = .2 + rand() * .27, w = 2.36 - .13 * k
            at(0, bottom + h / 2, .15, rand() * .21 - .105, () => {
              box(0, 0, 0, w, h, 1.64, palette[k], .03)
              box(-w / 2, 0, .02, .014, h - .07, 1.4, ivory)
              box(.43, 0, .82, w * .39, .037, .02, 0xe7cb90)
            })
            bottom += h
          }
        }
      })
    }
  })

  // A low bed with a blue star-print duvet draped over the mattress.
  const blanket = standard({
    map: texture(512, 1024, ctx => {
      ctx.fillStyle = '#3a668a'
      ctx.fillRect(0, 0, 512, 1024)
      for (let i = 0; i < 10; i++) {
        for (let j = 0; j < 5; j++) {
          ctx.save()
          ctx.translate(27 + 102 * j + (i % 2) * 46, 51 + 102 * i)
          ctx.rotate(rand() * TAU)
          ctx.beginPath()
          for (let p = 0; p < 10; p++) {
            const r = (p % 2 ? .46 : 1) * (j % 2 ? 18 : 24)
            ctx.lineTo(Math.cos(p * PI / 5) * r, Math.sin(p * PI / 5) * r)
          }
          ctx.fillStyle = (i + j) % 4 === 3 ? '#e5b266' : '#c8e0de'
          ctx.fill()
          ctx.restore()
        }
      }
      thread(ctx, 512, 1024, rand, 35)
    }), roughness: 1
  })
  at(-16.29, 0, -6.73, 0, () => {
    shadow(0, 0, 9.4, 23, .88)
    boxShadow(0, 0, 5.06, 14.88, 1.75, .73)
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const x = side * 2.34, z = end * 7.3
        shadow(x, z, 1.2, 1.3, .73)
        box(x, 1.18, z, .43, 2.36, .43, wood, .07, timber)
      }
      box(side * 2.34, 1.25, 0, .34, 1.06, 14.4, ivory, .08)
    }
    box(0, 1.49, 7.29, 4.5, 1.45, .36, ivory, .06)
    box(0, 1.98, 0, 4.83, .91, 14.15, ivory, .29, fabric)
    egg(0, 2.66, -5.7, 2.1, .58, 1.24, ivory, fabric, undefined, 26)
    const geo = new THREE.PlaneGeometry(1, 1, 32, 54)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) * 2, v = -pos.getY(i) * 2
      const x = 2.64 * Math.sin(u * 1.4)
      const z = .7 + v * 6.04 + .098 * Math.cos(7 * u + 2 * v)
      const y = 2.76 - 1.67 * u ** 8 - .27 * v ** 14 + .058 * Math.cos(z * 3 + u * 7) +
        .067 * Math.sin(z * 1.5 - u * 5) + .043 * Math.sin(17 * u + .76 * z)
      pos.setXYZ(i, x, y, z)
    }
    geo.computeVertexNormals()
    add(geo, blanket, 0xffffff, 0, 0, 0)
    box(0, 2.81, -4.95, 4.76, .64, .95, 0xb9d2d8, .27, fabric)
  })

  // Toy chest tucked against the right wall.
  at(16.33, 0, -7.52, -.29, () => {
    shadow(0, .06, 6.78, 4.95, .72)
    boxShadow(0, .01, 4.36, 2.68, .99, .77)
    box(0, .17, 0, 4.17, .34, 2.45, 0x95745b, .07, timber)
    box(0, 1.32, 0, 4.5, 2.17, 2.76, 0x345e72, .092)
    box(0, 2.47, 0, 4.63, .22, 2.85, wood, .068, timber)
    for (const side of [-1, 1]) {
      box(2.14 * side, 1.34, 1.38, .21, 2.13, .1, wood, .03, timber)
    }
    box(0, 2.03, 1.38, .99, .27, .05, 0x233d48, .025)
    egg(-.58, 2.9, -.06, 1.48, .45, 1.07, 0xf3bc64, fabric, [.08, -.2, 0], 24)
    egg(.48, 3.39, .08, 1.48, .49, 1.07, 0xafc5c6, fabric, [.06, .23, -.28], 24)
  })

  // Teddy, with a velvet bow, sewn muzzle and soft paw pads.
  toy('Teddy',[2.85,4.32,2.38],9.86, 0, -10.38, -.4, () => {
    const fur = 0xb77a44, light = 0xefcca0, dark = 0x7d492a
    const plush = (x, y, z, w, h, d, color = fur, rot) =>
      egg(x, y, z, w, h, d, color, fabric, rot, 24)
    shadow(0, .42, 5.5, 4.68, .79)
    shadow(0, 0, 3.4, 3.15, .78)
    plush(0, 1.36, 0, 1.02, 1.24, .91)
    plush(0, 1.29, .45, .8, .97, .527, light)
    plush(0, 3.09, .04, 1.27, 1.11, 1.04)
    for (const s of [-1, 1]) {
      shadow(.916 * s, 1.19, 2.38, 2.22, .72)
      shadow(.84 * s, 1.04, 1.56, 1.74, .94)
      plush(1.05 * s, 1.57, .22, .43, .81, .48, fur, [-.23, 0, .41 * s])
      plush(.81 * s, .58, .86, .63, .67, .86, fur, [-.16, .29 * s, .08 * s])
      plush(.94 * s, .714, 1.556, .47, .5, .15, light, [-.28, .3 * s, 0])
      plush(.97 * s, 3.89, -.015, .57, .55, .38)
      plush(1.01 * s, 3.94, .245, .37, .37, .18, dark)
      egg(.478 * s, 3.51, .95, .111, .126, .105, black, satin)
      egg(.478 * s - .023, 3.565, 1.032, .027, .027, .027, ivory)
    }
    plush(0, 3.069, 1.026, .66, .5, .408, light)
    egg(0, 3.307, 1.406, .237, .15, .12, 0x3f261c, satin)
    seam([[0, 3.25, 1.47], [0, 3.12, 1.44], [0, 2.972, 1.433]], .021, 0x402619)
    seam([[-.235, 3.02, 1.405], [-.118, 2.943, 1.414], [0, 2.972, 1.433],
      [.118, 2.943, 1.414], [.235, 3.02, 1.405]], .021, 0x402619)
    for (const s of [-1, 1]) {
      plush(.268 * s, 2.182, .955, .314, .22, .092, red, [0, s * .35, s * .2])
    }
    plush(0, 2.176, 1.054, .16, .155, .11, 0xa82b22)
  })

  // Old-fashioned wooden push train, with turned wheels and brass centres.
  at(-7.43, 0, -9.83, -.132, () => {
    for (let car = 0; car < 3; car++) {
      const engine = car === 0
      toy(engine?'Lok':'Waggon',[engine?2.54:2.17,engine?2:1.55,1.46],[2.62, -.17, -2.72][car], 0, 0, 0, () => {
        shadow(0, 0, 3.57, 2.2, .72)
        boxShadow(0, 0, engine ? 2.34 : 1.96, 1.21, .53, .59)
        const xWheel = engine ? .92 : .725
        box(0, .528, 0, engine ? 2.58 : 2.16, .25, 1.02, wood, .061, timber)
        if (!engine) box(1.247, .37, 0, .52, .121, .16, 0x65544a, .032)
        for (const s of [-1, 1]) {
          for (const side of [-1, 1]) {
            const x = xWheel * s
            cylinder(x, .376, .584 * side, .376, .174, navy, paint, forward)
            cylinder(x, .376, .68 * side, .276, .039, engine ? red : yellow, paint, forward)
            cylinder(x, .376, .73 * side, .105, .08, wood, timber, forward)
            shadow(x, .597 * side, 1.09, .739, .84)
          }
        }
        if (engine) {
          box(-.695, 1.045, 0, 1.035, .827, 1.077, red, .063)
          box(-.695, 1.628, 0, .924, .541, .948, 0x253b43, .049, satin)
          for (const x of [-1.125, -.272]) {
            for (const z of [-.474, .474]) {
              box(x, 1.645, z, .121, .565, .121, red, .019)
            }
          }
          box(-.693, 1.972, 0, 1.29, .192, 1.368, navy, .071)
          cylinder(.473, 1.053, 0, .456, 1.41, blue, paint, horizontal)
          cylinder(1.167, 1.053, 0, .45, .087, navy, paint, horizontal)
          cylinder(1.235, 1.053, 0, .241, .088, yellow, paint, horizontal)
          cylinder(.784, 1.681, 0, .167, .526, red, paint, undefined, .243)
          cylinder(.784, 1.967, 0, .282, .112, navy)
          cylinder(.784, 2.027, 0, .161, .015, black)
          egg(.123, 1.497, 0, .19, .233, .19, yellow, satin)
        } else {
          const color = car === 1 ? green : yellow
          for (const side of [-1, 1]) {
            box(0, .876, .484 * side, 2.065, .492, .125, color, .034)
            box(side * .97, .876, 0, .125, .492, .94, color, .034)
          }
          if (car === 1) {
            for (let i = 0; i < 3; i++) {
              cylinder((i - 1) * .59, 1.13, 0, .269, .94, [red, yellow, blue][i], paint)
            }
          } else {
            for (let i = 0; i < 3; i++) {
              cylinder(0, i === 2 ? 1.451 : 1, i === 2 ? 0 : (i - .5) * .516,
                .254, 1.826, wood, timber, horizontal)
            }
          }
        }
      })
    }
  })

  // A wooden stacking toy just beyond the left shoulder of the track.
  toy('Stapelturm',[1.9,2.86,1.9],-14.16, 0, 2.53, .073, () => {
    shadow(0, 0, 3.45, 3.45, .7)
    cylinder(0, .121, 0, 1.021, .24, wood, timber)
    cylinder(0, 1.35, 0, .201, 2.366, wood, timber)
    for (const [i, color] of [blue, green, yellow, 0xe7802a, red].entries()) {
      const outer = 1.025 - i * .131
      const geo = new THREE.TorusGeometry((outer + .226) / 2, (outer - .226) / 2, 10, 28)
      geo.scale(1, 1, .419 / (outer - .226))
      add(geo, paint, color, 0, .445 + i * .416, 0, forward)
    }
    egg(0, 2.607, 0, .348, .348, .348, wood, timber)
  })

  // Multi-panel ball. Each panel dips a little along its stitched edge.
  toy('Ball',[2.556,2.556,2.556],14.48, 0, -2.04, .24, () => {
    const r = 1.278
    shadow(0, 0, 3.45, 3.45, .55)
    shadow(0, 0, 1.54, 1.54, .62)
    const tilt = new THREE.Euler(.62, .037, -.71)
    for (const [i, color] of [blue, ivory, yellow, ivory, red, ivory].entries()) {
      const geo = new THREE.SphereGeometry(r, 10, 26, i * PI / 3, PI / 3)
      const p = geo.attributes.position
      for (let j = 0; j < p.count; j++) {
        if (j % 11 === 0 || j % 11 === 10) {
          p.setXYZ(j, p.getX(j) * .984, p.getY(j) * .984, p.getZ(j) * .984)
        }
      }
      geo.computeVertexNormals()
      add(geo, paint, color, 0, r, 0, tilt.toArray().slice(0, 3))
    }
    for (const side of [-1, 1]) {
      const cap = new THREE.Vector3(0, r * .982 * side, 0).applyEuler(tilt)
      egg(cap.x, r + cap.y, cap.z, .276, .045, .276, blue, paint, tilt.toArray().slice(0, 3))
    }
  })

  // Woven rug, corded border and loose tassels at the near edge.
  const weave = rug()
  const carpet = standard({ map: weave, roughness: 1, bumpMap: weave, bumpScale: .024 })
  at(6.88, 0, 14.49, .106, () => {
    boxShadow(0, 0, 17.09, 11.39, .32, .72)
    box(0, .051, 0, 17, .102, 11.33, 0x234556, .04, fabric)
    add(new THREE.PlaneGeometry(16.976, 11.312), carpet, 0xffffff, 0, .105, 0, [-PI / 2, 0, 0])
    for (let i = 0; i < 142; i++) {
      const x = (i - 70.5) * .119
      box(x, .031, -5.742, .082, .049, .173 + rand() * .134,
        i % 2 ? 0xdcc9a5 : ivory, 0, fabric, [.145, rand() * .36 - .18, 0])
    }
  })

  // Printed alphabet cubes and coloured wooden construction blocks.
  function abc(x, z, angle, letter) {
    toy('Buchstabenwürfel',[1.174,1.174,1.174],x, 0, z, angle, () => {
      shadow(0, 0, 2.45, 2.45, .62)
      boxShadow(0, 0, 1.163, 1.163, .39, .72)
      box(0, .587, 0, 1.174, 1.174, 1.174, wood, .066, timber)
      function print(index, x, y, z, rot) {
        const face = new THREE.PlaneGeometry(1.079, 1.079)
        const uv = face.attributes.uv
        for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + index) / 3)
        add(face, letters, 0xffffff, x, y, z, rot)
      }
      print(letter, 0, 1.177, 0, [-PI / 2, 0, 0])
      for (const s of [-1, 1]) {
        print((letter + 1) % 3, 0, .587, s * .59, [0, s < 0 ? PI : 0, 0])
        print((letter + 2) % 3, s * .59, .587, 0, [0, s * PI / 2, 0])
      }
    })
  }
  abc(-8.66, 8.68, -.3, 0)
  abc(-7.12, 9.09, .27, 1)
  abc(-8.32, 10.36, .12, 2)
  function brick(x, z, angle, color, length = 1.48, base = 0) {
    toy('Bauklotz',[length,.636,.636],x, base, z, angle, () => {
      shadow(0, 0, length * 1.9, 1.34, .57, .007)
      boxShadow(0, 0, length - .025, .607, .34, .67)
      box(0, .318, 0, length, .636, .636, color, .051, color === wood ? timber : paint)
    })
  }
  brick(-11.11, 9.32, -.66, yellow)
  brick(-10.55, 8.28, .36, green, .69)
  brick(-13.87, -.28, .82, red, .73)
  brick(-15.27, .86, .31, wood)
  brick(3.88, -9.34, .42, red)
  brick(5.24, -9.82, -.44, yellow, .7)
  brick(5.98, -8.67, .27, wood)
  brick(14.67, 1.49, -.81, blue)
  brick(13.71, .58, .45, yellow, .74)
  brick(6.84, 9.87, .43, red, 1.48, .105)
  brick(8.21, 10.29, -.36, wood, .69, .105)

  // Sharpened coloured pencils left on the floor.
  for (const [x, z, angle, color] of [
    [-3.34, 8.74, -.51, yellow], [-3.38, 9.43, -.31, red], [-4.3, 10.49, .17, green]
  ]) {
    toy('Buntstift',[2.91,.208,.208],x, .104, z, angle, () => {
      shadow(0, 0, 3.65, .48, .6, -.097)
      add(new THREE.CylinderGeometry(.104, .104, 2.42, 6), paint, color, 0, 0, 0, horizontal)
      cylinder(-1.322, 0, 0, .104, .228, wood, timber, horizontal, .031)
      cylinder(-1.47, 0, 0, .032, .077, color, paint, horizontal, .005)
      cylinder(1.159, 0, 0, .109, .058, ivory, paint, horizontal)
    })
  }

  collect(room)
  return room
}
