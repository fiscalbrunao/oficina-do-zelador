// Consulta `claude agents --json`, a listagem oficial das sessões abertas.
// O nome e a pasta de cada sessão passam por aqui e são descartados, salvo a
// descrição nos projetos em que ela foi ligada.

import { exec } from 'node:child_process';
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

export function traduzir(saida: string, config: Config): ItemListado[] {
  let lista: unknown;
  // O erro do JSON.parse cita o texto, que pode ter o nome de uma conversa.
  try { lista = JSON.parse(saida); } catch { throw new Error('formato inesperado'); }
  if (!Array.isArray(lista)) throw new Error('formato inesperado');
  return lista.flatMap((bruto: unknown): ItemListado[] => {
    if (typeof bruto !== 'object' || bruto === null) return [];
    const s = bruto as Record<string, unknown>;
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

export function consultar(): Promise<string> {
  // exec, e não execFile: no Windows o claude pode ser um .cmd. O comando é fixo.
  return new Promise((resolver, rejeitar) => {
    const filho = exec('claude agents --json', { timeout: PRAZO_MS, windowsHide: true }, (erro, saida) => {
      if (erro) rejeitar(new Error('o comando "claude agents --json" falhou'));
      else resolver(saida);
    });
    filho.stdin?.end();
  });
}
