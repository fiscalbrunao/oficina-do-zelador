import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { arquivoDoClaude, comandoDoFiltro, comOficina, mudarAjustes, semOficina, situacaoDosAvisos } from './instalar.ts';
import { consultar, ErroDaListagem, pastasIgnoradas, traduzir } from './listagem.ts';
import { arquivoDaConfig, AVULSAS, configNova, gravarConfig, lerConfig, mesmaPasta, TAMANHO_APELIDO, type Config } from './regras.ts';
import { abrirColetor, chaveDaTela } from './servidor.ts';

const AJUDA = `Oficina do Zelador

  node src/principal.ts                                    abre a oficina
  node src/principal.ts --abrir                            idem, e já abre o navegador
  node src/principal.ts instalar                           liga os avisos no Claude Code
  node src/principal.ts remover                            desliga os avisos
  node src/principal.ts projeto <pasta> <apelido>          mostra um projeto
  node src/principal.ts projeto <pasta> <apelido> --descricao
                                                           idem, com o nome da conversa
  node src/principal.ts tirar <pasta>                      deixa de mostrar um projeto
  node src/principal.ts avulsas sim|nao                    conversas do app sem projeto
  node src/principal.ts conferir                           procura problemas
  node src/principal.ts lista                              o que está ligado

Não ligue projetos com dados pessoais ou de sistemas da empresa.`;

function configOuNova(): Config {
  if (fs.existsSync(arquivoDaConfig())) return lerConfig();
  const nova = configNova();
  gravarConfig(nova);
  return nova;
}

function mostrarLista({ avulsas, projetos }: Config) {
  console.log(`${AVULSAS}: ${avulsas ? 'ligadas' : 'desligadas'}`);
  for (const p of projetos) console.log(`${p.apelido}${p.descricao ? ' (com descrição)' : ''}: ${p.pasta}`);
  if (projetos.length === 0) console.log('Nenhum projeto ligado.');
}

