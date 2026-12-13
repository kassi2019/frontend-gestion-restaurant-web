/**
 * =============================================================================
 * TICKETS DU RESTAURANT (reçu de caisse, tickets cuisine / bar / serveur)
 * =============================================================================
 * Même mise en forme que le « REÇU » de l'application de la pharmacie
 * (sans accents, montants bruts, « ♥ Merci de votre visite ♥ »).
 * Chaque ticket est décrit UNE fois sous forme de lignes de texte (largeur fixe :
 * 42 caractères en 80 mm, 32 en 58 mm), puis :
 *   - envoyé en ESC/POS à l'imprimante thermique par l'agent d'impression ;
 *   - ou, sans agent (tablette, poste non équipé), imprimé par le navigateur
 *     (page au format ticket 80 / 58 mm).
 *
 * En-tête : informations du restaurant (Paramètres > Restaurant).
 * Réglages : Paramètres > Caisse et périphériques (impression automatique,
 * nombre d'exemplaires, message de bas de ticket) — communs à tous les postes.
 * L'imprimante, elle, est propre à chaque poste (réglée dans l'agent).
 * =============================================================================
 */
import { printerApi, restaurantApi } from './api';
import { concatener, versEscPos, type LigneTicket } from './escpos';
import { etatAgent, imprimerOctets, type ConfigurationPoste } from './agentImpression';

// ---------------------------------------------------------------------------
// Réglages (relus au plus toutes les minutes)
// ---------------------------------------------------------------------------
export interface ReglagesTicket {
  nom: string;
  adresse: string;
  telephone: string;
  devise: string;
  /** Reçu imprimé automatiquement après chaque paiement. */
  auto: boolean;
  /** Tickets cuisine / bar / serveur imprimés automatiquement à la validation d'une commande. */
  commandeAuto: boolean;
  exemplaires: number;
  message: string;
}

let cache: ReglagesTicket | null = null;
let lu = 0;

function restaurantId(): number | null {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null')?.restaurantId ?? null;
  } catch {
    return null;
  }
}

/** Réglages du ticket à partir de la fiche du restaurant (renvoyée par le serveur). */
export function reglagesDepuisRestaurant(r: any): ReglagesTicket {
  return {
    nom: r?.nom || 'RESTAURANT',
    adresse: r?.adresse || '',
    telephone: r?.telephone || '',
    devise: r?.devise || '',
    auto: r?.ticketImpressionAuto !== false,
    commandeAuto: r?.ticketCommandeAuto !== false,
    exemplaires: Math.max(1, Math.min(5, Number(r?.ticketExemplaires) || 1)),
    message: r?.ticketMessage ?? 'Merci de votre visite',
  };
}

export async function chargerReglagesTicket(forcer = false): Promise<ReglagesTicket> {
  if (!forcer && cache && Date.now() - lu < 60000) return cache;
  const id = restaurantId();
  const { data } = id ? await restaurantApi.getInfo(id) : { data: null };
  cache = reglagesDepuisRestaurant(data);
  lu = Date.now();
  return cache;
}

/** À appeler après un changement des réglages. */
export function oublierReglagesTicket() {
  cache = null;
}

/** Caractères par ligne : 42 ou 48 en 80 mm (selon l'imprimante), 32 en 58 mm. */
export const colonnesPapier = (largeur?: number, colonnes?: number) =>
  Number(largeur) === 58 ? 32 : Number(colonnes) === 48 ? 48 : 42;

/** Choix proposés dans « Largeur du papier » : le papier (mm) et le nombre de caractères par ligne. */
export const FORMATS_PAPIER = [
  { id: '80-42', largeur: 80 as const, colonnes: 42 as const, libelle: '80 mm (42 car.)' },
  { id: '80-48', largeur: 80 as const, colonnes: 48 as const, libelle: '80 mm (48 car.)' },
  { id: '58-32', largeur: 58 as const, colonnes: 42 as const, libelle: '58 mm (32 car.)' },
];
/** Identifiant du format choisi (ex. « 80-48 ») à partir de la largeur et des colonnes enregistrées. */
export const formatPapier = (largeur?: number, colonnes?: number) =>
  Number(largeur) === 58 ? '58-32' : Number(colonnes) === 48 ? '80-48' : '80-42';

