// Oficina do Zelador: provas P1 e P2 (descartável, não é código do produto).
//
//   node prova.mjs          roda as provas e grava relatorio-prova.json ao lado
//   node prova.mjs --hook   modo interno: é o filtro chamado pelos hooks de teste
//
// Não altera suas configurações do Claude Code: os hooks valem só para as duas
// execuções de teste, numa pasta temporária. Faz duas chamadas curtas ao Claude.

import { spawn } from 'node:child_process';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = fileURLToPath(import.meta.url);
const LIMITE_ENVIO_MS = 400;

const EVENTOS = [
  'SessionStart', 'SessionEnd', 'UserPromptSubmit', 'Stop', 'PreToolUse', 'PostToolUse',
  'PostToolUseFailure', 'PermissionRequest', 'Notification', 'SubagentStart', 'SubagentStop',
];
const CATEGORIAS = {
  Read: 'ler', Grep: 'ler', Glob: 'ler', Edit: 'editar', Write: 'editar', NotebookEdit: 'editar',
  Bash: 'terminal', PowerShell: 'terminal', WebFetch: 'web', WebSearch: 'web',
  Agent: 'delegar', Task: 'delegar',
};
const TIPOS = new Set(['Explore', 'Plan', 'general-purpose', 'claude']);
const CAMPOS = ['v', 'id', 'origem', 'sessao', 'agente', 'tipoAgente', 'evento', 'ferramenta', 'quando'];

// ---------- filtro ----------

function filtrar(bruto, chave) {
  if (!EVENTOS.includes(bruto.hook_event_name)) return null;
  const apelido = (valor) =>
    valor ? createHmac('sha256', chave).update(String(valor)).digest('hex').slice(0, 16) : null;
  return {
    v: 1,
    id: randomUUID(),
    origem: process.env.CLAUDE_CODE_REMOTE === 'true' ? 'nuvem' : 'local',
    sessao: apelido(bruto.session_id),
    agente: apelido(bruto.agent_id),
    tipoAgente: bruto.agent_type ? (TIPOS.has(bruto.agent_type) ? bruto.agent_type : 'outro') : null,
    evento: bruto.hook_event_name,
    ferramenta: bruto.tool_name
      ? (Object.hasOwn(CATEGORIAS, bruto.tool_name) ? CATEGORIAS[bruto.tool_name] : 'outra')
      : null,
    quando: new Date().toISOString(),
  };
}

async function lerEntrada() {
  const partes = [];
  for await (const parte of process.stdin) partes.push(parte);
  return Buffer.concat(partes).toString('utf8');
}

function enviar(evento, porta, token) {
  return new Promise((resolver) => {
    const corpo = JSON.stringify(evento);
    const pedido = http.request({
      host: '127.0.0.1', port: porta, path: '/eventos', method: 'POST',
      headers: {
        'content-type': 'application/json', 'content-length': Buffer.byteLength(corpo),
        authorization: `Bearer ${token}`,
      },
    }, (resposta) => { resposta.resume(); resposta.on('end', resolver); });
    // Prazo total, e não de inatividade: vale também para um coletor travado.
    setTimeout(() => { pedido.destroy(); resolver(); }, LIMITE_ENVIO_MS);
    pedido.on('error', resolver);
    pedido.end(corpo);
  });
}

async function modoHook() {
  // Falhar em silêncio é o requisito: um erro aqui nunca pode chegar ao agente.
  try {
    const texto = await lerEntrada();
    const { OFICINA_PORTA, OFICINA_TOKEN, OFICINA_ISCA, OFICINA_CONTROLE } = process.env;
    // Controle do teste: registra que a isca passou por aqui, senão "não vazou" não provaria nada.
    if (OFICINA_CONTROLE && OFICINA_ISCA && texto.includes(OFICINA_ISCA)) {
      fs.appendFileSync(OFICINA_CONTROLE, '1');
    }
    const evento = filtrar(JSON.parse(texto), OFICINA_TOKEN);
    if (evento) await enviar(evento, Number(OFICINA_PORTA), OFICINA_TOKEN);
  } catch { /* de propósito */ }
  process.exit(0);
}

// ---------- apoio às provas ----------

function rodar(comando, args, { entrada = '', prazo = 180_000, shell = false, ...opcoes } = {}) {
  return new Promise((resolver) => {
    const inicio = performance.now();
    const filho = spawn(comando, args, { ...opcoes, shell, windowsHide: true });
    let saida = '';
    let erro = '';
    const relogio = setTimeout(() => filho.kill(), prazo);
    const fim = (codigo) => {
      clearTimeout(relogio);
      resolver({ codigo, saida, erro, ms: Math.round(performance.now() - inicio) });
    };
    filho.stdout.on('data', (d) => { saida += d; });
    filho.stderr.on('data', (d) => { erro += d; });
    filho.stdin.on('error', () => {});
    filho.on('error', (e) => { erro += e.message; fim(-1); });
    filho.on('close', fim);
    filho.stdin.end(entrada);
  });
}

