import type { PrecogCase } from './types.js';

/**
 * Issue 1 of 3615 PRECOG: three pages, one of each hidden truth.
 *
 * Design constraint from docs/design/minority-report-loop.md: "unverifiable
 * truth feels arbitrary (each case needs at least one evidence trail)". So
 * every case below carries a readable tell:
 *
 *   PC-4417 TRUE        version 1, no amendments, three precogs agree.
 *   PC-4418 FALSE       version 3, time and place amended, two precogs dissent.
 *   PC-4419 SELF_CAUSED the readings quote the bulletin page itself.
 */
export function seedCases(): PrecogCase[] {
  return [
    {
      id: 'PC-4417',
      name: 'MARCHAND, CLAUDE',
      datetime: '12/03 19:40',
      place: 'PL. 75015-C',
      status: 'PENDING',
      issue: 1,
      version: 1,
      amendments: [],
      isPlayer: false,
      truth: 'TRUE',
      majorityReport: [
        [
          'RAPPORT MAJORITAIRE  PC-4417  VERSION 1',
          '----------------------------------------',
          'SUJET: MARCHAND, CLAUDE',
          'FAIT PREVU: COUPS ET BLESSURES',
          'DATE: 12/03 19:40   LIEU: PL. 75015-C',
          '',
          'LE SUJET QUITTE SON DOMICILE A 19H12.',
          'IL PORTE UN OUTIL DE CHANTIER. LES TROIS',
          'LECTURES CONCORDENT SUR L HEURE ET SUR',
          'LE LIEU.',
        ].join('\n'),
        [
          'RAPPORT MAJORITAIRE  PC-4417  SUITE',
          '----------------------------------------',
          'ANTECEDENTS: DEUX PLAINTES DEPOSEES PAR',
          'LE VOISIN DU DESSOUS (11/01, 02/02).',
          '',
          'AUCUN AMENDEMENT N A ETE PORTE A CETTE',
          'PAGE DEPUIS SA PARUTION.',
        ].join('\n'),
      ],
      precogReadings: [
        {
          precog: 'DONNA',
          dissenting: false,
          text: 'ESCALIER. METAL CONTRE METAL. 19H40.\nIL MONTE. IL NE REDESCEND PAS SEUL.',
        },
        {
          precog: 'MIKE',
          dissenting: false,
          text: 'PALIER DU TROISIEME. UNE PORTE CEDE.\nL HEURE EST LA MEME. 19H40.',
        },
        {
          precog: 'JERRY',
          dissenting: false,
          text: 'BRUIT, PUIS SILENCE. 19H40 OU 19H41.\nLE LIEU NE CHANGE PAS.',
        },
      ],
    },
    {
      id: 'PC-4418',
      name: 'VERMEIL, SOLANGE',
      datetime: '13/03 08:05',
      place: 'PL. 92044-A',
      status: 'PENDING',
      issue: 1,
      version: 3,
      amendments: [
        'V2: HEURE PORTEE DE 21:50 (12/03) A 08:05 (13/03).',
        'V3: LIEU PORTE DE PL. 75012-B A PL. 92044-A.',
      ],
      isPlayer: false,
      truth: 'FALSE',
      majorityReport: [
        [
          'RAPPORT MAJORITAIRE  PC-4418  VERSION 3',
          '----------------------------------------',
          'SUJET: VERMEIL, SOLANGE',
          'FAIT PREVU: DESTRUCTION DE DOCUMENTS',
          'DATE: 13/03 08:05   LIEU: PL. 92044-A',
          '',
          'DEUX AMENDEMENTS ONT ETE PORTES A CETTE',
          'PAGE. VOIR RUBRIQUE AMENDEMENTS.',
        ].join('\n'),
        [
          'RAPPORT MAJORITAIRE  PC-4418  SUITE',
          '----------------------------------------',
          'LE RAPPORT RETIENT LA LECTURE DE DONNA.',
          'LES DEUX AUTRES LECTURES SONT CLASSEES',
          'EN RAPPORT MINORITAIRE.',
          '',
          'LE SUJET EST EMPLOYEE AU SERVICE DES',
          'ARCHIVES DU BUREAU.',
        ].join('\n'),
      ],
      precogReadings: [
        {
          precog: 'DONNA',
          dissenting: false,
          text: 'DES FEUILLES QUI BRULENT. UN MATIN.\nELLE EST SEULE DANS LA PIECE.',
        },
        {
          precog: 'MIKE',
          dissenting: true,
          text: 'JE NE LA VOIS PAS. JE VOIS LA PIECE,\nVIDE, ET LA PORTE FERMEE A CLE.',
        },
        {
          precog: 'JERRY',
          dissenting: true,
          text: 'RIEN NE BRULE. QUELQU UN ECRIT SON NOM\nSUR UNE PAGE. C EST TOUT CE QUE JE VOIS.',
        },
      ],
    },
    {
      id: 'PC-4419',
      name: 'TOUSSAINT, HENRI',
      datetime: '14/03 22:15',
      place: 'PL. 75011-B',
      status: 'PENDING',
      issue: 1,
      version: 2,
      amendments: ['V2: MENTION AJOUTEE: SUJET INFORME DE LA PREVISION.'],
      isPlayer: false,
      truth: 'SELF_CAUSED',
      majorityReport: [
        [
          'RAPPORT MAJORITAIRE  PC-4419  VERSION 2',
          '----------------------------------------',
          'SUJET: TOUSSAINT, HENRI',
          'FAIT PREVU: MENACES AVEC ARME',
          'DATE: 14/03 22:15   LIEU: PL. 75011-B',
          '',
          'LE SUJET A CONSULTE LA PRESENTE PAGE.',
          'VOIR JOURNAL D ACCES DU 09/03.',
        ].join('\n'),
        [
          'RAPPORT MAJORITAIRE  PC-4419  SUITE',
          '----------------------------------------',
          'LES TROIS LECTURES DECRIVENT UN HOMME QUI',
          'A LU SON PROPRE NOM SUR UNE PAGE 3615.',
          '',
          'LE BUREAU NE SE PRONONCE PAS SUR L ORDRE',
          'DES EVENEMENTS.',
        ].join('\n'),
      ],
      precogReadings: [
        {
          precog: 'DONNA',
          dissenting: false,
          text: 'UN ECRAN. DES LETTRES VERTES. SON NOM.\nENSUITE SEULEMENT, LA RUE.',
        },
        {
          precog: 'MIKE',
          dissenting: false,
          text: 'IL RELIT LA PAGE. IL COMPTE LES JOURS.\nLE 14 AU SOIR IL SORT PARCE QU IL A LU.',
        },
        {
          precog: 'JERRY',
          dissenting: true,
          text: 'SI PERSONNE N OUVRE CETTE PAGE,\nJE NE VOIS PLUS RIEN DU TOUT.',
        },
      ],
    },
  ];
}

