import { rainFilm } from './rain.js';
import * as T from 'three';

export function roadMirror(scene, renderer, camera, scale) {
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const eye = camera.clone(),
    look = new T.Vector3(),
    size = new T.Vector2();
  const uniforms = {
    reflectedScene: { value: target.texture },
    reflectedVP: { value: new T.Matrix4() },
    filmEnabled: { value: false },
    rainTime: { value: 0 },
  };
  const omit = scene.children.filter(
    (o) =>
      ['RacingAsphalt', 'RacingGravel', 'RacingGrass'].includes(o.material?.name) ||
      o.userData.apexContactShadow ||
      o.name === 'Tire marks',
  );
  function update() {
    renderer.getDrawingBufferSize(size);
    target.setSize(Math.ceil(size.x * scale), Math.ceil(size.y * scale));
    eye.copy(camera);
    eye.position.y = 0.12 - camera.position.y;
    camera.getWorldDirection(look);
    look.y *= -1;
    eye.up.set(0, -1, 0);
    eye.lookAt(look.add(eye.position));
    eye.updateMatrixWorld();
    uniforms.reflectedVP.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
    const previous = renderer.getRenderTarget();
    const auto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    for (const o of omit) o.visible = false;
    try {
      renderer.setRenderTarget(target);
      renderer.render(scene, eye);
    } finally {
      renderer.setRenderTarget(previous);
      renderer.shadowMap.autoUpdate = auto;
      for (const o of omit) o.visible = true;
    }
  }
  return { uniforms, update };
}

export function wetFilm(shader, uniforms) {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader =
    'attribute vec2 path; varying vec2 trackPos;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntrackPos=path;');
  shader.fragmentShader =
    rainFilm +
    'varying vec2 trackPos; uniform sampler2D reflectedScene; uniform mat4 reflectedVP; uniform bool filmEnabled;\n' +
    shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
    if(filmEnabled){
      vec4 clip=reflectedVP*vec4(apexWorld,1.);
      vec2 st=.5+.5*clip.xy/clip.w;
      float edge=smoothstep(.0,.04,min(min(st.x,st.y),min(1.-st.x,1.-st.y)));
      vec3 n=inverseTransformDirection(normal,viewMatrix);
      float fresnel=.021+.979*pow(1.-clamp(dot(normal,geometryViewDir),0.,1.),5.);
      vec3 impact=rainImpact(apexWorld.xz);
      vec2 slope=(viewMatrix*vec4(impact.x,0.,impact.y,0.)).xy;
      vec2 ripple=slope*.014+n.xz*vec2(.045,.15)*(1.1-.68*wet);
      vec3 reflected=textureLod(reflectedScene,st+ripple,4.6-3.7*wet).rgb;
      outgoingLight=mix(outgoingLight,totalDiffuse*(1.-fresnel)+reflected*fresnel,edge*wet);
      outgoingLight+=vec3(.17,.19,.2)*impact.z*wet;
    }
    #include <opaque_fragment>
  `,
  );
}