// No Windows o claude pode ser um .cmd, que só abre pelo shell.
const claude = (args, opcoes) =>
  rodar('claude', args, { shell: process.platform === 'win32', ...opcoes });

function abrirColetor(token, { travado = false } = {}) {
  const corpos = [];
  const servidor = http.createServer((pedido, resposta) => {
    let corpo = '';
    pedido.on('data', (d) => { corpo += d; });
    pedido.on('end', () => {
      if (travado) return;
      const aceito = pedido.headers.authorization === `Bearer ${token}`;
      if (aceito) corpos.push(corpo);
      resposta.writeHead(aceito ? 204 : 401).end();
    });
  });
  return new Promise((resolver, rejeitar) => {
    servidor.on('error', rejeitar);
    servidor.listen(0, '127.0.0.1', () => resolver({
      corpos,
      porta: servidor.address().port,
      fechar: () => new Promise((ok) => { servidor.close(ok); servidor.closeAllConnections(); }),
    }));
  });
}

const mediana = (n) => [...n].sort((a, b) => a - b)[Math.floor(n.length / 2)];
const contar = (itens) => itens.reduce((t, i) => ({ ...t, [i]: (t[i] ?? 0) + 1 }), {});

async function medirFiltro(porta, token) {
  const entrada = JSON.stringify({
    hook_event_name: 'PreToolUse', session_id: 'x', tool_name: 'Read', tool_input: { file_path: 'y' },
  });
  const voltas = [];
  for (let i = 0; i < 7; i += 1) {
    voltas.push(await rodar(process.execPath, [AQUI, '--hook'], {
      entrada, env: { ...process.env, OFICINA_PORTA: String(porta), OFICINA_TOKEN: token },
    }));
  }
  return {
    medianaMs: mediana(voltas.map((v) => v.ms)),
    piorMs: Math.max(...voltas.map((v) => v.ms)),
    sempreSaiuComSucesso: voltas.every((v) => v.codigo === 0),
    semNenhumaSaida: voltas.every((v) => v.saida === '' && v.erro === ''),
  };
}

function gravarAjustes(pasta, nome, { assincrono }) {
  const comando = `node "${AQUI.replaceAll('\\', '/')}" --hook`;
  const hooks = Object.fromEntries(EVENTOS.map((evento) => {
    // Os de encerramento ficam síncronos: o processo pode sair antes de um assíncrono terminar.
    const solto = assincrono && !['Stop', 'SessionEnd'].includes(evento);
    return [evento, [{ hooks: [{ type: 'command', command: comando, timeout: 5, ...(solto && { async: true }) }] }]];
  }));
  fs.writeFileSync(path.join(pasta, nome), JSON.stringify({ hooks }));
}

function resumirLista(resultado) {
  try {
    const lista = JSON.parse(resultado.saida);
    return {
      funciona: true,
      sessoes: lista.length,
      porTipo: contar(lista.map((s) => String(s.kind))),
      porStatus: contar(lista.map((s) => String(s.status ?? s.state))),
      campos: [...new Set(lista.flatMap(Object.keys))].sort(),
      ms: resultado.ms,
    };
  } catch {
    return { funciona: false, codigo: resultado.codigo };
  }
}

// ---------- provas ----------

