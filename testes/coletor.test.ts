import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { pastasIgnoradas, traduzir } from '../src/listagem.ts';
import { apelidar, filtrar, type Config } from '../src/regras.ts';
import { abrirColetor, chaveDaTela, type Coletor } from '../src/servidor.ts';

const pastaProjeto = '/obras/loja';
const config: Config = {
  porta: 0, token: 'k'.repeat(64), avulsas: false,
  projetos: [{ pasta: pastaProjeto, apelido: 'Loja', descricao: false }],
};
const FILTRO = fileURLToPath(new URL('../src/filtro.ts', import.meta.url));
let coletor: Coletor;
let listagem = '[]';
before(async () => { coletor = await abrirColetor({ lerConfig: () => config, consultarListagem: async () => listagem }); });
after(() => coletor.fechar());

interface Pedido { metodo?: string; caminho?: string; cabecalhos?: Record<string, string>; corpo?: string }
function pedir({ metodo = 'GET', caminho = '/', cabecalhos = {}, corpo }: Pedido) {
  return new Promise<{ codigo: number; cabecalhos: http.IncomingHttpHeaders; corpo: string }>((resolver, rejeitar) => {
    const p = http.request({ host: '127.0.0.1', port: coletor.porta, path: caminho, method: metodo, headers: cabecalhos }, (r) => {
      let texto = '';
      r.on('data', (d) => { texto += d; });
      r.on('end', () => resolver({ codigo: r.statusCode ?? 0, cabecalhos: r.headers, corpo: texto }));
    });
    p.on('error', rejeitar);
    p.end(corpo);
  });
}
const biscoito = () => ({ cookie: `oficina-${coletor.porta}=${chaveDaTela(config.token)}` });
const aviso = (extra = {}) => filtrar(
  { hook_event_name: 'UserPromptSubmit', session_id: 'x' }, pastaProjeto, config, Date.now(),
) && JSON.stringify({ ...filtrar({ hook_event_name: 'UserPromptSubmit', session_id: 'x' }, pastaProjeto, config, Date.now()), ...extra });
const enviar = (corpo: string, cabecalhos: Record<string, string> = {}) => pedir({
  metodo: 'POST', caminho: '/eventos', corpo,
  cabecalhos: { 'content-type': 'application/json', authorization: `Bearer ${config.token}`, ...cabecalhos },
});

test('a tela exige a chave e o endereço certo', async () => {
  assert.equal((await pedir({})).codigo, 401);
  assert.equal((await pedir({ caminho: '/vivo' })).codigo, 401);
  assert.equal((await pedir({ caminho: '/?chave=errada' })).codigo, 401);
  const entrada = await pedir({ caminho: `/?chave=${chaveDaTela(config.token)}` });
  assert.equal(entrada.codigo, 302);
  assert.match(String(entrada.cabecalhos['set-cookie']), /HttpOnly; SameSite=Strict/);
  const tela = await pedir({ cabecalhos: biscoito() });
  assert.equal(tela.codigo, 200);
  assert.match(String(tela.cabecalhos['content-security-policy']), /default-src 'none'/);
});

test('site de fora não lê nem escreve', async () => {
  assert.equal((await pedir({ cabecalhos: { ...biscoito(), host: 'site-ruim.com' } })).codigo, 403);
  assert.equal((await pedir({ cabecalhos: { ...biscoito(), origin: 'https://site-ruim.com' } })).codigo, 403);
  assert.equal((await enviar(aviso()!, { origin: 'https://site-ruim.com' })).codigo, 403);
});

test('o coletor recusa aviso sem token, com campo a mais, grande ou quebrado', async () => {
  assert.equal((await enviar(aviso()!, { authorization: 'Bearer nada' })).codigo, 401);
  assert.equal((await enviar(aviso()!, { authorization: `Bearer ${chaveDaTela(config.token)}` })).codigo, 401);
  assert.equal((await enviar(aviso()!, { 'content-type': 'text/plain' })).codigo, 415);
  assert.equal((await enviar(aviso({ comando: 'x' })!)).codigo, 400);
  assert.equal((await enviar('{')).codigo, 400);
  assert.equal((await enviar(' '.repeat(5000))).codigo, 413);
  assert.equal(coletor.oficina.retrato().length, 0);
});

test('não há outra porta de entrada', async () => {
  assert.equal((await pedir({ metodo: 'POST', cabecalhos: biscoito() })).codigo, 405);
  assert.equal((await pedir({ metodo: 'DELETE', caminho: '/eventos', cabecalhos: biscoito() })).codigo, 405);
  assert.equal((await pedir({ caminho: '/../package.json', cabecalhos: biscoito() })).codigo, 404);
});

test('aviso aceito chega à tela aberta', async () => {
  const recebido = new Promise<string>((resolver) => {
    http.get({ host: '127.0.0.1', port: coletor.porta, path: '/vivo', headers: biscoito() }, (r) => {
      let texto = '';
      r.on('data', (d) => { texto += d; if (texto.includes('"trabalhando"')) { r.destroy(); resolver(texto); } });
      if (r.statusCode === 200) void enviar(aviso()!);
    });
  });
  assert.match(await recebido, /"projeto":"Loja"/);
});

// ---------- listagem ----------

const listada = (extra = {}) => JSON.stringify([{
  pid: 1, cwd: pastaProjeto, kind: 'interactive', startedAt: 1, sessionId: 'x', name: 'Nome secreto', status: 'busy', ...extra,
}]);

