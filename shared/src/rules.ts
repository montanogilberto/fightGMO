/** Every number that is not part of one move. Time is counted in frames: 60 per second. Distances in metres. */
export const FPS = 60;

export const RULES = {
  hp: 180,
  roundsToWin: 2,
  roundSeconds: 60,
  /** Frames before a round starts, after a K.O., and after the last one. */
  intro: 130,
  koFrames: 170,
  /** Radius of the ring. */
  ring: 7.2,
  startDistance: 2.4,
  /** Brawl: space between teammates when a round starts. */
  lineGap: 1.7,
  /** Brawl: they turn to someone closer by this margin when their rival is further than `switchFrom`... */
  switchFrom: 2,
  switchMargin: 0.7,
  /** ...unless they chose that rival less than this many frames ago. */
  lockFrames: 240,
  /** Fighters can't get closer than this. */
  body: 0.72,
  /** Radius of a fighter for sideways hits: adds to the width of the move. */
  bodyRadius: 0.24,

  walkForward: 0.036,
  walkBack: 0.028,
  crouchWalk: 0.016,
  dashFrames: 16,
  dashSpeed: 0.105,
  backdashFrames: 24,
  backdashSpeed: 0.1,
  /** From this frame, crouching cancels a backdash (Korean backdash). */
  backdashCancel: 9,
  /** Longest gap between the two taps of a dash. */
  tapWindow: 14,
  stepFrames: 20,
  stepSpeed: 0.075,
  /** From this frame of a sidestep the fighter can block or attack. */
  stepCancel: 8,
  /** Up or down held this long is a jump or a crouch; released before, a sidestep. */
  holdFrames: 8,
  jumpSpeed: 0.13,

  /** A button pressed this many frames early still comes out. */
  buffer: 8,
  /** Two buttons pressed within these frames count as together. */
  chord: 3,

  gravity: 0.0066,
  /** Each hit of a combo makes the body heavier. */
  gravityPerHit: 0.028,
  launch: 0.162,
  juggle: 0.12,
  tornado: 0.17,
  /** Damage of the nth hit of a combo. */
  scaling: [1, 0.7, 0.6, 0.5, 0.45, 0.4, 0.35, 0.3],
  wallSplatFrames: 48,
  counterDamage: 1.2,

  lowParryWindow: 8,
  throwBreakWindow: 20,
  throwFrames: 62,

  /** Under a quarter of the health. */
  rageHp: 45,
  rageDamage: 1.1,
  heatFrames: 600,
  /** Part of the damage that goes through a block during Heat. It never knocks out. */
  heatChip: 0.25,

  /** Ki: the energy of the powers. Charging fills one per frame; hitting and being hit give a part of the damage. */
  ki: 100,
  kiStart: 30,
  kiCharge: 1,
  kiDealt: 0.35,
  kiTaken: 0.25,
  /** Charging lasts at least this long, without guard. */
  chargeMin: 12,
  /** Training never leaves less than this. */
  kiTraining: 50,
  /** Super: spends a full bar. Frames of the transformation (nothing touches it), the one on which it bursts, and how long it lasts. */
  superStart: 44,
  superBurst: 24,
  superFrames: 480,
  superDamage: 1.15,
  superKi: 0.125,
  /** Ki spheres: metres per frame, radius, and frames that they stun. */
  shotSpeed: 0.17,
  shotRadius: 0.3,
  shotBlock: 16,
  shotHit: 24,
  /** The wave leaves the hands and grows this much per frame. */
  beamFrom: 1.4,
  beamGrow: 1.1,
  beamChip: 0.2,

  /** On the ground: earliest reaction, and when they get up by themselves. */
  downMin: 12,
  downMax: 150,
} as const;