// ---------------------------------------------------------------------------
// Mise en page en texte
// ---------------------------------------------------------------------------
/** Coupe un texte en lignes de n caractères au plus (sur les espaces si possible). */
export function decouper(texte: string, n: number): string[] {
  const lignes: string[] = [];
  let reste = String(texte ?? '').trim();
  while (reste.length > n) {
    let coupe = reste.lastIndexOf(' ', n);
    if (coupe < n / 2) coupe = n;
    lignes.push(reste.slice(0, coupe).trimEnd());
    reste = reste.slice(coupe).trimStart();
  }
  if (reste || !lignes.length) lignes.push(reste);
  return lignes;
}

/** « gauche ........ droite » sur n caractères (deux lignes si trop long). */
export function deuxColonnes(gauche: string, droite: string, n: number): string[] {
  gauche = String(gauche ?? '');
  droite = String(droite ?? '');
  if (gauche.length + droite.length + 1 <= n) return [gauche + ' '.repeat(n - gauche.length - droite.length) + droite];
  return [...decouper(gauche, n), droite.padStart(n)];
}

const texte = (t: string, options: Partial<LigneTicket> = {}): LigneTicket => ({ texte: t, ...options });

/** Texte sans accents, comme les reçus de la pharmacie (é -> e, œ -> oe). */
const sansAccents = (t: unknown) =>
  String(t ?? '')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

/** Date JJ/MM/AAAA et heure HH:MM séparées. */
function dateEtHeure(valeur: string | Date) {
  const d = new Date(valeur);
  const p = (n: number) => String(n).padStart(2, '0');
  return { date: `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`, heure: `${p(d.getHours())}:${p(d.getMinutes())}` };
}

/** Montant brut, sans séparateur de milliers (ex. 1500, 12.5). */
export const brut = (v: unknown) => `${Math.round(Number(v ?? 0) * 100) / 100}`;

const MODES_PAIEMENT: Record<string, string> = {
  ESPECES: 'Especes',
  MOBILE_MONEY: 'Mobile Money',
  CARTE_BANCAIRE: 'Carte bancaire',
};

/** « Table 5 », « A emporter » ou « Livraison ». */
function lieu(d: { typeCommande?: string; table?: string | null }) {
  if (d.typeCommande === 'LIVRAISON') return { libelle: 'Livraison', valeur: '' };
  if (d.typeCommande === 'A_EMPORTER' || d.typeCommande === 'EMPORTER') return { libelle: 'A emporter', valeur: '' };
  return { libelle: 'Table', valeur: d.table ?? '?' };
}

/** Outils de mise en page pour une largeur donnée. */
function outils(L: number) {
  return {
    trait: () => texte('-'.repeat(L)),
    centre: (t: string, options: Partial<LigneTicket> = {}) => decouper(sansAccents(t), L).map((x) => texte(x, { align: 'c', ...options })),
    deux: (g: string, dr: string, options: Partial<LigneTicket> = {}) => deuxColonnes(sansAccents(g), sansAccents(dr), L).map((x) => texte(x, options)),
  };
}

/** En-tête commun : nom, adresse, téléphone du restaurant. */
function entete(r: ReglagesTicket, L: number): LigneTicket[] {
  const { centre } = outils(L);
  const lignes = [...centre(String(r.nom).toUpperCase(), { gras: true })];
  if (r.adresse) lignes.push(...centre(r.adresse.replace(/\s*\n\s*/g, ', ')));
  if (r.telephone) lignes.push(...centre(`Tel : ${r.telephone}`));
  return lignes;
}

