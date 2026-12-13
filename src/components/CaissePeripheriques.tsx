/**
 * =============================================================================
 * ONGLET « CAISSE ET PÉRIPHÉRIQUES » — même gestion que l'application de la pharmacie
 * =============================================================================
 * 1. IMPRIMANTE DE TICKETS (propre à CE poste) : réglée dans l'agent d'impression
 *    installé sur le PC (services/agentImpression.ts). Branchements : imprimante
 *    Windows (USB…), réseau (Ethernet / Wi-Fi, port 9100), port COM (Bluetooth,
 *    série). Ticket de test avant d'enregistrer.
 * 2. CONTENU DU TICKET (commun à tous les postes, enregistré sur le restaurant) :
 *    impression automatique du reçu et des tickets cuisine / bar, exemplaires,
 *    message ; aperçu en direct.
 * =============================================================================
 */
import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';
import { restaurantApi } from '../services/api';
import { useToast } from '../services/toast';
import { versEscPos } from '../services/escpos';
import {
  configurerAgent,
  etatAgent,
  imprimerOctets,
  LIEN_INSTALLATEUR,
  listerPeripheriques,
  type ConfigurationPoste,
  type EtatAgent,
  type Peripheriques,
} from '../services/agentImpression';
import {
  colonnesPapier,
  FORMATS_PAPIER,
  formatPapier,
  FACTURE_EXEMPLE,
  imprimanteEnregistree,
  lignesTicketCommande,
  lignesTicketFacture,
  lignesTicketTest,
  oublierReglagesTicket,
  reglagesDepuisRestaurant,
  STYLE_APERCU,
  versHtml,
  type DonneesCommande,
} from '../services/ticket';

const BRANCHEMENTS = [
  { id: 'windows', titre: 'USB (imprimante Windows)', aide: 'Câble USB avec pilote installé, ou toute imprimante visible dans Windows' },
  { id: 'reseau', titre: 'Réseau (Ethernet / Wi-Fi)', aide: 'Imprimante branchée sur la box ou le switch, avec une adresse IP' },
  { id: 'serie', titre: 'Bluetooth / port série', aide: 'Bluetooth appairé dans Windows, câble série RS-232 ou USB-série (port COM)' },
] as const;
const VITESSES = [9600, 19200, 38400, 57600, 115200];
const CHAMPS_POSTE: (keyof ConfigurationPoste)[] = ['mode', 'imprimante', 'adresseIp', 'portReseau', 'portCom', 'vitesse', 'largeur', 'colonnes', 'pageCode', 'couper', 'lignesAvantCoupe'];

const COMMANDE_EXEMPLE: DonneesCommande = {
  numero: 'CMD-0001',
  date: new Date().toISOString(),
  typeCommande: 'SUR_PLACE',
  table: '5',
  serveur: 'Jean',
  montantTotal: 9500,
  lignes: [
    { designation: 'Poulet braisé + attiéké (grande portion)', quantite: 2, prixUnitaire: 3500, montant: 7000, destination: 'CUISINE' },
    { designation: 'Coca-Cola 33 cl', quantite: 2, prixUnitaire: 500, montant: 1000, destination: 'BAR' },
    { designation: 'Salade de fruits', quantite: 1, prixUnitaire: 1500, montant: 1500, destination: 'DESSERT' },
  ],
};

const champ = 'w-full h-11 bg-gray-50 border rounded-xl px-4';
const etiquette = 'block text-sm font-semibold text-gray-600 mb-1.5';
const aide = 'text-xs text-gray-400';
const boutonPlein = 'px-4 py-2.5 bg-orange-500 text-white rounded-xl font-bold text-sm cursor-pointer hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed';
const boutonSecondaire = 'px-4 py-2.5 bg-gray-100 text-gray-700 rounded-xl font-semibold text-sm cursor-pointer hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed';

type Ticket = { auto: boolean; commandeAuto: boolean; exemplaires: string; message: string };

