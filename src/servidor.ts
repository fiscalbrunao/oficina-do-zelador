// Coletor: recebe os avisos do filtro e mostra a oficina no navegador.
// Só escuta em 127.0.0.1 e não tem nenhum caminho de volta até os agentes.

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';
import { Oficina, type Estado, type ItemListado } from './estado.ts';
import { situacaoDosAvisos } from './instalar.ts';
import { consultar, ErroDaListagem, pastasIgnoradas, traduzir, type Falha } from './listagem.ts';
import { validarEvento, type Config } from './regras.ts';

const TAMANHO_MAXIMO = 4096;
const RITMO = { movimentada: 5_000, calma: 15_000, cautela: 30_000, relogio: 1_000 } as const;
const ARQUIVOS = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/desenho.js', ['desenho.js', 'text/javascript; charset=utf-8']],
  ['/canto.js', ['canto.js', 'text/javascript; charset=utf-8']],
  ['/folga.js', ['folga.js', 'text/javascript; charset=utf-8']],
  ['/icone.svg', ['icone.svg', 'image/svg+xml']],
  ['/estilo.css', ['estilo.css', 'text/css; charset=utf-8']],
] as const);
const PROTECOES = {
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cache-control': 'no-store',
};

const resumo = (texto: string) => createHash('sha256').update(texto).digest();
const iguais = (a: string, b: string) => timingSafeEqual(resumo(a), resumo(b));

/** Chave da tela: dá para ver, mas não para mandar avisos. */
export const chaveDaTela = (token: string) => createHmac('sha256', token).update('tela').digest('hex');

export interface Opcoes {
  /** Lida de novo a cada consulta, para mudanças valerem sem reiniciar. */
  lerConfig: () => Config;
  consultarListagem?: typeof consultar;
  ritmo?: { movimentada: number; calma: number; cautela: number; relogio: number };
  avisar?: (texto: string) => void;
}
export interface Coletor { porta: number; oficina: Oficina; fechar: () => Promise<void> }

