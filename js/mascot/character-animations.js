function quaternionTrack(THREE, object, frames) {
  const times = [];
  const values = [];
  frames.forEach(([time, rotation]) => {
    const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation));
    times.push(time);
    values.push(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
  });
  return new THREE.QuaternionKeyframeTrack(`${object.name}.quaternion`, times, values);
}

function vectorTrack(THREE, object, property, frames) {
  const times = [];
  const values = [];
  frames.forEach(([time, value]) => {
    times.push(time);
    values.push(...value);
  });
  return new THREE.VectorKeyframeTrack(`${object.name}.${property}`, times, values);
}

function createClips(THREE, rig) {
  const walkTimes = [0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1, 2.4];
  const leftSteps = [0, 0.43, 0, -0.43, 0, 0.43, 0, -0.43, 0];
  const rightSteps = leftSteps.map(value => -value);
  const walk = new THREE.AnimationClip("walk", 2.4, [
    quaternionTrack(THREE, rig.leftLeg, walkTimes.map((time, index) => [time, [0, 0, leftSteps[index]]])),
    quaternionTrack(THREE, rig.rightLeg, walkTimes.map((time, index) => [time, [0, 0, rightSteps[index]]])),
    quaternionTrack(THREE, rig.leftUpperArm, walkTimes.map((time, index) => [time, [0, 0, -leftSteps[index] * 0.42]])),
    quaternionTrack(THREE, rig.rightUpperArm, walkTimes.map((time, index) => [time, [0, 0, -rightSteps[index] * 0.42]])),
    vectorTrack(THREE, rig.bodyMotion, "position", [
      [0, [0, 0, 0]], [0.3, [0, 0.055, 0]], [0.6, [0, 0, 0]],
      [0.9, [0, 0.055, 0]], [1.2, [0, 0, 0]], [1.5, [0, 0.055, 0]],
      [1.8, [0, 0, 0]], [2.1, [0, 0.055, 0]], [2.4, [0, 0, 0]]
    ])
  ]);
  const idle = new THREE.AnimationClip("idle", 2.4, [
    vectorTrack(THREE, rig.bodyMotion, "position", [
      [0, [0, 0, 0]], [1.2, [0, 0.035, 0]], [2.4, [0, 0, 0]]
    ]),
    quaternionTrack(THREE, rig.headPivot, [
      [0, [0, 0, 0]], [1.2, [0.015, 0.035, 0]], [2.4, [0, 0, 0]]
    ])
  ]);
  const greeting = new THREE.AnimationClip("greeting", 1.2, [
    quaternionTrack(THREE, rig.rightUpperArm, [
      [0, [0, 0, 0]], [0.34, [0, 0, 1.85]], [1.2, [0, 0, 1.85]]
    ]),
    quaternionTrack(THREE, rig.rightForearm, [
      [0, [0, 0, 0]], [0.2, [0, 0, 0.24]], [0.52, [0, 0, -0.3]],
      [0.84, [0, 0, 0.24]], [1.2, [0, 0, -0.12]]
    ])
  ]);
  const happy = new THREE.AnimationClip("happy", 1.1, [
    quaternionTrack(THREE, rig.leftUpperArm, [
      [0, [0, 0, 0]], [1.1, [0, 0, -1.75]]
    ]),
    quaternionTrack(THREE, rig.rightUpperArm, [
      [0, [0, 0, 0]], [1.1, [0, 0, 1.75]]
    ]),
    vectorTrack(THREE, rig.bodyMotion, "position", [
      [0, [0, 0, 0]], [0.35, [0, 0.12, 0]], [0.7, [0, 0, 0.01]], [1.1, [0, 0.08, 0]]
    ])
  ]);
  const thinking = new THREE.AnimationClip("thinking", 0.55, [
    quaternionTrack(THREE, rig.rightUpperArm, [[0, [0, 0, 0]], [0.55, [0, 0, -0.72]]]),
    quaternionTrack(THREE, rig.rightForearm, [[0, [0, 0, 0]], [0.55, [0, 0, -1.08]]]),
    quaternionTrack(THREE, rig.headPivot, [[0, [0, 0, 0]], [0.55, [-0.06, 0.08, 0]]])
  ]);
  const pointing = new THREE.AnimationClip("pointing", 0.5, [
    quaternionTrack(THREE, rig.rightUpperArm, [[0, [0, 0, 0]], [0.5, [0, 0, 1.28]]]),
    quaternionTrack(THREE, rig.rightForearm, [[0, [0, 0, 0]], [0.5, [0, 0, -0.18]]])
  ]);
  const surprised = new THREE.AnimationClip("surprised", 0.45, [
    vectorTrack(THREE, rig.eyes, "scale", [[0, [1, 1, 1]], [0.45, [1, 1.18, 1]]]),
    vectorTrack(THREE, rig.openMouth, "scale", [
      [0, [0.22, 0.06, 0.08]], [0.45, [0.22, 0.38, 0.08]]
    ])
  ]);
  const talking = new THREE.AnimationClip("talking", 0.5, [
    vectorTrack(THREE, rig.openMouth, "scale", [
      [0, [0.22, 0.06, 0.08]], [0.16, [0.22, 0.3, 0.08]],
      [0.32, [0.22, 0.1, 0.08]], [0.5, [0.22, 0.24, 0.08]]
    ])
  ]);
  return { walk, idle, greeting, happy, thinking, pointing, surprised, talking };
}

