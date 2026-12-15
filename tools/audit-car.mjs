import {readFile} from 'node:fs/promises';

const bytes=await readFile('public/assets/ferrari.glb');
if(bytes.toString('ascii',0,4)!=='glTF'||bytes.toString('ascii',16,20)!=='JSON') throw Error('Expected binary glTF');
const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
const nodes=gltf.nodes.map((n,index)=>({
  index,name:n.name,children:n.children,
  parts:gltf.meshes[n.mesh]?.primitives.map(p=>({
    material:gltf.materials[p.material].name,
    triangles:gltf.accessors[p.indices].count/3,
    vertices:gltf.accessors[p.attributes.POSITION].count,
    attributes:Object.keys(p.attributes)
  }))
}));
console.log(JSON.stringify({
  extensions:gltf.extensionsUsed,images:gltf.images??[],textures:gltf.textures??[],
  materials:gltf.materials.map(m=>({name:m.name,extensions:m.extensions})),
  nodes,meshes:gltf.meshes.length,
  triangles:nodes.flatMap(n=>n.parts??[]).reduce((a,p)=>a+p.triangles,0)
},null,2));