export async function abrirColetor({ lerConfig, consultarListagem = consultar, avisar = () => {}, ritmo = RITMO }: Opcoes): Promise<Coletor> {
  const { porta: portaPedida, token } = lerConfig();
  const chave = chaveDaTela(token);
  const oficina = new Oficina();
  const telas = new Set<ServerResponse>();
  let porta = portaPedida;
  /** O que a tela precisa para explicar uma oficina vazia. */
  const saude = { avisos: situacaoDosAvisos(), falha: null as Falha | null, ignoradas: 0, ultimoAviso: null as number | null, mudos: false };
  // Conversa que começou a trabalhar com a Oficina aberta: o aviso dela tinha que ter chegado.
  let anteriores: Map<string, Estado | null> | null = null;
  let suspeita = false;
  const procurarMudos = (itens: ItemListado[]) => {
    // Só acusa na consulta seguinte, para dar tempo de um aviso atrasado chegar.
    if (suspeita && saude.ultimoAviso === null && !saude.mudos) {
      saude.mudos = true;
      avisar('O Claude está trabalhando, mas nenhum aviso dele chegou. Sigo só com a listagem.');
    }
    const antes = anteriores;
    const estavaParada = (id: string) => !antes?.has(id) || antes.get(id) === 'descansando';
    if (antes) suspeita ||= itens.some((i) => i.estado === 'trabalhando' && estavaParada(i.sessao));
    anteriores = new Map(itens.map((i) => [i.sessao, i.estado]));
  };
  /** O Claude deixou um processo para trás ao ser consultado: consultar menos. */
  let cautela = false;
  let falhasSeguidas = 0;
  let ultimo = '';

  const retrato = () => JSON.stringify({ saude, sessoes: oficina.retrato() });
  const publicar = () => {
    const dados = retrato();
    if (dados === ultimo) return;
    ultimo = dados;
    for (const tela of telas) tela.write(`data: ${dados}\n\n`);
  };

  const receber = (pedido: IncomingMessage, resposta: ServerResponse) => {
    const fim = (codigo: number) => {
      if (!resposta.headersSent) resposta.writeHead(codigo, { ...PROTECOES, connection: 'close' }).end();
    };
    if (!iguais(pedido.headers.authorization ?? '', `Bearer ${token}`)) return fim(401);
    if (pedido.headers['content-type'] !== 'application/json') return fim(415);
    const partes: Buffer[] = [];
    let tamanho = 0;
    pedido.on('data', (parte: Buffer) => {
      tamanho += parte.length;
      if (tamanho > TAMANHO_MAXIMO) { fim(413); pedido.destroy(); } else partes.push(parte);
    });
    pedido.on('end', () => {
      let valor: unknown;
      try { valor = JSON.parse(Buffer.concat(partes).toString('utf8')); } catch { return fim(400); }
      const evento = validarEvento(valor);
      if (!evento) return fim(400);
      if (saude.ultimoAviso === null) avisar('Primeiro aviso do Claude recebido.');
      saude.ultimoAviso = Date.now();
      saude.mudos = false;
      oficina.receber(evento, Date.now());
      publicar();
      fim(204);
    });
  };

  const transmitir = (pedido: IncomingMessage, resposta: ServerResponse) => {
    resposta.writeHead(200, { ...PROTECOES, 'content-type': 'text/event-stream' });
    resposta.write(`data: ${retrato()}\n\n`);
    telas.add(resposta);
    pedido.on('close', () => telas.delete(resposta));
  };

  const servidor = http.createServer((pedido, resposta) => {
    const negar = (codigo: number, texto = '') =>
      resposta.writeHead(codigo, { ...PROTECOES, 'content-type': 'text/plain; charset=utf-8' }).end(texto);
    const anfitriao = pedido.headers.host ?? '';
    // Sem isto, um site qualquer poderia apontar o domínio dele para 127.0.0.1.
    if (![`127.0.0.1:${porta}`, `localhost:${porta}`].includes(anfitriao)) return negar(403);
    if (pedido.headers.origin && pedido.headers.origin !== `http://${anfitriao}`) return negar(403);

    let url: URL;
    try { url = new URL(pedido.url ?? '/', `http://${anfitriao}`); } catch { return negar(400); }
    if (pedido.method === 'POST' && url.pathname === '/eventos') return receber(pedido, resposta);
    if (pedido.method !== 'GET') return negar(405);

    const biscoito = `oficina-${porta}`;
    const oferecida = url.searchParams.get('chave');
    if (oferecida !== null && iguais(oferecida, chave)) {
      return resposta.writeHead(302, {
        ...PROTECOES, location: '/',
        'set-cookie': `${biscoito}=${chave}; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000`,
      }).end();
    }
    const guardada = (pedido.headers.cookie ?? '').split(/;\s*/).find((c) => c.startsWith(`${biscoito}=`));
    if (!guardada || !iguais(guardada.slice(biscoito.length + 1), chave)) {
      return negar(401, 'Abra a Oficina pelo endereço que aparece no terminal.');
    }
    if (url.pathname === '/vivo') return transmitir(pedido, resposta);
    const arquivo = ARQUIVOS.get(url.pathname as '/');
    if (!arquivo) return negar(404);
    resposta.writeHead(200, { ...PROTECOES, 'content-type': arquivo[1] })
      .end(fs.readFileSync(fileURLToPath(new URL(`../tela/${arquivo[0]}`, import.meta.url))));
  });

  await new Promise<void>((resolver, rejeitar) => {
    servidor.once('error', rejeitar);
    servidor.listen(portaPedida, '127.0.0.1', resolver);
  });
  const endereco = servidor.address();
  if (endereco && typeof endereco === 'object') porta = endereco.port;

  let proxima: NodeJS.Timeout | undefined;
  let aberto = true;
  const rodada = async () => {
    const consultadaEm = Date.now();
    try {
      const saida = await consultarListagem({ aoPrender: () => { cautela = true; } });
      const config = lerConfig();
      const itens = traduzir(saida, config);
      oficina.conciliar(itens, consultadaEm, Date.now());
      procurarMudos(itens);
      saude.ignoradas = pastasIgnoradas(saida, config).length;
      if (saude.falha) avisar('A listagem do Claude voltou a funcionar.');
      saude.falha = null;
      falhasSeguidas = 0;
    } catch (erro) {
      falhasSeguidas += 1;
      // Uma falha isolada acontece, por exemplo enquanto o Claude se atualiza.
      if (falhasSeguidas === 2) {
        const falha = erro instanceof ErroDaListagem ? erro : new ErroDaListagem('falhou');
        saude.falha = falha.falha;
        avisar(`Não consegui listar as conversas do Claude (${falha.falha}). Sigo só com os avisos. ${falha.detalhe}`);
      }
    }
    saude.avisos = situacaoDosAvisos();
    publicar();
    if (aberto) proxima = setTimeout(rodada, cautela ? ritmo.cautela : oficina.movimentada ? ritmo.movimentada : ritmo.calma);
  };
  void rodada();
  const relogio = setInterval(() => { oficina.envelhecer(Date.now()); publicar(); }, ritmo.relogio);

  return {
    porta,
    oficina,
    fechar: () => {
      aberto = false;
      clearTimeout(proxima);
      clearInterval(relogio);
      return new Promise((resolver) => { servidor.close(() => resolver()); servidor.closeAllConnections(); });
    },
  };
}