async function provar() {
  const versao = await claude(['--version'], { prazo: 30_000 });
  if (versao.codigo !== 0) {
    console.error('Não encontrei o comando "claude" neste terminal. Instale ou abra o terminal onde ele funciona.');
    process.exit(1);
  }

  const token = randomBytes(24).toString('hex');
  const isca = `ISCA-${randomBytes(6).toString('hex')}`;
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'oficina-prova-'));
  const controle = path.join(pasta, 'controle.txt');
  fs.writeFileSync(path.join(pasta, 'bilhete.txt'), `Texto secreto de teste: ${isca}\n`);
  gravarAjustes(pasta, 'assincrono.json', { assincrono: true });
  gravarAjustes(pasta, 'sincrono.json', { assincrono: false });

  const relatorio = {
    sistema: `${os.platform()} ${os.release()}`,
    wsl: /microsoft/i.test(os.release()),
    node: process.version,
    claude: versao.saida.trim(),
  };

  console.log('1/5 Tempo do filtro, com o coletor ligado, desligado e travado...');
  const ligado = await abrirColetor(token);
  const travado = await abrirColetor(token, { travado: true });
  const morto = await abrirColetor(token);
  await morto.fechar();
  relatorio.filtro = {
    coletorLigado: await medirFiltro(ligado.porta, token),
    coletorDesligado: await medirFiltro(morto.porta, token),
    coletorTravado: await medirFiltro(travado.porta, token),
  };
  await travado.fechar();
  ligado.corpos.length = 0;

  console.log('2/5 Listagem de sessões (P2)...');
  relatorio.listagem = resumirLista(await claude(['agents', '--json'], { prazo: 30_000 }));

  const pedir = (ajustes, porta, entrada, ferramentas) => claude(
    ['-p', '--model', 'haiku', '--settings', ajustes, '--allowedTools', ferramentas],
    {
      cwd: pasta, entrada,
      env: {
        ...process.env, OFICINA_PORTA: String(porta), OFICINA_TOKEN: token,
        OFICINA_ISCA: isca, OFICINA_CONTROLE: controle,
      },
    },
  );

  console.log('3/5 Claude com hooks e um subagente (pode levar um ou dois minutos)...');
  const comColetor = await pedir('assincrono.json', ligado.porta,
    `Codigo ${isca}. Use a ferramenta Agent com o tipo Explore para ler bilhete.txt nesta pasta e depois responda so: pronto.`,
    'Read,Agent,Task');
  await new Promise((ok) => { setTimeout(ok, 1500); });
  await ligado.fechar();

  console.log('4/5 Claude com o coletor desligado...');
  const semColetor = await pedir('sincrono.json', morto.porta, 'Responda so: pronto.', 'Read');

  console.log('5/5 Conferindo vazamentos...');
  const tudo = ligado.corpos.join('\n');
  const eventos = ligado.corpos.map((c) => JSON.parse(c));
  const proibidos = [isca, 'bilhete', path.basename(pasta), os.userInfo().username]
    .filter((p) => p.length > 3);
  relatorio.hooks = {
    claudeTerminou: comColetor.codigo === 0,
    ms: comColetor.ms,
    porEvento: contar(eventos.map((e) => e.evento)),
    porFerramenta: contar(eventos.filter((e) => e.ferramenta).map((e) => e.ferramenta)),
    sessoesDistintas: new Set(eventos.map((e) => e.sessao)).size,
    subagentesDistintos: new Set(eventos.filter((e) => e.agente).map((e) => e.agente)).size,
    eventosDentroDeSubagente: eventos.filter((e) => e.agente).length,
    foraDeOrdemNaChegada: eventos.filter((e, i) => i > 0 && e.quando < eventos[i - 1].quando).length,
  };
  relatorio.coletorDesligado = { claudeTerminou: semColetor.codigo === 0, ms: semColetor.ms };
  relatorio.vazamento = {
    vezesQueAIscaPassouPeloFiltro: fs.existsSync(controle) ? fs.statSync(controle).size : 0,
    termosProibidosEncontrados: proibidos.filter((p) => tudo.includes(p)).length,
    soCamposPermitidos: eventos.every((e) => Object.keys(e).every((c) => CAMPOS.includes(c))),
  };

  const { filtro, hooks, vazamento, listagem, coletorDesligado } = relatorio;
  const medidas = Object.values(filtro);
  relatorio.veredito = {
    P1_hooksDisparam: hooks.claudeTerminou && ['SessionStart', 'PreToolUse', 'Stop']
      .every((e) => hooks.porEvento[e] > 0),
    P1_subagentesIdentificados: hooks.subagentesDistintos > 0,
    P1_nuncaAtrapalha: coletorDesligado.claudeTerminou
      && medidas.every((m) => m.sempreSaiuComSucesso && m.semNenhumaSaida),
    P1_nadaVaza: vazamento.vezesQueAIscaPassouPeloFiltro > 0 && eventos.length > 0
      && vazamento.termosProibidosEncontrados === 0 && vazamento.soCamposPermitidos,
    P2_listagemFunciona: listagem.funciona,
  };

  const destino = path.join(path.dirname(AQUI), 'relatorio-prova.json');
  fs.writeFileSync(destino, `${JSON.stringify(relatorio, null, 2)}\n`);
  fs.rmSync(pasta, { recursive: true, force: true });
  console.log(`\n${JSON.stringify(relatorio, null, 2)}\n\nRelatório salvo em ${destino}`);
  if (!hooks.claudeTerminou || !coletorDesligado.claudeTerminou) {
    // Só na tela: a mensagem de erro pode ter dado pessoal, então não entra no relatório.
    const falhou = hooks.claudeTerminou ? semColetor : comColetor;
    console.error('\nO Claude não terminou um dos testes:', (falhou.erro || falhou.saida).slice(0, 500));
  }
}

if (process.argv.includes('--hook')) await modoHook();
else await provar();
