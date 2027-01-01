import {
  CustomBlending, DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor,
  Matrix4, RepeatWrapping, Texture, Vector3, ZeroFactor, type MeshPhysicalMaterialParameters,
} from 'three';
import { mirrorShader, type Street } from './street';

/** Finishes that need more than the metal-rough values a GLB carries: lacquer over solid black, and real glass. */
const physical: Record<string, MeshPhysicalMaterialParameters> = {
  Paint: { color: 0x020203, metalness: 0, roughness: .5, specularIntensity: .12, clearcoat: 1, clearcoatRoughness: .02 },
  Glass: { color: 0x0b1210, metalness: 0, roughness: .02, ior: 1.62, opacity: .2 },
  Lens: { color: 0x10141a, metalness: 0, roughness: .02, ior: 1.6, opacity: .04 },
  Partition: { color: 0x0c1011, metalness: 0, roughness: .03, ior: 1.5, opacity: .05 },
};

export function refine(source: MeshStandardMaterial, name: string): MeshStandardMaterial {
  const look = physical[name];
  const m = look ? new MeshPhysicalMaterial({ ...look, side: source.side }) : name === 'Parts' || name === 'Lamps'
    ? new MeshStandardMaterial() : source.clone();
  m.name = name;
  // The vertex colours carry baked light and finishes, not a tint. The shader below reads them.
  m.vertexColors = false;
  if (look?.opacity !== undefined) {
    // Reflections keep full strength however clear the glass is: only the tint is blended.
    m.transparent = true;
    m.side = DoubleSide;
    m.blending = CustomBlending;
    m.blendSrc = OneFactor;
    m.blendDst = OneMinusSrcAlphaFactor;
    // The city marks what moves in the alpha channel. Leave the mark of whatever is behind the glass.
    m.blendSrcAlpha = ZeroFactor;
    m.blendDstAlpha = OneFactor;
  }
  // The dark shell behind the panels also closes the shut lines, seen from either side.
  if (m.name === 'Gap') m.side = m.shadowSide = DoubleSide;
  return m;
}

type Kind = 'paint' | 'window' | 'lens' | 'parts' | 'tyre' | 'lamps' | 'sign' | 'plain';
const kinds: Record<string, Kind> = {
  Paint: 'paint', Glass: 'window', Lens: 'lens', Parts: 'parts', Rubber: 'tyre', Hire: 'sign',
  Lamps: 'lamps',
};
/**
 * Three shaders for the whole cab: lacquer, glass, and everything else. Ten took a computer that had never seen them more than a second to make, one after the other, before
 * the front page could open. Which finish it is, is a number that goes with the material.
 */
const code: Record<Kind, number> = { plain: 0, parts: 1, tyre: 2, lamps: 3, sign: 4, window: 5, lens: 6, paint: 7 };
const SCREEN = 8, PARTITION = 9;
/** Room for the joints of the most detailed cab. The two simpler ones have fewer, and would be other shaders for that alone. */
const JOINTS = 24;

const relief = `
  // Bump from a height in metres, sampled along the screen axes.
  vec3 cabRelief( vec3 n, vec3 h ) {
    vec3 sx = dFdx( -vViewPosition ), sy = dFdy( -vViewPosition );
    vec3 a = cross( sy, n ), b = cross( n, sx );
    float det = dot( sx, a );
    return normalize( abs( det ) * n - sign( det ) * ( ( h.y - h.x ) * a + ( h.z - h.x ) * b ) );
  }
  vec3 cabHeight( sampler2D map, vec2 uv, vec3 channel ) {
    return vec3( dot( texture2D( map, uv ).rgb, channel ), dot( texture2D( map, uv + dFdx( uv ) ).rgb, channel ), dot( texture2D( map, uv + dFdy( uv ) ).rgb, channel ) );
  }`;

const ownShade = `
    // What the panel mirrors of the road next to the car lies in the car's own shade.
    vec3 ray = reflect( normalize( pCab - vCabEye ), normalize( vCabNormal ) );
    if ( ray.y < 0. ) {
      vec2 q = abs( pCab.xz + ray.xz * pCab.y / max( -ray.y, .02 ) ) - vec2( .90, 2.36 );
      float gap = length( max( q, 0. ) ) + min( max( q.x, q.y ), 0. );
      cabShade = mix( .08, 1. - .55 * exp( -1.6 * max( gap, 0. ) ), smoothstep( -.3, .05, gap ) );
      cabShade = mix( 1., cabShade, smoothstep( 0., .06, -ray.y ) );
    }`;

