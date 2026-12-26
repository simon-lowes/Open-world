// Plain boxes, to check light, shadows and haze.
export function demo({ THREE, scene, withAir, world }) {
  const mat = withAir(new THREE.MeshLambertMaterial({ color: 0xb8a68a }));
  for (const [x, z, h] of [[20, 0, 20], [-30, -40, 30], [60, -120, 60], [-90, -200, 90]]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(12, h, 12), mat);
    box.position.set(x, world.heightAt(x, z) + h / 2, z);
    box.castShadow = box.receiveShadow = true;
    scene.add(box);
  }
}