export function createCharacterAnimator(THREE, rig, reducedMotion = false) {
  const mixer = new THREE.AnimationMixer(rig.root);
  const clips = createClips(THREE, rig);
  const actions = Object.fromEntries(
    Object.entries(clips).map(([name, clip]) => [name, mixer.clipAction(clip)])
  );
  const loopingStates = new Set(["idle", "greeting", "talking"]);
  let activeAction = null;
  let sequence = null;
  let state = "idle";

  function setState(nextState) {
    const action = actions[nextState];
    if (!action) throw new Error(`Unknown mascot animation: ${nextState}`);
    state = nextState;
    if (reducedMotion) {
      mixer.stopAllAction();
      activeAction = null;
      return;
    }
    if (activeAction === action) return;
    if (activeAction) activeAction.fadeOut(0.28);
    action.reset();
    action.enabled = true;
    action.setEffectiveTimeScale(1);
    action.setEffectiveWeight(1);
    action.setLoop(loopingStates.has(nextState) ? THREE.LoopRepeat : THREE.LoopOnce, loopingStates.has(nextState) ? Infinity : 1);
    action.clampWhenFinished = !loopingStates.has(nextState);
    action.fadeIn(0.28).play();
    activeAction = action;
  }

  function playGreeting() {
    sequence = [
      { state: "walk", duration: 2.4 },
      { state: "greeting", duration: 2.4 },
      { state: "idle", duration: Infinity }
    ];
    rig.root.position.x = reducedMotion ? 0 : 1.75;
    sequence[0].elapsed = 0;
    setState(reducedMotion ? "idle" : "walk");
  }

  function play(nextState) {
    sequence = null;
    rig.root.position.x = 0;
    setState(nextState);
  }

  function setSpeaking(isSpeaking) {
    if (isSpeaking && !reducedMotion) {
      actions.talking.reset();
      actions.talking.setLoop(THREE.LoopRepeat, Infinity);
      actions.talking.setEffectiveWeight(1);
      actions.talking.fadeIn(0.12).play();
    } else {
      actions.talking.fadeOut(0.12);
    }
  }

  function update(delta) {
    const step = Math.min(delta, 0.05);
    if (!reducedMotion) {
      mixer.update(step);
      if (sequence?.length) {
        const current = sequence[0];
        current.elapsed += step;
        if (current.state === "walk") {
          const progress = Math.min(current.elapsed / current.duration, 1);
          const eased = 1 - (1 - progress) ** 3;
          rig.root.position.x = 1.75 * (1 - eased);
        }
        if (current.elapsed >= current.duration && sequence.length > 1) {
          sequence.shift();
          sequence[0].elapsed = 0;
          setState(sequence[0].state);
        } else if (current.elapsed >= current.duration) {
          sequence = null;
        }
      }
    }
  }

  function dispose() {
    sequence = null;
    mixer.stopAllAction();
    mixer.uncacheRoot(rig.root);
  }

  return {
    get state() { return state; },
    play,
    playGreeting,
    setSpeaking,
    update,
    dispose
  };
}

