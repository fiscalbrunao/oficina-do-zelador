// O que a Oficina pode saber, em listas fechadas, e de quais pastas.
// Tudo que não está aqui é descartado antes de chegar ao coletor.

import { createHmac, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const EVENTOS = [
  'SessionStart', 'SessionEnd', 'UserPromptSubmit', 'Stop', 'StopFailure', 'Interrupt',
  'PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'PermissionRequest', 'PermissionDenied',
  'SubagentStart', 'SubagentStop',
] as const;
export type NomeEvento = (typeof EVENTOS)[number];

export const FERRAMENTAS = ['ler', 'editar', 'terminal', 'web', 'delegar', 'pergunta', 'outra'] as const;
export type Ferramenta = (typeof FERRAMENTAS)[number];

export const OFICIOS = ['planejador', 'revisor', 'chaveiro', 'explorador', 'ferreiro', 'geral'] as const;
export type Oficio = (typeof OFICIOS)[number];

export interface Evento {
  v: 1;
  sessao: string;
  /** null = o mestre da bancada (a conversa principal). */
  agente: string | null;
  oficio: Oficio | null;
  evento: NomeEvento;
  ferramenta: Ferramenta | null;
  projeto: string;
  quando: number;
}

export interface Projeto { pasta: string; apelido: string; descricao: boolean }
export interface Config { porta: number; token: string; avulsas: boolean; projetos: Projeto[] }
export interface Grupo { apelido: string; descricao: boolean }

export const TAMANHO_APELIDO = 40;
export const AVULSAS = 'Avulsas';

const CATEGORIAS = new Map<string, Ferramenta>([
  ['Read', 'ler'], ['Grep', 'ler'], ['Glob', 'ler'],
  ['Edit', 'editar'], ['Write', 'editar'], ['NotebookEdit', 'editar'],
  ['Bash', 'terminal'], ['PowerShell', 'terminal'], ['Monitor', 'terminal'],
  ['WebFetch', 'web'], ['WebSearch', 'web'],
  ['Agent', 'delegar'], ['Task', 'delegar'],
  ['AskUserQuestion', 'pergunta'], ['ExitPlanMode', 'pergunta'],
]);

// A ordem importa: security-reviewer é chaveiro, e não revisor.
const PADROES_OFICIO: [RegExp, Oficio][] = [
  [/security/i, 'chaveiro'],
  [/(build|error)-resolver$/i, 'ferreiro'],
  [/review/i, 'revisor'],
  [/explore|web-fetch|lookup/i, 'explorador'],
  [/plan|architect/i, 'planejador'],
];

const textoOuNulo = (valor: unknown): string | null =>
  typeof valor === 'string' && valor !== '' ? valor : null;

/** Troca um id real por um apelido que só esta instalação sabe refazer. */
export const apelidar = (id: string, token: string): string =>
  createHmac('sha256', token).update(id).digest('hex').slice(0, 16);

const normalizar = (pasta: string): string => {
  const limpa = pasta.normalize('NFC').replaceAll('\\', '/').replace(/\/+$/, '');
  return /^[a-z]:/i.test(limpa) ? limpa.toLowerCase() : limpa;
};

export const mesmaPasta = (a: string, b: string): boolean => normalizar(a) === normalizar(b);

/** Diz a que grupo a pasta pertence, ou null se ela não está ligada. */
export function grupoDaPasta(pasta: string, config: Config): Grupo | null {
  const alvo = normalizar(pasta);
  if (!alvo) return null;
  const projeto = config.projetos
    .map((p) => ({ p, base: normalizar(p.pasta) }))
    .filter(({ base }) => base !== '' && (alvo === base || alvo.startsWith(`${base}/`)))
    .sort((a, b) => b.base.length - a.base.length)[0]?.p;
  // O app do Claude cria uma pasta destas para cada conversa aberta sem projeto.
  // Ela nunca tem descrição, nem quando fica dentro de uma pasta ligada com descrição.
  const avulsa = alvo.includes('/scratch-workspaces/');
  if (projeto) return { apelido: projeto.apelido, descricao: projeto.descricao && !avulsa };
  if (config.avulsas && avulsa) return { apelido: AVULSAS, descricao: false };
  return null;
}

/** Reduz o aviso bruto do hook aos campos permitidos. null = descartar. */
export function filtrar(
  bruto: Record<string, unknown>, pasta: string, config: Config, quando: number,
): Evento | null {
  const evento = EVENTOS.find((e) => e === bruto.hook_event_name);
  const sessao = textoOuNulo(bruto.session_id);
  const grupo = grupoDaPasta(pasta, config);
  if (!evento || !sessao || !grupo) return null;
  const agente = textoOuNulo(bruto.agent_id);
  const tipo = textoOuNulo(bruto.agent_type) ?? '';
  const ferramenta = textoOuNulo(bruto.tool_name);
  return {
    v: 1,
    sessao: apelidar(sessao, config.token),
    agente: agente && apelidar(agente, config.token),
    oficio: agente ? (PADROES_OFICIO.find(([padrao]) => padrao.test(tipo))?.[1] ?? 'geral') : null,
    evento,
    ferramenta: ferramenta ? (CATEGORIAS.get(ferramenta) ?? 'outra') : null,
    projeto: grupo.apelido,
    quando,
  };
}

const ID = /^[0-9a-f]{16}$/;
const nuloOu = (lista: readonly string[], valor: unknown) => valor === null || lista.includes(valor as string);
const CONFERENCIAS: Record<keyof Evento, (valor: unknown) => boolean> = {
  v: (x) => x === 1,
  sessao: (x) => typeof x === 'string' && ID.test(x),
  agente: (x) => x === null || (typeof x === 'string' && ID.test(x)),
  oficio: (x) => nuloOu(OFICIOS, x),
  evento: (x) => EVENTOS.includes(x as NomeEvento),
  ferramenta: (x) => nuloOu(FERRAMENTAS, x),
  projeto: (x) => typeof x === 'string' && x !== '' && x.length <= TAMANHO_APELIDO,
  quando: (x) => Number.isSafeInteger(x) && (x as number) > 0,
};

/** Segunda barreira, no coletor: aceita só o formato exato. */
export function validarEvento(valor: unknown): Evento | null {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return null;
  const campos = Object.keys(valor);
  const certo = campos.length === Object.keys(CONFERENCIAS).length
    && Object.entries(CONFERENCIAS).every(([campo, confere]) =>
      Object.hasOwn(valor, campo) && confere((valor as Record<string, unknown>)[campo]));
  return certo ? (valor as Evento) : null;
}

// ---------- configuração ----------

const pastaDaConfig = () => process.env.OFICINA_CASA ?? path.join(os.homedir(), '.oficina-do-zelador');
export const arquivoDaConfig = () => path.join(pastaDaConfig(), 'config.json');

export function configNova(): Config {
  return { porta: 4823, token: randomBytes(32).toString('hex'), avulsas: true, projetos: [] };
}

export function lerConfig(): Config {
  const c = JSON.parse(fs.readFileSync(arquivoDaConfig(), 'utf8')) as Config;
  const certa = Number.isInteger(c.porta) && c.porta > 0 && c.porta < 65_536
    && typeof c.token === 'string' && c.token.length >= 32
    && typeof c.avulsas === 'boolean' && Array.isArray(c.projetos)
    && c.projetos.every((p) => typeof p.pasta === 'string' && typeof p.descricao === 'boolean'
      && typeof p.apelido === 'string' && p.apelido !== '' && p.apelido.length <= TAMANHO_APELIDO);
  if (!certa) throw new Error(`Configuração inválida em ${arquivoDaConfig()}`);
  return c;
}

export function gravarConfig(config: Config): void {
  fs.mkdirSync(pastaDaConfig(), { recursive: true, mode: 0o700 });
  gravarInteiro(arquivoDaConfig(), config);
}

/** Grava ao lado e troca de nome, para nunca deixar um JSON pela metade. */
export function gravarInteiro(arquivo: string, dados: unknown): void {
  const provisorio = `${arquivo}.${process.pid}.tmp`;
  fs.writeFileSync(provisorio, `${JSON.stringify(dados, null, 2)}\n`, { mode: 0o600 });
  fs.renameSync(provisorio, arquivo);
}
