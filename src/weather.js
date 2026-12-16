import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

export async function installOvercast(scene, compact) {
    scene.background = new THREE.Color(0x969da0);
    scene.fog = new THREE.FogExp2(0x92999e,0.0024);

    try {
        const hdr = compact ? await new THREE.TextureLoader().loadAsync('/mobile/sky.jpg') : await new HDRLoader()
            .loadAsync('/assets/overcast.hdr');

        if(compact)hdr.colorSpace=THREE.SRGBColorSpace;
        hdr.mapping = THREE.EquirectangularReflectionMapping;

        scene.background = hdr;
        scene.backgroundIntensity = 0.75;
        scene.backgroundBlurriness = 0;

        // Three.js can prefilter an HDR environment internally.
        scene.environment = hdr;
        scene.environmentIntensity = 0.72;

        console.info('[APEX] HDR environment ready');

    } catch (error) {
        console.warn('[APEX] HDR fallback:', error);
    }
}