const surfaces: Record<Kind, string> = {
  plain: '',
  // Everything opaque that is not lacquer. Colour, roughness, metalness and grain come with each vertex.
  parts: `
    diffuseColor.rgb = vCabTint.rgb;
    roughnessFactor = vCabInfo.g;
    metalnessFactor = vCabInfo.b;
    float grain = vCabInfo.a;
    if ( grain > .02 ) {
      vec3 h = cabHeight( cabMask, facet * 10.7, vec3( 0., 0., 1. ) );
      cabNormal = cabRelief( normal, h * grain * ( vCabTint.a > .5 ? .0004 : .0011 ) );
      diffuseColor.rgb *= 1. + grain * .5 * ( h.x - .5 );
      roughnessFactor = clamp( roughnessFactor + grain * .34 * ( .5 - h.x ), .15, .95 );
    }
    if ( vCabTint.a > .5 ) {
      // Outside the cab: a film of road dust low down, which rain darkens and makes slick.
      vec2 film = vec2( texture2D( cabMask, facet * 1.9 ).r, texture2D( cabMask, facet * 7.1 ).r );
      float low = 1. - smoothstep( .10, .85, pCab.y );
      float dust = smoothstep( .1, 1., .5 * film.x + .4 * film.y + .5 * low ) * low * ( .16 + 1.1 * cabSurface.y );
      dust *= mix( 1., .4, cabSurface.x );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .105, .092, .076 ), dust );
      metalnessFactor *= 1. - dust;
      roughnessFactor = mix( mix( roughnessFactor, .9, dust ), max( .12, roughnessFactor * .55 ), cabSurface.x * ( 1. - metalnessFactor ) );
      // Twin number-plate lamps under the chrome pull. The raised black
      // characters and screw heads receive the same light as the yellow sheet.
      if ( pCab.z > 2.408 && abs(pCab.x) < .261 && abs(pCab.y-.742) < .056 ) {
        vec2 q = vec2(abs(pCab.x)-.142, pCab.y-.808);
        totalEmissiveRadiance += diffuseColor.rgb * cabLights * (.45 + 1.4 * exp(-dot(q,q)*103.));
      }
      ${ownShade}
      float snow = cabSurface.z * smoothstep( .6, .95, vCabNormal.y );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .76, .8, .83 ), snow );
    } else {
      // Interior bounced light, with a small warm pool round the meter.
      float spill = max(0., 1. - length((pCab - vec3(-.03,1.08,-.82)) * vec3(2.7,4.,3.)));
      // It comes in through the windows from above, so tops are brighter than undersides and the grain of the trim shows.
      float fall = .5 + .5 * dot( cabNormal, normalize( ( viewMatrix * vec4( 0., 1., - .55, 0. ) ).xyz ) );
      totalEmissiveRadiance += diffuseColor.rgb * (vec3(.23,.26,.32) * ( .35 + 1.05 * fall * fall ) + vec3(1.3,.54,.10)*spill);
    }`,
  tyre: `
    vec3 h = cabHeight( cabTyre, vCabUv, vec3( 1., 0., 0. ) );
    float tread = smoothstep( .29, .31, vCabUv.y ) * smoothstep( .71, .69, vCabUv.y );
    cabNormal = cabRelief( normal, h * mix( .0042, .0060, tread ) );
    float worn = texture2D( cabMask, vCabUv * vec2( 11., 5. ) ).r;
    cabOpen = mix( 1., smoothstep( .04, .74, h.x ), tread );
    // Rubber greys where it has been on the road, and dust settles in the lettering.
    float dust = ( .22 + .8 * cabSurface.y ) * mix( smoothstep( .35, .8, worn ) * .7, .55 + .6 * worn, tread ) * ( 1. - .55 * cabSurface.x );
    diffuseColor.rgb = mix( vec3( .0135, .0135, .0142 ), vec3( .075, .068, .060 ), dust * .62 ) * mix( .45, 1., cabOpen );
    roughnessFactor = mix( mix( .62, .86, max( tread, dust ) ), .30, cabSurface.x * .85 );`,
  // Coloured plastic over a bright reflector, moulded into small pillows. Lit, each pillow shows its own lamp.
  lamps: `
    diffuseColor.rgb = vCabTint.rgb;
    totalEmissiveRadiance = diffuseColor.rgb * vCabInfo.a;
    roughnessFactor = .25; metalnessFactor = .12;
    if (vCabTint.a < 5.5) {
      vec2 cell = vCabUv / .0105, q = fract( cell ) - .5;
      float far = clamp( 1.6 - max( length( dFdx( cell ) ), length( dFdy( cell ) ) ) * 2.4, 0., 1. );
      cabNormal = cabRelief( normal, vec3( 0., dot( q, dFdx( cell ) ), dot( q, dFdy( cell ) ) ) * -.0046 * far );
      roughnessFactor = .19; metalnessFactor = .36;
      // Preserve the coloured acrylic in shade. A smooth continuous light
      // pipe encircles the four faceted cells, including when they are off.
      if (pCab.z > 1.95) {
        float red = step(diffuseColor.g, .02);
        totalEmissiveRadiance += diffuseColor.rgb * mix(.11, .30, red);
      }
      cabOpen = max( cabOpen, .8 );
      cabGlow = mix( 1., .30 + 1.9 * exp( - dot( q, q ) * 11. ), far );
      if ( pCab.z > 2. && vCabUv.x == 0. ) cabGlow = 1.12;
    } else if (vCabTint.a < 6.5) {
      // The projector of a headlamp: its middle burns out, its rim only glows.
      vec2 q = vec2( abs( pCab.x ) - .635, pCab.y - .733 );
      cabGlow = .30 + 1.1 * exp( - dot( q, q ) * 2400. );
    }`,
  // Amber acrylic lit from a strip behind it: strongest along the middle, falling off to the ends.
  sign: `
    float across = vCabUv.x * vCabUv.x;
    cabGlow = ( .50 + .72 * exp( - pow( ( vCabUv.y - .42 ) * 2.5, 2. ) ) ) * ( 1. - .42 * across * across );
    diffuseColor.rgb *= .55;
    roughnessFactor = .2;`,
  paint: '', window: '', lens: '',
};

