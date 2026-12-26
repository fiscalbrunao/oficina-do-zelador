// Consulta `claude agents --json`, a listagem oficial das sessões abertas.
// O nome e a pasta de cada sessão passam por aqui e são descartados, salvo a
// descrição nos projetos em que ela foi ligada.

import { exec } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Estado, ItemListado, Motivo } from './estado.ts';
import { apelidar, grupoDaPasta, type Config } from './regras.ts';

const PRAZO_MS = 20_000;
const TAMANHO_DESCRICAO = 80;

const ESTADOS = new Map<unknown, Estado>([
  // Sessões interativas
  ['busy', 'trabalhando'], ['idle', 'descansando'], ['waiting', 'esperando'],
  // Sessões em segundo plano
  ['working', 'trabalhando'], ['blocked', 'esperando'], ['failed', 'falhou'], ['done', 'saiu'], ['stopped', 'saiu'],
]);

export type Falha = 'nao-encontrado' | 'demorou' | 'formato' | 'falhou';
/** `detalhe` pode citar pastas: serve para o terminal, nunca para a tela. */
export class ErroDaListagem extends Error {
  readonly falha: Falha;
  readonly detalhe: string;
  constructor(falha: Falha, detalhe = '') { super(falha); this.falha = falha; this.detalhe = detalhe; }
}

function lerLista(saida: string): Record<string, unknown>[] {
  // Um aviso do Claude antes ou depois da lista não pode derrubar a leitura.
  const inicio = saida.search(/^\s*\[/m);
  let lista: unknown;
  // O erro do JSON.parse cita o texto, que pode ter o nome de uma conversa.
  try { lista = JSON.parse(saida.slice(Math.max(inicio, 0), saida.lastIndexOf(']') + 1)); } catch { throw new ErroDaListagem('formato'); }
  if (!Array.isArray(lista)) throw new ErroDaListagem('formato');
  return lista.filter((s) => typeof s === 'object' && s !== null);
}

/** Pastas das conversas abertas que a Oficina não acompanha. */
export const pastasIgnoradas = (saida: string, config: Config): string[] =>
  lerLista(saida).map((s) => s.cwd).filter((p): p is string => typeof p === 'string' && !grupoDaPasta(p, config));

export function traduzir(saida: string, config: Config): ItemListado[] {
  return lerLista(saida).flatMap((s): ItemListado[] => {
    if (typeof s.sessionId !== 'string' || typeof s.cwd !== 'string') return [];
    const grupo = grupoDaPasta(s.cwd, config);
    if (!grupo) return [];
    const estado = ESTADOS.get(s.state) ?? ESTADOS.get(s.status) ?? null;
    const motivo: Motivo | null = estado !== 'esperando' ? null
      : String(s.waitingFor ?? '').includes('permission') ? 'permissao' : 'resposta';
    return [{
      sessao: apelidar(s.sessionId, config.token),
      projeto: grupo.apelido,
      descricao: grupo.descricao && typeof s.name === 'string' ? s.name.slice(0, TAMANHO_DESCRICAO) : null,
      estado,
      motivo,
    }];
  });
}

function executar(programa: string): Promise<string> {
  // exec, e não execFile: no Windows o claude pode ser um .cmd. O comando é fixo.
  return new Promise((resolver, rejeitar) => {
    const filho = exec(`${programa} agents --json`, { timeout: PRAZO_MS, windowsHide: true }, (erro, saida, reclamacao) => {
      if (!erro) return resolver(saida);
      const sumiu = [127, 9009].includes(Number(erro.code)) || /not found|recogni[sz]ed|reconhecido/i.test(reclamacao);
      rejeitar(new ErroDaListagem(erro.killed ? 'demorou' : sumiu ? 'nao-encontrado' : 'falhou', reclamacao.trim().slice(0, 300)));
    });
    filho.stdin?.end();
  });
}

/** Onde o instalador do Claude Code costuma deixar o programa, se ele não estiver no PATH. */
const conhecidos = () => [
  path.join(os.homedir(), '.local', 'bin', process.platform === 'win32' ? 'claude.exe' : 'claude'),
  ...(process.env.APPDATA ? [path.join(process.env.APPDATA, 'npm', 'claude.cmd')] : []),
].filter((p) => fs.existsSync(p) && !/["$`%]/.test(p)).map((p) => `"${p}"`);

export async function consultar(): Promise<string> {
  let ultima: unknown;
  for (const programa of ['claude', ...conhecidos()]) {
    try { return await executar(programa); } catch (erro) {
      ultima = erro;
      if (!(erro instanceof ErroDaListagem) || erro.falha !== 'nao-encontrado') throw erro;
    }
  }
  throw ultima;
}