/** Tableau des articles : désignation (sur plusieurs lignes si besoin), Qte, P.U., Montant. */
function tableauArticles(articles: LigneArticle[], L: number): LigneTicket[] {
  const etroit = L < 40;
  const lq = etroit ? 3 : 4;
  const lp = etroit ? 6 : 7;
  const lm = etroit ? 7 : 9;
  const ln = L - lq - lp - lm - 3;
  const ligne = (nom: string, q: string, pu: string, mt: string) => nom.padEnd(ln) + ' ' + q.padStart(lq) + ' ' + pu.padStart(lp) + ' ' + mt.padStart(lm);
  const lignes = [texte(ligne('Designation', 'Qte', 'P.U.', 'Montant'))];
  for (const a of articles) {
    const morceaux = decouper(sansAccents(a.designation), ln);
    lignes.push(texte(ligne(morceaux[0], brut(a.quantite), brut(a.prixUnitaire), brut(a.montant))));
    for (const m of morceaux.slice(1)) lignes.push(texte(m));
  }
  return lignes;
}

// ---------------------------------------------------------------------------
// Données renvoyées par le serveur (GET /printer/facture/:id/ticket et /printer/commande/:id/ticket)
// ---------------------------------------------------------------------------
export interface LigneArticle {
  designation: string;
  quantite: number;
  prixUnitaire: number;
  montant: number;
  destination?: string | null;
}

export interface DonneesFacture {
  numero: string;
  date: string;
  commande?: string;
  typeCommande?: string;
  table?: string | null;
  serveur?: string | null;
  caissier?: string | null;
  modePaiement: string;
  lignes: LigneArticle[];
  fraisLivraison?: number;
  remise?: { type: string; valeur: number; motif?: string | null } | null;
  montantTotal: number;
}

export interface DonneesCommande {
  numero: string;
  date: string;
  typeCommande?: string;
  table?: string | null;
  serveur?: string | null;
  lignes: LigneArticle[];
  montantTotal: number;
}

export type Destination = 'CUISINE' | 'BAR' | 'SERVEUR';

// ---------------------------------------------------------------------------
// 1. Reçu de caisse
// ---------------------------------------------------------------------------
/**
 * Lignes du reçu d'une facture. MÊME MISE EN FORME que le reçu de la pharmacie :
 *
 *            RESTAURANT CHEZ PEDRO          (gras)
 *          123 AVENUE DU COMMERCE
 *            Tel : 07 00 00 00 00
 *   ------------------------------------------
 *                RECU DE CAISSE
 *                  FAC-0007                 (gras)
 *   Date                           27/11/2026
 *   Heure                               12:32
 *   Table                                   5
 *   Serveur                              JEAN
 *   Caissier                            MARIE
 *   ------------------------------------------
 *   Designation         Qte   P.U.   Montant
 *   POULET BRAISE         2   3500      7000
 *   COCA-COLA             2    500      1000
 *   ------------------------------------------
 *   TOTAL                           8000 FCFA (gras)
 *   Paiement                          Especes
 *   ------------------------------------------
 *          ♥ Merci de votre visite ♥
 */
export function lignesTicketFacture(f: DonneesFacture, r: ReglagesTicket, colonnes = 42): LigneTicket[] {
  const L = colonnes;
  const { trait, centre, deux } = outils(L);
  const { date, heure } = dateEtHeure(f.date);
  const devise = r.devise ? ` ${r.devise}` : '';

  const lignes = entete(r, L);
  lignes.push(trait());
  lignes.push(...centre('RECU DE CAISSE'));
  lignes.push(...centre(f.numero, { gras: true }));
  lignes.push(...deux('Date', date), ...deux('Heure', heure));
  const l = lieu(f);
  lignes.push(...deux(l.libelle, l.valeur));
  if (f.commande) lignes.push(...deux('Commande', f.commande));
  if (f.serveur) lignes.push(...deux('Serveur', f.serveur.toUpperCase()));
  if (f.caissier) lignes.push(...deux('Caissier', f.caissier.toUpperCase()));
  lignes.push(trait());
  lignes.push(...tableauArticles(f.lignes, L));
  lignes.push(trait());

  // Sous-total, frais de livraison et remise (seulement s'il y en a)
  const sousTotal = f.lignes.reduce((s, a) => s + Number(a.montant || 0), 0);
  const frais = Number(f.fraisLivraison || 0);
  const montantRemise = Math.round((sousTotal + frais - Number(f.montantTotal)) * 100) / 100;
  if (frais > 0 || (f.remise && montantRemise > 0)) {
    lignes.push(...deux('Sous-total', brut(sousTotal)));
    if (frais > 0) lignes.push(...deux('Frais de livraison', brut(frais)));
    if (f.remise && montantRemise > 0) {
      const libelle = f.remise.type === 'POURCENTAGE' ? `Remise ${brut(f.remise.valeur)}%` : 'Remise';
      lignes.push(...deux(libelle, `-${brut(montantRemise)}`));
      if (f.remise.motif) lignes.push(...centre(`(${f.remise.motif})`));
    }
  }
  lignes.push(...deux('TOTAL', `${brut(f.montantTotal)}${devise}`, { gras: true }));
  lignes.push(...deux('Paiement', MODES_PAIEMENT[f.modePaiement] ?? f.modePaiement));
  lignes.push(trait());
  if (r.message) lignes.push(...centre(`♥ ${r.message} ♥`));
  lignes.push({ vide: true });
  return lignes;
}