export function createGltfCharacterAnimator(THREE, root, clips, reducedMotion = false) {
  const mixer = new THREE.AnimationMixer(root);
  const clipAliases = {
    walk: ["walk", "walking", "enter"],
    idle: ["idle", "breathing", "stand"],
    greeting: ["greeting", "wave", "waving", "hello"],
    happy: ["happy", "cheer", "celebrate"],
    thinking: ["thinking", "think"],
    pointing: ["pointing", "point"],
    surprised: ["surprised", "surprise"],
    talking: ["talking", "talk", "speak"]
  };
  const actions = {};
  Object.entries(clipAliases).forEach(([state, aliases]) => {
    const clip = clips.find(candidate => aliases.some(alias => candidate.name.toLowerCase().includes(alias)));
    if (clip) actions[state] = mixer.clipAction(clip);
  });
  if (!actions.walk || !actions.idle || !actions.greeting) {
    throw new Error("The configured JEXOLYT mascot model must include walk, idle, and greeting/wave animations.");
  }
  const loopingStates = new Set(["idle", "greeting", "talking"]);
  let activeAction = null;
  let sequence = null;
  let state = "idle";
  let stateBeforeSpeech = "idle";

  function setState(nextState) {
    const action = actions[nextState] || actions.idle;
    state = nextState;
    if (reducedMotion) {
      mixer.stopAllAction();
      activeAction = null;
      return;
    }
    if (activeAction === action) return;
    if (activeAction) activeAction.fadeOut(0.28);
    action.reset();
    action.setLoop(loopingStates.has(nextState) ? THREE.LoopRepeat : THREE.LoopOnce, loopingStates.has(nextState) ? Infinity : 1);
    action.clampWhenFinished = !loopingStates.has(nextState);
    action.fadeIn(0.28).play();
    activeAction = action;
  }

  function playGreeting() {
    sequence = [
      { state: "walk", duration: 2.4 },
      { state: "greeting", duration: 2.4 },
      { state: "idle", duration: Infinity }
    ];
    root.position.x = reducedMotion ? 0 : 1.75;
    sequence[0].elapsed = 0;
    setState(reducedMotion ? "idle" : "walk");
  }

  function play(nextState) {
    sequence = null;
    root.position.x = 0;
    setState(nextState);
  }

  function setSpeaking(isSpeaking) {
    if (isSpeaking && actions.talking) {
      stateBeforeSpeech = state;
      setState("talking");
    } else if (state === "talking") {
      setState(stateBeforeSpeech);
    }
  }

  function update(delta) {
    const step = Math.min(delta, 0.05);
    if (reducedMotion) return;
    mixer.update(step);
    if (sequence?.length) {
      const current = sequence[0];
      current.elapsed += step;
      if (current.state === "walk") {
        const progress = Math.min(current.elapsed / current.duration, 1);
        root.position.x = 1.75 * (1 - (1 - (1 - progress) ** 3));
      }
      if (current.elapsed >= current.duration && sequence.length > 1) {
        sequence.shift();
        sequence[0].elapsed = 0;
        setState(sequence[0].state);
      } else if (current.elapsed >= current.duration) {
        sequence = null;
      }
    }
  }

  function dispose() {
    sequence = null;
    mixer.stopAllAction();
    mixer.uncacheRoot(root);
  }

  return {
    get state() { return state; },
    play,
    playGreeting,
    setSpeaking,
    update,
    dispose
  };
}
