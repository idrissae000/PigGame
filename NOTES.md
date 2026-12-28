
## Art Pipeline (added 2026-12-28 00:31)
- Meshy API key is in .env as MESHY_API_KEY (Premium plan active, 4000 credits/mo). Use it to generate 3D models/textures for characters, enemies, props via the Meshy API (text-to-3D / image-to-3D).
- Blender installed via Steam at: C:\Program Files (x86)\Steam\steamapps\common\Blender\blender.exe
  - Use Blender in background/headless mode (blender -b) for any mesh cleanup, retopology, export to glTF/GLB for the web game.
- Suggested flow: generate base model with Meshy API -> download result -> Blender headless script to clean up/decimate/export as .glb -> import into game assets folder.
- If Meshy API calls fail or credits run low, fall back to placeholder primitives (boxes/capsules) and keep building gameplay; don't block on art.

## Art/Voice Pipeline - HOLD (update 2026-12-28 00:38)
- Do NOT generate real 3D models via Meshy API yet, and do NOT integrate ElevenLabs for voices yet.
- Obi wants to give real creative direction first (specific character/enemy/prop ideas, voice casting) before we spend API credits.
- For now: keep using placeholder primitives/geometry for all characters, enemies, props, and keep using placeholder/no-op audio for voice lines (text/captions are fine, or silence/beep placeholders).
- Meshy API key (.env MESHY_API_KEY) and Blender install are ready and waiting - just don't use them for real generation until Obi says go.
- ElevenLabs integration for voiced lines (propaganda broadcasts, enemy barks, etc.) is planned for later, once Obi connects it - don't build real TTS calls yet, just leave hooks/stubs so it's easy to wire in later.
- Keep building everything else (gameplay, levels, systems) at full speed with placeholders.