const weather = (kind: 'paint' | 'glass') => `
    vec3 mask = texture2D( cabMask, facet * 1.18 ).rgb;
    float dust = texture2D( cabMask, facet * 5.3 ).r;
    float low = 1. - smoothstep( .14, 1.15, pCab.y );
    float grime = cabSurface.y * ${kind === 'paint' ? '.62' : '.25'} * low * low * smoothstep( .15, 1., .45 * mask.r + .35 * dust + .4 * low );
    vec3 bead = cabHeight( cabMask, facet * 1.18, vec3( 0., 1., 0. ) ) * cabSurface.x;
    // Slow runnels under beads on steep glass and lacquer. The longest ones
    // travel downwind. The blades remove their relief with the beads.
    if ( cabRain > .01 && abs(vCabNormal.y) < .85 ) {
      vec2 run = vec2( facet.x * 3.2 + .017 * sin(facet.y * 16. + facet.x * 7.),
                       facet.y * .24 + mod(cabTime, 64.) * .0625 );
      vec3 streak = cabHeight(cabMask, run, vec3(0.,1.,0.));
      bead += smoothstep(vec3(.30),vec3(.86),streak) * .64 * cabRain;
    }
    ${kind === 'glass' ? `
    if ( cabKind == ${code.window} ) {
    // From inside, the panes mirror the dark cabin and not the street.
    if ( ! gl_FrontFacing ) { cabOpen = .06; diffuseColor.a *= .5; }
    // Privacy glass behind the driver.
    if ( gl_FrontFacing ) diffuseColor.a = mix( diffuseColor.a, .34, smoothstep( -.09, -.05, pCab.z ) );
    // Fine heater wires on the rear glass, fading to subpixel thickness.
    if ( pCab.z > 2. ) {
      float line = (pCab.y - 1.14) * 23.;
      float width = max(.015, fwidth(line));
      float copper = (1. - smoothstep(0., width, abs(fract(line+.5)-.5))) * .014 / width;
      diffuseColor.rgb += vec3(.26,.12,.06) * copper;
      diffuseColor.a += copper;
    }
    // Small enamel permits on the inner face of the nearside rear glass.
    if ( cabWear.z > .5 && pCab.z > 2. && gl_FrontFacing ) {
      vec2 q = (pCab.xy - vec2(-.436,1.225)) / vec2(.105,.044);
      float edge = max(abs(q.x),abs(q.y));
      if (edge < 1.) {
        vec3 paper = vec3(.79,.82,.80);
        float ink = max(step(.88,edge),step(-.58,q.y)*step(q.y,-.35));
        // Six seated passengers, three over three, beside the licence bars.
        vec2 seats = (q - vec2(-.51,.20)) * vec2(5.,2.);
        if (abs(seats.x)<1.5 && abs(seats.y)<1.)
          ink = max(ink, 1. - smoothstep(.26,.43,length(fract(seats+vec2(.5,0.))-.5)));
        if (q.x>-.06 && q.x<.74 && abs(q.y-.19)<.35)
          ink = step(.46,fract(q.x*15.));
        diffuseColor = vec4(mix(paper,vec3(.013,.085,.19),ink),.98);
        totalEmissiveRadiance += diffuseColor.rgb * .11;
      }
      vec2 disc = (pCab.xy - vec2(-.252,1.212)) / .051;
      float r = length(disc);
      if (r < 1.) {
        float ring = step(.68,r)*step(r,.84);
        float bolt = step(abs(disc.x-.55*disc.y+.15*sign(disc.y)),.13) * step(abs(disc.y),.53);
        diffuseColor = vec4(mix(vec3(.01,.29,.24),vec3(.82),max(ring,bolt)),.98);
        totalEmissiveRadiance += diffuseColor.rgb * .19;
      }
    }
    // Work in the sloping windscreen plane. Each point remembers its
    // last pass analytically, including the return stroke.
    if ( pCab.z < -.76 && abs( pCab.x ) < .80 ) {
      for ( int side = 0; side < 2; side ++ ) {
        float x = side == 0 ? -.185 : .639;
        vec2 arm = vec2( x - pCab.x, dot(pCab.yz - vec2(1.065,-1.274 + .116*x*x), vec2(.892,.452)) );
        // The blade lies 70 mm above the shaft at rest. Its tip travels
        // through a smaller angle than the short end by the spindle.
        float radius = length(arm);
        float angle = atan(arm.y, arm.x) - asin(min(1., .070/max(radius, .001)));
        if ( angle >= 0. && angle <= 1.49 && radius > .070 && radius < .560 ) {
          float outbound = acos( clamp( 1. - 2. * angle / 1.49, -1., 1. ) ) / 6.283185;
          float age = min( fract( cabSwipe - outbound ), fract( cabSwipe + outbound ) );
          bead *= .047 + .9 * smoothstep( .01, .85, age );
        }
      }
    }
    if (!gl_FrontFacing) {
      // Seen through the glass, a bead catches the sky along its lower
      // lip. Keep enough contrast to see the cleared arcs at night.
      float glint = max(0., bead.z-bead.x) + .19*bead.x*bead.x;
      totalEmissiveRadiance += vec3(.55,.69,.83) * glint;
      diffuseColor.a += .23 * bead.x;
    }
    }` : ''}
    float snow = cabSurface.z * smoothstep( .55, .94, vCabNormal.y );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .082, .068, .052 ), grime );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .76, .8, .83 ), snow );
    diffuseColor.a = min( 1., diffuseColor.a + .2 * bead.x + grime + snow );
    cabVeil = max( grime, snow );
    roughnessFactor = clamp( roughnessFactor + cabVeil * .5, .02, .95 );
    metalnessFactor *= 1. - cabVeil;
    cabNormal = cabRelief( normal, bead * .0011 );
    ${kind === 'paint' ? `
    // Above the left rear arch the crease runs diagonally into the quarter.
    // Disturb the reflected street as well as the diffuse component.
    if (cabWear.x > .5 && pCab.x < -.81 && pCab.z > 1.38) {
      vec2 q = pCab.zy - vec2(1.763,.826);
      q.y += q.x*.25;
      float dip = exp(-dot(q*vec2(5.6,11.), q*vec2(5.6,11.)));
      float fold = exp(-dot(q*vec2(5.,51.), q*vec2(5.,51.)));
      float depth = -.037*dip - .006*fold;
      cabNormal = cabRelief(cabNormal,vec3(depth,depth+dFdx(depth),depth+dFdy(depth)));
      roughnessFactor += .22*fold;
      diffuseColor.rgb += vec3(.05,.04,.034) * fold * smoothstep(.28,.68,dust);
      cabVeil = max(cabVeil,.34*fold);
    }
    // Parallel marks left by dragging luggage across the crown, rubbed
    // through to grey primer here and there, with a pair of old rack feet.
    if (cabWear.y > .5 && pCab.y>1.78 && vCabNormal.y>.7) {
      vec2 q = pCab.xz;
      float marks = 0.;
      for(int i=0; i<6; ++i) {
        float k = float(i);
        float x = q.x + .33 - .129*k + .031*q.y + .008*sin(q.y*4.+3.*k);
        float run = abs(q.y - 1.23 - .23*sin(k*2.));
        marks += (1.-smoothstep(.0007,.002+fwidth(x),abs(x))) * (1.-smoothstep(.24,.68,run));
      }
      vec2 rack = abs(vec2(abs(q.x)-.48,abs(q.y-.77)-.79));
      float foot = (1.-smoothstep(.036,.053,rack.x))*(1.-smoothstep(.055,.071,rack.y));
      float scuff = min(1., (.65*marks+.44*foot)*smoothstep(.21,.78,dust));
      diffuseColor.rgb += scuff*vec3(.104,.096,.082);
      cabVeil = max(cabVeil,scuff);
    }` : ''}
    ${ownShade}`;

