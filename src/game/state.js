import { Vector3 } from "three";

export function createFightState(level) {
  const opponentHealth = level === 2 ? 380 : 260;
  return {
    career: null,
    // Position and movement
    playerPosition: new Vector3(0, 0, 1),
    opponentPosition: new Vector3(0, 0, -0.6),
    playerVelocity: new Vector3(),
    opponentVelocity: new Vector3(),
    lookYaw: 0,
    lookPitch: 0,
    nextDashAt: 0,

    // Health, guarding, and knockdowns
    playerHealth: 100,
    opponentHealth: opponentHealth,
    opponentMaxHealth: opponentHealth,
    guardStamina: 100,
    guardPressedAt: -9,
    guardBreakRemaining: 0,
    opponentPosture: 0,
    postureBreakRemaining: 0,
    playerDownRemaining: 0,
    opponentDownRemaining: 0,
    playerInstability: 0,
    opponentInstability: 0,
    opponentStun: 0,
    knockout: 0,

    // Opponent attack sequence and learned guard
    phase: "idle",
    phaseRemaining: 1.5,
    phaseDuration: 1.5,
    comboIndex: 0,
    comboStep: 0,
    attackIndex: 0,
    attackInterrupted: false,
    opponentGuard: "rest",
    reactionDelay: 0,
    guardReactionRemaining: 0,
    observedZone: "",
    predictedGuardDelay: 0,
    predictedZone: "",
    recentMoves: [],

    // Player strikes, dodges, and counters
    activeMove: null,
    moveRemaining: 0,
    moveDuration: 1,
    moveEndsAt: -9,
    lastLandedMove: "",
    queuedStrike: null,
    strikeCooldown: 0,
    strikeResolved: true,
    lastContactAt: -9,
    canChain: false,
    chainLength: 0,
    strikeMultiplier: 1,
    counterWindow: 0,
    dodgeDirection: "",
    dodgeRemaining: 0,
    dodgeCooldown: 0,

    // Timing, feedback, and crowd
    time: 0,
    hitStopRemaining: 0,
    slowMotionRemaining: 0,
    crowdSurge: 0,
    cameraShake: 0,
    message: "",
    messageRemaining: 0,
    flashColor: "",
    flashOpacity: 0,

    // Body motion and ragdoll
    fallAngle: 0,
    fallHeight: 0,
    fallVelocity: 0,
    headRecoil: 0,
    headRecoilVelocity: 0,
    ragdollJoints: null,
    boneRestLengths: [],
  };
}
