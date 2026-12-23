import type {
  ComicCoverData,
  ComicPanel,
  IssueSummary,
  RoleKey,
} from '../engine/types';
import {
  invokeLlmWithFallback,
  sanitizePromptInput,
  type LlmProvider,
} from './llmAdapter';

const MVP_TITLES: Record<RoleKey, { title: string; badge: string }> = {
  frontline: {
    title: 'MURALHA DA QUINTA AVENIDA',
    badge: 'ESCUDO DE FERRO',
  },
  meleeDps: {
    title: 'LÂMINA DO CAOS',
    badge: 'CEIFADOR DE QUARTEIRÃO',
  },
  rangedDps: {
    title: 'GATILHO DE PRECISÃO',
    badge: 'MIRA DE HQ',
  },
  healCc: {
    title: 'MESTRE DAS RAÍZES',
    badge: 'GUARDIÃO DO ESQUADRÃO',
  },
};

export function generateOfflineComicCover(summary: IssueSummary): ComicCoverData {
  const mvpMeta = MVP_TITLES[summary.mvpRole];
  const mvpName = sanitizePromptInput(summary.mvpName, 40) || 'Sobrevivente';
  const threatNote =
    sanitizePromptInput(summary.directorThreatNote, 100) || 'horda em evolução';
  const outcomeTag = summary.extracted ? 'FUGA ÉPICA' : 'VIRADA NA PRÓXIMA PÁGINA';

  const headline = `EDIÇÃO #${summary.editionNumber} (${summary.riskMultiplier}x): ${outcomeTag}!`;
  const subtitle = `${summary.totalKills} zumbis viraram nanquim, ${summary.oresMined} minérios arrancados e ${summary.lootCollected} loots saqueados na noite.`;

  const openingPanel: ComicPanel = {
    speaker: 'NARRADOR',
    text: summary.extracted
      ? `Com o risco em ${summary.riskMultiplier}x, o esquadrão fechou a edição #${summary.editionNumber} vivo e com o cofre mais pesado!`
      : `Sob pressão de ${summary.riskMultiplier}x, ninguém recuou enquanto o apocalipse rabiscava cada esquina da edição #${summary.editionNumber}!`,
    tone: 'action',
  };

  const middlePanel: ComicPanel =
    summary.friendlyPullIncidents > 0
      ? {
          speaker: 'RÁDIO DO ESQUADRÃO',
          text: `Nota de segurança: o Buraco Negro puxou aliados ${summary.friendlyPullIncidents}x hoje! Alguém avisa o Físico para mirar nos zumbis e não no bot!`,
          tone: 'comedy',
        }
      : {
          speaker: mvpName.toUpperCase(),
          text: `Zero fogo amigo desta vez! Com ${summary.totalKills} abates e trabalho limpo, viramos lenda no bairro.`,
          tone: 'comedy',
        };

  const closingPanel: ComicPanel = {
    speaker: 'DIRETOR DE APOCALIPSE',
    text: `Aproveitem o respiro: anotei tudo sobre ${mvpName} (${mvpMeta.badge}). Próxima noite promete!`,
    tone: 'drama',
  };

  const cliffhanger = `CONTINUA NA EDIÇÃO #${summary.editionNumber + 1}... O Diretor prepara a resposta: ${threatNote}!`;

  return {
    editionNumber: summary.editionNumber,
    headline,
    subtitle,
    mvpHeroTitle: `${mvpName.toUpperCase()} — ${mvpMeta.title}`,
    mvpBadge: mvpMeta.badge,
    panels: [openingPanel, middlePanel, closingPanel],
    cliffhanger,
    source: 'offline-deterministic',
  };
}

function buildSanitizedPromptDto(summary: IssueSummary): string {
  const dto = {
    editionNumber: Math.max(1, Math.floor(summary.editionNumber)),
    riskMultiplier: Math.max(1, summary.riskMultiplier),
    extracted: Boolean(summary.extracted),
    mvpName: sanitizePromptInput(summary.mvpName, 40),
    mvpRole: summary.mvpRole,
    mvpScore: Math.round(summary.mvpScore),
    totalKills: Math.max(0, Math.floor(summary.totalKills)),
    oresMined: Math.max(0, Math.floor(summary.oresMined)),
    lootCollected: Math.max(0, Math.floor(summary.lootCollected)),
    friendlyPullIncidents: Math.max(0, Math.floor(summary.friendlyPullIncidents)),
    directorThreatNote: sanitizePromptInput(summary.directorThreatNote, 120),
    squadSize: summary.survivorsSummary.length,
  };

  return [
    'Você é o Editor-Chefe de HQ de Issue Zero.',
    'Gere SOMENTE um JSON válido em PT-BR com as chaves: headline, subtitle, mvpHeroTitle, mvpBadge, panels (3 itens com speaker, text, tone em action|comedy|drama), cliffhanger.',
    'Se friendlyPullIncidents > 0, faça uma piada leve em um painel sobre o Buraco Negro puxando aliados.',
    `DADOS_DA_EDICAO=${JSON.stringify(dto)}`,
  ].join('\n');
}

export async function generateComicCover(
  summary: IssueSummary,
  provider?: LlmProvider,
): Promise<ComicCoverData> {
  const prompt = buildSanitizedPromptDto(summary);
  return invokeLlmWithFallback(
    provider,
    prompt,
    summary.editionNumber,
    () => generateOfflineComicCover(summary),
    1800,
  );
}
