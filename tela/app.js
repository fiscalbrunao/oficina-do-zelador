// Tela provisória da fase 2: uma lista. A oficina desenhada vem na fase 3.
const ESTADOS = {
  chegando: 'Chegando', trabalhando: 'Trabalhando', esperando: 'Esperando você', descansando: 'Descansando',
  falhou: 'Falhou', 'sem-sinal': 'Sem sinal', saiu: 'Saiu',
};
const MOTIVOS = { permissao: 'Esperando sua permissão', resposta: 'Esperando sua resposta' };
const FERRAMENTAS = {
  ler: 'Lendo', editar: 'Editando', terminal: 'No terminal', web: 'Na web',
  delegar: 'Passando tarefa a um aprendiz', pergunta: 'Fazendo uma pergunta', outra: 'Usando uma ferramenta',
};
const OFICIOS = {
  planejador: 'Planejador', revisor: 'Revisor', chaveiro: 'Chaveiro', explorador: 'Explorador',
  ferreiro: 'Ferreiro', geral: 'Aprendiz',
};
const $ = (id) => document.getElementById(id);
let sessoes = null;

function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}
const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

function duracao(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `há ${s} s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `há ${m} min` : `há ${Math.floor(m / 60)} h ${m % 60} min`;
}
const fazendo = (x) => {
  if (x.estado === 'esperando') return MOTIVOS[x.motivo] ?? ESTADOS.esperando;
  if (x.estado === 'sem-sinal') return `Sem sinal desde ${hora.format(x.ultimoSinal)}`;
  return (x.estado === 'trabalhando' && FERRAMENTAS[x.ferramenta]) || ESTADOS[x.estado];
};
function tempo(desde) {
  const e = el('span', 'tempo', duracao(Date.now() - desde));
  e.dataset.desde = desde;
  return e;
}

function desenharSessao(s) {
  const li = el('li', s.estado);
  const linha = el('div', 'linha');
  linha.append(el('span', 'projeto', s.projeto), el('span', 'estado', fazendo(s)), tempo(s.desde));
  li.append(linha);
  if (s.descricao) li.append(el('p', 'descricao', s.descricao));
  if (s.agentes.length > 0) {
    const lista = el('ul', 'agentes');
    lista.append(...s.agentes.map((a) => {
      const item = el('li', a.estado, `${OFICIOS[a.oficio]}: ${fazendo(a)} `);
      item.append(tempo(a.desde));
      return item;
    }));
    li.append(lista);
  }
  return li;
}

function resumir() {
  const quantos = (e) => sessoes.filter((s) => s.estado === e).length;
  const esperando = quantos('esperando');
  document.title = esperando ? `(${esperando}) Oficina do Zelador` : 'Oficina do Zelador';
  if (sessoes.length === 0) return 'Oficina vazia. As sessões ligadas aparecem aqui assim que começarem.';
  return `${esperando} esperando você, ${quantos('trabalhando')} trabalhando, ${sessoes.length} no total`;
}

function avisar(texto) {
  $('aviso').textContent = texto;
  $('aviso').hidden = !texto;
}

const fonte = new EventSource('/vivo');
fonte.onmessage = ({ data }) => {
  const estado = JSON.parse(data);
  sessoes = estado.sessoes;
  $('sessoes').replaceChildren(...sessoes.map(desenharSessao));
  const resumo = resumir();
  if ($('resumo').textContent !== resumo) $('resumo').textContent = resumo;
  avisar(estado.listagemOk === false ? 'O comando "claude agents" não respondeu. Os estados podem demorar a se corrigir.' : '');
};
fonte.onerror = () => avisar('Sem contato com o coletor. O que aparece abaixo pode estar velho.');
setInterval(() => {
  for (const e of document.querySelectorAll('[data-desde]')) e.textContent = duracao(Date.now() - Number(e.dataset.desde));
}, 1000);
