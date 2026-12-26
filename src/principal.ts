import fs from 'node:fs';
import path from 'node:path';
import { arquivoDoClaude, comandoDoFiltro, comOficina, mudarAjustes, semOficina } from './instalar.ts';
import { arquivoDaConfig, AVULSAS, configNova, gravarConfig, lerConfig, mesmaPasta, TAMANHO_APELIDO, type Config } from './regras.ts';
import { abrirColetor, chaveDaTela } from './servidor.ts';

const AJUDA = `Oficina do Zelador

  node src/principal.ts                                    abre a oficina
  node src/principal.ts instalar                           liga os avisos no Claude Code
  node src/principal.ts remover                            desliga os avisos
  node src/principal.ts projeto <pasta> <apelido>          mostra um projeto
  node src/principal.ts projeto <pasta> <apelido> --descricao
                                                           idem, com o nome da conversa
  node src/principal.ts tirar <pasta>                      deixa de mostrar um projeto
  node src/principal.ts avulsas sim|nao                    conversas do app sem projeto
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

async function abrir() {
  const config = configOuNova();
  try {
    const { porta, fechar } = await abrirColetor({ lerConfig, avisar: console.log });
    console.log(`Oficina aberta: http://127.0.0.1:${porta}/?chave=${chaveDaTela(config.token)}`);
    console.log('Esse endereço é só seu, não compartilhe. Ctrl+C fecha.');
    process.once('SIGINT', () => { void fechar().then(() => process.exit(0)); });
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw erro;
    throw new Error(`A porta ${config.porta} já está em uso. A Oficina já está aberta em outra janela?`);
  }
}

function executar([comando, ...resto]: string[]): void | Promise<void> {
  const opcoes = resto.filter((r) => r.startsWith('--'));
  const [primeiro, segundo] = resto.filter((r) => !r.startsWith('--'));
  if (opcoes.some((o) => o !== '--descricao')) throw new Error(`Opção desconhecida.\n\n${AJUDA}`);
  switch (comando) {
    case undefined: return abrir();
    case 'instalar': {
      configOuNova();
      const copia = mudarAjustes((a) => comOficina(a, comandoDoFiltro()));
      console.log(`Avisos ligados em ${arquivoDoClaude()}`);
      if (copia) console.log(`Cópia do arquivo anterior: ${copia}`);
      console.log('Valem para as próximas sessões do Claude Code.');
      return;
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
