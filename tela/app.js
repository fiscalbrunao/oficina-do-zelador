import { CABEM, desenharBancada, desenharSeverino } from './desenho.js';
import { Folga, NOMES } from './folga.js';

const ESTADOS = {
  chegando: 'Chegando', trabalhando: 'Trabalhando', esperando: 'Esperando você', descansando: 'Descansando',
  falhou: 'Falhou', 'sem-sinal': 'Sem sinal', saiu: 'Saiu',
};
const MOTIVOS = { permissao: 'Precisa da sua permissão', resposta: 'Precisa da sua resposta' };
const FERRAMENTAS = {
  ler: 'Lendo', editar: 'Editando', terminal: 'No terminal', web: 'Na web',
  delegar: 'Chamando um aprendiz', pergunta: 'Fazendo uma pergunta', outra: 'Usando uma ferramenta',
};
const OFICIOS = {
  planejador: 'Planejador', revisor: 'Revisor', chaveiro: 'Chaveiro', explorador: 'Explorador',
  ferreiro: 'Ferreiro', geral: 'Aprendiz',
};
const $ = (id) => document.getElementById(id);
const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const juntar = new Intl.ListFormat('pt-BR');

function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}
/** Só troca o texto se mudou, para o leitor de tela não repetir. */
function escrever(e, texto) { if (e.textContent !== texto) e.textContent = texto; }

