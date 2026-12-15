import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

export async function installOvercast(scene, renderer) {
    scene.background = new THREE.Color(0x969da0);
    scene.fog = new THREE.FogExp2(0x92999e,0.0024);

    try {
        const hdr = await new RGBELoader()
            .loadAsync('/assets/overcast.hdr');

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