/** What the city's shader does to every vehicle, and what the cab wants instead. Anything not found is left as the city has it. */
const cityEdits: [from: string | RegExp, to: string][] = [
  // Metal has no colour of its own but in its reflections.
  ['dc=material.diffuseColor*', 'dc=material.diffuseContribution*'],
  ['f0=material.specularColor;', 'f0=material.specularColorBlended;'],
  // The cab has its own raindrops, and they stay on it when it drives.
  [/if\(uWet>\.05\)\{ vec2 q=vCityW[^}]*\}/, ''],
  // The combined brake light illuminates the road behind us. Seen in
  // our own lacquer it would put a third lamp in the middle of the hatch.
  ['void vehicleLamps(', 'uniform vec3 cabBrake; void vehicleLamps('],
  ['vec3 C=uDyn[i*3+2].rgb;', 'vec3 C=uDyn[i*3+2].rgb; if(A.w>.5 && distance(A.xyz,cabBrake)<.48) continue;'],
  ['mir=cityMirror(', 'mir=cabMirror('],
  // Lacquer: the street, and the sun as a small bright spot. They go where three keeps the coat, or the coat would dim itself towards the edges.
  [/if\(cc>0\.\)\{[^}]*\}/, `
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect += cabMirror( vCityW, R, vis, material.clearcoatRoughness * .5 ) * ( .04 + .96 * pow( 1. - nv, 5. ) );
          vec3 cabH = normalize( uSunDir + cV );
          clearcoatSpecularDirect += sun * .785 * ggx( max( dot( cN, cabH ), 0. ), mix( .012, .2, cabVeil ) ) * ( .04 + .96 * pow( 1. - max( dot( cV, cabH ), 0. ), 5. ) );
        #endif`],
];

