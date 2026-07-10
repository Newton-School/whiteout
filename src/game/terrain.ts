import * as THREE from 'three'
import { height, grad, WORLD_HALF, WATER_LEVEL } from '../engine/heightfield'

const SEGMENTS = 256

/**
 * The terrain mesh is f made visible: vertices displaced by height(), normals
 * computed from the exact analytic gradient (n = normalize(-fx, 1, -fz)) —
 * which is why the lighting itself is a picture of ∇f.
 */
export function buildTerrain(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(WORLD_HALF * 2, WORLD_HALF * 2, SEGMENTS, SEGMENTS)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const normals = new Float32Array(pos.count * 3)
  const slopes = new Float32Array(pos.count)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const h = height(x, z)
    pos.setY(i, h)
    const g = grad(x, z)
    const inv = 1 / Math.hypot(g.x, 1, g.z)
    normals[i * 3] = -g.x * inv
    normals[i * 3 + 1] = 1 * inv
    normals[i * 3 + 2] = -g.z * inv
    slopes[i] = Math.hypot(g.x, g.z)
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  geo.setAttribute('aSlope', new THREE.BufferAttribute(slopes, 1))

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLampPos: { value: new THREE.Vector3() },
      uLampDir: { value: new THREE.Vector3(0, -0.2, 1) },
      uLampOn: { value: 1 },
      uCamPos: { value: new THREE.Vector3() },
      uFogDensity: { value: 0.006 },
      uFogColor: { value: new THREE.Color(0.045, 0.06, 0.085) },
      uVisor: { value: 0 },
      uFlare1: { value: new THREE.Vector3(0, -999, 0) },
      uFlare2: { value: new THREE.Vector3(0, -999, 0) },
    },
    vertexShader: /* glsl */ `
      attribute float aSlope;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vSlope;
      void main() {
        vWorld = position;
        vNormal = normal;
        vSlope = aSlope;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLampPos;
      uniform vec3 uLampDir;
      uniform float uLampOn;
      uniform vec3 uCamPos;
      uniform float uFogDensity;
      uniform vec3 uFogColor;
      uniform float uVisor;
      uniform vec3 uFlare1;
      uniform vec3 uFlare2;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vSlope;

      vec3 flareLight(vec3 fp, vec3 n, vec3 base) {
        vec3 to = vWorld - fp;
        float d = length(to);
        float att = 1.0 / (1.0 + 0.15 * d + 0.03 * d * d);
        float lamb = max(dot(n, normalize(-to)), 0.0);
        return base * vec3(1.0, 0.42, 0.22) * att * lamb * 3.0;
      }

      void main() {
        float h = vWorld.y;
        vec3 n = normalize(vNormal);

        // altitude + slope palette (night-desaturated)
        vec3 valley = vec3(0.115, 0.150, 0.120);
        vec3 forest = vec3(0.085, 0.115, 0.095);
        vec3 rock   = vec3(0.265, 0.275, 0.305);
        vec3 snow   = vec3(0.760, 0.815, 0.880);
        vec3 col = mix(forest, valley, smoothstep(-9.0, -1.0, h));
        col = mix(col, rock, smoothstep(4.0, 15.0, h));
        col = mix(col, snow, smoothstep(17.0, 25.0, h));
        // cliffs shed snow: steep high ground reads as rock
        col = mix(col, rock, smoothstep(0.62, 1.05, vSlope) * smoothstep(12.0, 16.0, h) * 0.9);

        // moonlight (the diffuse term IS dot(normal, light) — i.e. the gradient)
        vec3 moonDir = normalize(vec3(0.35, 0.8, 0.45));
        float moon = max(dot(n, moonDir), 0.0);
        vec3 lit = col * (0.14 + 0.44 * moon) * vec3(0.72, 0.82, 1.06);

        // headlamp
        vec3 toFrag = vWorld - uLampPos;
        float d = length(toFrag);
        vec3 L = toFrag / max(d, 1e-4);
        float cone = smoothstep(0.78, 0.93, dot(L, normalize(uLampDir)));
        float att = 1.0 / (1.0 + 0.03 * d + 0.014 * d * d);
        float lamb = max(dot(n, -L), 0.0);
        lit += col * cone * att * lamb * vec3(1.0, 0.87, 0.60) * 3.2 * uLampOn;

        // flare glow
        lit += flareLight(uFlare1, n, col);
        lit += flareLight(uFlare2, n, col);

        // survey visor: level sets painted on the world
        if (uVisor > 0.5) {
          float ci = 4.0; // contour interval
          float fh = fract(h / ci);
          float w = fwidth(h / ci) * 1.6;
          float line = 1.0 - smoothstep(0.0, max(w, 0.02) * 2.0, min(fh, 1.0 - fh));
          float ci5 = 20.0; // index contours
          float fh5 = fract(h / ci5);
          float w5 = fwidth(h / ci5) * 1.6;
          float line5 = 1.0 - smoothstep(0.0, max(w5, 0.012) * 2.0, min(fh5, 1.0 - fh5));
          vec3 ink = vec3(0.30, 0.95, 0.80);
          lit = lit * vec3(0.82, 1.02, 0.97) + vec3(0.0, 0.012, 0.008);
          lit = mix(lit, ink * (0.28 + 0.72 * moon + cone * att * 0.8), clamp(line * 0.55 + line5 * 0.85, 0.0, 1.0));
        }

        // storm fog
        float fd = length(vWorld - uCamPos);
        float fog = 1.0 - exp(-uFogDensity * uFogDensity * fd * fd);
        vec3 outCol = mix(lit, uFogColor, clamp(fog, 0.0, 1.0));
        gl_FragColor = vec4(outCol, 1.0);
      }
    `,
  })

  const mesh = new THREE.Mesh(geo, material)
  mesh.name = 'terrain'
  return mesh
}

