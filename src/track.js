import * as THREE from 'three';

// A broad, closed, smoothly bank-free racing circuit. Shared sampled geometry powers
// asphalt, markings, road-edge detection and the visual track infrastructure.
const N = 480;
export const ROAD_HALF_WIDTH = 9.1;
const anchors = [
  [-180, -10], [-176, 89], [-126, 158], [-34, 178], [79, 159],
  [170, 127], [216, 58], [207, -38], [160, -121], [74, -151],
  [-27, -126], [-114, -149], [-181, -104]
];
const curve = new THREE.CatmullRomCurve3(anchors.map(([x,z]) => new THREE.Vector3(-x,0,z)),true,'centripetal');
const center = curve.getSpacedPoints(N).slice(0,N);
const tangent = center.map((_,i)=>center[(i+1)%N].clone().sub(center[(i+N-1)%N]).normalize());
const normal = tangent.map(t=>new THREE.Vector3(-t.z,0,t.x));
const y0 = 0.08;
const point = (i, offset=0, y=y0) => center[(i+N)%N].clone().addScaledVector(normal[(i+N)%N],offset).setY(y);

function bandGeometry(left,right,y,uvScale=1) {
  const pos=[],uv=[],indices=[];
  for(let i=0;i<=N;i++){
    const j=i%N;const a=point(j,left,y),b=point(j,right,y);
    pos.push(a.x,a.y,a.z,b.x,b.y,b.z);uv.push(0,i*uvScale,1,i*uvScale);
    if(i<N){const k=i*2;indices.push(k,k+1,k+2,k+1,k+3,k+2);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}
function texture(seed,colorA,colorB,size=512){
  let s=seed;const random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};
  const c=document.createElement('canvas');c.width=size;c.height=size;const ctx=c.getContext('2d');const image=ctx.createImageData(size,size);
  for(let i=0;i<image.data.length;i+=4){const base=(random()*.72+random()*.28),mix=base*.52;for(let k=0;k<3;k++)image.data[i+k]=colorA[k]*(1-mix)+colorB[k]*mix;image.data[i+3]=255;}
  ctx.putImageData(image,0,0);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=8;return tex;
}
function makePost(position,radius,height,material){const m=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,height,8),material);m.position.copy(position);m.position.y+=height/2;m.castShadow=true;return m;}
function makeInstancedRoadside(scene) {
    const steel = new THREE.MeshStandardMaterial({
        color: 0x92999c,
        metalness: 0.85,
        roughness: 0.42,
        side: THREE.DoubleSide
    });

    const darkSteel = new THREE.MeshStandardMaterial({
        color: 0x62696b,
        metalness: 0.7,
        roughness: 0.58
    });

    const reflectorMaterial = new THREE.MeshStandardMaterial({
        color: 0xd8d5bc,
        roughness: 0.38,
        metalness: 0.05
    });

    const dummy = new THREE.Object3D();

    for (const side of [-1, 1]) {
        const offset = side * (ROAD_HALF_WIDTH + 1.25);

        // Corrugated W-profile galvanized guardrail.
        const profile = [
            [-0.04, 0.36],
            [ 0.10, 0.42],
            [ 0.13, 0.50],
            [-0.03, 0.59],
            [-0.03, 0.65],
            [ 0.13, 0.74],
            [ 0.10, 0.82],
            [-0.04, 0.88]
        ];

        const vertices = [];
        const indices = [];
        const uv = [];

        for (let i = 0; i <= N; i++) {
            for (let j = 0; j < profile.length; j++) {
                const [depth, height] = profile[j];

                const p = point(
                    i % N,
                    offset + depth * side,
                    height
                );

                vertices.push(p.x, p.y, p.z);
                uv.push(i / 8, j / profile.length);

                if (i < N && j < profile.length - 1) {
                    const k = i * profile.length + j;
                    const next = k + profile.length;

                    indices.push(
                        k, next, k + 1,
                        k + 1, next, next + 1
                    );
                }
            }
        }

        const geometry = new THREE.BufferGeometry();

        geometry.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(vertices, 3)
        );

        geometry.setAttribute(
            'uv',
            new THREE.Float32BufferAttribute(uv, 2)
        );

        geometry.setIndex(indices);
        geometry.computeVertexNormals();

        const rail = new THREE.Mesh(geometry, steel);
        rail.castShadow = true;
        rail.receiveShadow = true;
        scene.add(rail);

        const posts = new THREE.InstancedMesh(
            new THREE.BoxGeometry(0.16, 1.05, 0.22),
            darkSteel,
            N
        );

        const bolts = new THREE.InstancedMesh(
            new THREE.SphereGeometry(0.038, 8, 6),
            steel,
            N * 2
        );

        const reflectors = new THREE.InstancedMesh(
            new THREE.BoxGeometry(0.035, 0.10, 0.15),
            reflectorMaterial,
            N / 4
        );

        for (let i = 0; i < N; i++) {
            dummy.position.copy(
                point(i, offset + side * 0.23, 0.42)
            );

            dummy.rotation.set(
                0,
                Math.atan2(tangent[i].x, tangent[i].z),
                0
            );

            dummy.updateMatrix();
            posts.setMatrixAt(i, dummy.matrix);

            for (let b = 0; b < 2; b++) {
                dummy.position.copy(
                    point(
                        i,
                        offset - side * 0.06,
                        0.46 + b * 0.30
                    )
                );

                dummy.updateMatrix();
                bolts.setMatrixAt(i * 2 + b, dummy.matrix);
            }

            if (i % 4 === 0) {
                dummy.position.copy(
                    point(i, offset - side * 0.12, 0.95)
                );

                dummy.updateMatrix();

                reflectors.setMatrixAt(
                    i / 4,
                    dummy.matrix
                );
            }
        }

        posts.castShadow = true;
        posts.receiveShadow = true;
        bolts.castShadow = true;

        scene.add(posts, bolts, reflectors);
    }
}
export function buildTrack(scene){
  const grass=texture(3,[46,72,37],[98,119,63]);grass.repeat.set(78,78);
  const field=new THREE.Mesh(new THREE.PlaneGeometry(2000,2000),new THREE.MeshStandardMaterial({name:'RacingGrass',map:grass,color:0x65774c,roughness:1}));field.rotation.x=-Math.PI/2;field.position.y=-.19;field.receiveShadow=true;scene.add(field);
  const gravel=texture(7,[92,86,74],[165,152,127]);gravel.repeat.set(1,36);
  const verge=new THREE.Mesh(bandGeometry(-ROAD_HALF_WIDTH-4,ROAD_HALF_WIDTH+4,-.05,.17),new THREE.MeshStandardMaterial({name:'RacingGravel',map:gravel,color:0xaca68c,roughness:1,side:THREE.DoubleSide}));verge.receiveShadow=true;scene.add(verge);
  const asphalt=texture(9,[42,44,43],[85,87,86]);asphalt.repeat.set(1,85);
  const road=new THREE.Mesh(bandGeometry(-ROAD_HALF_WIDTH,ROAD_HALF_WIDTH,.06,.12),new THREE.MeshStandardMaterial({name:'RacingAsphalt',map:asphalt,color:0x555b60,roughness:.29,metalness:.08,side:THREE.DoubleSide}));road.receiveShadow=true;scene.add(road);
  const white=new THREE.MeshStandardMaterial({color:0xb8b9b4,roughness:.72,side:THREE.DoubleSide});
  for(const side of [-1,1]){
    const edge=new THREE.Mesh(bandGeometry(side*(ROAD_HALF_WIDTH-.24),side*(ROAD_HALF_WIDTH-.42),.074,.12),white);scene.add(edge);
    for(let i=0;i<N;i+=8){
      const kerb=new THREE.Mesh(bandGeometrySegment(i,4,side*ROAD_HALF_WIDTH,side*(ROAD_HALF_WIDTH+1.6),.115),new THREE.MeshStandardMaterial({color:0xa5a49b,roughness:.94,side:THREE.DoubleSide}));scene.add(kerb);
      const red=new THREE.Mesh(bandGeometrySegment(i+4,4,side*ROAD_HALF_WIDTH,side*(ROAD_HALF_WIDTH+1.6),.116),new THREE.MeshStandardMaterial({color:0x852421,roughness:.94,side:THREE.DoubleSide}));scene.add(red);
    }
  }
  const dashMat=new THREE.MeshStandardMaterial({color:0xb5b6b0,roughness:.8});
  for(let i=0;i<N;i+=12){const g=bandGeometrySegment(i,4,-.085,.085,.081),d=new THREE.Mesh(g,dashMat);scene.add(d);}
  // Chequered start line at 0, on the back straight.
  for(let col=0;col<12;col++){for(let row=0;row<2;row++){
    const offset=-ROAD_HALF_WIDTH+col*(ROAD_HALF_WIDTH*2/12);
    if((col+row)%2===0){const tile=new THREE.Mesh(bandGeometrySegment(row,1,offset,offset+ROAD_HALF_WIDTH*2/12,.086),white);scene.add(tile);}
  }}
  makeInstancedRoadside(scene);
  addGrass(scene);
  // Grass surface uses photographic PBR textures.
  return {pointAt: (u,offset=0,y=.38)=>point(Math.round(((u%1+1)%1)*N)%N,offset,y), tangentAt:(u)=>tangent[Math.round(((u%1+1)%1)*N)%N].clone(), nearest:nearest};
}
function bandGeometrySegment(start,count,left,right,y){const pos=[],idx=[];for(let i=0;i<=count;i++){const a=point(start+i,left,y),b=point(start+i,right,y);pos.push(a.x,a.y,a.z,b.x,b.y,b.z);if(i<count){let k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2);}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;}
function nearest(pos){let best=Infinity,index=0;for(let i=0;i<N;i++){const dx=pos.x-center[i].x,dz=pos.z-center[i].z,d=dx*dx+dz*dz;if(d<best){best=d;index=i;}}const offset=pos.clone().sub(center[index]).dot(normal[index]);return {index,progress:index/N,offset,distance:Math.sqrt(best),tangent:tangent[index]};}
function addGrass(scene) {
    let seed = 8723;

    const rand = () => {
        seed = (1664525 * seed + 1013904223) >>> 0;
        return seed / 4294967296;
    };

    const vertices = [];
    const indices = [];

    // Three curved blades per grass clump.
    for (let blade = 0; blade < 3; blade++) {
        const angle = blade * Math.PI * 2 / 3;
        const x = Math.cos(angle);
        const z = Math.sin(angle);
        const start = vertices.length / 3;

        vertices.push(
            -x * 0.025, 0, -z * 0.025,
             x * 0.025, 0,  z * 0.025,

            -x * 0.015, 0.16, -z * 0.015 + 0.025,
             x * 0.015, 0.16,  z * 0.015 + 0.025,

             x * 0.025, 0.32, z * 0.025 + 0.10
        );

        indices.push(
            start, start + 1, start + 2,
            start + 1, start + 3, start + 2,
            start + 2, start + 3, start + 4
        );
    }

    const geometry = new THREE.BufferGeometry();

    geometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(vertices, 3)
    );

    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.94,
        metalness: 0,
        side: THREE.DoubleSide,
        envMapIntensity: 0.25
    });

    const count = 60000;

    const grass = new THREE.InstancedMesh(
        geometry,
        material,
        count
    );

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    let used = 0;

    while (used < count) {
        const i = Math.floor(rand() * N);
        const side = rand() > 0.5 ? 1 : -1;

        const offset = side * (
            ROAD_HALF_WIDTH + 4 + rand() * 32
        );

        const p = point(i, offset, -0.17);

        p.addScaledVector(
            tangent[i],
            (rand() - 0.5) * 3
        );

        if (
            nearest(p).distance <
            ROAD_HALF_WIDTH + 3.8
        ) continue;

        dummy.position.copy(p);

        dummy.rotation.set(
            (rand() - 0.5) * 0.22,
            rand() * Math.PI * 2,
            (rand() - 0.5) * 0.22
        );

        dummy.scale.set(
            0.7 + rand() * 1.3,
            0.4 + rand() * 1.2,
            0.7 + rand() * 1.3
        );

        dummy.updateMatrix();
        grass.setMatrixAt(used, dummy.matrix);

        color.setHSL(
            0.20 + rand() * 0.10,
            0.24 + rand() * 0.24,
            0.13 + rand() * 0.16
        );

        grass.setColorAt(used, color);

        used++;
    }

    grass.instanceMatrix.needsUpdate = true;
    grass.instanceColor.needsUpdate = true;
    grass.receiveShadow = true;

    grass.computeBoundingSphere();

    scene.add(grass);
}