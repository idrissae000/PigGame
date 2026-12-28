
## Art Pipeline (added 2026-12-28 00:31)
- Meshy API key is in .env as MESHY_API_KEY (Premium plan active, 4000 credits/mo). Use it to generate 3D models/textures for characters, enemies, props via the Meshy API (text-to-3D / image-to-3D).
- Blender installed via Steam at: C:\Program Files (x86)\Steam\steamapps\common\Blender\blender.exe
  - Use Blender in background/headless mode (blender -b) for any mesh cleanup, retopology, export to glTF/GLB for the web game.
- Suggested flow: generate base model with Meshy API -> download result -> Blender headless script to clean up/decimate/export as .glb -> import into game assets folder.
- If Meshy API calls fail or credits run low, fall back to placeholder primitives (boxes/capsules) and keep building gameplay; don't block on art.
