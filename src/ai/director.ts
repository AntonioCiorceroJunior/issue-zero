import type {
  DirectorComposition,
  DirectorPlan,
  GameState,
  SurvivorState,
  ZombieKind,
} from '../engine/types';

const ZOMBIE_KINDS: ZombieKind[] = [
  'walker',
  'runner',
  'brute',
  'anchored_mutant',
  'spitter',
];

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getMaxAliveSpread(survivors: SurvivorState[]): number {
  const alive = survivors.filter((s) => s.alive);
  if (alive.length < 2) {
    return 0;
  }
  let maxDist = 0;
  for (let i = 0; i < alive.length; i += 1) {
    for (let j = i + 1; j < alive.length; j += 1) {
      const dx = alive[i].pos.x - alive[j].pos.x;
      const dy = alive[i].pos.y - alive[j].pos.y;
      const dist = Math.hypot(dx, dy);
      if (dist > maxDist) {
        maxDist = dist;
      }
    }
  }
  return maxDist;
}

function normalizeComposition(weights: DirectorComposition): DirectorComposition {
  const clamped: DirectorComposition = {
    walker: Math.max(0, weights.walker),
    runner: Math.max(0, weights.runner),
    brute: Math.max(0, weights.brute),
    anchored_mutant: Math.max(0, weights.anchored_mutant),
    spitter: Math.max(0, weights.spitter),
  };

  let total = 0;
  for (const kind of ZOMBIE_KINDS) {
    total += clamped[kind];
  }

  if (total <= 0) {
    return {
      walker: 0.5,
      runner: 0.2,
      brute: 0.12,
      anchored_mutant: 0.06,
      spitter: 0.12,
    };
  }

  const normalized: DirectorComposition = {
    walker: 0,
    runner: 0,
    brute: 0,
    anchored_mutant: 0,
    spitter: 0,
  };

  let roundedSum = 0;
  let largestKind: ZombieKind = 'walker';
  let largestWeight = -1;

  for (const kind of ZOMBIE_KINDS) {
    const val = Math.round((clamped[kind] / total) * 10000) / 10000;
    normalized[kind] = val;
    roundedSum += val;
    if (clamped[kind] > largestWeight) {
      largestWeight = clamped[kind];
      largestKind = kind;
    }
  }

  const residual = Math.round((1 - roundedSum) * 10000) / 10000;
  normalized[largestKind] = Math.round((normalized[largestKind] + residual) * 10000) / 10000;
  return normalized;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function evaluateDirectorPlan(state: GameState): DirectorPlan {
  const edition = Math.max(1, Math.floor(state.editionNumber));
  const risk = Math.max(1, state.riskMultiplier);
  const hash = hashSeed(`${state.seed}:${edition}:${risk}`);

  const survivors = state.survivors;
  const aliveSurvivors = survivors.filter((s) => s.alive);
  const hasBlackHoleUnlocked = aliveSurvivors.some((s) => s.abilities.black_hole.unlocked);
  const hasMagneticBootsUnlocked = aliveSurvivors.some(
    (s) => s.abilities.magnetic_boots.unlocked,
  );
  const hasBlackHole = state.metrics.blackHoleCasts > 0 || hasBlackHoleUnlocked;
  const hasObservedCombo =
    state.metrics.blackHoleCasts > 0 && state.metrics.bootAnchorsSaved > 0;
  const blackHoleBootCombo =
    (hasBlackHoleUnlocked && hasMagneticBootsUnlocked) || hasObservedCombo;

  const hasTurretBuild =
    state.turrets.length > 0 ||
    survivors.some((s) => s.abilities.deploy_turret.unlocked);

  const hasDruidHeal = survivors.some((s) => s.abilities.druid_heal_thorns.unlocked);
  const totalHealing = Object.values(state.metrics.healingDoneBySurvivor).reduce(
    (sum, v) => sum + v,
    0,
  );
  const totalHealCcScore = survivors.reduce((sum, s) => sum + s.roleScore.healCc, 0);
  const totalFrontlineScore = survivors.reduce(
    (sum, s) => sum + s.roleScore.frontline,
    0,
  );
  const highHealOrFrontline =
    totalHealing >= 60 ||
    totalHealCcScore >= 40 ||
    totalFrontlineScore >= 60 ||
    (hasDruidHeal && totalFrontlineScore >= 25);

  const hasRangedMastery = survivors.some(
    (s) => (s.weaponMastery['m4a4'] ?? 0) >= 2 || s.equipped.weapon?.id === 'm4a4',
  );
  const hasMeleeMastery = survivors.some(
    (s) =>
      (s.weaponMastery['espada_longa'] ?? 0) >= 2 ||
      s.equipped.weapon?.id === 'espada_longa',
  );

  const maxSpread = getMaxAliveSpread(survivors);
  const isTeamSplit = maxSpread > 320;

  const weights: DirectorComposition = {
    walker: 0.48,
    runner: 0.2,
    brute: 0.12,
    anchored_mutant: 0.08,
    spitter: 0.12,
  };

  const signals: string[] = [];
  let dominantThreat = 'Horda Equilibrada';
  let alertText =
    edition === 1
      ? 'PÁGINA 1 ABERTA! A horda local acordou — fiquem atentos à base!'
      : 'ALERTA DA NOITE! O Diretor preparou uma nova leva equilibrada!';

  if (blackHoleBootCombo) {
    weights.anchored_mutant += 0.3;
    weights.brute += 0.12;
    weights.walker -= 0.28;
    weights.runner -= 0.1;
    dominantThreat = 'Mutante Ancorado';
    alertText =
      'ALERTA MÁXIMO! Combo Buraco Negro + Bota Magnética detectado — Mutantes Ancorados chegando!';
    signals.push('combo=black_hole+magnetic_boots');
  } else if (hasBlackHole) {
    weights.anchored_mutant += 0.1;
    weights.brute += 0.05;
    weights.walker -= 0.15;
    signals.push('build=black_hole');
  }

  if (isTeamSplit) {
    weights.runner += 0.28;
    weights.walker -= 0.2;
    weights.brute -= 0.06;
    if (!blackHoleBootCombo) {
      dominantThreat = 'Corredores Flanqueadores';
      alertText =
        'SEPARAÇÃO DETECTADA! O esquadrão se espalhou — Corredores saindo para emboscar!';
    }
    signals.push(`spread=${Math.round(maxSpread)}px`);
  }

  if (highHealOrFrontline) {
    weights.spitter += 0.28;
    weights.walker -= 0.2;
    weights.runner -= 0.06;
    if (!blackHoleBootCombo && !isTeamSplit) {
      dominantThreat = 'Cuspidores Ácidos';
      alertText =
        'LINHA DE FRENTE BLINDADA! O Diretor mandou Cuspidores Ácidos para furar a cura!';
    }
    signals.push(`heal=${Math.round(totalHealing)},frontline=${Math.round(totalFrontlineScore)}`);
  }

  if (hasTurretBuild) {
    weights.brute += 0.05;
    weights.walker -= 0.05;
    signals.push('build=turret');
  }
  if (hasRangedMastery) {
    weights.runner += 0.04;
    weights.walker -= 0.04;
    signals.push('mastery=m4a4');
  }
  if (hasMeleeMastery) {
    weights.spitter += 0.04;
    weights.walker -= 0.04;
    signals.push('mastery=espada_longa');
  }

  const composition = normalizeComposition(weights);

  const deterministicJitter = hash % 3; // 0, 1, or 2
  const baseWave = 10 + deterministicJitter;
  const editionBonus = (edition - 1) * 4;
  const riskBonus = Math.round((risk - 1) * 3);
  const waveSize = Math.max(10, Math.min(80, baseWave + editionBonus + riskBonus));

  const rawInterval = 1.35 - (edition - 1) * 0.1 - (risk - 1) * 0.12;
  const spawnInterval = roundTo(Math.max(0.45, rawInterval), 2);

  const reasoningParts = [
    `edition=${edition}`,
    `risk=${risk}x`,
    `wave=${waveSize}`,
    `interval=${spawnInterval}s`,
    signals.length > 0 ? signals.join('; ') : 'baseline=balanced',
  ];

  return {
    waveSize,
    spawnInterval,
    composition,
    alertText,
    reasoning: reasoningParts.join(' | '),
    dominantThreat,
  };
}