function abrirNavegador(endereco: string) {
  const [programa, ...args] = process.platform === 'win32' ? ['rundll32', 'url.dll,FileProtocolHandler']
    : [process.platform === 'darwin' ? 'open' : 'xdg-open'];
  // Se não houver navegador, o endereço continua na tela.
  spawn(programa!, [...args, endereco], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

function ligarAvisos() {
  const copia = mudarAjustes((a) => comOficina(a, comandoDoFiltro()));
  console.log(`Avisos ligados em ${arquivoDoClaude()}`);
  if (copia) console.log(`Cópia do arquivo anterior: ${copia}`);
  console.log('Valem para as próximas conversas do Claude Code.');
}

async function perguntar(texto: string): Promise<boolean> {
  if (!process.stdin.isTTY) return false;
  const leitor = createInterface({ input: process.stdin, output: process.stdout });
  try { return /^s/i.test((await leitor.question(`${texto} (S/N) `)).trim()); } finally { leitor.close(); }
}

const EXPLICACOES = {
  'nao-encontrado': 'não achei o programa "claude" neste PC',
  demorou: 'o comando demorou mais de 20 segundos',
  formato: 'a resposta veio num formato que não conheço',
  falhou: 'o comando deu erro',
};

/** Procura o que deixaria a oficina vazia. Com `corrigir`, arruma o que puder. */
async function conferir(corrigir: boolean) {
  const config = configOuNova();
  const avisos = situacaoDosAvisos();
  if (avisos === 'ligados') console.log('[ok] Avisos do Claude ligados.');
  else if (avisos === 'ilegivel') console.log(`[!!] Não consegui ler ${arquivoDoClaude()}`);
  else if (corrigir && avisos === 'outra-pasta') {
    // Você já tinha ligado: só o endereço ou a lista de avisos ficou velha.
    console.log('[ok] Os avisos estavam desatualizados. Corrigindo.');
    ligarAvisos();
  } else {
    console.log(avisos === 'outra-pasta' ? '[!!] Os avisos são de outra pasta ou versão da Oficina.' : '[!!] Os avisos do Claude estão desligados.');
    if (corrigir && await perguntar('Posso ligar agora? Guardo uma cópia da configuração antes.')) ligarAvisos();
    else console.log('     Para ligar: node src/principal.ts instalar');
  }

  try {
    let presa = false;
    const inicio = performance.now();
    const saida = await consultar({ aoPrender: () => { presa = true; } });
    const segundos = ((performance.now() - inicio) / 1000).toFixed(1).replace('.', ',');
    const ligadas = traduzir(saida, config).length;
    const ignoradas = [...new Set(pastasIgnoradas(saida, config))];
    console.log(`[ok] Listagem do Claude funcionando (${segundos} s). Conversas acompanhadas: ${ligadas}.`);
    if (presa) console.log('[--] O Claude esqueceu um processo aberto ao responder. É um defeito dele no Windows.\n     A Oficina não espera por ele, mas o "git" esquecido fica aberto até você reiniciar o PC.');
    for (const pasta of ignoradas) console.log(`[--] Há conversa aberta numa pasta que a Oficina não acompanha:\n     ${pasta}`);
    if (ignoradas.length > 0) console.log('     Para acompanhar: node src/principal.ts projeto "a pasta acima" "Apelido"');
  } catch (erro) {
    if (!(erro instanceof ErroDaListagem)) throw erro;
    console.log(`[!!] Não consegui listar as conversas do Claude: ${EXPLICACOES[erro.falha]}.`);
    if (erro.detalhe) console.log(`     ${erro.detalhe}`);
  }
  const windows = process.env.SystemRoot;
  if (windows && import.meta.dirname.toLowerCase().startsWith(`${windows.toLowerCase()}${path.sep}`)) {
    console.log('[!!] A Oficina está dentro da pasta do Windows, onde não consegue se atualizar. Mova para Documentos.');
  }
  if (!config.avulsas) console.log('[--] As conversas avulsas do app estão desligadas.');
  console.log('');
}

async function abrir(comNavegador: boolean) {
  const config = configOuNova();
  try {
    const { porta, fechar } = await abrirColetor({ lerConfig, avisar: console.log });
    const endereco = `http://127.0.0.1:${porta}/?chave=${chaveDaTela(config.token)}`;
    if (comNavegador) {
      // Sem mostrar a chave, para esta janela poder ser copiada sem susto.
      abrirNavegador(endereco);
      console.log(`Oficina aberta no navegador: http://127.0.0.1:${porta}`);
    } else console.log(`Oficina aberta: ${endereco}\nEsse endereço é só seu, não compartilhe.`);
    console.log('Deixe esta janela aberta. Ctrl+C fecha a Oficina.');
    process.once('SIGINT', () => { void fechar().then(() => process.exit(0)); });
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw erro;
    if (comNavegador) {
      // Sem a chave: não dá para ter certeza de que é a Oficina que está nessa porta.
      abrirNavegador(`http://127.0.0.1:${config.porta}/`);
      console.log('A Oficina já estava aberta em outra janela, então só abri a página.');
      console.log('Se ela acabou de ser atualizada, feche as duas janelas e abra de novo.');
      return;
    }
    throw new Error(`A porta ${config.porta} já está em uso. A Oficina já está aberta em outra janela?`);
  }
}

function executar([comando, ...resto]: string[]): void | Promise<void> {
  const opcoes = resto.filter((r) => r.startsWith('--'));
  const [primeiro, segundo] = resto.filter((r) => !r.startsWith('--'));
  if (opcoes.some((o) => o !== '--descricao')) throw new Error(`Opção desconhecida.\n\n${AJUDA}`);
  switch (comando) {
    case undefined: return abrir(false);
    case '--abrir': return conferir(true).then(() => abrir(true));
    case 'conferir': return conferir(false);
    case 'instalar': {
      configOuNova();
      return ligarAvisos();
    }
    case 'remover': {
      const copia = mudarAjustes(semOficina);
      console.log('Avisos desligados.');
      if (copia) console.log(`Cópia do arquivo anterior: ${copia}`);
      return;
    }
    case 'projeto': {
      if (!primeiro || !segundo) throw new Error(AJUDA);
      const apelido = segundo.trim();
      if (apelido === '' || apelido.length > TAMANHO_APELIDO) throw new Error(`O apelido precisa ter de 1 a ${TAMANHO_APELIDO} letras.`);
      if (!fs.existsSync(primeiro)) throw new Error(`Não achei a pasta ${primeiro}`);
      const pasta = fs.realpathSync(path.resolve(primeiro));
      const config = configOuNova();
      const outros = config.projetos.filter((p) => !mesmaPasta(p.pasta, pasta));
      const nova = { ...config, projetos: [...outros, { pasta, apelido, descricao: opcoes.includes('--descricao') }] };
      gravarConfig(nova);
      return mostrarLista(nova);
    }
    case 'tirar': {
      if (!primeiro) throw new Error(AJUDA);
      const config = configOuNova();
      const resolvida = path.resolve(primeiro);
      const pasta = fs.existsSync(resolvida) ? fs.realpathSync(resolvida) : resolvida;
      const projetos = config.projetos.filter((p) => !mesmaPasta(p.pasta, pasta));
      if (projetos.length === config.projetos.length) throw new Error(`Essa pasta não estava ligada: ${pasta}`);
      gravarConfig({ ...config, projetos });
      return mostrarLista({ ...config, projetos });
    }
    case 'avulsas': {
      if (primeiro !== 'sim' && primeiro !== 'nao') throw new Error(AJUDA);
      const nova = { ...configOuNova(), avulsas: primeiro === 'sim' };
      gravarConfig(nova);
      return mostrarLista(nova);
    }
    case 'ajuda': return console.log(AJUDA);
    case 'lista': return mostrarLista(configOuNova());
    default: throw new Error(AJUDA);
  }
}

try {
  await executar(process.argv.slice(2));
} catch (erro) {
  console.error((erro as Error).message);
  process.exitCode = 1;
}
