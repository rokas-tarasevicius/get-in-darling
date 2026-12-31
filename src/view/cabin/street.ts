import { Mesh, PlaneGeometry, ShaderMaterial, type Texture } from 'three';

/** Defocused rear glass when the game has no rear camera feed. Light positions
 * depend on distance travelled, so the tail lights stay put at a red light. */
export function rearStreet() {
  const material = new ShaderMaterial({
    uniforms: {
      distanceM: { value: 0 },
      day: { value: 0 },
      turn: { value: 0 },
      wet: { value: 0 },
      rear: { value: null as Texture | null },
      useRear: { value: false },
    },
    vertexShader: `
      varying vec2 uv0;
      void main(){ uv0=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
    `,
    fragmentShader: `
      varying vec2 uv0;
      uniform float distanceM, day, turn, wet;
      uniform bool useRear;
      uniform sampler2D rear;
      float hash(float x){ return fract(sin(x*2.391)*43758.54); }
      float disc(vec2 p,float r){
        float d=length(p)/r;
        return .54*(1.-smoothstep(.71,1.28,d))+.22*exp(-.39*d*d);
      }
      void main(){
        if(useRear){
          // Focus on the passengers. The street comes from the actual rear
          // camera, seen through the slightly misted and rain-speckled glass.
          vec2 texel = 1./vec2(textureSize(rear,0));
          vec2 cell=uv0*vec2(143.,38.);
          float bead=hash(dot(floor(cell),vec2(117.,91.)));
          vec2 off=fract(cell)-vec2(.2+.6*bead,.42);
          float rain=wet*step(.82,bead)*(1.-smoothstep(.05,.25,length(off)));
          vec2 at=uv0 + 12.*rain*off*texel;
          vec2 d=texel*(.84+.51*wet);
          vec3 city=texture2D(rear,at).rgb*2.;
          city+=texture2D(rear,at+d).rgb+texture2D(rear,at-d).rgb;
          d.y=-d.y;
          city+=texture2D(rear,at+d).rgb+texture2D(rear,at-d).rgb;
          gl_FragColor=vec4(city*.141+vec3(.009,.013,.021)*wet+rain*.094,1.);
          return;
        }
        vec2 p=(uv0-.5)*vec2(4.,1.);p.x+=turn;
        vec3 amber=vec3(1.,.43,.103), white=vec3(.57,.77,1.);
        vec3 c=mix(vec3(.009,.014,.025),vec3(.27,.325,.38),day);
        c+=day*vec3(.38,.35,.31)*smoothstep(.01,.25,p.y);
        // Light behind shop glass, terraces receding towards the centre.
        float extent=max(.024,abs(p.x));
        vec2 block=vec2(1.46/extent-distanceM*.27,p.y*4.6/extent+.45);
        float lit=hash(dot(floor(block),vec2(43.,127.))+sign(p.x));
        vec2 room=abs(fract(block)-.5);
        float panes=(1.-smoothstep(.2,.48,room.x))*(1.-smoothstep(.22,.52,room.y));
        float mask=smoothstep(.12,.68,extent)*smoothstep(-.08,.01,p.y);
        c=mix(c,mix(vec3(.008,.009,.014),vec3(.16,.133,.11),day),mask);
        c+=panes*mask*smoothstep(.34,.93,lit)*mix(amber,white,step(.85,lit))*.18*mix(1.,.3,day);
        // By day a lamp is no brighter than the wall behind it.
        float glim=mix(1.,.1,day);
        for(int i=0;i<9;i++){
          float fi=float(i);
          float z=fract(fi/9.+distanceM*.009+hash(fi)*.078);
          float size=1./(1.+z*11.);
          float id=floor(fi/9.+distanceM*.009+hash(fi)*.078)*9.+fi;
          float sx=mod(fi,2.)<1.?-1.:1.;
          vec2 centre=vec2(sx*size*(1.42+hash(fi+4.)*1.37),.014+hash(id+5.)*.095+size*.24);
          vec3 light=mix(amber,white,step(.62,hash(id)));
          c+=glim*light*disc(p-centre,.012+.04*size)*(.41+.5*hash(id));
          c+=glim*vec3(1.,.053,.016)*disc(p-centre*vec2(.61,-.61),.011+.039*size);
          c+=glim*white*disc(p-centre*vec2(.78,-.43),.016+.02*size)*.41;
          c+=glim*amber*disc(p-centre*vec2(1.2,.31),.011+.03*size)*.26;
        }
        vec2 glass=p*vec2(109.,115.);
        vec2 d=fract(glass)-.5;
        float n=hash(dot(floor(glass),vec2(117.,91.)));
        c+=wet*step(.93,n)*disc(d+vec2(.1,-.09),.21)*(vec3(.06,.072,.085)+.32*c);
        gl_FragColor=vec4(c,1.);
      }
    `,
  });
  const plane = new Mesh(new PlaneGeometry(7.2, 1.9), material);
  plane.position.set(0, 1.5, 4.1);
  plane.rotation.y = Math.PI;
  return plane;
}
