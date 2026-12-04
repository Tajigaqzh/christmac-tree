import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import './App.css'

function WinterScene() {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = host.current
    if (!root) return
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(38, root.clientWidth / root.clientHeight, 0.1, 100)
    camera.position.set(0, 3.8, 12.5)
    camera.lookAt(0, 2.45, 0)
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(root.clientWidth, root.clientHeight)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.outputColorSpace = THREE.SRGBColorSpace
    root.appendChild(renderer.domElement)

    scene.add(new THREE.AmbientLight(0xb7d2ff, 1.7))
    const moonLight = new THREE.DirectionalLight(0xffe6c6, 3.5)
    moonLight.position.set(-4, 8, 6)
    moonLight.castShadow = true
    scene.add(moonLight)
    const fill = new THREE.PointLight(0x78aaff, 18, 12)
    fill.position.set(3, 3, 2)
    scene.add(fill)

    const tree = new THREE.Group()
    scene.add(tree)
    const greensMaterials = [0x0b3028, 0x103b2d, 0x124331, 0x153f31].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, flatShading: true }))
    const greens = [
      { y: 0.62, h: 1.58, r: 1.17 },
      { y: 1.38, h: 1.53, r: 0.96 },
      { y: 2.12, h: 1.48, r: 0.74 },
      { y: 2.83, h: 1.42, r: 0.52 },
    ]
    greens.forEach((tier, i) => {
      const bough = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 9, 2), greensMaterials[i])
      bough.position.y = tier.y
      bough.rotation.y = i * 0.22
      bough.castShadow = true
      bough.receiveShadow = true
      tree.add(bough)
    })
    // Fine, tapered needle sprays replace the smooth outer cone silhouette.
    // The dark cones remain as the shaded interior visible between branches.
    const branchStarts: THREE.Vector3[] = []
    const branchEnds: THREE.Vector3[] = []
    const needleBases: THREE.Vector3[] = []
    const needleDirections: THREE.Vector3[] = []
    const needleColors: number[] = []
    const addBranch = (start: THREE.Vector3, end: THREE.Vector3) => {
      branchStarts.push(start.clone())
      branchEnds.push(end.clone())
    }
    const addSpray = (start: THREE.Vector3, end: THREE.Vector3, outward: THREE.Vector3, across: THREE.Vector3, samples: number, fanCount: number, seed: number) => {
      for (let sample = 0; sample < samples; sample++) {
        const along = 0.18 + (sample / Math.max(1, samples - 1)) * 0.82
        const center = start.clone().lerp(end, along)
        for (let fan = 0; fan < fanCount; fan++) {
          const angle = (fan / fanCount) * Math.PI * 2 + seed * 0.37 + sample * 0.31
          const direction = outward.clone().multiplyScalar(0.76)
            .addScaledVector(across, Math.cos(angle) * 0.63)
            .add(new THREE.Vector3(0, -0.24 + Math.sin(angle) * 0.18, 0))
            .normalize()
          needleBases.push(center.clone().addScaledVector(across, Math.sin(angle) * 0.018))
          needleDirections.push(direction)
          const palette = [0x123f31, 0x18533a, 0x1b6041, 0x286747, 0x8cae9c]
          const frost = (sample + fan + seed) % 17 === 0
          needleColors.push(frost ? palette[4] : palette[(seed + sample * 2 + fan) % 4])
        }
      }
    }

    for (let level = 0; level < 10; level++) {
      const y = 0.12 + level * 0.335
      const width = Math.max(0.12, 1.32 * (1 - y / 4.12))
      const branchCount = level < 3 ? 10 : 8
      for (let branch = 0; branch < branchCount; branch++) {
        const angle = (branch / branchCount) * Math.PI * 2 + level * 0.43 + Math.sin(branch * 4.7 + level) * 0.08
        const radial = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle))
        const across = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle))
        const length = width * (0.84 + 0.13 * Math.sin(branch * 2.1 + level * 0.8))
        const start = new THREE.Vector3(0, y + 0.035, 0)
        const end = radial.clone().multiplyScalar(length)
        end.y = y - 0.2 - (branch % 3) * 0.035
        addBranch(start, end)
        addSpray(start, end, radial, across, 6, 6, branch + level * 11)

        // Short secondary shoots split from each bough, like the smaller
        // branchlets visible between the long, drooping pine tips.
        for (let twig = 0; twig < 3; twig++) {
          const along = 0.39 + twig * 0.2
          const twigStart = start.clone().lerp(end, along)
          const side = twig % 2 === 0 ? 1 : -1
          const twigEnd = twigStart.clone()
            .addScaledVector(radial, 0.16 * (1 - y / 4.4))
            .addScaledVector(across, side * 0.12)
          twigEnd.y -= 0.075
          addBranch(twigStart, twigEnd)
          addSpray(twigStart, twigEnd, radial.clone().addScaledVector(across, side * 0.55).normalize(), across, 4, 4, branch + twig + level * 7)
        }
      }
    }

    const branchGeometry = new THREE.CylinderGeometry(0.008, 0.022, 1, 5)
    const branchMaterial = new THREE.MeshStandardMaterial({ color: 0x344c35, roughness: 1 })
    const branchMesh = new THREE.InstancedMesh(branchGeometry, branchMaterial, branchStarts.length)
    const branchDummy = new THREE.Object3D()
    branchStarts.forEach((start, index) => {
      const end = branchEnds[index]
      const direction = end.clone().sub(start)
      branchDummy.position.copy(start).add(end).multiplyScalar(0.5)
      branchDummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize())
      branchDummy.scale.set(1, direction.length(), 1)
      branchDummy.updateMatrix()
      branchMesh.setMatrixAt(index, branchDummy.matrix)
    })
    branchMesh.castShadow = true
    tree.add(branchMesh)

    const needleGeometry = new THREE.ConeGeometry(0.012, 0.19, 4, 1)
    const needleMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, flatShading: true })
    const needles = new THREE.InstancedMesh(needleGeometry, needleMaterial, needleBases.length)
    const needleDummy = new THREE.Object3D()
    const needleUp = new THREE.Vector3(0, 1, 0)
    const needleColor = new THREE.Color()
    needleBases.forEach((base, index) => {
      needleDummy.position.copy(base)
      needleDummy.quaternion.setFromUnitVectors(needleUp, needleDirections[index])
      const size = 0.76 + ((index * 17) % 23) / 50
      needleDummy.scale.set(size, size, size)
      needleDummy.updateMatrix()
      needles.setMatrixAt(index, needleDummy.matrix)
      needleColor.setHex(needleColors[index])
      needles.setColorAt(index, needleColor)
    })
    needles.instanceMatrix.needsUpdate = true
    if (needles.instanceColor) needles.instanceColor.needsUpdate = true
    tree.add(needles)
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.23, 0.72, 8), new THREE.MeshStandardMaterial({ color: 0x71442d, roughness: 1 }))
    trunk.position.y = -0.13
    tree.add(trunk)

    const gold = new THREE.MeshStandardMaterial({ color: 0xffd26a, metalness: 0.5, roughness: 0.26, emissive: 0x9b5600, emissiveIntensity: 0.35 })
    const starShape = new THREE.Shape()
    for (let i = 0; i < 10; i++) {
      const angle = Math.PI / 2 + i * Math.PI / 5
      const radius = i % 2 === 0 ? 0.29 : 0.13
      const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius
      i === 0 ? starShape.moveTo(x, y) : starShape.lineTo(x, y)
    }
    starShape.closePath()
    const star = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape, { depth: 0.09, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.03, bevelSegments: 2 }), gold)
    star.position.set(0, 3.68, 0)
    star.userData.isTreeStar = true
    tree.add(star)
    const starLight = new THREE.PointLight(0xffd278, 1.8, 2.4)
    starLight.position.set(0, 3.7, 0.05)
    tree.add(starLight)
    const baubles: THREE.Mesh[] = []
    const colors = [0xe8a451, 0xd9534d, 0xa9d9c5, 0xf1d596]
    for (let i = 0; i < 34; i++) {
      const y = 0.12 + Math.random() * 3.05
      const radius = (1 - y / 4.2) * 1.07
      const angle = i * 2.399
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.075 + Math.random() * 0.035, 12, 12), new THREE.MeshStandardMaterial({ color: colors[i % colors.length], metalness: 0.32, roughness: 0.24, emissive: colors[i % colors.length], emissiveIntensity: 0.13 }))
      orb.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius)
      tree.add(orb)
      baubles.push(orb)
    }
    for (let row = 0; row < 4; row++) {
      const points: THREE.Vector3[] = []
      const centerY = 0.3 + row * 0.77
      for (let j = 0; j <= 100; j++) {
        const t = j / 100
        const angle = t * Math.PI * 2
        const y = centerY - t * 0.65
        const radius = (1 - y / 4.1) * 1.08 + 0.035
        points.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius))
      }
      const thread = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 100, 0.017, 5, false), new THREE.MeshStandardMaterial({ color: row % 2 ? 0xd9b77d : 0xd2e4d8, metalness: 0.42, roughness: 0.32, emissive: 0x806224, emissiveIntensity: 0.16 }))
      tree.add(thread)
    }

    const gifts = new THREE.Group()
    scene.add(gifts)
    const giftColors = [0x9d2937, 0x244a40, 0xc49b56, 0x6a3647]
    for (let i = 0; i < 7; i++) {
      const angle = i * Math.PI * 2 / 7
      const radius = 1.35 + (i % 2) * 0.22
      const w = 0.44 + (i % 3) * 0.12
      const box = new THREE.Group()
      const mat = new THREE.MeshStandardMaterial({ color: giftColors[i % giftColors.length], roughness: 0.48 })
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, w * 0.72, w * 0.75), mat)
      body.position.y = w * 0.36
      body.castShadow = true
      box.add(body)
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(w * 0.12, w * 0.75, w * 0.77), gold)
      ribbon.position.y = w * 0.37
      box.add(ribbon)
      const cross = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, w * 0.09, w * 0.1), gold)
      cross.position.y = w * 0.75
      box.add(cross)
      box.position.set(Math.cos(angle) * radius, -0.38, Math.sin(angle) * radius)
      box.userData.giftIndex = i
      box.rotation.y = -angle
      gifts.add(box)
    }
    const giftsBaseY = gifts.children.map((gift) => gift.position.y)

    const sleigh = new THREE.Group()
    scene.add(sleigh)
    const sleighRed = new THREE.MeshStandardMaterial({ color: 0x8e2632, roughness: 0.42, metalness: 0.08 })
    const sleighWood = new THREE.MeshStandardMaterial({ color: 0x67412d, roughness: 0.74 })
    const sleighSide = new THREE.Shape()
    sleighSide.moveTo(-0.63, 0.16)
    sleighSide.lineTo(0.43, 0.16)
    sleighSide.quadraticCurveTo(0.68, 0.16, 0.69, 0.38)
    sleighSide.quadraticCurveTo(0.7, 0.57, 0.55, 0.67)
    sleighSide.lineTo(0.42, 0.49)
    sleighSide.lineTo(-0.42, 0.49)
    sleighSide.quadraticCurveTo(-0.58, 0.47, -0.63, 0.31)
    sleighSide.closePath()
    const sleighHull = new THREE.Mesh(new THREE.ExtrudeGeometry(sleighSide, { depth: 0.62, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.025, bevelThickness: 0.025 }), sleighRed)
    sleighHull.position.z = -0.31
    sleighHull.castShadow = true
    sleigh.add(sleighHull)
    const runnerMaterial = new THREE.MeshStandardMaterial({ color: 0xd4ad66, metalness: 0.62, roughness: 0.28 })
    const runnerPoints = [
      new THREE.Vector3(-0.72, 0.1, 0), new THREE.Vector3(-0.58, 0.055, 0),
      new THREE.Vector3(-0.27, 0.05, 0), new THREE.Vector3(0.35, 0.05, 0),
      new THREE.Vector3(0.61, 0.06, 0), new THREE.Vector3(0.76, 0.15, 0),
      new THREE.Vector3(0.74, 0.29, 0), new THREE.Vector3(0.62, 0.34, 0),
    ]
    for (const z of [-0.29, 0.29]) {
      const path = new THREE.CatmullRomCurve3(runnerPoints.map((point) => new THREE.Vector3(point.x, point.y, z)))
      const runner = new THREE.Mesh(new THREE.TubeGeometry(path, 32, 0.026, 7, false), runnerMaterial)
      runner.castShadow = true
      sleigh.add(runner)
    }
    for (const x of [-0.35, 0.3]) {
      const support = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.53, 7), runnerMaterial)
      support.rotation.x = Math.PI / 2
      support.position.set(x, 0.15, 0)
      sleigh.add(support)
    }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.48), sleighWood)
    seat.position.set(-0.08, 0.54, 0)
    seat.castShadow = true
    sleigh.add(seat)
    const sleighStripe = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.028, 0.018), runnerMaterial)
    sleighStripe.position.set(-0.01, 0.39, 0.326)
    sleigh.add(sleighStripe)
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), new THREE.MeshStandardMaterial({ color: 0x47634d, roughness: 0.92 }))
    sack.scale.set(1, 1.18, 0.86)
    sack.position.set(-0.28, 0.81, -0.05)
    sack.castShadow = true
    sleigh.add(sack)
    const sackTie = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 6, 12), runnerMaterial)
    sackTie.position.set(-0.28, 0.98, -0.05)
    sleigh.add(sackTie)
    for (const [x, color] of [[-0.42, 0xc13e45], [-0.03, 0xe7d1a2]] as const) {
      const parcel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.2), new THREE.MeshStandardMaterial({ color, roughness: 0.52 }))
      parcel.position.set(x, 0.77, 0.08)
      parcel.rotation.y = x * 2
      parcel.castShadow = true
      sleigh.add(parcel)
      const parcelRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.19, 0.21), runnerMaterial)
      parcelRibbon.position.set(x, 0.77, 0.08)
      parcelRibbon.rotation.y = x * 2
      sleigh.add(parcelRibbon)
    }
    sleigh.position.set(-2.05, -0.43, 1.9)
    sleigh.scale.setScalar(0.82)

    const reindeer = new THREE.Group()
    scene.add(reindeer)
    const deerFur = new THREE.MeshStandardMaterial({ color: 0x80543a, roughness: 0.94 })
    const deerLight = new THREE.MeshStandardMaterial({ color: 0xc59a70, roughness: 0.9 })
    const deerHoof = new THREE.MeshStandardMaterial({ color: 0x332b28, roughness: 0.72 })
    const antlerMaterial = new THREE.MeshStandardMaterial({ color: 0xc5a77d, roughness: 0.8 })
    const deerBody = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), deerFur)
    deerBody.scale.set(1.38, 0.72, 0.7)
    deerBody.position.set(0, 0.55, 0)
    deerBody.castShadow = true
    reindeer.add(deerBody)
    const deerNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.16, 0.43, 9), deerFur)
    deerNeck.position.set(0.3, 0.78, 0)
    deerNeck.rotation.z = -0.42
    deerNeck.castShadow = true
    reindeer.add(deerNeck)
    const deerHead = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), deerFur)
    deerHead.scale.set(0.82, 1.08, 0.8)
    deerHead.position.set(0.43, 0.98, 0)
    deerHead.castShadow = true
    reindeer.add(deerHead)
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), deerLight)
    muzzle.scale.set(1.18, 0.72, 0.82)
    muzzle.position.set(0.53, 0.88, 0.045)
    reindeer.add(muzzle)
    const reindeerNose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), new THREE.MeshStandardMaterial({ color: 0xc43e43, roughness: 0.4, emissive: 0x551014, emissiveIntensity: 0.18 }))
    reindeerNose.position.set(0.62, 0.91, 0.08)
    reindeer.add(reindeerNose)
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 7, 7), new THREE.MeshStandardMaterial({ color: 0x201c1a }))
      eye.position.set(0.47, 1.04, side * 0.12)
      reindeer.add(eye)
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.2, 6), deerFur)
      ear.position.set(0.32, 1.12, side * 0.13)
      ear.rotation.z = -0.25
      ear.rotation.x = side * 0.5
      reindeer.add(ear)
      const antlerRoot = new THREE.Vector3(0.35, 1.1, side * 0.1)
      const antlerCurves = [
        [antlerRoot, new THREE.Vector3(0.3, 1.32, side * 0.13), new THREE.Vector3(0.38, 1.48, side * 0.14)],
        [new THREE.Vector3(0.31, 1.3, side * 0.13), new THREE.Vector3(0.18, 1.38, side * 0.17)],
        [new THREE.Vector3(0.34, 1.38, side * 0.14), new THREE.Vector3(0.47, 1.44, side * 0.18)],
      ]
      antlerCurves.forEach((points) => {
        const antler = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 8, 0.018, 5, false), antlerMaterial)
        reindeer.add(antler)
      })
    }
    for (const x of [-0.22, 0.23]) {
      for (const z of [-0.13, 0.13]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.34, 7), deerFur)
        leg.position.set(x, 0.28, z)
        leg.rotation.z = x > 0 ? -0.08 : 0.08
        leg.castShadow = true
        reindeer.add(leg)
        const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 7), deerHoof)
        hoof.position.set(x, 0.1, z)
        reindeer.add(hoof)
      }
    }
    const harness = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.022, 5, 14), runnerMaterial)
    harness.position.set(0.07, 0.56, 0)
    harness.rotation.y = Math.PI / 2
    reindeer.add(harness)
    const towLine = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.78, 5), runnerMaterial)
    towLine.rotation.z = Math.PI / 2
    towLine.position.set(-0.55, 0.34, 0)
    reindeer.add(towLine)
    reindeer.position.set(-0.75, -0.445, 1.95)
    reindeer.scale.setScalar(0.62)

    const santa = new THREE.Group()
    scene.add(santa)
    const santaRed = new THREE.MeshStandardMaterial({ color: 0xa92e3b, roughness: 0.75 })
    const santaWhite = new THREE.MeshStandardMaterial({ color: 0xf3eee3, roughness: 0.9 })
    const skin = new THREE.MeshStandardMaterial({ color: 0xe9b999, roughness: 0.8 })
    const belt = new THREE.MeshStandardMaterial({ color: 0x292a2c, roughness: 0.5 })
    const buckle = new THREE.MeshStandardMaterial({ color: 0xd5ad60, metalness: 0.45, roughness: 0.3 })
    const makeLimb = (radius: number, length: number, material: THREE.Material) => {
      const pivot = new THREE.Group()
      const part = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.78, radius, length, 8), material)
      part.position.y = -length / 2
      part.castShadow = true
      pivot.add(part)
      return pivot
    }
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.39, 0.74, 12, 2), santaRed)
    body.position.y = 0.87
    body.castShadow = true
    santa.add(body)
    const coatTrim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.052, 7, 18), santaWhite)
    coatTrim.rotation.x = Math.PI / 2
    coatTrim.position.y = 0.51
    santa.add(coatTrim)
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 7, 16), santaWhite)
    collar.rotation.x = Math.PI / 2
    collar.position.y = 1.21
    santa.add(collar)
    const coatFront = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.48, 0.035), santaWhite)
    coatFront.position.set(0, 0.88, 0.285)
    santa.add(coatFront)
    const beltMesh = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.042, 6, 16), belt)
    beltMesh.rotation.x = Math.PI / 2
    beltMesh.position.y = 0.78
    santa.add(beltMesh)
    const buckleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.085, 0.035), buckle)
    buckleMesh.position.set(0, 0.78, 0.3)
    santa.add(buckleMesh)
    for (const y of [0.64, 0.91, 1.06]) {
      const button = new THREE.Mesh(new THREE.SphereGeometry(0.025, 7, 7), buckle)
      button.position.set(0, y, 0.31)
      santa.add(button)
    }
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), skin)
    head.position.y = 1.32
    head.castShadow = true
    santa.add(head)
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), santaWhite)
    beard.scale.set(1, 0.78, 0.72)
    beard.position.set(0, 1.2, 0.12)
    santa.add(beard)
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.24, 7), santaWhite)
      tuft.position.set(Math.cos(angle) * 0.11, 1.09 - (i % 3) * 0.035, 0.16 + Math.sin(angle) * 0.025)
      tuft.rotation.z = Math.PI + Math.cos(angle) * 0.28
      tuft.rotation.x = Math.sin(angle) * 0.22
      santa.add(tuft)
    }
    for (const side of [-1, 1]) {
      const moustache = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 7), santaWhite)
      moustache.scale.set(1, 0.52, 0.55)
      moustache.position.set(side * 0.085, 1.225, 0.275)
      moustache.rotation.z = side * -0.2
      santa.add(moustache)
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 7), new THREE.MeshStandardMaterial({ color: 0xd89079, roughness: 0.92 }))
      cheek.position.set(side * 0.16, 1.29, 0.17)
      santa.add(cheek)
      const brow = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), santaWhite)
      brow.scale.set(1, 0.35, 0.42)
      brow.position.set(side * 0.075, 1.405, 0.2)
      santa.add(brow)
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), skin)
    nose.scale.set(1, 0.82, 0.8)
    nose.position.set(0, 1.29, 0.29)
    santa.add(nose)
    const hatGeometry = new THREE.ConeGeometry(0.2, 0.45, 10, 5)
    const hatPositions = hatGeometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < hatPositions.count; i++) {
      const height = hatPositions.getY(i) + 0.225
      hatPositions.setX(i, hatPositions.getX(i) + Math.pow(height / 0.45, 1.7) * 0.2)
    }
    hatGeometry.computeVertexNormals()
    const hat = new THREE.Mesh(hatGeometry, santaRed)
    hat.position.set(-0.02, 1.69, 0)
    santa.add(hat)
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), santaWhite)
    pom.position.set(0.18, 1.91, 0)
    santa.add(pom)
    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.09, 12), santaWhite)
    hatBand.position.y = 1.51
    santa.add(hatBand)
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2
      const furStitch = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), santaWhite)
      furStitch.position.set(Math.cos(angle) * 0.19, 1.51, Math.sin(angle) * 0.19)
      santa.add(furStitch)
    }
    const eyesMat = new THREE.MeshStandardMaterial({ color: 0x292324 })
    for (const x of [-0.075, 0.075]) {
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.034, 7, 7), santaWhite)
      sclera.position.set(x, 1.35, 0.198)
      santa.add(sclera)
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), eyesMat)
      eye.position.set(x, 1.35, 0.226)
      santa.add(eye)
    }
    const arms = [-1, 1].map((side) => {
      const arm = makeLimb(0.1, 0.42, santaRed)
      arm.position.set(side * 0.32, 1.04, 0)
      arm.rotation.z = side * -0.55
      arm.userData.baseRotationZ = arm.rotation.z
      santa.add(arm)
      const cuff = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), santaWhite)
      cuff.position.y = -0.36
      arm.add(cuff)
      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), santaRed)
      glove.position.y = -0.48
      arm.add(glove)
      return arm
    })
    const legs = [-1, 1].map((side) => {
      const leg = makeLimb(0.11, 0.38, belt)
      leg.position.set(side * 0.15, 0.49, 0)
      santa.add(leg)
      const boot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 7), belt)
      boot.scale.set(1, 0.65, 1.3)
      boot.position.set(0, -0.37, 0.05)
      leg.add(boot)
      const bootBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 0.025), buckle)
      bootBuckle.position.set(0, -0.37, 0.14)
      leg.add(bootBuckle)
      return leg
    })
    const greetingGift = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.2), new THREE.MeshStandardMaterial({ color: 0x285546, roughness: 0.5 }))
    greetingGift.position.set(0.12, -0.08, 0.04)
    arms[1].add(greetingGift)
    santa.scale.setScalar(0.78)
    santa.position.set(-3.5, -0.47, 1.5)

    const snowCount = 1000
    const snowPos = new Float32Array(snowCount * 3)
    for (let i = 0; i < snowCount; i++) {
      snowPos[i * 3] = (Math.random() - 0.5) * 16
      snowPos[i * 3 + 1] = Math.random() * 10
      snowPos[i * 3 + 2] = (Math.random() - 0.5) * 9
    }
    const snowGeometry = new THREE.BufferGeometry()
    snowGeometry.setAttribute('position', new THREE.BufferAttribute(snowPos, 3))
    const snow = new THREE.Points(snowGeometry, new THREE.PointsMaterial({ color: 0xe7f3ff, size: 0.045, transparent: true, opacity: 0.8, sizeAttenuation: true }))
    scene.add(snow)

    const floor = new THREE.Mesh(new THREE.CircleGeometry(20, 64), new THREE.MeshStandardMaterial({ color: 0x101c32, roughness: 0.95 }))
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -0.38
    floor.receiveShadow = true
    scene.add(floor)
    const clock = new THREE.Clock()
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    let starBoostUntil = 0
    const giftTappedAt = new Array(gifts.children.length).fill(-10)
    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    const onSceneClick = (event: MouseEvent) => {
      const bounds = renderer.domElement.getBoundingClientRect()
      pointer.set(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1)
      raycaster.setFromCamera(pointer, camera)
      const hits = raycaster.intersectObjects(scene.children, true)
      let target: THREE.Object3D | null = hits[0]?.object ?? null
      while (target && !target.userData.isTreeStar && target.userData.giftIndex === undefined) target = target.parent
      if (target?.userData.isTreeStar) starBoostUntil = clock.getElapsedTime() + 1.2
      if (target?.userData.giftIndex !== undefined) giftTappedAt[target.userData.giftIndex] = clock.getElapsedTime()
    }
    const onPointerMove = (event: PointerEvent) => {
      const bounds = renderer.domElement.getBoundingClientRect()
      pointer.set(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1)
      raycaster.setFromCamera(pointer, camera)
      renderer.domElement.style.cursor = raycaster.intersectObjects([star, ...gifts.children], true).length ? 'pointer' : 'default'
    }
    renderer.domElement.addEventListener('click', onSceneClick)
    renderer.domElement.addEventListener('pointermove', onPointerMove)
    const animate = () => {
      frame = requestAnimationFrame(animate)
      const delta = clock.getDelta()
      const t = clock.elapsedTime
      tree.rotation.y = reduceMotion ? t * 0.008 : Math.sin(t * 0.22) * 0.16 + t * 0.035
      const starGlow = t < starBoostUntil ? 1.15 : 0
      ;(star.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.35 + starGlow
      star.scale.setScalar(t < starBoostUntil ? 1.25 : 1)
      star.rotation.y = Math.sin(t * 0.3) * 0.08
      star.rotation.z = Math.sin(t * 0.7) * 0.08
      const walkPhase = t * 2.3
      const narrow = root.clientWidth < 560
      santa.position.x = reduceMotion ? (narrow ? -1.7 : -3.1) : Math.sin(t * 0.19) * (narrow ? 1.7 : 3.1)
      santa.rotation.y = Math.cos(t * 0.19) < 0 ? -0.72 : 0.72
      santa.position.y = -0.47 + Math.abs(Math.sin(walkPhase)) * 0.035
      legs.forEach((leg, i) => { leg.rotation.z = Math.sin(walkPhase + i * Math.PI) * 0.42 })
      arms.forEach((arm, i) => { arm.rotation.z = arm.userData.baseRotationZ + Math.sin(walkPhase + i * Math.PI + Math.PI) * 0.26 })
      sleigh.rotation.z = Math.sin(t * 0.65) * 0.012
      gifts.children.forEach((gift, i) => {
        const age = t - giftTappedAt[i]
        gift.position.y = giftsBaseY[i] + (age >= 0 && age < 0.65 ? Math.abs(Math.sin(age * 11)) * 0.2 * (1 - age / 0.65) : 0)
      })
      baubles.forEach((orb, i) => { (orb.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.12 + (Math.sin(t * 1.5 + i) + 1) * 0.12 })
      const positions = snowGeometry.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < snowCount; i++) {
        positions.array[i * 3 + 1] -= (0.55 + (i % 5) * 0.075) * delta
        positions.array[i * 3] += Math.sin(t + i) * 0.09 * delta
        if (positions.array[i * 3 + 1] < -0.3) positions.array[i * 3 + 1] = 9.5
      }
      positions.needsUpdate = true
      renderer.render(scene, camera)
    }
    animate()
    const resize = () => {
      if (!root) return
      camera.aspect = root.clientWidth / root.clientHeight
      if (camera.aspect < 0.75) {
        camera.fov = 34
        camera.position.set(0, 3.8, 13.2)
        camera.lookAt(0, 2.35, 0)
        sleigh.position.x = -1.7
        sleigh.scale.setScalar(0.6)
        reindeer.position.x = -1
        reindeer.scale.setScalar(0.42)
      } else {
        camera.fov = 38
        camera.position.set(0, 3.8, 12.5)
        camera.lookAt(0, 2.45, 0)
        sleigh.position.x = -2.05
        sleigh.scale.setScalar(0.82)
        reindeer.position.x = -0.75
        reindeer.scale.setScalar(0.62)
      }
      camera.updateProjectionMatrix()
      renderer.setSize(root.clientWidth, root.clientHeight)
    }
    window.addEventListener('resize', resize)
    resize()
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      renderer.domElement.removeEventListener('click', onSceneClick)
      renderer.domElement.removeEventListener('pointermove', onPointerMove)
      renderer.dispose()
      root.removeChild(renderer.domElement)
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach((material) => material.dispose())
        }
      })
    }
  }, [])

  return <div className="scene-canvas" ref={host} aria-label="A softly rotating Christmas tree with falling snow" />
}