// ---------------------------------------------------------------------------
// 2. Tickets de commande (cuisine, bar, serveur)
// ---------------------------------------------------------------------------
const TITRES: Record<Destination, string> = { CUISINE: 'CUISINE', BAR: 'BAR', SERVEUR: 'SERVEUR' };

/** Articles d'une commande pour une destination (la cuisine prend aussi les desserts). */
export function articlesPour(c: DonneesCommande, destination: Destination): LigneArticle[] {
  if (destination === 'CUISINE') return c.lignes.filter((l) => ['CUISINE', 'DESSERT'].includes(l.destination ?? ''));
  if (destination === 'BAR') return c.lignes.filter((l) => l.destination === 'BAR');
  return c.lignes;
}

/**
 * Ticket cuisine / bar (sans prix, quantités bien visibles) ou serveur (avec prix et total) :
 *
 *                 *** CUISINE ***            (gras, double hauteur)
 *                    CMD-0012                (gras)
 *   Table                                   5
 *   Date                     27/11/2026 12:30
 *   Serveur                              JEAN
 *   ------------------------------------------
 *   2 x POULET BRAISE (GRANDE PORTION)       (gras)
 *   1 x ALLOCO
 *   ------------------------------------------
 */
export function lignesTicketCommande(c: DonneesCommande, destination: Destination, r: ReglagesTicket, colonnes = 42): LigneTicket[] {
  const L = colonnes;
  const { trait, centre, deux } = outils(L);
  const { date, heure } = dateEtHeure(c.date);
  const articles = articlesPour(c, destination);
  const avecPrix = destination === 'SERVEUR';

  const lignes: LigneTicket[] = [];
  if (avecPrix) lignes.push(...entete(r, L), trait());
  lignes.push(...centre(`*** ${TITRES[destination]} ***`, { gras: true, grand: true }));
  lignes.push(...centre(c.numero, { gras: true }));
  const l = lieu(c);
  lignes.push(...deux(l.libelle, l.valeur, { gras: !avecPrix }));
  lignes.push(...deux('Date', `${date} ${heure}`));
  if (c.serveur) lignes.push(...deux('Serveur', c.serveur.toUpperCase()));
  lignes.push(trait());

  if (!articles.length) {
    lignes.push(...centre('Aucun article'));
  } else if (avecPrix) {
    lignes.push(...tableauArticles(articles, L));
    lignes.push(trait());
    lignes.push(...deux('TOTAL', `${brut(c.montantTotal)}${r.devise ? ` ${r.devise}` : ''}`, { gras: true }));
    lignes.push(...centre('(ticket non valable comme recu)'));
  } else {
    // Cuisine / bar : « 2 x PLAT », la suite de la désignation est alignée sous le nom
    for (const a of articles) {
      const q = `${brut(a.quantite)} x `;
      const morceaux = decouper(sansAccents(a.designation).toUpperCase(), L - q.length);
      lignes.push(texte(q + morceaux[0], { gras: true }));
      for (const m of morceaux.slice(1)) lignes.push(texte(' '.repeat(q.length) + m, { gras: true }));
    }
  }
  lignes.push(trait());
  lignes.push({ vide: true });
  return lignes;
}

