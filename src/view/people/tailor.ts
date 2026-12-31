import { Color, Vector3, type MeshStandardMaterial, type Texture } from 'three';

/** What somebody with a name wears over the model's own picture: dyes for cloth and skin, and a print on the chest. */
export interface Cut {
  cloth?: string | number;
  skin?: string | number;
  /** `top`: where the print begins, in metres. `side`: 1 or -1, which way it reads. `hole`: cut away below the print. */
  print?: { map: Texture; top: number; side: number; sleeves: boolean; hole: boolean };
}

/**
 * All that cloth, faces and hair can do is one text, whether somebody makes use of it or not. The first time a computer sees a shader it
 * takes a tenth of a second to make it, and everybody who opens the page for the first time waits for all of them.
 */
export function tailor(material: MeshStandardMaterial, cut: Cut = {}) {
  const { print } = cut;
  const original = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  // The print has colours of its own, so it is told separately how dark it is inside the cab.
  const indoors: { value: Color } = (material.userData.indoors = { value: new Color(1, 1, 1) });
  const uniforms = {
    indoors,
    clothDye: { value: new Color(cut.cloth ?? 0xffffff) },
    skinDye: { value: new Color(cut.skin ?? 0xffffff) },
    panel: { value: print?.map ?? null },
    /** top, side, sleeves */ panelAt: { value: new Vector3(print?.top ?? 0, print?.side ?? 1, print?.sleeves ? 1 : 0) },
    panelKind: { value: print ? (print.hole ? 2 : 1) : 0 },
  };
  material.customProgramCacheKey = () => key + '-tailor';
  material.onBeforeCompile = function (shader, renderer) {
    original.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      `attribute float bare; varying float skinMask;
       varying vec3 garment;
       uniform vec3 panelAt;
` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
       skinMask=bare;
       garment=vec3(.5+position.x*panelAt.y/.512, 1.+(position.y-panelAt.x)/.512,position.z);`
      );
    shader.fragmentShader =
      'uniform vec3 clothDye, skinDye, indoors, panelAt; uniform int panelKind; varying float skinMask; varying vec3 garment; uniform sampler2D panel;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        diffuseColor.rgb*=mix(clothDye,skinDye,skinMask);
        if(panelKind>0) {
          if(panelKind==2 && garment.y < .156)discard;
          vec4 clothSample = texture2D(panel, garment.xy);
          float coverage=clothSample.a*(1.-smoothstep(.05,.8,skinMask))*smoothstep(0.,.048,garment.y);
          coverage*=max(panelAt.z,1.-smoothstep(.31,.38,abs(garment.x-.5)));
          float fibres=.69+.42*sqrt(max(.0,dot(diffuseColor.rgb,vec3(.33))));
          diffuseColor.rgb=mix(diffuseColor.rgb,clothSample.rgb*indoors*fibres,coverage);
        }`
      );
  };
}
