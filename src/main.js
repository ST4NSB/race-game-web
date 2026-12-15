import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {buildTrack,ROAD_HALF_WIDTH} from './track.js';
import {buildCar} from './car.js';
import './style.css';

const viewport=document.getElementById('viewport');
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9caeaa);scene.fog=new THREE.FogExp2(0x9caeaa,.00155);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.8));renderer.setSize(window.innerWidth,window.innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;viewport.appendChild(renderer.domElement);
const camera=new THREE.PerspectiveCamera(57,window.innerWidth/window.innerHeight,.14,1600);
const sun=new THREE.DirectionalLight(0xfff0ce,3.8);sun.position.set(-110,210,-85);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-55;sun.shadow.camera.right=55;sun.shadow.camera.top=55;sun.shadow.camera.bottom=-55;sun.shadow.camera.near=1;sun.shadow.camera.far=480;sun.shadow.bias=-.00015;sun.shadow.normalBias=.018;scene.add(sun,sun.target);
scene.add(new THREE.HemisphereLight(0xbde0f0,0x617447,2.25));
const track=buildTrack(scene);const car=buildCar();scene.add(car.group);
const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));
const bloom=new UnrealBloomPass(new THREE.Vector2(window.innerWidth,window.innerHeight),.2,.36,.91);composer.addPass(bloom);composer.addPass(new OutputPass());
const input=new Set();let running=false,cameraMode=0;
const state={speed:0,heading:0,steer:0,progress:0,lastProgress:0,elapsed:0,lapStart:0,best:Infinity};
const starting=track.pointAt(.06,0,.04);const startingTangent=track.tangentAt(.06);
function reset(){car.group.position.copy(starting);state.heading=Math.atan2(startingTangent.x,startingTangent.z);car.group.rotation.y=state.heading;state.speed=0;state.steer=0;state.progress=.06;state.lastProgress=.06;state.lapStart=state.elapsed;}
reset();
const $=id=>document.getElementById(id);const speedEl=$('speed'),gearEl=$('gear'),lapEl=$('lap-time'),bestEl=$('best-lap'),fillEl=$('speed-fill');
function formatTime(seconds){let ms=Math.floor(seconds*1000),m=Math.floor(ms/60000),s=Math.floor(ms%60000/1000);return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(ms%1000).padStart(3,'0')}`;}
window.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();input.add(e.code);if(e.repeat)return;if(e.code==='KeyR')reset();if(e.code==='KeyC')cameraMode=(cameraMode+1)%2;});
window.addEventListener('keyup',e=>input.delete(e.code));window.addEventListener('blur',()=>input.clear());
$('start').addEventListener('click',()=>{$('welcome').classList.add('dismissed');$('hud').classList.remove('hidden');$('footer-status').textContent='FREE PRACTICE / ACTIVE';running=true;reset();});
const cameraTarget=new THREE.Vector3(),desiredCamera=new THREE.Vector3(),lookAt=new THREE.Vector3(),forward=new THREE.Vector3(),clock=new THREE.Clock();
const MAX_SPEED=82,ACCEL=15.5,BRAKE=29,DRAG=.0025,ROLLING=1.55;
function fixedUpdate(dt){
  state.elapsed+=dt;
  const accelerator=input.has('KeyW')||input.has('ArrowUp');const braking=input.has('KeyS')||input.has('ArrowDown');
  const steerInput=Number(input.has('KeyA')||input.has('ArrowLeft'))*-1+Number(input.has('KeyD')||input.has('ArrowRight'));
  state.steer=THREE.MathUtils.damp(state.steer,steerInput,6.8,dt);
  const previous=state.speed;
  if(accelerator)state.speed+=ACCEL*(1-Math.max(0,state.speed)/MAX_SPEED*.48)*dt;
  if(braking)state.speed-=BRAKE*dt;
  if(!accelerator)state.speed-=Math.sign(state.speed)*ROLLING*dt;
  state.speed-=Math.sign(state.speed)*DRAG*state.speed*state.speed*dt;
  if(Math.abs(state.speed)<.035)state.speed=0;
  state.speed=THREE.MathUtils.clamp(state.speed,-8,MAX_SPEED);
  const onTrack=track.nearest(car.group.position);const offroad=Math.abs(onTrack.offset)>ROAD_HALF_WIDTH+1.6;
  if(offroad){state.speed*=Math.exp(-1.75*dt);}
  // Speed-sensitive steering and a small understeer response rather than an arcade rotation.
  const actualSteer=state.steer*(.57/(1+Math.abs(state.speed)*.017));
  state.heading+=Math.tan(actualSteer)/2.65*state.speed*dt;
  forward.set(Math.sin(state.heading),0,Math.cos(state.heading));car.group.position.addScaledVector(forward,state.speed*dt);
  car.group.rotation.y=state.heading;
  car.shell.rotation.z=THREE.MathUtils.damp(car.shell.rotation.z,-state.steer*state.speed*.00075,4,dt);
  car.shell.rotation.x=THREE.MathUtils.damp(car.shell.rotation.x,(previous-state.speed)*.009,4,dt);
  car.wheels.forEach(w=>{w.rotation.rotation.x+=state.speed*dt/car.wheelRadius;if(w.steer)w.pivot.rotation.y=actualSteer;});
  state.lastProgress=state.progress;state.progress=track.nearest(car.group.position).progress;
  if(state.lastProgress>.92&&state.progress<.08&&state.speed>3){let lap=state.elapsed-state.lapStart;if(lap>15){state.best=Math.min(state.best,lap);state.lapStart=state.elapsed;}}
  const kph=Math.round(Math.abs(state.speed)*3.6);speedEl.textContent=String(kph).padStart(3,'0');fillEl.style.width=`${Math.min(100,kph/300*100)}%`;
  gearEl.textContent=state.speed<-.5?'R':state.speed<1?'N':String(Math.min(6,Math.max(1,Math.floor(kph/47)+1)));
  lapEl.textContent=formatTime(state.elapsed-state.lapStart);bestEl.textContent=Number.isFinite(state.best)?formatTime(state.best):'—';
}
function updateCamera(dt){
  const heading=state.heading;const dir=new THREE.Vector3(Math.sin(heading),0,Math.cos(heading));
  const lateral=new THREE.Vector3(dir.z,0,-dir.x);
  const distance=cameraMode===0?8.7:5.1;const height=cameraMode===0?3.9:1.55;
  desiredCamera.copy(car.group.position).addScaledVector(dir,-distance).add(new THREE.Vector3(0,height,0)).addScaledVector(lateral,0);
  const smooth=1-Math.exp(-(running?4.1:1.9)*dt);camera.position.lerp(desiredCamera,smooth);
  cameraTarget.copy(car.group.position).addScaledVector(dir,cameraMode===0?7:13).add(new THREE.Vector3(0,cameraMode===0?1.35:1.1,0));
  lookAt.lerp(cameraTarget,Math.min(1,1-Math.exp(-5*dt)));camera.lookAt(lookAt);
  const desiredFov=(cameraMode===0?56:64)+Math.min(13,Math.max(0,state.speed)*.16);camera.fov=THREE.MathUtils.damp(camera.fov,desiredFov,2.4,dt);camera.updateProjectionMatrix();
  // Keep the high-quality moving shadow region centered on the car.
  sun.position.copy(car.group.position).add(new THREE.Vector3(-110,210,-85));sun.target.position.copy(car.group.position);sun.target.updateMatrixWorld();
}
let accumulator=0;function animate(){requestAnimationFrame(animate);const dt=Math.min(.05,clock.getDelta());if(running){accumulator+=dt;while(accumulator>=1/120){fixedUpdate(1/120);accumulator-=1/120;}}
  updateCamera(dt);composer.render();}
window.addEventListener('resize',()=>{const w=window.innerWidth,h=window.innerHeight;renderer.setSize(w,h);composer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();});
$('loading').classList.add('done');animate();