/** Tickets à imprimer pour une commande : cuisine et bar s'ils ont des articles, puis serveur. */
export function destinationsCommande(c: DonneesCommande): Destination[] {
  const d: Destination[] = [];
  if (articlesPour(c, 'CUISINE').length) d.push('CUISINE');
  if (articlesPour(c, 'BAR').length) d.push('BAR');
  d.push('SERVEUR');
  return d;
}

// ---------------------------------------------------------------------------
// Exemples : aperçu et ticket de test
// ---------------------------------------------------------------------------
export const FACTURE_EXEMPLE: DonneesFacture = {
  numero: 'TEST-0001',
  date: new Date().toISOString(),
  commande: 'CMD-0001',
  typeCommande: 'SUR_PLACE',
  table: '5',
  serveur: 'Jean',
  caissier: 'Marie',
  modePaiement: 'ESPECES',
  lignes: [
    { designation: 'Poulet braisé + attiéké (grande portion)', quantite: 2, prixUnitaire: 3500, montant: 7000 },
    { designation: 'Coca-Cola 33 cl', quantite: 2, prixUnitaire: 500, montant: 1000 },
    { designation: 'Salade de fruits', quantite: 1, prixUnitaire: 1500, montant: 1500 },
  ],
  montantTotal: 9500,
};

/** Ticket de test : l'exemple, précédé d'un bandeau « TEST » et d'une règle de largeur. */
export function lignesTicketTest(r: ReglagesTicket, colonnes = 42, poste = ''): LigneTicket[] {
  const regle = '1234567890'.repeat(Math.ceil(colonnes / 10)).slice(0, colonnes);
  return [
    texte('*** TICKET DE TEST ***', { align: 'c', gras: true }),
    texte(poste ? `Poste ${poste}` : '', { align: 'c' }),
    texte(regle),
    { vide: true },
    ...lignesTicketFacture(FACTURE_EXEMPLE, r, colonnes),
  ];
}

// ---------------------------------------------------------------------------
// Sortie navigateur (sans agent) et aperçu
// ---------------------------------------------------------------------------
const echapper = (t: string) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);

/** Lignes -> HTML (aperçu à l'écran et impression par le navigateur). */
export function versHtml(lignes: LigneTicket[]): string {
  return lignes
    .map((l) => {
      if (l.vide) return '<div class="l">&nbsp;</div>';
      const classes = ['l', `a-${l.align ?? 'g'}`, l.gras && 'gras', l.grand && 'grand'].filter(Boolean).join(' ');
      return `<div class="${classes}">${echapper(l.texte ?? '') || '&nbsp;'}</div>`;
    })
    .join('');
}

/** Style des lignes (aperçu dans l'application). */
export const STYLE_APERCU = `
  .apercu-ticket .l { white-space: pre; overflow: hidden }
  .apercu-ticket .a-c { text-align: center } .apercu-ticket .a-d { text-align: right }
  .apercu-ticket .gras { font-weight: bold } .apercu-ticket .grand { font-size: 1.35em }
`;