test('a listagem descarta nome e pasta, e só dá descrição se ligada', () => {
  const [item] = traduzir(listada(), config);
  assert.deepEqual(item, { sessao: apelidar('x', config.token), projeto: 'Loja', descricao: null, estado: 'trabalhando', motivo: null });
  const comDescricao = { ...config, projetos: [{ pasta: pastaProjeto, apelido: 'Loja', descricao: true }] };
  assert.equal(traduzir(listada(), comDescricao)[0]?.descricao, 'Nome secreto');
  assert.deepEqual(traduzir(listada({ cwd: '/outra' }), config), []);
});

test('a listagem entende espera e tolera novidades', () => {
  const [espera] = traduzir(listada({ status: 'waiting', waitingFor: 'permission prompt' }), config);
  assert.deepEqual([espera?.estado, espera?.motivo], ['esperando', 'permissao']);
  assert.equal(traduzir(listada({ status: 'novidade' }), config)[0]?.estado, null);
  assert.deepEqual(traduzir('[null, 3, {}]', config), []);
  assert.throws(() => traduzir('{}', config));
  assert.throws(() => traduzir('segredo do cliente', config), (e: Error) => !e.message.includes('segredo'));
});

test('texto extra em volta da lista não atrapalha, e pastas de fora são contadas', () => {
  assert.equal(traduzir(`Aviso: [nova versão]\n${listada()}\nFim`, config).length, 1);
  assert.deepEqual(pastasIgnoradas(listada({ cwd: '/outra' }), config), ['/outra']);
  assert.deepEqual(pastasIgnoradas(listada(), config), []);
});

test('percebe quando o Claude trabalha e nenhum aviso chega', async () => {
  const falas: string[] = [];
  let lista = listada({ status: 'busy' });
  const outro = await abrirColetor({
    lerConfig: () => config, consultarListagem: async () => lista, avisar: (t) => falas.push(t),
    ritmo: { movimentada: 10, calma: 10, cautela: 10, relogio: 1_000 },
  });
  const algumasRodadas = () => new Promise((r) => { setTimeout(r, 120); });
  try {
    // Já trabalhava quando a Oficina abriu: o aviso pode ter saído antes.
    await algumasRodadas();
    assert.deepEqual(falas, []);
    lista = listada({ status: 'idle' });
    await algumasRodadas();
    assert.deepEqual(falas, []);
    lista = listada({ status: 'busy' });
    await algumasRodadas();
    assert.equal(falas.length, 1);
    assert.match(falas[0]!, /nenhum aviso/);
  } finally { await outro.fechar(); }
});

// ---------- filtro como processo, do jeito que o Claude chama ----------

function rodarFiltro(entrada: string, casa: string, ambiente: Record<string, string> = {}) {
  return new Promise<{ codigo: number | null; ruido: string; ms: number }>((resolver) => {
    const inicio = performance.now();
    const f = spawn(process.execPath, ['--no-warnings', FILTRO], {
      env: { ...process.env, OFICINA_CASA: casa, CLAUDE_PROJECT_DIR: '', ...ambiente },
    });
    let ruido = '';
    f.stdout.on('data', (d) => { ruido += d; });
    f.stderr.on('data', (d) => { ruido += d; });
    f.on('close', (codigo) => resolver({ codigo, ruido, ms: performance.now() - inicio }));
    f.stdin.end(entrada);
  });
}
const casaCom = (texto: string) => {
  const casa = fs.mkdtempSync(path.join(os.tmpdir(), 'oficina-João-'));
  fs.writeFileSync(path.join(casa, 'config.json'), texto);
  return casa;
};
const bruto = (extra = {}) => JSON.stringify({
  hook_event_name: 'PermissionRequest', session_id: 'filtro', cwd: pastaProjeto, tool_name: 'Bash', tool_input: { command: 'ISCA' }, ...extra,
});
const visto = () => coletor.oficina.retrato().find((s) => s.id === apelidar('filtro', config.token));

test('o filtro entrega o aviso e nada mais', async () => {
  const casa = casaCom(JSON.stringify({ ...config, porta: coletor.porta }));
  const desligado = await rodarFiltro(bruto({ cwd: '/outra' }), casa);
  assert.equal(desligado.codigo, 0);
  assert.equal(visto(), undefined);
  const { codigo, ruido } = await rodarFiltro(bruto(), casa);
  assert.deepEqual([codigo, ruido], [0, '']);
  assert.equal(visto()?.estado, 'esperando');
  assert.ok(!JSON.stringify(coletor.oficina.retrato()).includes('ISCA'));
});

test('a pasta do projeto vale mais que um cd do agente', async () => {
  const casa = casaCom(JSON.stringify({ ...config, porta: coletor.porta }));
  await rodarFiltro(bruto({ hook_event_name: 'Stop', cwd: '/outra' }), casa, { CLAUDE_PROJECT_DIR: pastaProjeto });
  assert.equal(visto()?.estado, 'descansando');
});

test('o filtro fica calado quando algo dá errado', async () => {
  const travado = net.createServer(() => {}).listen(0, '127.0.0.1');
  await new Promise((r) => { travado.once('listening', r); });
  const { port } = travado.address() as net.AddressInfo;
  const casos = await Promise.all([
    rodarFiltro('isto não é json', casaCom(JSON.stringify(config))),
    rodarFiltro('null', casaCom(JSON.stringify(config))),
    rodarFiltro(bruto(), casaCom('{quebrado')),
    rodarFiltro(bruto(), '/pasta/que/nao/existe'),
    rodarFiltro(bruto(), casaCom(JSON.stringify({ ...config, porta: 1 }))),
    rodarFiltro(bruto(), casaCom(JSON.stringify({ ...config, porta: port }))),
  ]);
  travado.close();
  for (const [i, c] of casos.entries()) {
    assert.deepEqual([c.codigo, c.ruido], [0, ''], `caso ${i}`);
    assert.ok(c.ms < 3000, `caso ${i} demorou ${c.ms} ms`);
  }
});