const solid = ['parts', 'tyre', 'lamps', 'sign'] as const;
const still = new Matrix4();

export class Surface {
  /** What the driver's displays show. */
  readonly screens = { value: null as Texture | null };
  readonly brake = new Vector3();
  readonly wear = new Vector3(); // nearside dent, roof scuffs, rear window decals
  readonly swipe = { value: 0 };
  readonly time = { value: 0 };
  readonly rain = { value: 0 };
  readonly lights = { value: 0 };
  readonly state = new Vector3(); // wetness, road dirt, snow cover
  constructor(private map: Texture, private tyre: Texture, private street?: Pick<Street,'uniforms'>) {
    for (const t of [map, tyre]) {
      t.wrapS = t.wrapT = RepeatWrapping;
      t.anisotropy = 8;
    }
    tyre.flipY = false;
  }

  /** The same grain, finer. Another size needs new room on the chip. */
  regrain(image: Texture['image']) { this.map.dispose(); this.map.image = image; this.map.needsUpdate = true; }
  // Same order as the per-vertex signal IDs in batch.ts.
  private intensities = new Float32Array(9);
  switches(head: boolean, brake: boolean, reverse: boolean, left: boolean, right: boolean) {
    const a = this.intensities;
    a[1] = head ? 2.3 : 0; a[2] = brake ? 9 : 0; a[3] = reverse ? 3 : 0;
    a[4] = left ? 5 : 0; a[5] = right ? 5 : 0;
    a[6] = head ? 9 : 0; a[7] = 7; a[8] = head ? .67 : 1.6;
  }

