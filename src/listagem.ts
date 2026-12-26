// Consulta `claude agents --json`, a listagem oficial das sessões abertas.
// O nome e a pasta de cada sessão passam por aqui e são descartados, salvo a
// descrição nos projetos em que ela foi ligada.

import { exec, execFile, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Estado, ItemListado, Motivo } from './estado.ts';
import { apelidar, grupoDaPasta, type Config } from './regras.ts';

const PRAZO_MS = 20_000;
/** Tempo para a resposta acabar de chegar depois que o comando já saiu. */
const FOLGA_MS = 1_000;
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

interface Ajustes {
  prazo?: number;
  /** Chamado quando o Claude sai, mas deixa um processo dele segurando a resposta. */
  aoPrender?: () => void;
}

const noWindows = process.platform === 'win32';

function encerrar(filho: ChildProcess) {
  // No Windows, encerrar só o cmd.exe deixaria o claude rodando sozinho a cada consulta.
  if (noWindows) execFile('taskkill', ['/pid', String(filho.pid), '/T', '/F'], { windowsHide: true }, (erro) => { if (erro) filho.kill(); });
  else filho.kill();
}

function executar(programa: string, { prazo = PRAZO_MS, aoPrender }: Ajustes): Promise<string> {
  // exec, e não execFile: no Windows o claude pode ser um .cmd. O comando é fixo.
  return new Promise((resolver, rejeitar) => {
    let folga: NodeJS.Timeout | undefined;
    // Fora do Windows, o "exec" do shell faz o claude tomar o lugar dele e poder ser encerrado.
    const filho = exec(`${noWindows ? '' : 'exec '}${programa} agents --json`, { windowsHide: true }, (erro, saida, reclamacao) => {
      clearTimeout(limite);
      clearTimeout(folga);
      if (!erro) return resolver(saida);
      const sumiu = [127, 9009].includes(Number(erro.code)) || /not found|recogni[sz]ed|reconhecido/i.test(reclamacao);
      rejeitar(new ErroDaListagem(sumiu ? 'nao-encontrado' : 'falhou', reclamacao.trim().slice(0, 300)));
    });
    const soltar = () => { filho.stdout?.destroy(); filho.stderr?.destroy(); };
    // Responde já no prazo, sem depender de o programa travado aceitar ser encerrado.
    const limite = setTimeout(() => { rejeitar(new ErroDaListagem('demorou')); encerrar(filho); soltar(); }, prazo);
    // No Windows, o Claude às vezes sai e esquece um git que segura a resposta:
    // github.com/anthropics/claude-code/issues/101182. Ela já chegou, então não esperamos por ele.
    filho.on('exit', () => {
      clearTimeout(limite);
      folga = setTimeout(() => { aoPrender?.(); soltar(); }, FOLGA_MS);
    });
    filho.stdin?.end();
  });
}

/** Onde o instalador do Claude Code costuma deixar o programa, se ele não estiver no PATH. */
const conhecidos = () => [
  path.join(os.homedir(), '.local', 'bin', process.platform === 'win32' ? 'claude.exe' : 'claude'),
  ...(process.env.APPDATA ? [path.join(process.env.APPDATA, 'npm', 'claude.cmd')] : []),
].filter((p) => fs.existsSync(p) && !/["$`%]/.test(p)).map((p) => `"${p}"`);

export async function consultar(ajustes: Ajustes = {}): Promise<string> {
  let ultima: unknown;
  for (const programa of ['claude', ...conhecidos()]) {
    try { return await executar(programa, ajustes); } catch (erro) {
      ultima = erro;
      if (!(erro instanceof ErroDaListagem) || erro.falha !== 'nao-encontrado') throw erro;
    }
  }
  throw ultima;
}