function duracao(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `há ${s} s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `há ${m} min` : `há ${Math.floor(m / 60)} h ${m % 60} min`;
}
function tempo(desde) {
  const e = el('span', 'tempo', duracao(Date.now() - desde));
  e.dataset.desde = desde;
  return e;
}
function fazendo(x) {
  if (x.estado === 'esperando') return MOTIVOS[x.motivo] ?? ESTADOS.esperando;
  if (x.estado === 'sem-sinal') return `Sem sinal desde ${hora.format(x.ultimoSinal)}`;
  if (x.estado === 'descansando' && x.canto) return `De folga, ${NOMES[x.canto]}`;
  return (x.estado === 'trabalhando' && FERRAMENTAS[x.ferramenta]) || ESTADOS[x.estado];
}

// ---------- bancadas ----------

/** id da sessão -> elemento. Redesenha só o que mudou, senão a animação recomeça a cada aviso. */
const bancadas = new Map();

function placa(s) {
  const div = el('div', 'placa');
  const linha = el('div', 'linha');
  const estado = el('span', 'estado', `${fazendo(s)} `);
  estado.append(tempo(s.desde));
  linha.append(el('span', 'projeto', s.projeto), estado);
  div.append(linha);
  if (s.descricao) div.append(el('p', 'descricao', s.descricao));
  if (s.agentes.length > 0) {
    const lista = el('ul', 'agentes');
    lista.append(...s.agentes.map((a) => {
      const item = el('li', '', `${OFICIOS[a.oficio]}: ${fazendo(a)} `);
      item.append(tempo(a.desde));
      return item;
    }));
    div.append(lista);
  }
  return div;
}

function atualizarBancada(sessao) {
  const s = { ...sessao, canto: folga.onde(sessao.id) };
  const li = bancadas.get(s.id) ?? el('li');
  bancadas.set(s.id, li);
  if (li.className !== s.estado) li.className = s.estado;
  const cena = JSON.stringify([s.estado, s.ferramenta, s.canto !== null, s.agentes.slice(0, CABEM).map((a) => [a.id, a.estado, a.oficio])]);
  if (li.dataset.cena !== cena) {
    li.dataset.cena = cena;
    li.querySelector('svg')?.remove();
    li.insertAdjacentHTML('afterbegin', desenharBancada(s, s.canto !== null));
  }
  const texto = JSON.stringify([s.projeto, s.descricao, s.motivo, s.desde, s.estado, s.ferramenta, s.canto, s.agentes]);
  if (li.dataset.texto !== texto) {
    li.dataset.texto = texto;
    li.querySelector('.placa')?.remove();
    li.append(placa(s));
  }
  return li;
}

function atualizarBancadas(sessoes) {
  folga.atualizar(sessoes);
  const ids = new Set(sessoes.map((s) => s.id));
  for (const [id, li] of bancadas) if (!ids.has(id)) { li.remove(); bancadas.delete(id); }
  // Ordem de chegada: a bancada não muda de lugar quando o estado muda.
  for (const s of sessoes) {
    const li = atualizarBancada(s);
    if (!li.isConnected) $('sessoes').append(li);
  }
}

// ---------- Severino, quadro e sineta ----------

function falar(sessoes, esperando) {
  const quantos = (e) => sessoes.filter((s) => s.estado === e).length;
  if (esperando.length > 0) {
    const nomes = juntar.format([...new Set(esperando.map((s) => s.projeto))]);
    return `${esperando.length === 1 ? 'Tem uma bancada' : `Tem ${esperando.length} bancadas`} esperando você: ${nomes}.`;
  }
  if (sessoes.length === 0) {
    if (saude.ignoradas === 0) return 'Oficina vazia. Comece uma conversa no Claude e ela aparece aqui.';
    return `Nenhuma bancada em uso. Há ${saude.ignoradas === 1 ? 'uma conversa aberta' : `${saude.ignoradas} conversas abertas`} em pasta que eu não acompanho.`;
  }
  if (quantos('falhou') > 0) return 'Ninguém espera você, mas um trabalho falhou.';
  const ativos = quantos('trabalhando') + quantos('chegando');
  if (ativos > 0) return `Tudo em andamento: ${ativos} trabalhando.`;
  return 'Tudo quieto por aqui.';
}

function atualizarQuadro(esperando) {
  const chave = JSON.stringify(esperando.map((s) => [s.id, s.projeto, s.motivo, s.desde]));
  if ($('ordens').dataset.chave === chave) return;
  $('ordens').dataset.chave = chave;
  const ordens = esperando.map((s) => {
    const li = el('li');
    li.append(el('strong', '', s.projeto), `${fazendo(s)} `, tempo(s.desde));
    return li;
  });
  $('ordens').replaceChildren(...(ordens.length > 0 ? ordens : [el('li', '', 'Nenhuma ordem no quadro.')]));
}

const lembrar = (chave, valor) => localStorage.setItem(chave, valor ? 'sim' : 'nao');
const som = { ligado: localStorage.getItem('som') === 'sim', audio: null };
/** Depois de recarregar, o navegador só libera o som quando você clica na página. */
const somPreso = () => som.ligado && som.audio?.state !== 'running';

function mostrarSom() {
  $('som').setAttribute('aria-pressed', String(som.ligado));
  $('som-preso').hidden = !somPreso();
}
async function prepararSom() {
  if (!som.audio) { som.audio = new AudioContext(); som.audio.onstatechange = mostrarSom; }
  await som.audio.resume();
}
async function tocar() {
  if (!som.ligado) return;
  const pedido = performance.now();
  await prepararSom();
  // Se o som ficou preso até um clique, os toques velhos não saem todos juntos.
  if (performance.now() - pedido > 1000) return;
  const agora = som.audio.currentTime;
  for (const [frequencia, volume, dura] of [[1175, 0.22, 1.6], [2820, 0.09, 0.9], [4700, 0.04, 0.5]]) {
    const nota = new OscillatorNode(som.audio, { frequency: frequencia });
    const ganho = new GainNode(som.audio, { gain: volume });
    ganho.gain.exponentialRampToValueAtTime(0.0001, agora + dura);
    nota.connect(ganho).connect(som.audio.destination);
    nota.start(agora);
    nota.stop(agora + dura);
  }
}
$('som').addEventListener('click', () => {
  // Com o som preso, o clique serve para soltar, e não para desligar.
  if (!somPreso()) { som.ligado = !som.ligado; lembrar('som', som.ligado); }
  mostrarSom();
  void tocar();
});
document.addEventListener('click', (e) => { if (somPreso() && e.target !== $('som')) void prepararSom(); });

let animada = localStorage.getItem('movimento') !== 'nao';
function mostrarMovimento() {
  $('movimento').setAttribute('aria-pressed', String(animada));
  document.body.classList.toggle('parada', !animada);
}
$('movimento').addEventListener('click', () => { animada = !animada; lembrar('movimento', animada); mostrarMovimento(); });

let jaEsperavam = new Set();
function atualizarSeverino(sessoes) {
  const esperando = sessoes.filter((s) => s.estado === 'esperando');
  escrever($('resumo'), falar(sessoes, esperando));
  document.title = esperando.length > 0 ? `(${esperando.length}) Oficina do Zelador` : 'Oficina do Zelador';
  atualizarQuadro(esperando);
  const pose = String(esperando.length > 0);
  if ($('severino').dataset.pose !== pose) {
    $('severino').dataset.pose = pose;
    $('severino').innerHTML = desenharSeverino(esperando.length > 0);
  }
  if (esperando.some((s) => !jaEsperavam.has(s.id))) void tocar();
  jaEsperavam = new Set(esperando.map((s) => s.id));
}

// ---------- ligação com o coletor ----------

const avisar = (texto) => escrever($('aviso'), texto);

let atuais = [];
let saude = { avisos: 'ligados', falha: null, ignoradas: 0, ultimoAviso: null, mudos: false };
const FALHAS = {
  'nao-encontrado': 'não achei o programa "claude" neste PC', demorou: 'o comando demorou demais',
  formato: 'a resposta veio num formato que não conheço', falhou: 'o comando deu erro',
};
function problemas() {
  const lista = [];
  if (saude.avisos !== 'ligados') lista.push('Os avisos do Claude não estão ligados, então ninguém aparece trabalhando. Feche a janela da Oficina e abra pelo Abrir Oficina.cmd.');
  else if (saude.mudos) lista.push('O Claude está trabalhando, mas nenhum aviso dele chegou. Mostro quem trabalha e quem espera, com alguns segundos de atraso e sem ferramentas nem aprendizes. Se essa conversa já estava aberta antes de ligar os avisos, comece uma nova.');
  if (saude.falha) lista.push(`Não consegui listar as conversas do Claude: ${FALHAS[saude.falha]}. Os estados podem demorar a se corrigir.`);
  return lista.join(' ');
}
function mostrarUltimoAviso() {
  escrever($('ultimo-aviso'), saude.ultimoAviso ? `Último aviso do Claude: ${duracao(Date.now() - saude.ultimoAviso)}.` : 'Nenhum aviso do Claude desde que a Oficina abriu.');
}
const folga = new Folga($('canto'), () => !animada);

const fonte = new EventSource('/vivo');
fonte.onmessage = ({ data }) => {
  const estado = JSON.parse(data);
  const { sessoes } = estado;
  saude = estado.saude;
  document.body.classList.remove('sem-contato');
  atuais = sessoes;
  atualizarBancadas(sessoes);
  atualizarSeverino(sessoes);
  avisar(problemas());
  mostrarUltimoAviso();
};
fonte.onerror = () => {
  document.body.classList.add('sem-contato');
  avisar('Sem contato com o coletor. O que aparece abaixo pode estar velho. Abra a Oficina de novo no terminal.');
};
setInterval(() => {
  atualizarBancadas(atuais);
  mostrarUltimoAviso();
  for (const e of document.querySelectorAll('[data-desde]')) escrever(e, duracao(Date.now() - Number(e.dataset.desde)));
}, 1000);
if (som.ligado) void prepararSom();
mostrarSom();
mostrarMovimento();