/** Imprime par le navigateur : un ou plusieurs tickets, un par page. */
export function imprimerNavigateur(tickets: LigneTicket[][], largeur = 80) {
  const cadre = document.createElement('iframe');
  cadre.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(cadre);
  const doc = cadre.contentDocument!;
  doc.open();
  doc.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Ticket</title><style>
    @page { size: ${largeur}mm auto; margin: 0 }
    body { margin: 0; padding: 2mm 3mm; width: ${largeur - 8}mm; font: 11px/1.25 'Courier New', monospace; color: #000 }
    .ticket + .ticket { page-break-before: always }
    .l { white-space: pre; overflow: hidden }
    .a-c { text-align: center } .a-d { text-align: right }
    .gras { font-weight: bold } .grand { font-size: 1.35em }
  </style></head><body>${tickets.map((t) => `<div class="ticket">${versHtml(t)}</div>`).join('')}</body></html>`);
  doc.close();
  setTimeout(() => {
    cadre.contentWindow?.focus();
    cadre.contentWindow?.print();
    setTimeout(() => cadre.remove(), 60000);
  }, 200);
}

// ---------------------------------------------------------------------------
// Configuration enregistrée dans l'agent
// ---------------------------------------------------------------------------
export const IMPRIMANTE_NON_ENREGISTREE =
  "L'imprimante de ce poste n'est pas enregistrée : Paramètres > Caisse et périphériques, choisissez l'imprimante puis cliquez « Enregistrer pour ce poste » (le ticket de test seul ne l'enregistre pas).";

/** Vrai si la configuration GARDÉE par l'agent désigne une imprimante. */
export function imprimanteEnregistree(c?: Partial<ConfigurationPoste> | null): boolean {
  if (!c) return false;
  if (c.mode === 'reseau') return !!c.adresseIp;
  if (c.mode === 'serie') return !!c.portCom;
  return !!c.imprimante;
}

// ---------------------------------------------------------------------------
// Impression
// ---------------------------------------------------------------------------
/**
 * Résultat d'une impression :
 *   'agent'      envoyé à l'imprimante thermique du poste ;
 *   'navigateur' fenêtre d'impression du navigateur (pas d'agent sur ce poste) ;
 *   'aucun'      impression automatique désactivée dans les réglages ;
 *   'absent'     impression automatique, mais pas d'agent sur ce poste.
 */
export type ResultatImpression = 'agent' | 'navigateur' | 'aucun' | 'absent';

/**
 * Imprime des tickets (déjà décrits pour une largeur donnée).
 *   - agent présent : ESC/POS direct sur l'imprimante thermique (sans fenêtre) ;
 *   - sinon : impression par le navigateur, sauf en mode « automatique »
 *     (après un paiement : on ne bloque pas la caisse avec une fenêtre).
 */
async function imprimer(
  fabriquer: (colonnes: number) => LigneTicket[][],
  { automatique, exemplaires }: { automatique: boolean; exemplaires: number },
): Promise<ResultatImpression> {
  const agent = await etatAgent();
  if (agent) {
    const c = agent.configuration;
    if (!imprimanteEnregistree(c)) throw new Error(IMPRIMANTE_NON_ENREGISTREE);
    const tickets = fabriquer(colonnesPapier(c.largeur, c.colonnes)).map((t) => versEscPos(t, c));
    const unJeu = concatener(tickets);
    await imprimerOctets(concatener(Array.from({ length: exemplaires }, () => unJeu)));
    return 'agent';
  }
  if (automatique) return 'absent';
  imprimerNavigateur(fabriquer(48), 80);
  return 'navigateur';
}

/** Imprime le reçu de caisse d'une facture. */
export async function imprimerTicketFacture(factureId: number, { automatique = false } = {}): Promise<ResultatImpression> {
  const r = await chargerReglagesTicket();
  if (automatique && !r.auto) return 'aucun';
  const { data } = await printerApi.ticketFacture(factureId);
  return imprimer((n) => [lignesTicketFacture(data, r, n)], { automatique, exemplaires: r.exemplaires });
}

/**
 * Imprime les tickets d'une commande : cuisine, bar et serveur (ou seulement ceux demandés).
 * Un seul exemplaire : ces tickets suivent la commande, ils ne sont pas remis au client.
 */
export async function imprimerTicketsCommande(
  commandeId: number,
  { automatique = false, destinations }: { automatique?: boolean; destinations?: Destination[] } = {},
): Promise<ResultatImpression> {
  const r = await chargerReglagesTicket();
  if (automatique && !r.commandeAuto) return 'aucun';
  const { data } = await printerApi.ticketCommande(commandeId);
  const liste = destinations ?? destinationsCommande(data);
  return imprimer((n) => liste.map((d) => lignesTicketCommande(data, d, r, n)), { automatique, exemplaires: 1 });
}

/** Message à afficher après une impression (null : rien à dire). */
export function messageImpression(resultat: ResultatImpression, quoi = 'Ticket'): { type: 'success' | 'info'; texte: string } | null {
  if (resultat === 'agent') return { type: 'success', texte: `🖨️ ${quoi} envoyé à l'imprimante` };
  if (resultat === 'absent') return { type: 'info', texte: "Pas d'agent d'impression sur ce poste : ticket non imprimé (Paramètres > Caisse et périphériques)." };
  return null;
}