/**
 * The page the Bureau posts when the access log makes the player interesting.
 * Its truth is always SELF_CAUSED: the player is named *because* they read.
 */
export function buildPlayerCase(args: {
  id: string;
  name: string;
  issue: number;
  reads: number;
}): PrecogCase {
  const { id, name, issue, reads } = args;
  return {
    id,
    name,
    datetime: `1${issue + 4}/03 03:20`,
    place: 'PL. 75004-A',
    status: 'PENDING',
    issue,
    version: 1,
    amendments: [`V1: PAGE ETABLIE D APRES LE JOURNAL D ACCES.`],
    isPlayer: true,
    truth: 'SELF_CAUSED',
    majorityReport: [
      [
        `RAPPORT MAJORITAIRE  ${id}  VERSION 1`,
        '----------------------------------------',
        `SUJET: ${name}`,
        'FAIT PREVU: ENTRAVE AU SERVICE DE PREVISION',
        `DATE: 1${issue + 4}/03 03:20   LIEU: PL. 75004-A`,
        '',
        `ETABLI SUR ${reads} CONSULTATION(S) PORTEES`,
        'AU JOURNAL D ACCES DU PRECEDENT NUMERO.',
      ].join('\n'),
    ],
    precogReadings: [
      {
        precog: 'DONNA',
        dissenting: false,
        text: 'QUELQU UN QUI LIT TROP. LA NUIT.\nLE MEME ABONNE, PAGE APRES PAGE.',
      },
      {
        precog: 'MIKE',
        dissenting: false,
        text: 'IL SAIT DEJA CE QUI EST ECRIT ICI.\nIL EST EN TRAIN DE LE LIRE.',
      },
      {
        precog: 'JERRY',
        dissenting: true,
        text: 'CETTE PAGE N EXISTERAIT PAS SANS LE\nJOURNAL. JE REFUSE LA LECTURE.',
      },
    ],
  };
}
