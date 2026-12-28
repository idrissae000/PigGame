import { poster } from './props.js';

/** Fahad's fortress: an old meatworks behind three walls. Approach, motor pool, processing yard, inner court. South to north, ending at the door. */
export const FORT = { x0: -72, z0: -252, x1: 48, z1: -34 };

export function fortress(s) {
  const L = s.level, C = -12, lit = (x, z, d = 1) => L.lamp(x, z, true, d);
  L.ground('dirt', C, -143, 122, 222); L.ground('asphalt', C, -222, 14, 60, 0.012); L.ground('concrete', C, -171, 112, 46, 0.008); L.ground('concrete', C, -118, 112, 54, 0.008); L.ground('asphalt', C, -67, 112, 44, 0.01);
  L.wall('concrete', -70.6, -120, 154, 8, 'z', [], 1.2); L.wall('concrete', 46.6, -120, 154, 8, 'z', [], 1.2); L.skyline(-77, -143, 210, 'z', 8, 12, 26); L.skyline(53, -143, 210, 'z', 8, 12, 26); L.skyline(C, -256, 120, 'x', 6, 8, 18);

  // Approach: a dead road through tank traps and wrecks
  for (const [x, z] of [[-30, -232], [8, -236], [-46, -214], [26, -212], [-24, -206], [2, -205]]) for (let i = 0; i < 3; i++) { L.deco('rust', x + i * 2.6, 0, z, 0.25, 2.2, 0.25, 0.6); L.deco('rust', x + i * 2.6, 0.7, z, 2, 0.25, 0.25, 0.5 + i); L.world.addBox(x + i * 2.6, 0, z, 1.3, 1.4, 1.3); }
  for (const [x, z, a, b] of [[-19, -228, 'z', 1], [-4, -210, 'z', 1], [-40, -224, 'x', 0], [22, -224, 'x', 1], [-58, -206, 'z', 0], [36, -238, 'z', 1]]) L.car(x, z, a, '#3a4038', !!b);
  for (const [x, z] of [[-36, -240], [14, -216], [-54, -236], [30, -204]]) L.rubble(x, z, 14, 2.4); L.sandbags(-22, -201, 6); L.sandbags(-2, -201, 6); L.sandbags(-50, -200, 6); L.sandbags(28, -200, 6); L.fire(6, 0.2, -226, 1.5, true); L.fire(-34, 0.2, -218, 1.4, true); lit(-20, -240); lit(-4, -222, -1); lit(-20, -205);

  // Outer wall and gate
  L.wall('concrete', C, -196, 118, 8, 'x', [[0, 9, 5.5]], 1.6); for (const x of [-19, -5]) { L.box('concrete', x, 0, -196, 4, 11, 4); L.light(x, 9, -199, '#ff5030', 40, 18, { flicker: 0.1 }); L.deco('glow:#ff5030:3', x, 8.6, -198.1, 1.2, 0.3, 0.1); }
  L.sign('FAHAD MEATWORKS', C, 6.8, -196.9, 12, 1.4, Math.PI, '#ffb0a0', '#1a0c0a', 1.2); L.watchtower(-28, -190, 8); L.watchtower(4, -190, 8);

  // Motor pool
  L.building('facadeC', -58, -172, 18, 34, 10, { ruin: false }); L.building('brick', -36, -160, 10, 14, 6, { ruin: false });
  L.wall('brick', 29, -186, 30, 7, 'x', [[-6, 7, 4.4]]); L.wall('brick', 29, -156, 30, 7, 'x', [[4, 7, 4.4]]); L.wall('brick', 14, -171, 30, 7, 'z', [[-5, 8, 4.4]]); L.roof('metal', 29, -171, 31, 31, 7); for (const [x, z] of [[24, -178], [34, -164]]) { L.light(x, 5.8, z, '#ffd0a0', 42, 18); L.deco('glow:#ffd0a0:3', x, 6.6, z, 1.6, 0.08, 0.4); }
  for (const [x, z, a, c] of [[24, -166, 'z', '#2a3126'], [31, -177, 'z', '#2a3126'], [37, -170, 'z', '#39424a'], [-24, -180, 'z', '#2a3126'], [-29, -180, 'z', '#2a3126'], [-2, -170, 'x', '#2a3126'], [-44, -186, 'x', '#39424a']]) L.car(x, z, a, c);
  for (const [x, z, X, m] of [[-20, -168, 1, 'rust'], [2, -178, 0, 'metal'], [-6, -158, 1, 'rust'], [-24, -154, 0, 'metal'], [6, -153, 1, 'metal']]) L.box(m, x, 0, z, X ? 6.5 : 2.5, 2.7, X ? 2.5 : 6.5);
  for (const z of [-184, -178]) { L.cyl('rust', -45, 0, z + 14, 2.1, 2.1, 4.5, { seg: 18 }); L.deco('hazard', -45, 2, z + 14, 4.3, 0.3, 0.3); } for (const [x, z] of [[-14, -184], [-10, -175], [8, -164], [-16, -151]]) { L.crate(x, z, 1.3); L.crate(x + 1.4, z, 1.1); } L.barrel(-8, -186, true); L.barrel(-30, -168, true); L.barrel(9, -184, true); lit(-18, -188); lit(-34, -172, -1); lit(8, -158, -1); L.speaker(-12, 7, -164);

  // Middle wall: three ways through
  L.wall('concrete', C, -146, 118, 7, 'x', [[-38, 6, 4], [0, 8, 4.5], [38, 6, 4]], 1.2); L.sign('PROCESSING', C, 5.6, -146.7, 7, 1, Math.PI, '#e8c070', '#15110c'); L.watchtower(-24, -140, 6); L.watchtower(0, -140, 6);

  // Processing yard: two halls either side of a lane of silos and containers
  for (const [x, d] of [[-48, 1], [24, -1]]) {
    L.wall('brick', x, -138, 34, 8, 'x', [[-d * 2, 7, 4]]); L.wall('brick', x, -98, 34, 8, 'x', [[d * 4, 7, 4]]); L.wall('brick', x + d * 17, -118, 40, 8, 'z', [[-9, 6, 4], [10, 6, 4]]); L.wall('brick', x - d * 17, -118, 40, 8, 'z'); L.roof('metal', x, -118, 35, 41, 8);
    for (const z of [-130, -118, -106]) { L.light(x, 6.4, z, '#ff9a70', 44, 19, { flicker: 0.06 }); L.deco('glow:#ff9a70:3', x, 7.4, z, 1.6, 0.08, 0.5); L.cyl('concrete', x - 7, 0, z, 0.5, 0.55, 8); L.cyl('concrete', x + 7, 0, z, 0.5, 0.55, 8); }
    for (const o of [-3, 3]) { L.box('metal', x + o, 0.7, -118, 1.6, 0.25, 24, { collide: false }); L.world.addBox(x + o, 0, -124, 1.6, 0.95, 11); L.world.addBox(x + o, 0, -111, 1.6, 0.95, 11); for (let z = -129; z < -106; z += 3) L.deco('rust', x + o, 0, z, 1.2, 0.7, 0.2); }
    for (let z = -132; z < -103; z += 2.4) { L.deco('metal', x, 6.6, z, 0.05, 1.5, 0.05); if (L.rng() > 0.4) L.deco('rust', x, 5.7, z, 0.5, 1, 0.35); } for (const [a, b] of [[-13, -134], [12, -103], [-12, -110], [13, -127]]) L.crate(x + a, b, 1.4);
  }
  L.sign('INTAKE', -29.9, 5.6, -118, 6, 1.1, Math.PI / 2, '#ff9a80', '#1a0c0a'); L.sign('RENDERING', 5.9, 5.6, -118, 6, 1.1, -Math.PI / 2, '#ff9a80', '#1a0c0a');
  for (const [x, z] of [[-20, -128], [-3, -122], [-20, -106], [-4, -103]]) { L.cyl('metal', x, 0, z, 2.3, 2.3, 11, { seg: 20 }); L.cyl('rust', x, 11, z, 0.3, 2.3, 1.6, { seg: 20, collide: false }); }
  for (const [x, z, X, m] of [[-12, -116, 1, 'rust'], [-24, -117, 0, 'metal'], [0, -112, 0, 'rust'], [-12, -100, 1, 'metal'], [-12, -132, 1, 'metal']]) L.box(m, x, 0, z, X ? 6.5 : 2.5, 2.7, X ? 2.5 : 6.5); L.deco('metal', C, 7.4, -122, 36, 0.5, 1.4); L.deco('metal', C, 7.4, -108, 36, 0.5, 1.4); L.barrel(-16, -124, true); L.barrel(-7, -108, true); lit(-26, -132); lit(2, -96, -1); lit(-26, -96); L.speaker(-12, 7, -125);

  // Inner wall and court
  L.wall('concrete', C, -90, 118, 8, 'x', [[-42, 5, 4], [0, 9, 5], [42, 5, 4]], 1.4); for (const x of [-18.5, -5.5]) L.box('concrete', x, 0, -90, 3, 10, 3); L.sign('HOLD THE LINE', C, 6.2, -90.8, 8, 1, Math.PI, '#ffb0a0', '#1a0c0a', 1.1);
  L.watchtower(26, -58, 6); L.watchtower(-52, -58, 6); L.building('facadeA', -61, -78, 14, 18, 9, { ruin: false }); L.building('facadeB', 37, -80, 14, 16, 9, { ruin: false });
  for (const [x, z, X, m] of [[-34, -70, 1, 'rust'], [12, -66, 0, 'metal'], [-40, -84, 0, 'metal'], [16, -82, 1, 'rust'], [-28, -52, 1, 'metal'], [6, -52, 1, 'rust']]) L.box(m, x, 0, z, X ? 6.5 : 2.5, 2.7, X ? 2.5 : 6.5); L.sandbags(-24, -80, 5); L.sandbags(0, -80, 5); L.sandbags(-26, -62, 5, 'z'); L.sandbags(2, -62, 5, 'z'); L.crate(-9, -59, 0.9); L.crate(-38, -60, 1.3); L.crate(20, -72, 1.3); L.box('concrete', 1.2, 0, -85, 0.3, 3, 2.4); poster(s, 'p11', 1.02, -85, -Math.PI / 2); L.barrel(-30, -76, true); L.barrel(8, -74, true); lit(-20, -50); lit(-4, -50, -1); lit(-46, -72); lit(24, -72, -1); L.speaker(-6, 7, -48);
  // The main hall, with the door
  L.box('brick', C, 0, -39, 118, 17, 9); L.deco('concrete', C, 17, -39, 120, 1, 10); for (const x of [-52, -32, 8, 28]) { L.cyl('brick', x, 17, -39, 1.6, 2.2, 14, { seg: 16, collide: false }); L.deco('glow:#ff8040:1.6', x, 8, -43.55, 5, 2.2, 0.1); } L.box('metal', C, 0, -43.7, 4.4, 4, 0.4); L.deco('hazard', C, 4, -43.7, 5, 0.4, 0.5); L.light(C, 6, -47, '#ff6040', 60, 20, { flicker: 0.05 }); L.sign('KEEP THE LINE MOVING', C, 11, -43.62, 26, 2.4, Math.PI, '#ffb0a0', null, 1.4);
}
