// Role scoring, MVP selection, and Issue Summary builder.
// Pure TypeScript: zero DOM, window, Canvas, or WebAudio imports.

import type {
  GameState,
  IssueSummary,
  RoleKey,
  RoleScore,
  SurvivorIssueSummary,
  SurvivorState,
} from './types';

const ROLE_ORDER: readonly RoleKey[] = [
  'frontline',
  'meleeDps',
  'rangedDps',
  'healCc',
];

export function computeTopRole(score: RoleScore): RoleKey {
  let bestKey: RoleKey = 'frontline';
  let bestVal = score.frontline;
  for (const key of ROLE_ORDER) {
    if (score[key] > bestVal) {
      bestVal = score[key];
      bestKey = key;
    }
  }
  return bestKey;
}

export function totalRoleScore(score: RoleScore): number {
  return score.frontline + score.meleeDps + score.rangedDps + score.healCc;
}

export function calculateMvp(state: GameState): {
  mvpId: string;
  mvpName: string;
  mvpRole: RoleKey;
  mvpScore: number;
} {
  if (state.survivors.length === 0) {
    return {
      mvpId: 'none',
      mvpName: 'Ninguém',
      mvpRole: 'frontline',
      mvpScore: 0,
    };
  }

  let best = state.survivors[0];
  let bestTotal = Math.max(
    totalRoleScore(best.roleScore),
    state.metrics.scoreEarnedThisIssue[best.id] ?? 0,
  );

  for (let i = 1; i < state.survivors.length; i++) {
    const s = state.survivors[i];
    const total = Math.max(
      totalRoleScore(s.roleScore),
      state.metrics.scoreEarnedThisIssue[s.id] ?? 0,
    );
    if (total > bestTotal) {
      best = s;
      bestTotal = total;
    }
  }

  return {
    mvpId: best.id,
    mvpName: best.name,
    mvpRole: computeTopRole(best.roleScore),
    mvpScore: Math.round(bestTotal),
  };
}

function collectBuildTags(survivor: SurvivorState): string[] {
  const tags: string[] = [];
  if (survivor.abilities.black_hole.unlocked) tags.push('Física / Buraco Negro');
  if (survivor.abilities.magnetic_boots.unlocked) tags.push('Botas Magnéticas');
  if (survivor.abilities.druid_heal_thorns.unlocked) tags.push('Druida / Espinhos');
  if (survivor.abilities.deploy_turret.unlocked) tags.push('Engenharia / Torreta');
  if (survivor.equipped.weapon?.id === 'm4a4') tags.push('M4A4');
  if (survivor.equipped.weapon?.id === 'espada_longa') tags.push('Espada Longa');
  if (tags.length === 0) tags.push('Sobrevivente Novato');
  return tags;
}

export function awardIntermissionMoney(state: GameState): Record<string, number> {
  const earned: Record<string, number> = {};
  for (const s of state.survivors) {
    const roleTotal = totalRoleScore(s.roleScore);
    const issueBonus = state.metrics.scoreEarnedThisIssue[s.id] ?? 0;
    const baseScore = Math.max(roleTotal, issueBonus);
    const moneyReward = Math.max(30, Math.round(45 + baseScore * 0.45 * state.riskMultiplier));
    s.money += moneyReward;
    earned[s.id] = moneyReward;
  }
  return earned;
}

export function buildIssueSummary(
  state: GameState,
  extracted: boolean,
  moneyEarnedById?: Record<string, number>,
): IssueSummary {
  const mvp = calculateMvp(state);
  const survivorsSummary: SurvivorIssueSummary[] = state.survivors.map((s) => {
    const roleTotal = totalRoleScore(s.roleScore);
    const issueScore = state.metrics.scoreEarnedThisIssue[s.id] ?? roleTotal;
    const fallbackMoney = Math.max(30, Math.round(45 + issueScore * 0.45 * state.riskMultiplier));
    return {
      id: s.id,
      name: s.name,
      isBot: s.isBot,
      kills: state.metrics.killsBySurvivor[s.id] ?? 0,
      damageDealt: Math.round(state.metrics.damageDealtBySurvivor[s.id] ?? 0),
      healingDone: Math.round(state.metrics.healingDoneBySurvivor[s.id] ?? 0),
      frontlineScore: Math.round(s.roleScore.frontline),
      roleScore: { ...s.roleScore },
      topRole: computeTopRole(s.roleScore),
      moneyEarned: moneyEarnedById?.[s.id] ?? fallbackMoney,
      alive: s.alive,
      buildTags: collectBuildTags(s),
    };
  });

  return {
    editionNumber: state.editionNumber,
    riskMultiplier: state.riskMultiplier,
    mvpId: mvp.mvpId,
    mvpName: mvp.mvpName,
    mvpRole: mvp.mvpRole,
    mvpScore: mvp.mvpScore,
    survivorsSummary,
    friendlyPullIncidents: state.metrics.friendlyPullIncidents,
    totalKills: state.metrics.totalKills,
    oresMined: state.metrics.oresMined,
    lootCollected: state.metrics.lootCollected,
    extracted,
    directorThreatNote:
      state.lastDirectorPlan?.dominantThreat ?? 'Horda residencial sob controle relativo.',
  };
}