function App() {
  const [musicOn, setMusicOn] = useState(false)
  const audioContext = useRef<AudioContext | null>(null)
  const timer = useRef<number | null>(null)
  const toggleMusic = () => {
    if (musicOn) {
      if (timer.current) window.clearInterval(timer.current)
      audioContext.current?.close()
      audioContext.current = null
      setMusicOn(false)
      return
    }
    const context = new AudioContext()
    audioContext.current = context
    const notes = [659.25, 659.25, 659.25, 0, 659.25, 659.25, 659.25, 0, 659.25, 783.99, 523.25, 587.33, 659.25, 0, 0, 0]
    let index = 0
    const playNote = () => {
      if (context.state === 'closed') return
      const frequency = notes[index++ % notes.length]
      if (!frequency) return
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0.0001, context.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.045, context.currentTime + 0.04)
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.42)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start()
      oscillator.stop(context.currentTime + 0.44)
    }
    void context.resume().then(playNote)
    timer.current = window.setInterval(playNote, 340)
    setMusicOn(true)
  }

  useEffect(() => () => {
    if (timer.current) window.clearInterval(timer.current)
    void audioContext.current?.close()
  }, [])

  return (
    <main className="winter-page">
      <div className="sky-glow" />
      <div className="stars" />
      <header className="topbar">
        <a className="brand" href="#home" aria-label="Evergreen home"><span className="brand-mark">✳</span> EVERGREEN</a>
        <span className="edition">A LITTLE WINTER MAGIC <i>✦</i> EST. 2025</span>
        <button className={`music-button ${musicOn ? 'is-playing' : ''}`} onClick={toggleMusic} aria-pressed={musicOn}>
          <span className="sound-icon">{musicOn ? '♫' : '♪'}</span><span>{musicOn ? 'MUSIC ON' : 'PLAY MUSIC'}</span><span className="sound-bars"><i /><i /><i /></span>
        </button>
      </header>
      <section className="hero-content" id="home">
        <div className="message">
          <span className="eyebrow"><i /> THE MOST WONDERFUL TIME OF THE YEAR</span>
          <h1>Let it snow,<br /><em>let it glow.</em></h1>
          <p>Somewhere between the first snowfall and the<br className="desktop-break" /> last twinkle of the lights, magic happens.</p>
          <div className="message-bottom"><span className="tiny-star">✳</span><span>A moment of calm, just for you.</span></div>
        </div>
        <div className="tree-stage">
          <div className="halo" />
          <WinterScene />
          <div className="tree-caption"><span>✦</span> &nbsp; MAKE A LITTLE WISH &nbsp; <span>✦</span></div>
        </div>
      </section>
      <div className="greeting-card"><span className="card-sparkle">✦</span><div><span className="card-label">A WISH FOR YOU</span><p>May your days be merry<br />&amp; bright.</p></div><span className="card-flower">✳</span></div>
      <footer className="bottom-note"><span>❄</span><span>TAKE A DEEP BREATH</span><i /> <span>YOU’RE RIGHT WHERE YOU NEED TO BE</span></footer>
    </main>
  )
}

export default App