  apply(material: MeshStandardMaterial, joints: Matrix4[]) {
    const kind = kinds[material.name] ?? 'plain';
    const text = kind === 'paint' ? 'paint' : material.blending === CustomBlending ? 'glass' : 'solid';
    const finish = material.name === 'Screen' ? SCREEN : material.name === 'Partition' ? PARTITION : code[kind];
    const patch = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + '/cab/' + text;
    if (joints.length > JOINTS) throw new Error(`The cab has ${joints.length} joints and room for ${JOINTS}`);
    const moving = [...joints]; while (moving.length < JOINTS) moving.push(still);
    material.onBeforeCompile = (shader, renderer) => {
      patch.call(material, shader, renderer);
      Object.assign(shader.uniforms, {
        cabMask: { value: this.map }, cabTyre: { value: this.tyre }, cabSurface: { value: this.state }, cabBrake: { value: this.brake },
        cabWear: { value: this.wear }, cabTime: this.time, cabRain: this.rain, cabLights: this.lights, cabSwipe: this.swipe, cabJoints: { value: moving }, cabIntensity: { value: this.intensities }, cabKind: { value: finish }, cabScreens: this.screens,
      }, this.street?.uniforms);
      const inCity = !!this.street && shader.fragmentShader.includes('vec3 cityMirror(');
      let v = shader.vertexShader.replace('#include <beginnormal_vertex>', `
          #include <beginnormal_vertex>
          mat4 joint = cabJoints[int(cabJoint)];
          objectNormal = mat3(joint) * objectNormal;
        `).replace('#include <begin_vertex>', `
          #include <begin_vertex>
          transformed = (joint * vec4(position,1.)).xyz;
          vCabPosition = position;
          vCabNormal = normal;
          vCabUv = uv;
          vCabInfo = color; vCabTint = vec4( 1. );
          ${text === 'solid' ? `if ( cabKind == ${code.parts} ) { vCabInfo = color_1; vCabTint = vec4( color.rgb / max(.001,color_1.r), color.a ); }
          else if ( cabKind == ${code.lamps} ) { vCabInfo = vec4(color.rgb, cabIntensity[int(color_1.a)]); vCabTint = color_1; }` : ''}
          vCabEye = ( inverse( modelMatrix ) * vec4( cameraPosition, 1. ) ).xyz;`);
      if (text === 'solid') {
        // The tyre is a little larger than the axle is high. Where it meets the road it flattens and the wall bulges.
        v = v.replace('#include <project_vertex>', `
          #include <project_vertex>
          if ( cabKind == ${code.tyre} ) {
          vec3 axle = vec3(sign(position.x)*.803, .351, position.z < 0. ? -1.49 : 1.5);
          vec3 fromHub = position - axle;
          float cabRoad = (mat3(modelMatrix * joint) * fromHub).y + .351;
          vec3 cabPush = vec3( 0., max( 0., - cabRoad ), 0. );
          cabPush += normalize( mat3(modelMatrix) * joint[0].xyz ) * sign( fromHub.x ) * .0085 * smoothstep( .10, 0., cabRoad ) * smoothstep( .06, .10, abs( fromHub.x ) );
          mvPosition.xyz += mat3( viewMatrix ) * cabPush;
          gl_Position = projectionMatrix * mvPosition; }`);
      }
      shader.vertexShader = `
        attribute vec4 color; ${text === 'solid' ? 'attribute vec4 color_1;' : ''} uniform int cabKind;
        attribute float cabJoint; uniform mat4 cabJoints[${JOINTS}]; uniform float cabIntensity[9];
        varying vec3 vCabPosition, vCabNormal, vCabEye; varying vec2 vCabUv; varying vec4 vCabInfo, vCabTint;
        ${v}`;
      let f = shader.fragmentShader.replace('void main() {', `
        varying vec3 vCabPosition, vCabNormal, vCabEye; varying vec2 vCabUv; varying vec4 vCabInfo, vCabTint;
        uniform sampler2D cabMask, cabTyre; uniform vec3 cabSurface, cabWear; uniform float cabSwipe, cabRain, cabTime, cabLights; uniform int cabKind;
        ${relief} ${inCity ? mirrorShader : ''}
        void main() {
          vec3 cabNormal = vec3( 0. );
          float cabVeil = 0., cabOpen = 1., cabShade = 1., cabGlow = 1.;`);
      f = f.replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        vec3 pCab = vCabPosition, turned = abs( vCabNormal );
        vec2 facet = turned.x > max( turned.y, turned.z ) ? pCab.zy : turned.y > turned.z ? pCab.xz : pCab.xy;
        cabNormal = normal;
        ${text === 'paint' ? weather('paint') : text === 'glass' ? `if ( cabKind == ${PARTITION} ) cabShade = .08; else { ${weather('glass')} }`
          : solid.map((k) => `if ( cabKind == ${code[k]} ) { ${surfaces[k]} }`).join(' else ')}
        normal = cabNormal;`);
      // The dark shell is seen from both sides, and nothing else of all this has a second one.
      if (text === 'solid') f = `#ifndef DOUBLE_SIDED\n#define DOUBLE_SIDED\n#endif\nuniform sampler2D cabScreens;\n${f.replace('#include <emissivemap_fragment>', `
        if ( cabKind == ${SCREEN} ) totalEmissiveRadiance *= texture2D( cabScreens, vCabUv ).rgb;`)}`;
      f = f.replace('#include <clearcoat_normal_fragment_maps>', `
        #include <clearcoat_normal_fragment_maps>
        #ifdef USE_CLEARCOAT
          clearcoatNormal = cabNormal;
        #endif`);
      f = f.replace('#include <lights_physical_fragment>', `
        #include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= 1. - .85 * cabVeil;
          material.clearcoatRoughness = mix( material.clearcoatRoughness, .45, cabVeil );
        #endif`);
      // Baked light sits in the vertex colour. Reflections need it as much as diffuse light does.
      // Lamps use that channel for how brightly each point of the lens shines.
      f = f.replace('#include <aomap_fragment>', `
        #include <aomap_fragment>
        if ( cabKind == ${code.lamps} || cabKind == ${code.sign} ) totalEmissiveRadiance *= cabGlow * vCabInfo.r;
        else {
          cabOpen *= vCabInfo.r;
          reflectedLight.indirectDiffuse *= vCabInfo.r;
          reflectedLight.directDiffuse *= .25 + .75 * vCabInfo.r;
        }
        float cabFacing = saturate( dot( geometryNormal, geometryViewDir ) );
        reflectedLight.indirectSpecular *= cabShade * computeSpecularOcclusion( cabFacing, cabOpen, material.roughness );
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= cabShade * computeSpecularOcclusion( cabFacing, cabOpen, material.clearcoatRoughness );
        #endif`);
      if (inCity) for (const [from, to] of cityEdits) f = f.replace(from, to);
      if (material.blending === CustomBlending) {
        f = f.replace('#include <opaque_fragment>', `
          float cabFresnel = F_Schlick( material.specularColor, material.specularF90, cabFacing ).g;
          gl_FragColor = vec4( max( outgoingLight - totalDiffuse, 0. ) + totalDiffuse * diffuseColor.a,
            1. - ( 1. - diffuseColor.a ) * ( 1. - cabFresnel ) );`);
      }
      shader.fragmentShader = f;
    };
  }

  dispose() { this.map.dispose(); this.tyre.dispose(); }
}
