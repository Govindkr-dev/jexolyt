import { MASCOT_CONFIG } from "./mascot-config.js";
import { createCharacterAnimator, createGltfCharacterAnimator } from "./character-animations.js";

function createMaterial(THREE, color, roughness = 0.62, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function addMesh(THREE, parent, geometry, material, position, name) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

function addCurve(THREE, parent, points, material, radius, name) {
  const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  return addMesh(
    THREE,
    parent,
    new THREE.TubeGeometry(curve, Math.max(12, points.length * 6), radius, 8, false),
    material,
    [0, 0, 0],
    name
  );
}

function addCapsule(THREE, parent, radius, length, material, position, name) {
  return addMesh(
    THREE,
    parent,
    new THREE.CapsuleGeometry(radius, length, 6, 14),
    material,
    position,
    name
  );
}

function createProceduralCharacter(THREE) {
  const root = new THREE.Group();
  root.name = "JexolytMascotRoot";
  const bodyMotion = new THREE.Group();
  bodyMotion.name = "JexolytBodyMotion";
  root.add(bodyMotion);

  const skin = createMaterial(THREE, 0xd8956e, 0.48);
  const skinLight = createMaterial(THREE, 0xf0b28d, 0.45);
  const skinShade = createMaterial(THREE, 0xa9644b, 0.56);
  const hair = createMaterial(THREE, 0x221b20, 0.38);
  const hairHighlight = createMaterial(THREE, 0x3c2b31, 0.38);
  const shirt = createMaterial(THREE, 0x19181d, 0.64);
  const jacket = createMaterial(THREE, 0xd9283d, 0.56);
  const jacketDark = createMaterial(THREE, 0x8e172b, 0.61);
  const trousers = createMaterial(THREE, 0x29303b, 0.78);
  const shoe = createMaterial(THREE, 0x17161a, 0.52);
  const shoeSole = createMaterial(THREE, 0xe6d7ce, 0.72);
  const gold = createMaterial(THREE, 0xf0bb66, 0.32, 0.32);
  const glasses = createMaterial(THREE, 0x322930, 0.26, 0.32);
  const white = createMaterial(THREE, 0xfff8ef, 0.3);
  const iris = createMaterial(THREE, 0x815132, 0.33);
  const pupil = createMaterial(THREE, 0x1d1920, 0.24);
  const mouth = createMaterial(THREE, 0x572635, 0.58);
  const blush = new THREE.MeshStandardMaterial({
    color: 0xc97864,
    roughness: 0.8,
    transparent: true,
    opacity: 0.26
  });

  const torsoPoints = [
    new THREE.Vector2(0.39, 0), new THREE.Vector2(0.54, 0.12),
    new THREE.Vector2(0.56, 0.48), new THREE.Vector2(0.72, 0.92),
    new THREE.Vector2(0.78, 1.19), new THREE.Vector2(0.64, 1.46),
    new THREE.Vector2(0.46, 1.55), new THREE.Vector2(0, 1.56)
  ];
  const torso = addMesh(
    THREE,
    bodyMotion,
    new THREE.LatheGeometry(torsoPoints, 32),
    shirt,
    [0, 2.03, 0],
    "JexolytMascotTorso"
  );
  torso.geometry.computeVertexNormals();

  const trousersWaist = addMesh(
    THREE,
    bodyMotion,
    new THREE.LatheGeometry([
      new THREE.Vector2(0.34, 0), new THREE.Vector2(0.52, 0.12),
      new THREE.Vector2(0.58, 0.36), new THREE.Vector2(0.5, 0.52),
      new THREE.Vector2(0, 0.52)
    ], 28),
    trousers,
    [0, 1.72, 0],
    "JexolytMascotWaist"
  );
  trousersWaist.geometry.computeVertexNormals();

  const collar = addMesh(
    THREE,
    bodyMotion,
    new THREE.TorusGeometry(0.31, 0.045, 8, 24),
    jacketDark,
    [0, 3.53, 0.11],
    "JexolytMascotCollar"
  );
  collar.rotation.x = Math.PI / 2;
  addMesh(THREE, bodyMotion, new THREE.BoxGeometry(0.1, 1.28, 0.08), jacketDark, [-0.38, 2.82, 0.74], "JexolytJacketEdgeLeft");
  addMesh(THREE, bodyMotion, new THREE.BoxGeometry(0.1, 1.28, 0.08), jacketDark, [0.38, 2.82, 0.74], "JexolytJacketEdgeRight");

  const logoPlate = addMesh(
    THREE,
    bodyMotion,
    new THREE.BoxGeometry(0.36, 0.31, 0.075),
    gold,
    [0.16, 3.06, 0.82],
    "JexolytMascotBadge"
  );
  logoPlate.rotation.z = -0.07;
  const letterShape = new THREE.Shape();
  letterShape.moveTo(-0.06, 0.09);
  letterShape.lineTo(0.08, 0.09);
  letterShape.lineTo(0.08, -0.035);
  letterShape.quadraticCurveTo(0.08, -0.11, 0, -0.11);
  letterShape.lineTo(-0.07, -0.11);
  letterShape.lineTo(-0.07, -0.055);
  letterShape.lineTo(-0.005, -0.055);
  letterShape.quadraticCurveTo(0.025, -0.055, 0.025, -0.025);
  letterShape.lineTo(0.025, 0.035);
  letterShape.lineTo(-0.06, 0.035);
  letterShape.closePath();
  const letter = addMesh(
    THREE,
    logoPlate,
    new THREE.ShapeGeometry(letterShape),
    createMaterial(THREE, 0x8f182a, 0.46),
    [0, 0, 0.04],
    "JexolytMascotLetter"
  );
  letter.position.z = 0.04;

  const legGeometry = new THREE.CapsuleGeometry(0.235, 0.61, 6, 14);
  const lowerLegGeometry = new THREE.CapsuleGeometry(0.19, 0.52, 6, 14);
  const leftLeg = new THREE.Group();
  leftLeg.name = "JexolytMascotLeftLeg";
  leftLeg.position.set(-0.33, 1.68, 0);
  bodyMotion.add(leftLeg);
  addMesh(THREE, leftLeg, legGeometry, trousers, [0, -0.39, 0], "JexolytMascotLeftThigh");
  const leftShin = new THREE.Group();
  leftShin.name = "JexolytMascotLeftShin";
  leftShin.position.y = -0.73;
  leftLeg.add(leftShin);
  addMesh(THREE, leftShin, lowerLegGeometry, trousers, [0, -0.33, 0], "JexolytMascotLeftLowerLeg");
  const leftShoe = new THREE.Group();
  leftShoe.position.set(0, -0.65, 0.12);
  leftShin.add(leftShoe);
  addMesh(THREE, leftShoe, new THREE.SphereGeometry(0.31, 22, 16), shoe, [0, 0, 0.08], "JexolytMascotLeftShoe").scale.set(0.94, 0.52, 1.45);
  addMesh(THREE, leftShoe, new THREE.SphereGeometry(0.29, 22, 14), shoeSole, [0, -0.07, 0.08], "JexolytMascotLeftSole").scale.set(0.96, 0.23, 1.4);
  addMesh(THREE, leftShoe, new THREE.BoxGeometry(0.06, 0.05, 0.12), jacket, [0, 0.08, 0.37], "JexolytMascotLeftShoeMark");

  const rightLeg = new THREE.Group();
  rightLeg.name = "JexolytMascotRightLeg";
  rightLeg.position.set(0.33, 1.68, 0);
  bodyMotion.add(rightLeg);
  addMesh(THREE, rightLeg, legGeometry, trousers, [0, -0.39, 0], "JexolytMascotRightThigh");
  const rightShin = new THREE.Group();
  rightShin.name = "JexolytMascotRightShin";
  rightShin.position.y = -0.73;
  rightLeg.add(rightShin);
  addMesh(THREE, rightShin, lowerLegGeometry, trousers, [0, -0.33, 0], "JexolytMascotRightLowerLeg");
  const rightShoe = new THREE.Group();
  rightShoe.position.set(0, -0.65, 0.12);
  rightShin.add(rightShoe);
  addMesh(THREE, rightShoe, new THREE.SphereGeometry(0.31, 22, 16), shoe, [0, 0, 0.08], "JexolytMascotRightShoe").scale.set(0.94, 0.52, 1.45);
  addMesh(THREE, rightShoe, new THREE.SphereGeometry(0.29, 22, 14), shoeSole, [0, -0.07, 0.08], "JexolytMascotRightSole").scale.set(0.96, 0.23, 1.4);
  addMesh(THREE, rightShoe, new THREE.BoxGeometry(0.06, 0.05, 0.12), jacket, [0, 0.08, 0.37], "JexolytMascotRightShoeMark");

  function createArm(side) {
    const sideName = side > 0 ? "Right" : "Left";
    const upperArm = new THREE.Group();
    upperArm.name = `JexolytMascot${sideName}UpperArm`;
    upperArm.position.set(side * 0.71, 3.38, 0);
    bodyMotion.add(upperArm);
    addCapsule(THREE, upperArm, 0.235, 0.55, jacket, [side * 0.07, -0.33, 0], `JexolytMascot${sideName}Sleeve`);
    addMesh(THREE, upperArm, new THREE.TorusGeometry(0.19, 0.035, 8, 18), jacketDark, [side * 0.07, -0.64, 0], `JexolytMascot${sideName}Cuff`).rotation.x = Math.PI / 2;
    const forearm = new THREE.Group();
    forearm.name = `JexolytMascot${sideName}Forearm`;
    forearm.position.set(side * 0.08, -0.66, 0);
    upperArm.add(forearm);
    addCapsule(THREE, forearm, 0.16, 0.48, skin, [side * 0.025, -0.31, 0], `JexolytMascot${sideName}ArmSkin`);
    addMesh(THREE, forearm, new THREE.TorusGeometry(0.16, 0.026, 8, 16), gold, [0, -0.6, 0], `JexolytMascot${sideName}Bracelet`).rotation.x = Math.PI / 2;
    const hand = new THREE.Group();
    hand.name = `JexolytMascot${sideName}Hand`;
    hand.position.set(0, -0.63, 0.025);
    forearm.add(hand);
    addMesh(THREE, hand, new THREE.SphereGeometry(0.19, 18, 14), skinLight, [0, -0.04, 0], `JexolytMascot${sideName}Palm`).scale.set(0.88, 1.12, 0.62);
    [-0.13, -0.065, 0, 0.065, 0.13].forEach((offset, index) => {
      const fingerLength = index === 2 ? 0.19 : index === 0 || index === 4 ? 0.14 : 0.17;
      addCapsule(
        THREE,
        hand,
        0.033,
        fingerLength,
        skinLight,
        [offset, -0.2 - (index === 0 || index === 4 ? 0.02 : 0), 0.005],
        `JexolytMascot${sideName}Finger${index + 1}`
      );
    });
    addCapsule(THREE, hand, 0.038, 0.13, skinLight, [side * 0.19, -0.08, 0.025], `JexolytMascot${sideName}Thumb`).rotation.z = side * -0.65;
    return { upperArm, forearm, hand };
  }

  const leftArm = createArm(-1);
  const rightArm = createArm(1);
  const headPivot = new THREE.Group();
  headPivot.name = "JexolytMascotHeadPivot";
  headPivot.position.set(0, 4.12, 0);
  bodyMotion.add(headPivot);
  const lookPivot = new THREE.Group();
  lookPivot.name = "JexolytMascotLookPivot";
  headPivot.add(lookPivot);
  addMesh(THREE, lookPivot, new THREE.SphereGeometry(0.72, 36, 32), skin, [0, 0.2, 0], "JexolytMascotHead").scale.set(1, 1.15, 0.88);

  [-1, 1].forEach((side, index) => {
    addMesh(THREE, lookPivot, new THREE.SphereGeometry(0.19, 20, 16), skinLight, [side * 0.68, 0.18, 0], `JexolytMascotEar${index}`).scale.set(0.72, 1.08, 0.62);
    addMesh(THREE, lookPivot, new THREE.SphereGeometry(0.08, 16, 12), skinShade, [side * 0.69, 0.18, 0.085], `JexolytMascotInnerEar${index}`).scale.set(0.52, 0.8, 0.35);
  });

  const hairCap = addMesh(THREE, lookPivot, new THREE.SphereGeometry(0.74, 32, 24), hair, [0, 0.66, -0.025], "JexolytMascotHairCap");
  hairCap.scale.set(1.03, 0.64, 0.91);
  const hairShape = new THREE.Shape();
  hairShape.moveTo(-0.64, 0.57);
  hairShape.bezierCurveTo(-0.52, 0.98, -0.16, 1.13, 0.24, 1.01);
  hairShape.bezierCurveTo(0.44, 0.94, 0.58, 0.78, 0.57, 0.57);
  hairShape.bezierCurveTo(0.35, 0.7, 0.15, 0.65, -0.06, 0.52);
  hairShape.bezierCurveTo(-0.26, 0.4, -0.47, 0.44, -0.64, 0.57);
  const quiff = addMesh(
    THREE,
    lookPivot,
    new THREE.ExtrudeGeometry(hairShape, { depth: 0.13, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.035, bevelThickness: 0.035 }),
    hairHighlight,
    [0, 0, 0.43],
    "JexolytMascotSweptQuiff"
  );
  quiff.rotation.y = -0.08;
  addMesh(THREE, lookPivot, new THREE.SphereGeometry(0.13, 18, 14), hair, [-0.62, 0.22, 0.02], "JexolytMascotLeftSideburn").scale.set(0.5, 1.4, 0.72);
  addMesh(THREE, lookPivot, new THREE.SphereGeometry(0.13, 18, 14), hair, [0.62, 0.22, 0.02], "JexolytMascotRightSideburn").scale.set(0.5, 1.4, 0.72);

  const eyes = new THREE.Group();
  eyes.name = "JexolytMascotEyes";
  lookPivot.add(eyes);
  const pupils = [];
  [-1, 1].forEach((side, index) => {
    const eyeX = side * 0.29;
    addMesh(THREE, eyes, new THREE.SphereGeometry(0.19, 24, 18), white, [eyeX, 0.36, 0.53], `JexolytMascotEyeWhite${index}`).scale.set(0.91, 1.12, 0.48);
    const pupilGroup = new THREE.Group();
    pupilGroup.name = `JexolytMascotPupilGroup${index}`;
    pupilGroup.position.set(eyeX + 0.025, 0.35, 0.63);
    eyes.add(pupilGroup);
    addMesh(THREE, pupilGroup, new THREE.SphereGeometry(0.105, 20, 16), iris, [0, 0, 0], `JexolytMascotIris${index}`).scale.set(0.92, 1.02, 0.55);
    addMesh(THREE, pupilGroup, new THREE.SphereGeometry(0.058, 16, 12), pupil, [0, -0.005, 0.042], `JexolytMascotPupil${index}`).scale.set(0.9, 1, 0.5);
    addMesh(THREE, pupilGroup, new THREE.SphereGeometry(0.024, 12, 10), white, [-0.022, 0.04, 0.074], `JexolytMascotEyeGlint${index}`);
    pupils.push(pupilGroup);
    const browPoints = side < 0
      ? [[eyeX - 0.17, 0.62, 0.54], [eyeX, 0.68, 0.56], [eyeX + 0.14, 0.63, 0.54]]
      : [[eyeX - 0.14, 0.63, 0.54], [eyeX, 0.68, 0.56], [eyeX + 0.17, 0.62, 0.54]];
    addCurve(THREE, eyes, browPoints, hair, 0.034, `JexolytMascotEyebrow${index}`);
    const frame = addMesh(
      THREE,
      lookPivot,
      new THREE.TorusGeometry(0.225, 0.026, 8, 28),
      glasses,
      [eyeX, 0.36, 0.65],
      `JexolytMascotGlasses${index}`
    );
    frame.scale.y = 1.12;
  });
  addCurve(THREE, lookPivot, [[-0.09, 0.38, 0.66], [0, 0.4, 0.7], [0.09, 0.38, 0.66]], glasses, 0.024, "JexolytMascotGlassesBridge");
  addCurve(THREE, lookPivot, [[-0.49, 0.39, 0.59], [-0.6, 0.39, 0.5]], glasses, 0.025, "JexolytMascotLeftGlassesArm");
  addCurve(THREE, lookPivot, [[0.49, 0.39, 0.59], [0.6, 0.39, 0.5]], glasses, 0.025, "JexolytMascotRightGlassesArm");

  addMesh(THREE, lookPivot, new THREE.SphereGeometry(0.145, 22, 18), skinLight, [0, 0.12, 0.63], "JexolytMascotNose").scale.set(0.7, 0.76, 0.72);
  [-1, 1].forEach((side, index) => {
    addMesh(THREE, lookPivot, new THREE.SphereGeometry(0.025, 12, 10), skinShade, [side * 0.055, 0.055, 0.715], `JexolytMascotNostril${index}`);
    addMesh(THREE, lookPivot, new THREE.SphereGeometry(0.12, 18, 12), blush, [side * 0.4, 0.02, 0.55], `JexolytMascotBlush${index}`).scale.set(1.35, 0.6, 0.3);
  });
  const smile = addCurve(
    THREE,
    lookPivot,
    [[-0.23, -0.14, 0.66], [-0.12, -0.23, 0.67], [0, -0.26, 0.68], [0.12, -0.23, 0.67], [0.23, -0.14, 0.66]],
    mouth,
    0.025,
    "JexolytMascotSmile"
  );
  const openMouth = addMesh(
    THREE,
    lookPivot,
    new THREE.SphereGeometry(1, 20, 16),
    mouth,
    [0, -0.17, 0.68],
    "JexolytMascotOpenMouth"
  );
  openMouth.scale.set(0.22, 0.06, 0.08);

  const shadow = addMesh(
    THREE,
    root,
    new THREE.CircleGeometry(0.78, 32),
    new THREE.MeshBasicMaterial({ color: 0x2a0911, transparent: true, opacity: 0.22, depthWrite: false }),
    [0, 0.015, 0],
    "JexolytMascotGroundShadow"
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.35, 0.38, 1);
  return {
    root,
    rig: {
      root,
      bodyMotion,
      headPivot,
      lookPivot,
      eyes,
      pupils,
      smile,
      openMouth,
      leftLeg,
      rightLeg,
      leftUpperArm: leftArm.upperArm,
      rightUpperArm: rightArm.upperArm,
      rightForearm: rightArm.forearm
    }
  };
}

function prepareLoadedModel(THREE, model) {
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  if (!Number.isFinite(size.y) || size.y <= 0) throw new Error("The configured JEXOLYT mascot model has no measurable height.");
  const scale = 5.25 / size.y;
  model.scale.setScalar(scale);
  model.position.y = -bounds.min.y * scale;
  model.position.x = -bounds.getCenter(new THREE.Vector3()).x * scale;
  return model;
}

export async function createCharacterRenderer(canvas, { onSpeakingChange, onContextLost } = {}) {
  const THREE = await import(MASCOT_CONFIG.threeModuleUrl);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power"
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.2 : 1.45));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50);
  camera.position.set(0, 2.63, 8.15);
  camera.lookAt(0, 2.63, 0);
  scene.add(new THREE.HemisphereLight(0xffeadb, 0x3c1820, 2.2));

  const keyLight = new THREE.DirectionalLight(0xfff2e7, 3.4);
  keyLight.position.set(-3.5, 6, 6);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xff5869, 1.25);
  fillLight.position.set(4, 2, 3);
  scene.add(fillLight);
  const rimLight = new THREE.DirectionalLight(0xffd18a, 2.1);
  rimLight.position.set(1.8, 5, -4);
  scene.add(rimLight);

  let animator;
  let rig = null;
  let model;
  if (MASCOT_CONFIG.modelUrl) {
    try {
      const loaderModule = await import(MASCOT_CONFIG.gltfLoaderUrl);
      const loader = new loaderModule.GLTFLoader();
      const gltf = await loader.loadAsync(MASCOT_CONFIG.modelUrl);
      if (!gltf.animations?.length) throw new Error("The configured GLB has no embedded animation clips.");
      model = prepareLoadedModel(THREE, gltf.scene);
      animator = createGltfCharacterAnimator(THREE, model, gltf.animations, window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (error) {
      model = null;
      animator = null;
      console.warn("The configured GLB could not be used; the JEXOLYT procedural mascot will be shown instead.", error);
    }
  }
  if (!model) {
    const proceduralCharacter = createProceduralCharacter(THREE);
    model = proceduralCharacter.root;
    rig = proceduralCharacter.rig;
    animator = createCharacterAnimator(THREE, rig, window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  scene.add(model);

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clock = new THREE.Clock();
  let frameId = 0;
  let active = false;
  let pointerX = 0;
  let pointerY = 0;
  let hasRendered = false;

  function renderOnce() {
    const bounds = canvas.parentElement?.getBoundingClientRect();
    if (!bounds || !bounds.width || !bounds.height) return;
    renderer.setSize(Math.round(bounds.width), Math.round(bounds.height), false);
    camera.aspect = bounds.width / bounds.height;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    hasRendered = true;
  }

  function animate() {
    if (!active || document.hidden) {
      frameId = 0;
      return;
    }
    frameId = window.requestAnimationFrame(animate);
    if (!reducedMotion) {
      const delta = Math.min(clock.getDelta(), 0.05);
      animator.update(delta);
      if (rig) {
        rig.lookPivot.rotation.y += (pointerX * 0.13 - rig.lookPivot.rotation.y) * 0.08;
        rig.lookPivot.rotation.x += (-pointerY * 0.08 - rig.lookPivot.rotation.x) * 0.08;
        rig.pupils.forEach((pupilGroup, index) => {
          const eyeOffset = index === 0 ? -0.265 : 0.315;
          pupilGroup.position.x += (eyeOffset + pointerX * 0.035 - pupilGroup.position.x) * 0.12;
          pupilGroup.position.y += (0.35 - pointerY * 0.028 - pupilGroup.position.y) * 0.12;
        });
      }
    }
    renderer.render(scene, camera);
  }

  function setActive(nextActive) {
    active = Boolean(nextActive);
    if (active && !document.hidden) {
      if (!hasRendered) renderOnce();
      if (!frameId && !reducedMotion) {
        clock.start();
        animate();
      }
      if (reducedMotion) renderOnce();
    } else if (frameId) {
      window.cancelAnimationFrame(frameId);
      frameId = 0;
    }
  }

  function handleVisibilityChange() {
    if (document.hidden && frameId) {
      window.cancelAnimationFrame(frameId);
      frameId = 0;
    } else if (!document.hidden && active) {
      clock.start();
      if (!reducedMotion) animate();
      else renderOnce();
    }
  }

  const resizeObserver = new ResizeObserver(renderOnce);
  if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  canvas.addEventListener("pointermove", event => {
    const bounds = canvas.getBoundingClientRect();
    pointerX = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
    pointerY = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
  }, { passive: true });
  canvas.addEventListener("pointerleave", () => {
    pointerX = 0;
    pointerY = 0;
  });
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    onContextLost?.(new Error("The browser lost the WebGL context."));
  });

  return {
    play: state => animator.play(state),
    playGreeting: () => animator.playGreeting(),
    setSpeaking: value => {
      rig && (rig.smile.visible = !value);
      animator.setSpeaking(value);
      onSpeakingChange?.(value);
    },
    setActive,
    dispose() {
      setActive(false);
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      animator.dispose();
      scene.traverse(object => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => material.dispose());
        }
      });
      renderer.dispose();
    }
  };
}
