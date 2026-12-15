import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

export async function installOvercast(scene, renderer) {
    try {
        const sky = await new RGBELoader()
            .loadAsync('/assets/overcast.hdr');

        sky.mapping =
            THREE.EquirectangularReflectionMapping;

        scene.background = sky;
        scene.backgroundIntensity = 0.72;
        scene.backgroundBlurriness = 0;

        const pmrem = new THREE.PMREMGenerator(renderer);

        const environment =
            pmrem.fromEquirectangular(sky);

        scene.environment = environment.texture;
        scene.environmentIntensity = 0.85;

        scene.fog = new THREE.FogExp2(
            0xa2a5a7,
            0.0027
        );

        pmrem.dispose();

    } catch (error) {
        console.error(error);
    }
}