export function buildWater(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(WORLD_HALF * 2, WORLD_HALF * 2, 1, 1)
  geo.rotateX(-Math.PI / 2)
  const mat = new THREE.MeshStandardMaterial({
    color: 0x0a1826,
    transparent: true,
    opacity: 0.86,
    roughness: 0.18,
    metalness: 0.55,
    emissive: 0x06121e,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.position.y = WATER_LEVEL
  mesh.name = 'water'
  return mesh
}

export function buildStars(): THREE.Points {
  const N = 900
  const positions = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) {
    const th = Math.random() * Math.PI * 2
    const ph = Math.acos(Math.random() * 0.85) // keep above horizon
    const r = 800
    positions[i * 3] = r * Math.sin(ph) * Math.cos(th)
    positions[i * 3 + 1] = r * Math.cos(ph)
    positions[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const mat = new THREE.PointsMaterial({
    color: 0xbfd4ef,
    size: 1.6,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.75,
    fog: false,
  })
  return new THREE.Points(geo, mat)
}

/** Kestrel Ridge Station — a lit hut so "home" reads from far away. */
export function buildStation(x: number, z: number): THREE.Group {
  const g = new THREE.Group()
  const y = height(x, z)
  const hut = new THREE.Mesh(
    new THREE.BoxGeometry(5, 3, 4),
    new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.9 }),
  )
  hut.position.set(0, 1.5, 0)
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 2, 4),
    new THREE.MeshStandardMaterial({ color: 0x1c1f26, roughness: 0.9 }),
  )
  roof.position.set(0, 4, 0)
  roof.rotation.y = Math.PI / 4
  const windowPane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1),
    new THREE.MeshBasicMaterial({ color: 0xffc46b }),
  )
  windowPane.position.set(0, 1.6, 2.01)
  const lamp = new THREE.PointLight(0xffb35c, 2.2, 40, 1.6)
  lamp.position.set(0, 3, 2.5)
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 6),
    new THREE.MeshStandardMaterial({ color: 0x444a55 }),
  )
  mast.position.set(2.4, 3, -1.5)
  const beaconTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.16),
    new THREE.MeshBasicMaterial({ color: 0xff4444 }),
  )
  beaconTip.position.set(2.4, 6.1, -1.5)
  beaconTip.name = 'stationBeacon'
  g.add(hut, roof, windowPane, lamp, mast, beaconTip)
  g.position.set(x, y, z)
  return g
}

/** Objective beacon: a soft pillar of light visible through the storm. */
export function buildBeacon(): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(0.7, 1.1, 70, 12, 1, true)
  const mat = new THREE.MeshBasicMaterial({
    color: 0x66d9e8,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  })
  const m = new THREE.Mesh(geo, mat)
  m.visible = false
  m.name = 'beacon'
  return m
}
