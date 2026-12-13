/**
 * =============================================================================
 * DIALOGUE AVEC L'AGENT D'IMPRESSION (programme installé sur le PC de caisse)
 * =============================================================================
 * Même fonctionnement que l'application de la pharmacie.
 * L'application est en ligne : elle ne voit pas l'imprimante branchée sur le PC.
 * La page parle donc à l'agent, sur le PC lui-même (http://127.0.0.1:17347 ;
 * 17346 pour les agents 1.0.0, port partagé avec l'agent du pressing / de la pharmacie),
 * qui transmet le ticket à l'imprimante (USB, réseau, Bluetooth, port série).
 * Source et installateur : dossier agent-impression à la racine du projet.
 *
 * Chrome / Edge peuvent demander UNE fois « Autoriser ce site à accéder aux
 * appareils de votre réseau local / aux applications de cet appareil » :
 * répondre « Autoriser ».
 * =============================================================================
 */
import { enBase64, type PageCode } from './escpos';

/** Identité renvoyée par l'agent du restaurant (les agents pressing / pharmacie en ont une autre). */
const NOM_AGENT = 'agent-impression-restaurant';
/** 17347 : agent 1.1.0 et suivants. 17346 : anciens agents (port aussi utilisé par l'agent du pressing). */
const ADRESSES_AGENT = ['http://127.0.0.1:17347', 'http://127.0.0.1:17346'];
/** Adresse où l'agent du restaurant a été trouvé (la première par défaut). */
let ADRESSE_AGENT = ADRESSES_AGENT[0];
export const LIEN_INSTALLATEUR = '/agent-impression/Installer-Agent-Impression-Restaurant.exe';

export const AGENT_ABSENT =
  "Agent d'impression non détecté sur ce poste : installez-le (Paramètres > Caisse et périphériques) ou vérifiez qu'il est démarré (icône près de l'horloge).";

/** Configuration de l'imprimante d'un poste (gardée par l'agent, sur le PC). */
export interface ConfigurationPoste {
  mode: 'windows' | 'reseau' | 'serie';
  imprimante: string;
  adresseIp: string;
  portReseau: number;
  portCom: string;
  vitesse: number;
  largeur: 58 | 80;
  /** Caractères par ligne en 80 mm : 42 (par défaut) ou 48. */
  colonnes?: 42 | 48;
  pageCode: PageCode;
  couper: boolean;
  lignesAvantCoupe: number;
}

export interface EtatAgent {
  agent: string;
  version: string;
  poste: string;
  configuration: ConfigurationPoste;
}

export interface Peripheriques {
  windows: string[];
  parDefaut?: string;
  ports: { port: string; nom: string; bluetooth: 'oui' | 'non' }[];
}

async function appel<T>(chemin: string, { methode = 'GET', corps, delai = 5000, adresse = ADRESSE_AGENT }: { methode?: string; corps?: unknown; delai?: number; adresse?: string } = {}): Promise<T> {
  const controle = new AbortController();
  const minuterie = setTimeout(() => controle.abort(), delai);
  let reponse: Response;
  try {
    reponse = await fetch(adresse + chemin, {
      method: methode,
      headers: corps ? { 'Content-Type': 'application/json' } : undefined,
      body: corps ? JSON.stringify(corps) : undefined,
      signal: controle.signal,
      cache: 'no-store',
      // Chrome : accès au programme local (Private Network Access)
      targetAddressSpace: 'loopback',
    } as RequestInit);
  } catch {
    throw new Error(AGENT_ABSENT);
  } finally {
    clearTimeout(minuterie);
  }
  const donnees = await reponse.json().catch(() => ({}));
  if (!reponse.ok) throw new Error(donnees.message || `Agent d'impression : erreur ${reponse.status}.`);
  return donnees as T;
}

/**
 * État de l'agent du restaurant ({ version, poste, configuration }) ou null s'il ne répond pas.
 * Essaie l'adresse déjà trouvée, puis les autres ; ignore les agents d'autres applications
 * (pressing, pharmacie…) qui peuvent occuper le même port sur le PC.
 */
export async function etatAgent(): Promise<EtatAgent | null> {
  const adresses = [ADRESSE_AGENT, ...ADRESSES_AGENT.filter((a) => a !== ADRESSE_AGENT)];
  for (const adresse of adresses) {
    try {
      const etat = await appel<EtatAgent>('/etat', { delai: 2500, adresse });
      if (etat?.agent === NOM_AGENT) {
        ADRESSE_AGENT = adresse;
        return etat;
      }
    } catch {
      /* pas d'agent à cette adresse : essayer la suivante */
    }
  }
  return null;
}

/** Imprimantes Windows et ports COM du poste. */
export const listerPeripheriques = () => appel<Peripheriques>('/imprimantes', { delai: 15000 });

/** Enregistre la configuration de l'imprimante de CE poste (gardée par l'agent). */
export const configurerAgent = (configuration: Partial<ConfigurationPoste>) =>
  appel<ConfigurationPoste>('/configuration', { methode: 'POST', corps: configuration });

/**
 * Envoie des octets ESC/POS à l'imprimante.
 * « configuration » : essai d'un réglage pas encore enregistré (ticket de test).
 */
export const imprimerOctets = (octets: Uint8Array, configuration?: Partial<ConfigurationPoste>) =>
  appel<{ ok: boolean }>('/imprimer', { methode: 'POST', corps: { donnees: enBase64(octets), configuration }, delai: 45000 });
