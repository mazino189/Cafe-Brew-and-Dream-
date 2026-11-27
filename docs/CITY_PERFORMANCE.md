# Brew & Dream Town — Performance & Rendering Budgets

## Three.js Draw-Call & CPU Optimizations Implemented
1. **Instanced Static Scenery (`InstancedMesh`)**:
   - Town trees (`InstancedMesh` trunks + foliage crowns), streetlamp poles + bulbs, and the 220-drop rain pool all batch draw calls instead of spawning hundreds of individual scene meshes.
2. **Simulation LOD for Residents**:
   - Facial expression rig animation (`updateFaceExpression`: blinking, eyebrows, mouth variants, blush) only updates for citizens within `32m` (`distanceToSquared < 1024`) of the camera.
   - Citizen visibility culls `root.visible = false` when indoors (except open-air Public Park).
3. **Layer-1 Raycasting Proxies**:
   - Pointer clicks raycast strictly against `raycaster.layers.set(1)` (simplified invisible cylinder/box hit proxies on citizens & buildings) instead of traversing detailed multi-mesh props and trees.
4. **Software WebGL Guard & Memory Discipline**:
   - `City3DViewport.tsx` detects software renderers (`SwiftShader`/`llvmpipe`/`softpipe`), disables hardware shadow maps + MSAA there, and paces frames via WebGL2 `fenceSync` (`afterDraw`) so main-thread input remains responsive.
   - All `THREE.Vector3` / `THREE.Vector2` temporaries in tick loops are pre-allocated at module scope; geometries, materials, textures, and `PMREM` targets dispose cleanly on unmount.
5. **Throttled React State Bridge**:
   - `App.tsx` mutates `cityStateRef.current` at ~7Hz (`140ms`) and syncs React UI snapshots every 2 ticks (`280ms`), avoiding redundant React re-renders across the 16-citizen simulation.