export default function CaissePeripheriques({ estAdmin }: { estAdmin: boolean }) {
  const user = useSelector((s: RootState) => s.auth.user);
  const toast = useToast();
  const erreur = (e: unknown) => toast.error((e as any)?.response?.data?.message || (e as Error)?.message || String(e));

  // -------------------------------------------------------------------------
  // 1. Agent et imprimante de ce poste
  // -------------------------------------------------------------------------
  const [agent, setAgent] = useState<EtatAgent | null>(null);
  const [verification, setVerification] = useState(true);
  const [cfg, setCfg] = useState<Partial<ConfigurationPoste>>({});
  const [peripheriques, setPeripheriques] = useState<Peripheriques>({ windows: [], ports: [] });
  const [chargementListes, setChargementListes] = useState(false);
  const [enregistrementPoste, setEnregistrementPoste] = useState(false);
  const [test, setTest] = useState(false);

  const posteModifie = !!agent && CHAMPS_POSTE.some((c) => cfg[c] !== agent.configuration[c]);
  const modifier = (v: Partial<ConfigurationPoste>) => setCfg((c) => ({ ...c, ...v }));

  const chargerListes = async (config: Partial<ConfigurationPoste> = cfg) => {
    setChargementListes(true);
    try {
      const l = await listerPeripheriques();
      setPeripheriques({ ...l, ports: l.ports.map((p) => ({ ...p, nom: p.nom === p.port ? p.port : p.nom })) });
      // Première configuration : imprimante de tickets probable présélectionnée
      if (config.mode === 'windows' && !config.imprimante) {
        modifier({ imprimante: l.windows.find((n) => /pos|ydh|xp-|thermal|receipt|80/i.test(n)) ?? '' });
      }
    } catch (e) {
      erreur(e);
    } finally {
      setChargementListes(false);
    }
  };

  const verifier = async () => {
    setVerification(true);
    const a = await etatAgent();
    setAgent(a);
    setVerification(false);
    if (a) {
      setCfg(a.configuration);
      chargerListes(a.configuration);
    }
  };

  const reglagePoste = () => Object.fromEntries(CHAMPS_POSTE.map((c) => [c, cfg[c]])) as Partial<ConfigurationPoste>;

  const imprimerTest = async () => {
    if (!agent) return;
    setTest(true);
    try {
      const octets = versEscPos(lignesTicketTest(reglagesApercu, colonnesPapier(cfg.largeur, cfg.colonnes), agent.poste), cfg);
      await imprimerOctets(octets, reglagePoste());
      toast.success(posteModifie ? 'Ticket de test envoyé. Si tout est correct, enregistrez les réglages.' : 'Ticket de test envoyé.');
    } catch (e) {
      erreur(e);
    } finally {
      setTest(false);
    }
  };

  const enregistrerPoste = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agent) return;
    setEnregistrementPoste(true);
    try {
      const c = await configurerAgent(reglagePoste());
      setAgent({ ...agent, configuration: c });
      setCfg(c);
      toast.success(`Imprimante enregistrée pour le poste ${agent.poste}.`);
    } catch (e) {
      erreur(e);
    } finally {
      setEnregistrementPoste(false);
    }
  };

  // -------------------------------------------------------------------------
  // 2. Contenu du ticket (enregistré sur le restaurant) et aperçu
  // -------------------------------------------------------------------------
  const [restaurant, setRestaurant] = useState<any>(null);
  const [ticket, setTicket] = useState<Ticket>({ auto: true, commandeAuto: true, exemplaires: '1', message: '' });
  const [enregistrementTicket, setEnregistrementTicket] = useState(false);
  const [apercuType, setApercuType] = useState<'recu' | 'cuisine' | 'serveur'>('recu');

  const ticketDe = (r: any): Ticket => {
    const g = reglagesDepuisRestaurant(r);
    return { auto: g.auto, commandeAuto: g.commandeAuto, exemplaires: String(g.exemplaires), message: g.message };
  };
  const enregistre = restaurant ? ticketDe(restaurant) : null;
  const ticketModifie = !!enregistre && (Object.keys(ticket) as (keyof Ticket)[]).some((k) => String(ticket[k]) !== String(enregistre[k]));

  const chargerTicket = async () => {
    if (!user?.restaurantId) return;
    try {
      const { data } = await restaurantApi.getInfo(user.restaurantId);
      setRestaurant(data);
      setTicket(ticketDe(data));
    } catch (e) {
      erreur(e);
    }
  };

  /** Réglages du ticket avec les valeurs en cours de saisie (aperçu, ticket de test). */
  const reglagesApercu = { ...reglagesDepuisRestaurant(restaurant), message: ticket.message };

  const colonnes = agent ? colonnesPapier(cfg.largeur, cfg.colonnes) : colonnesPapier(80);
  const apercu = !restaurant
    ? ''
    : apercuType === 'recu'
      ? versHtml(lignesTicketFacture(FACTURE_EXEMPLE, reglagesApercu, colonnes))
      : versHtml(lignesTicketCommande(COMMANDE_EXEMPLE, apercuType === 'cuisine' ? 'CUISINE' : 'SERVEUR', reglagesApercu, colonnes));

  const enregistrerTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.restaurantId) return;
    const n = Number(ticket.exemplaires);
    if (!Number.isInteger(n) || n < 1 || n > 5) {
      toast.error("Nombre d'exemplaires : de 1 à 5.");
      return;
    }
    setEnregistrementTicket(true);
    try {
      const { data } = await restaurantApi.update(user.restaurantId, {
        ticketImpressionAuto: ticket.auto,
        ticketCommandeAuto: ticket.commandeAuto,
        ticketExemplaires: n,
        ticketMessage: ticket.message,
      });
      setRestaurant(data);
      setTicket(ticketDe(data));
      oublierReglagesTicket();
      toast.success('Réglages du ticket enregistrés.');
    } catch (e) {
      erreur(e);
    } finally {
      setEnregistrementTicket(false);
    }
  };

  useEffect(() => {
    verifier();
    chargerTicket();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // -------------------------------------------------------------------------
  return (
    <div className="flex flex-col gap-6">
      <style>{STYLE_APERCU}</style>

      {/* ===================== 1. IMPRIMANTE DE TICKETS ===================== */}
      <section className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 border-t-4 border-t-orange-500">
        <header className="flex items-start gap-3 mb-4">
          <span className="w-11 h-11 rounded-xl bg-orange-50 flex items-center justify-center text-xl shrink-0">🖨️</span>
          <div className="flex-1">
            <h3 className="font-bold text-gray-800">Imprimante de tickets</h3>
            <p className="text-sm text-gray-500">
              Imprimante thermique 80 mm (YDH, Xprinter, Epson…) reliée à <strong>ce poste</strong> : USB, réseau, Bluetooth ou port série.
            </p>
          </div>
          {!verification && (
            <span className={`text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${agent ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
              {agent ? `Agent connecté — poste ${agent.poste}` : 'Agent non détecté'}
            </span>
          )}
        </header>

        {verification ? (
          <p className="text-sm text-gray-400 py-4 text-center">Recherche de l'agent d'impression sur ce poste…</p>
        ) : !agent ? (
          /* Agent absent : installation */
          <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 text-sm text-gray-700">
            <strong>L'agent d'impression n'est pas installé (ou pas démarré) sur ce poste.</strong>
            <p className="mt-1">L'application est en ligne : pour imprimer sur l'imprimante branchée à ce PC, un petit programme doit y être installé.</p>
            <ol className="list-decimal ml-5 mt-2 space-y-1">
              <li>Téléchargez puis lancez l'installateur (Windows 10 / 11, aucun droit administrateur demandé).</li>
              <li>Une <strong>icône d'imprimante bleue</strong> apparaît près de l'horloge : l'agent démarre ensuite tout seul avec Windows.</li>
              <li>
                Revenez ici et cliquez « Vérifier à nouveau ». Si le navigateur demande l'accès <em>aux applications de cet appareil</em> ou{' '}
                <em>au réseau local</em>, répondez <strong>Autoriser</strong>.
              </li>
            </ol>
            <div className="flex flex-wrap gap-2 mt-4">
              <a className={boutonPlein} href={LIEN_INSTALLATEUR} download>
                ⬇️ Télécharger l'agent d'impression
              </a>
              <button type="button" className={boutonSecondaire} onClick={verifier}>
                Vérifier à nouveau
              </button>
            </div>
            <p className={`${aide} mt-3`}>Sans agent (tablette, téléphone…), les boutons « Imprimer » ouvrent l'impression du navigateur.</p>
          </div>
        ) : (
          /* Agent présent : réglage de l'imprimante de ce poste */
          <form onSubmit={enregistrerPoste}>
            <h4 className="text-xs font-bold uppercase tracking-wide text-gray-400 mb-2">Branchement de l'imprimante</h4>
            <div className="grid sm:grid-cols-3 gap-2 mb-4">
              {BRANCHEMENTS.map((b) => (
                <label
                  key={b.id}
                  className={`flex flex-col gap-1 p-3 rounded-xl border-2 cursor-pointer transition-colors ${cfg.mode === b.id ? 'border-orange-500 bg-orange-50' : 'border-gray-200 hover:border-gray-300'}`}
                >
                  <span className="flex items-center gap-2">
                    <input type="radio" name="mode" className="accent-orange-500" checked={cfg.mode === b.id} onChange={() => modifier({ mode: b.id })} />
                    <strong className="text-sm text-gray-800">{b.titre}</strong>
                  </span>
                  <small className={aide}>{b.aide}</small>
                </label>
              ))}
            </div>

            {cfg.mode === 'windows' && (
              <div className="mb-4">
                <label className={etiquette}>Imprimante *</label>
                <div className="flex gap-2">
                  <select className={`${champ} cursor-pointer`} value={cfg.imprimante ?? ''} onChange={(e) => modifier({ imprimante: e.target.value })}>
                    <option value="">— Choisir l'imprimante de tickets —</option>
                    {cfg.imprimante && !peripheriques.windows.includes(cfg.imprimante) && <option value={cfg.imprimante}>{cfg.imprimante}</option>}
                    {peripheriques.windows.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                  <button type="button" className={`${boutonSecondaire} whitespace-nowrap`} disabled={chargementListes} onClick={() => chargerListes()}>
                    {chargementListes ? 'Recherche…' : 'Actualiser'}
                  </button>
                </div>
                <p className={`${aide} mt-1.5`}>
                  USB : installez d'abord le <strong>pilote</strong> fourni avec l'imprimante (YDH : souvent « POS-80C » ou « POS-80 Series ») ; elle apparaît
                  alors dans cette liste. Une imprimante Bluetooth ou partagée installée dans Windows se choisit aussi ici.
                </p>
              </div>
            )}

            {cfg.mode === 'reseau' && (
              <div className="mb-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className={etiquette}>Adresse IP *</label>
                    <input className={champ} value={cfg.adresseIp ?? ''} onChange={(e) => modifier({ adresseIp: e.target.value.trim() })} placeholder="ex. 192.168.1.100" required pattern="[0-9a-zA-Z.\-]+" />
                  </div>
                  <div>
                    <label className={etiquette}>Port</label>
                    <input className={champ} type="number" min={1} max={65535} value={cfg.portReseau ?? 9100} onChange={(e) => modifier({ portReseau: Number(e.target.value) })} />
                  </div>
                </div>
                <p className={`${aide} mt-1.5`}>
                  L'adresse IP est imprimée sur la <strong>page d'auto-test</strong> (imprimante éteinte : maintenir le bouton FEED en l'allumant). Le poste et
                  l'imprimante doivent être sur le même réseau. Port habituel : 9100.
                </p>
              </div>
            )}

            {cfg.mode === 'serie' && (
              <div className="mb-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className={etiquette}>Port *</label>
                    <div className="flex gap-2">
                      <select className={`${champ} cursor-pointer`} value={cfg.portCom ?? ''} onChange={(e) => modifier({ portCom: e.target.value })}>
                        <option value="">— Choisir le port COM —</option>
                        {cfg.portCom && !peripheriques.ports.some((p) => p.port === cfg.portCom) && <option value={cfg.portCom}>{cfg.portCom}</option>}
                        {peripheriques.ports.map((p) => (
                          <option key={p.port} value={p.port}>
                            {p.nom}
                          </option>
                        ))}
                      </select>
                      <button type="button" className={`${boutonSecondaire} whitespace-nowrap`} disabled={chargementListes} onClick={() => chargerListes()}>
                        {chargementListes ? 'Recherche…' : 'Actualiser'}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className={etiquette}>Vitesse (bauds)</label>
                    <select className={`${champ} cursor-pointer`} value={cfg.vitesse ?? 9600} onChange={(e) => modifier({ vitesse: Number(e.target.value) })}>
                      {VITESSES.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className={`${aide} mt-1.5`}>
                  <strong>Bluetooth</strong> : allumez l'imprimante, puis Windows &gt; Paramètres &gt; Bluetooth &gt; Ajouter un appareil (code PIN habituel : 0000
                  ou 1234). Windows crée des ports « Lien série sur Bluetooth » : en cas de doute, essayez-les un par un avec « Imprimer un ticket de test ».{' '}
                  <strong>Câble série / USB-série</strong> : vitesse indiquée sur la page d'auto-test (souvent 9600 ou 115200).
                </p>
              </div>
            )}

            <h4 className="text-xs font-bold uppercase tracking-wide text-gray-400 mb-2 mt-2">Papier et caractères</h4>
            <div className="grid sm:grid-cols-4 gap-3 mb-2">
              <div>
                <label className={etiquette}>Largeur du papier</label>
                <select className={`${champ} cursor-pointer`} value={formatPapier(cfg.largeur, cfg.colonnes)} onChange={(e) => { const f = FORMATS_PAPIER.find((x) => x.id === e.target.value)!; modifier({ largeur: f.largeur, colonnes: f.colonnes }); }}>
                  {FORMATS_PAPIER.map((f) => <option key={f.id} value={f.id}>{f.libelle}</option>)}
                </select>
              </div>
              <div>
                <label className={etiquette}>Accents</label>
                <select className={`${champ} cursor-pointer`} value={cfg.pageCode ?? 'PC850'} onChange={(e) => modifier({ pageCode: e.target.value as ConfigurationPoste['pageCode'] })}>
                  <option value="PC850">PC850 (YDH / Xprinter)</option>
                  <option value="WPC1252">Windows 1252 (Epson…)</option>
                  <option value="SANS_ACCENTS">Sans accents</option>
                </select>
              </div>
              <div>
                <label className={etiquette}>Couper le papier</label>
                <select className={`${champ} cursor-pointer`} value={cfg.couper === false ? 'non' : 'oui'} onChange={(e) => modifier({ couper: e.target.value === 'oui' })}>
                  <option value="oui">Oui</option>
                  <option value="non">Non</option>
                </select>
              </div>
              <div>
                <label className={etiquette}>Avance avant coupe</label>
                <input className={champ} type="number" min={0} max={15} value={cfg.lignesAvantCoupe ?? 4} onChange={(e) => modifier({ lignesAvantCoupe: Number(e.target.value) })} />
              </div>
            </div>
            <p className={`${aide} mb-4`}>Accents mal imprimés (é → Ú, ‚…) ? Essayez l'autre page de code, puis « Sans accents » en dernier recours.</p>

            {!imprimanteEnregistree(agent.configuration) && (
              <div className="bg-orange-50 border border-orange-200 rounded-xl p-3 text-sm text-gray-700 mb-4">
                <strong>Aucune imprimante n'est encore enregistrée pour ce poste.</strong> Le ticket de test utilise les réglages affichés, mais les reçus et
                tickets de commande utilisent les réglages <strong>enregistrés</strong> : cliquez « Enregistrer pour ce poste ».
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              {posteModifie && <span className={aide}>Réglages non enregistrés</span>}
              <button type="button" className={boutonSecondaire} disabled={test} onClick={imprimerTest}>
                {test ? 'Impression…' : '🧪 Imprimer un ticket de test'}
              </button>
              <button type="submit" className={boutonPlein} disabled={!posteModifie || enregistrementPoste}>
                {enregistrementPoste ? 'Enregistrement…' : '💾 Enregistrer pour ce poste'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* ===================== 2. CONTENU DU TICKET ===================== */}
      <section className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 border-t-4 border-t-orange-500">
        <header className="flex items-start gap-3 mb-4">
          <span className="w-11 h-11 rounded-xl bg-orange-50 flex items-center justify-center text-xl shrink-0">🧾</span>
          <div>
            <h3 className="font-bold text-gray-800">Tickets</h3>
            <p className="text-sm text-gray-500">Communs à tous les postes. L'en-tête reprend les informations du restaurant (onglet Restaurant).</p>
          </div>
        </header>

        <div className="grid md:grid-cols-2 gap-6">
          <form onSubmit={enregistrerTicket} className="flex flex-col gap-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" className="w-4 h-4 mt-0.5 accent-orange-500" disabled={!estAdmin} checked={ticket.auto} onChange={(e) => setTicket({ ...ticket, auto: e.target.checked })} />
              <span>
                <span className="text-sm font-semibold text-gray-700">Imprimer le reçu automatiquement après chaque paiement</span>
                <small className={`${aide} block`}>Sur les postes équipés de l'agent. Sinon : bouton 🖨️ dans l'onglet Factures de la caisse.</small>
              </span>
            </label>
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" className="w-4 h-4 mt-0.5 accent-orange-500" disabled={!estAdmin} checked={ticket.commandeAuto} onChange={(e) => setTicket({ ...ticket, commandeAuto: e.target.checked })} />
              <span>
                <span className="text-sm font-semibold text-gray-700">Imprimer les tickets cuisine / bar / serveur à la validation d'une commande</span>
                <small className={`${aide} block`}>Par la réception, sur un poste équipé de l'agent.</small>
              </span>
            </label>
            <div>
              <label className={etiquette}>Nombre d'exemplaires du reçu</label>
              <input className={champ} type="number" min={1} max={5} disabled={!estAdmin} value={ticket.exemplaires} onChange={(e) => setTicket({ ...ticket, exemplaires: e.target.value })} />
            </div>
            <div>
              <label className={etiquette}>Message en bas du reçu</label>
              <textarea
                className="w-full bg-gray-50 border rounded-xl px-4 py-3 resize-none"
                rows={2}
                maxLength={300}
                disabled={!estAdmin}
                value={ticket.message}
                onChange={(e) => setTicket({ ...ticket, message: e.target.value })}
                placeholder="ex. Merci de votre visite (vide = aucun message)"
              />
            </div>
            {estAdmin ? (
              <div className="flex items-center justify-end gap-3">
                {ticketModifie && <span className={aide}>Modifications non enregistrées</span>}
                <button type="submit" className={boutonPlein} disabled={!ticketModifie || enregistrementTicket}>
                  {enregistrementTicket ? 'Enregistrement…' : '💾 Enregistrer les tickets'}
                </button>
              </div>
            ) : (
              <p className={aide}>Seul l'administrateur peut modifier le contenu des tickets.</p>
            )}
          </form>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-semibold text-gray-600">Aperçu ({colonnes} caractères par ligne)</label>
              <div className="flex gap-1">
                {(
                  [
                    ['recu', 'Reçu'],
                    ['cuisine', 'Cuisine'],
                    ['serveur', 'Serveur'],
                  ] as const
                ).map(([id, libelle]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setApercuType(id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${apercuType === id ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                  >
                    {libelle}
                  </button>
                ))}
              </div>
            </div>
            <div
              className="apercu-ticket bg-white border border-gray-200 shadow-inner rounded-lg px-3 py-4 mx-auto font-mono text-[11px] leading-tight text-black overflow-x-auto"
              style={{ width: `${colonnes * 0.62 + 2}em` }}
              dangerouslySetInnerHTML={{ __html: apercu }}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
