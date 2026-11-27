# ANIMATION ASSET AUDIT (Phase 0 — Master Prompt 16)

## 1. Platform & Asset Reality
- **Runtime**: Three.js (`^0.187.0`) in browser WebGL2.
- **Asset Format**: Zero `.fbx`, `.glb`, or `.anim` skeletal AnimationClip files exist in `public/` or `src/`.
- **Existing Procedural Rig (`src/cafe3d/characterRig.ts` & `City3DViewport.tsx`)**:
  - `bodyGroup` -> `hipsGroup` -> (`leftLeg`, `rightLeg`, `torsoGroup` -> `leftArm`, `rightArm`, `neck`, `headGroup`).
  - `updateFaceExpression()` blends eyebrows, eyelids (including blink timer), pupils, head tilt/pitch, blush, 6 mouth variants, and 3D emotion cues (`sparkle`, `sweat`, `anger`).
  - `animateLimbs` (`City3DViewport.tsx`) supports 14 procedural states (`idle`, `walk`, `run`, `turn`, `sit`, `stand`, `talk`, `eat`, `drink`, `work`, `shop`, `sleep`, `carry`, `gesture`).
  - `animateHumanLimbs` (`Cafe3DScene.tsx`) supports `entering`, `queuing`, `reacting`, `walking_to_seat`, `seated_sipping`, `leaving`.

## 2. Classification Matrix

| Animation Category | Current Status | Classification | Fallback & Upgrade Plan |
|---|---|---|---|
| **External Humanoid FBX / Mixamo Clips** | None present | **BLOCKED (Web/Three.js Runtime)** | Cannot import Unity `.anim`/Humanoid FBX in browser SPA; documented cleanly as external asset requests where needed. |
| **Locomotion (Idle, Walk, Sprint, Turn, Sit/Stand)** | Procedural sine/damp in `City3DViewport` & `Cafe3DScene` | **Existing and Verified (Basic)** | Upgrade with shared procedural animation pose library + upper/lower-body layer splitting so carrying/sipping blends cleanly over walk/sit. |
| **Upper-Body Elbow & Two-Bone IK** | Single shoulder pivot only | **Missing** | Add `leftElbow`, `rightElbow`, `leftHandSocket`, `rightHandSocket` to `ArticulatedHumanRig` + analytical 2-bone IK solver (`solveAndApplyArmIK`). |
| **Player Action Pose Library (20 Specs)** | Not formalized | **Missing** | Implement all 20 named specs (`Idle`, `Walk`, `Run`, `ReachForObject`, `PickupLow`, `PickupMid`, `PickupHigh`, `CarryOneHand`, `CarryTwoHands`, `PlaceOnSurface`, `DropItem`, `OpenDoor`, `CloseDoor`, `OperateGrinder`, `OperateEspresso`, `SteamMilk`, `PourDrink`, `HandoverDrink`, `TalkGesture`, `Sit`+`Stand`). |
| **NPC Action Pose Library (15 Specs)** | Partial (`walk`, `sit`, `drink`, `talk`) | **Partially Implemented** | Formalize all 15 named specs (`IdleWait`, `Walk`, `QueueStand`, `QueueImpatientShift`, `GreetNod`, `OrderPoint`, `PayTapCard`, `PayHandCash`, `ReceiveDrink`, `InspectDrink`, `SitDown`, `SipDrink`, `TalkSeated`, `StandUp`, `WaveGoodbye`). |
| **Keyframe Event Sync (`0..1` Normalized Progress)** | Not implemented | **Missing** | Drive interaction phases (`pickupSync = 0.55`, `placeSync = 0.60`, `handoverSync = 0.50`, `sipPeak = 0.45`) deterministically from FSM progress with guaranteed fallback completion timers. |

## 3. Anti-Broken-Animation Guarantee
Every `PlayerInteractionFSM` and `NPCService` action combines:
1. Smooth procedural keyframe pose blending + 2-bone IK wrist target tracking.
2. Deterministic normalized progress (`0..1`) triggering ownership transfer/SFX exactly at sync point.
3. Hard timeout fallback completion so an interrupted or paused WebGL frame can **never** lock the player or NPC in a stuck animation state.
