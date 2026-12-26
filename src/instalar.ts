// Liga e desliga os hooks da Oficina na configuração do usuário do Claude Code.
// Só mexe nas entradas que têm a nossa marca e guarda uma cópia antes.

import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EVENTOS, gravarInteiro, type NomeEvento } from './regras.ts';

const MARCA = '--oficina-do-zelador';
// Estes esperam o filtro terminar: o Claude pode fechar antes de um aviso solto sair.
const ESPERADOS = new Set<NomeEvento>(['Stop', 'StopFailure', 'SessionEnd']);

type Objeto = Record<string, unknown>;
const ehObjeto = (v: unknown): v is Objeto => typeof v === 'object' && v !== null && !Array.isArray(v);

export const arquivoDoClaude = () =>
  path.join(process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude'), 'settings.json');

export interface Comando { command: string; args: string[] }

export function comandoDoFiltro(): Comando {
  // Programa e argumentos separados: o Claude chama o Node direto, sem Git Bash nem
  // PowerShell, e funciona mesmo se o app do Claude não souber onde o Node está.
  return {
    command: fs.realpathSync(process.execPath),
    args: ['--no-warnings', fileURLToPath(new URL('./filtro.ts', import.meta.url)), MARCA],
  };
}

export function semOficina(ajustes: Objeto): Objeto {
  if (!ehObjeto(ajustes.hooks)) return ajustes;
  // O segundo caso é o formato antigo, com tudo em um texto só.
  const nosso = (h: unknown) => ehObjeto(h) && ((Array.isArray(h.args) && h.args.includes(MARCA))
    || (typeof h.command === 'string' && h.command.endsWith(MARCA)));
  const hooks = Object.fromEntries(Object.entries(ajustes.hooks).flatMap(([evento, grupos]) => {
    if (!Array.isArray(grupos)) return [[evento, grupos]];
    const restantes = grupos.flatMap((g: unknown) => {
      if (!ehObjeto(g) || !Array.isArray(g.hooks) || !g.hooks.some(nosso)) return [g];
      const outros = g.hooks.filter((h) => !nosso(h));
      return outros.length > 0 ? [{ ...g, hooks: outros }] : [];
    });
    return restantes.length > 0 || grupos.length === 0 ? [[evento, restantes]] : [];
  }));
  const { hooks: _antigos, ...resto } = ajustes;
  return Object.keys(hooks).length > 0 ? { ...ajustes, hooks } : resto;
}

export function comOficina(ajustes: Objeto, comando: Comando): Objeto {
  const limpos = semOficina(ajustes);
  if (limpos.hooks !== undefined && !ehObjeto(limpos.hooks)) throw new Error('"hooks" tem um formato inesperado');
  const hooks: Objeto = { ...limpos.hooks };
  for (const evento of EVENTOS) {
    const atuais = hooks[evento] ?? [];
    if (!Array.isArray(atuais)) throw new Error(`"hooks.${evento}" tem um formato inesperado`);
    const nosso = { type: 'command', ...comando, timeout: 5, ...(ESPERADOS.has(evento) ? {} : { async: true }) };
    hooks[evento] = [...atuais, { hooks: [nosso] }];
  }
  return { ...limpos, hooks };
}

export type Avisos = 'ligados' | 'desligados' | 'outra-pasta' | 'ilegivel';

/** Diz se os hooks da Oficina estão ligados e apontam para esta pasta. */
export function situacaoDosAvisos(): Avisos {
  if (!fs.existsSync(arquivoDoClaude())) return 'desligados';
  let ajustes: unknown;
  try { ajustes = JSON.parse(fs.readFileSync(arquivoDoClaude(), 'utf8').replace(/^\uFEFF/, '')); } catch { return 'ilegivel'; }
  if (!ehObjeto(ajustes)) return 'ilegivel';
  if (JSON.stringify(semOficina(ajustes)) === JSON.stringify(ajustes)) return 'desligados';
  // Refazer a instalação e nada mudar quer dizer que ela está completa e é desta pasta.
  const refeito = comOficina(ajustes, comandoDoFiltro());
  const hooks = (a: Objeto) => JSON.stringify(Object.entries(a.hooks as Objeto).sort(([x], [y]) => x.localeCompare(y)));
  return hooks(refeito) === hooks(ajustes) ? 'ligados' : 'outra-pasta';
}

/** Aplica a mudança e devolve o caminho da cópia, ou null se não havia nada para copiar. */
export function mudarAjustes(mudar: (ajustes: Objeto) => Objeto): string | null {
  const pedido = arquivoDoClaude();
  const existe = fs.existsSync(pedido);
  // Se for um atalho para outro lugar, grava no destino e mantém o atalho.
  const arquivo = existe ? fs.realpathSync(pedido) : pedido;
  let ajustes: unknown = {};
  if (existe) {
    const texto = fs.readFileSync(arquivo, 'utf8').replace(/^\uFEFF/, '');
    try { ajustes = texto.trim() === '' ? {} : JSON.parse(texto); } catch {
      throw new Error(`${arquivo} não é um JSON válido. Não mexi em nada.`);
    }
  }
  if (!ehObjeto(ajustes)) throw new Error(`${arquivo} tem um formato inesperado. Não mexi em nada.`);
  const novos = mudar(ajustes);
  if (JSON.stringify(novos) === JSON.stringify(ajustes)) return null;
  let copia: string | null = null;
  if (existe) {
    copia = `${arquivo}.antes-da-oficina-${Date.now()}-${randomBytes(3).toString('hex')}`;
    fs.copyFileSync(arquivo, copia, fs.constants.COPYFILE_EXCL);
  } else fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  gravarInteiro(arquivo, novos);
  return copia;
}
