import * as THREE from 'three';

const paint=new THREE.MeshPhysicalMaterial({color:0xc2dc42,metalness:.63,roughness:.2,clearcoat:1,clearcoatRoughness:.12});
const carbon=new THREE.MeshStandardMaterial({color:0x151b1c,metalness:.26,roughness:.42});
const glass=new THREE.MeshPhysicalMaterial({color:0x152729,metalness:.37,roughness:.12,transparent:true,opacity:.85,clearcoat:1});
const tire=new THREE.MeshStandardMaterial({color:0x0d1112,metalness:0,roughness:.96});
const wheelMetal=new THREE.MeshStandardMaterial({color:0x454d4e,metalness:.85,roughness:.28});
const brake=new THREE.MeshStandardMaterial({color:0xd9bd50,metalness:.75,roughness:.42});
const lights=new THREE.MeshBasicMaterial({color:0xff3120,toneMapped:false});
const whiteLight=new THREE.MeshBasicMaterial({color:0xe9f8ff,toneMapped:false});
function mesh(parent,geo,mat,x=0,y=0,z=0){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function shape(vertices,depth,mat,parent,y=0){const s=new THREE.Shape();vertices.forEach(([x,z],i)=>i?s.lineTo(x,z):s.moveTo(x,z));s.closePath();const geo=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:.08,bevelThickness:.045,bevelSegments:3,steps:1});geo.rotateX(Math.PI/2);const m=mesh(parent,geo,mat,0,y,0);return m;}
export function buildCar(){
  const car=new THREE.Group();car.name='APEX GT Prototype';const shell=new THREE.Group();car.add(shell);
  // Longitudinal axis: nose = +Z; chase camera = -Z.
  const under=mesh(shell,new THREE.BoxGeometry(2.12,.24,4.52),carbon,0,.51,0);under.geometry.translate(0,0,0);
  // Rounded multi-section sculpted shell with densely tessellated surfaces.
  const sections=[[-2.25,1.02,.54],[-1.85,1.11,.7],[-1.15,1.1,.78],[-.65,1.04,.84],[.45,1.05,.78],[1.45,.99,.69],[2.12,.87,.55],[2.3,.73,.47]];
  const pos=[],inds=[];for(let i=0;i<sections.length;i++){
    const [z,w,h]=sections[i];for(let j=0;j<=32;j++){
      const a=j/32*Math.PI;pos.push(Math.cos(a)*w,h+Math.sin(a)*.32,z);
    }
  }for(let i=0;i<sections.length-1;i++)for(let j=0;j<32;j++){const a=i*33+j,b=a+33;inds.push(a,b,a+1,b,b+1,a+1);}
  const bodyGeo=new THREE.BufferGeometry();bodyGeo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));bodyGeo.setIndex(inds);bodyGeo.computeVertexNormals();mesh(shell,bodyGeo,paint);
  mesh(shell,new THREE.BoxGeometry(1.86,.13,1.25),paint,0,.78,1.39);
  // Glasshouse: angled windscreen and swept roof via custom triangulated mesh.
  const cabinPositions=[-.91,.89,-.82,.91,.89,-.82,-.76,1.55,-.25,.76,1.55,-.25,-.68,1.54,.70,.68,1.54,.70,-.96,.85,1.16,.96,.85,1.16];
  const triangles=[0,1,2,1,3,2,2,3,5,2,5,4,4,5,7,4,7,6,0,2,4,0,4,6,1,7,5,1,5,3,0,6,7,0,7,1];
  const cabinGeo=new THREE.BufferGeometry();cabinGeo.setAttribute('position',new THREE.Float32BufferAttribute(cabinPositions,3));cabinGeo.setIndex(triangles);cabinGeo.computeVertexNormals();mesh(shell,cabinGeo,glass);
  // A-pillar/B-pillar and side sill detailing.
  for(const s of [-1,1]){
    let pillar=mesh(shell,new THREE.BoxGeometry(.055,.66,.07),carbon,s*.79,1.19,.53);pillar.rotation.x=-.48;
    pillar=mesh(shell,new THREE.BoxGeometry(.055,.66,.07),carbon,s*.79,1.2,-.69);pillar.rotation.x=.22;
    mesh(shell,new THREE.BoxGeometry(.13,.14,2.4),carbon,s*1.04,.45,-.04);
    mesh(shell,new THREE.BoxGeometry(.26,.09,.38),carbon,s*.99,.90,.48);
    mesh(shell,new THREE.BoxGeometry(.28,.045,1.15),carbon,s*.85,.67,1.35);
    const mirror=mesh(shell,new THREE.SphereGeometry(.18,14,9),paint,s*1.13,1.04,.51);mirror.scale.set(1.3,.48,.7);
  }
  // Thin carbon front splitter, rear diffuser and sculptural rear wing.
  mesh(shell,new THREE.BoxGeometry(2.22,.075,.29),carbon,0,.39,2.16);
  mesh(shell,new THREE.BoxGeometry(2.14,.095,.38),carbon,0,.51,-2.16);
  for(const s of [-1,1])mesh(shell,new THREE.BoxGeometry(.055,.44,.12),carbon,s*.82,1.05,-1.98);
  mesh(shell,new THREE.BoxGeometry(2.32,.08,.42),carbon,0,1.26,-2.12);
  for(const s of [-1,1]){const fin=mesh(shell,new THREE.BoxGeometry(.06,.14,.42),carbon,s*1.08,1.28,-2.12);fin.rotation.z=s*.07;}
  // Headlight strips and integrated brake lights.
  for(const s of [-1,1]){
    const front=mesh(shell,new THREE.BoxGeometry(.61,.07,.07),whiteLight,s*.64,.75,2.225);front.rotation.z=s*-.1;
    mesh(shell,new THREE.BoxGeometry(.7,.06,.045),lights,s*.67,.72,-2.255);
    mesh(shell,new THREE.BoxGeometry(.32,.08,.055),carbon,s*.5,.48,-2.27);
  }
  mesh(shell,new THREE.BoxGeometry(.78,.12,.02),carbon,0,.84,-2.24);
  const wheels=[];const wheelRadius=.43;
  for(const z of [-1.4,1.43])for(const side of [-1,1]){
    const pivot=new THREE.Group();pivot.position.set(side*1.01,.44,z);shell.add(pivot);
    const rotation=new THREE.Group();pivot.add(rotation);
    const rubber=mesh(rotation,new THREE.CylinderGeometry(wheelRadius,wheelRadius,.3,36,1),tire);rubber.rotation.z=Math.PI/2;
    const disc=mesh(rotation,new THREE.CylinderGeometry(.305,.305,.315,24),wheelMetal);disc.rotation.z=Math.PI/2;
    for(let i=0;i<10;i++){let a=i*Math.PI/5;const spoke=mesh(rotation,new THREE.BoxGeometry(.32,.038,.071),carbon,0,0,0);spoke.position.set(side*.169,Math.sin(a)*.19,Math.cos(a)*.19);spoke.rotation.x=a;}
    const hub=mesh(rotation,new THREE.CylinderGeometry(.075,.075,.34,16),brake);hub.rotation.z=Math.PI/2;
    wheels.push({pivot,rotation,steer:z>0});
  }
  // Visible panel seams, air intake slots and a tiny central stop light.
  for(const s of [-1,1])mesh(shell,new THREE.BoxGeometry(.38,.035,.42),carbon,s*.7,.82,-1.63);
  mesh(shell,new THREE.BoxGeometry(.27,.045,.055),lights,0,1.23,-2.32);
  return {group:car,shell,wheels,wheelRadius};
}
