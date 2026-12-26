// Toda a arte da Oficina: SVG original, montado em texto. Só entram aqui valores
// de listas fechadas e o id da sessão (hexadecimal), nunca texto do usuário.
// Animação em CSS apaga o atributo transform: nunca ponha os dois no mesmo elemento.
// A luz vem sempre da esquerda, do lado da lamparina.

const PELES = ['#f0c39d', '#d99f72', '#b57748', '#8a5432', '#5f3a24'];
const CABELOS = ['#2b1c16', '#5a341d', '#a8632a', '#d9a441', '#8d8f94'];
const CAMISAS = ['#d8683f', '#e0b04a', '#4f8f8b', '#7a86b8', '#b5577a', '#7d9a4e'];
const CORTES = [
  '<path d="M-18-22C-20-42-8-46 2-45 16-44 20-34 18-22 14-30 6-34-2-33-10-33-15-30-18-22Z"/>',
  '<path d="M-19-14C-23-40-10-47 0-47 13-47 23-38 19-14 17-18 17-26 13-32 4-29-6-30-12-33-16-28-16-20-19-14Z"/>',
  '<path d="M-18-24C-18-40-8-44 0-44 10-44 18-38 18-24 8-31-8-31-18-24Z"/><circle cy="-49" r="8"/>',
  '<path d="M-18-24C-17-36-10-41 0-41 10-41 17-36 18-24 12-32-12-32-18-24Z"/>',
];

const sortear = (id, casa, lista) => lista[parseInt(id.slice(casa, casa + 2), 16) % lista.length];
export const jeito = (id) => ({
  pele: sortear(id, 0, PELES), cabelo: sortear(id, 2, CABELOS), camisa: sortear(id, 4, CAMISAS), corte: sortear(id, 6, CORTES),
});

export const braco = (pontos, cor, pele, largura = 12) => {
  const [x, y] = pontos.at(-1);
  return `<polyline points="${pontos.join(' ')}" fill="none" stroke="${cor}" stroke-width="${largura}" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${x}" cy="${y}" r="${largura * 0.55}" fill="${pele}"/>`;
};

const ROSTOS = {
  calmo: '<circle cx="-6" cy="-23" r="1.9"/><circle cx="7" cy="-23" r="1.9"/><path d="M-5-13Q1-9 7-13" fill="none" stroke="#2b1c16" stroke-width="1.8" stroke-linecap="round"/>',
  atento: '<circle cx="-6" cy="-24" r="2.4"/><circle cx="7" cy="-24" r="2.4"/><ellipse cx="1" cy="-12" rx="3.4" ry="3"/>',
  aflito: '<circle cx="-6" cy="-22" r="1.9"/><circle cx="7" cy="-22" r="1.9"/><path d="M-11-29L-4-27M12-29L5-27M-4-11Q1-15 6-11" fill="none" stroke="#2b1c16" stroke-width="1.8" stroke-linecap="round"/>',
  sereno: '<path d="M-9-23Q-6-20-3-23M4-23Q7-20 10-23M-4-13Q1-9 6-13" fill="none" stroke="#2b1c16" stroke-width="1.8" stroke-linecap="round"/>',
};

export function busto({ pele, cabelo, camisa, corte }, rosto, extra = '') {
  return `<path d="M-25 54V14Q-25 2-10 0H10Q25 2 25 14V54Z" fill="${camisa}"/>
    <path d="M10 0Q25 2 25 14V54H12Z" fill="#000" opacity=".16"/>
    <path d="M-14 54V20H14V54Z" fill="#5b4632"/><path d="M-14 20L-9 1M14 20L9 1" stroke="#5b4632" stroke-width="4"/>
    <rect x="-6" y="-10" width="12" height="14" rx="5" fill="${pele}"/>
    <rect x="-17" y="-40" width="34" height="36" rx="16" fill="${pele}"/>
    <path d="M6-40Q17-38 17-24V-20Q17-6 3-4 12-12 10-24 10-34 6-40Z" fill="#000" opacity=".1"/>
    <g fill="${cabelo}">${corte}</g><g fill="#2b1c16">${ROSTOS[rosto]}</g>${extra}`;
}

// ---------- bancada (viewBox 360 x 250; o tampo fica em y = 140) ----------

const lamparina = (acesa, id) => `
  ${acesa ? `<radialGradient id="luz-${id}"><stop stop-color="#ffd98a" stop-opacity=".6"/><stop offset=".35" stop-color="#ffd98a" stop-opacity=".22"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient><circle cx="108" cy="116" r="104" fill="url(#luz-${id})"/>` : ''}
  <path d="M97 140H119L115 132H101Z" fill="#8a5a24"/><path d="M98 104Q96 132 102 132H114Q120 132 118 104Z" fill="${acesa ? '#ffe9b8' : '#40545a'}"/>
  ${acesa ? '<path d="M108 128Q100 120 108 108 116 120 108 128Z" fill="#f08a2c"/>' : ''}
  <path d="M96 104H120L114 96H102Z" fill="#b87a30"/><path d="M100 96Q108 78 116 96" fill="none" stroke="#b87a30" stroke-width="3"/>`;

const TAMPO = `
  <ellipse cx="184" cy="212" rx="128" ry="16" fill="#000" opacity=".25"/>
  <path d="M88 154H106L104 212H92ZM258 154H276L272 212H260Z" fill="#7d4f28"/><path d="M99 154H106L104 212H99ZM269 154H276L272 212H267Z" fill="#5d391b"/>
  <rect x="98" y="172" width="168" height="8" fill="#6b4322"/>
  <rect x="74" y="140" width="216" height="16" rx="3" fill="#c98f4e"/><rect x="74" y="140" width="216" height="4" rx="2" fill="#e8b878"/><rect x="74" y="152" width="216" height="4" rx="2" fill="#94612f"/>`;

const TABUA = '<rect x="150" y="131" width="104" height="9" rx="1" fill="#f0cf98"/><rect x="150" y="137" width="104" height="3" fill="#cfa362"/>';

// Cada ferramenta: o que fica sobre o tampo e onde vão as mãos, a partir do pescoço (184, 94).
const TRABALHOS = {
  ler: {
    maos: [[-22, 38], [22, 38]], movimento: '',
    oculos: true,
    peca: '<path d="M184 138L148 131V112Q168 108 184 117 200 108 220 112V131Z" fill="#fbf4e2"/><path d="M184 117V138M192 120L212 116M192 126L212 122M156 116L176 120M156 122L176 126" stroke="#a9b3b0" stroke-width="2.4" fill="none"/>',
  },
  editar: {
    maos: [[12, 30], [34, 30]], movimento: 'vaivem',
    peca: TABUA, movel: '<path d="M182 131V121H232V131Z" fill="#7a3f24"/><path d="M190 121Q188 110 196 108L200 121ZM218 121L222 106H230L230 121Z" fill="#5a2d19"/><path d="M206 121L212 110 217 121Z" fill="#c9d2d4"/>',
    fixa: '<path d="M140 138q-6-8 2-10 7 0 4 6M130 139q-4-6 2-7" stroke="#f0cf98" stroke-width="3" fill="none"/>',
  },
  terminal: {
    maos: [[8, 36], [58, 24]], movimento: '',
    peca: '<path d="M172 140V124H186V140ZM262 140V112H278V140Z" fill="#4d6268"/><rect x="184" y="117" width="68" height="13" rx="6" fill="#e2b06a"/><path d="M196 117V130M212 117V130M230 117V130" stroke="#b67f3c" stroke-width="3"/><g class="gira"><circle cx="258" cy="122" r="19" fill="none" stroke="#8fa3a8" stroke-width="6"/><path d="M258 104V140M240 122H276" stroke="#8fa3a8" stroke-width="4"/></g><circle cx="258" cy="122" r="4" fill="#33454a"/>',
  },
  web: {
    maos: [[30, 0], [44, -8]], movimento: '',
    peca: '<g class="mira"><path d="M196 78L246 58 252 72 201 90Z" fill="#c48a35"/><path d="M243 57L268 46 275 64 250 74Z" fill="#e4b358"/><path d="M266 46L272 44 279 63 273 65Z" fill="#8a5a24"/></g>',
  },
  delegar: {
    maos: [[-22, 38], [10, -10]], movimento: '',
    peca: `${TABUA}<path d="M188 78H204V88H194Q188 88 188 78Z" fill="#e4b358"/><g class="sopro" fill="none" stroke="#f6efe0" stroke-width="3" stroke-linecap="round"><path d="M212 76Q218 82 212 89"/><path d="M221 71Q230 82 221 94"/></g>`,
  },
  outra: {
    maos: [[-14, 34], [34, 10]], movimento: 'bate',
    peca: `${TABUA}<path d="M196 131V123" stroke="#c9d2d4" stroke-width="3"/>`,
    movel: '<path d="M218 106L200 92" stroke="#8a5a24" stroke-width="5" stroke-linecap="round"/><path d="M192 98L204 82 211 88 199 104Z" fill="#8fa3a8"/>',
  },
};

const OCULOS = '<g fill="none" stroke="#33454a" stroke-width="2"><circle cx="-6.5" cy="-23" r="6"/><circle cx="7.5" cy="-23" r="6"/><path d="M-.5-23H1.5"/></g>';
const CANECA = '<g transform="translate(18 6)"><path d="M208 118H224V134H208Z" fill="#f6efe0"/><path d="M224 121Q232 121 232 126 232 131 224 131" fill="none" stroke="#f6efe0" stroke-width="3"/><g class="vapor" fill="none" stroke="#f6efe0" stroke-width="2.4" stroke-linecap="round" opacity=".7"><path d="M212 112Q208 106 212 101 216 96 212 90"/><path d="M220 112Q216 106 220 101 224 96 220 90"/></g></g>';
const QUEBRADA = '<path d="M150 138L186 128" stroke="#8a5a24" stroke-width="6" stroke-linecap="round"/><path d="M214 138L238 132" stroke="#8a5a24" stroke-width="6" stroke-linecap="round"/><path d="M234 122L252 128 247 141 229 135Z" fill="#8fa3a8"/><path d="M194 126L200 118M202 130L210 124M197 137L206 138" stroke="#ff7a59" stroke-width="3" stroke-linecap="round"/>';
export const ombros = { e: [-21, 13], d: [21, 13] };

const VOLTO_JA = '<path d="M160 140L172 104M226 140L214 104" stroke="#8a5a24" stroke-width="4"/><rect x="146" y="102" width="94" height="30" rx="3" fill="#fffaf0"/><rect x="146" y="128" width="94" height="4" fill="#d9c9a6"/><text x="193" y="122" text-anchor="middle" font-size="17" font-family="Georgia, serif" fill="#2b1c16">Volto já</text>';

function mestre(id, estado, ferramenta) {
  const j = jeito(id);
  const b = (lado, cotovelo, mao) => braco([ombros[lado], cotovelo, mao], j.camisa, j.pele);
  const corpo = (rosto, extra) => `<g transform="translate(184 94)">${busto(j, rosto, extra)}</g>`;
  const frente = (conteudo) => `<g transform="translate(184 94)">${conteudo}</g>`;
  switch (estado) {
    case 'saiu': return ['', TABUA];
    case 'chegando': return [corpo('calmo'), frente(b('e', [-36, 32], [-22, 40]) + b('d', [36, 32], [24, 40]))];
    case 'esperando': return [
      corpo('atento') + frente(`<g class="acena">${b('d', [38, -8], [34, -46])}</g>`),
      TABUA + frente(b('e', [-37, 32], [-20, 41])),
    ];
    case 'descansando': return [corpo('sereno'), CANECA + frente(b('e', [-36, 34], [-14, 41]) + b('d', [42, 24], [42, 36]))];
    case 'falhou': return [corpo('aflito') + frente(b('d', [44, -4], [17, -34])), QUEBRADA + frente(b('e', [-37, 32], [-22, 41]))];
    default: {
      const t = TRABALHOS[ferramenta] ?? TRABALHOS.outra;
      const [e, d] = t.maos;
      const maos = frente(b('e', [-37, 30], e) + b('d', [Math.max(40, d[0] - 8), 28], d));
      return [corpo('calmo', t.oculos ? OCULOS : ''), `${t.peca}${t.fixa ?? ''}<g class="${t.movimento}">${t.movel ?? ''}${maos}</g>`];
    }
  }
}

// ---------- aprendizes (origem nos pés) ----------

const OFICIOS = {
  planejador: '<rect x="8" y="-60" width="24" height="30" rx="2" fill="#a86f38"/><rect x="11" y="-56" width="18" height="23" fill="#fbf4e2"/><path d="M14-50H26M14-44H26M14-38H21" stroke="#4f8f8b" stroke-width="2"/>',
  revisor: '<path d="M20-44L14-34" stroke="#8a5a24" stroke-width="5" stroke-linecap="round"/><circle cx="25" cy="-54" r="10" fill="#cfe9ea" opacity=".85"/><circle cx="25" cy="-54" r="10" fill="none" stroke="#e4b358" stroke-width="3.5"/>',
  chaveiro: '<g fill="none" stroke="#e4b358" stroke-width="4"><circle cx="22" cy="-60" r="7"/><path d="M22-53V-28M22-30H30M22-37H28"/></g>',
  explorador: '<path d="M30-52L74-70V-26L30-40Z" fill="#ffd98a" opacity=".28"/><path d="M12-51H26L32-55V-37L26-41H12Z" fill="#4d6268"/>',
  ferreiro: '<path d="M6-14H40L34-6H30V0H14V-6Q6-8 6-14Z" fill="#33454a"/><path d="M6-14H40V-11H6Z" fill="#8fa3a8"/><g class="bate"><path d="M14-38L30-28" stroke="#8a5a24" stroke-width="4"/><path d="M27-35L37-29 32-20 22-26Z" fill="#8fa3a8"/></g>',
  geral: '<path d="M22-70L22-12" stroke="#c98f4e" stroke-width="4" stroke-linecap="round"/><path d="M14-14H30L33 0H11Z" fill="#e4b358"/><path d="M17-10V0M22-10V0M27-10V0" stroke="#a8742c" stroke-width="1.6"/>',
};
const LUGARES = [[40, 240], [312, 240], [112, 246], [240, 246]];
export const CABEM = LUGARES.length;

function aprendiz({ id, oficio, estado }, [x, y]) {
  const j = jeito(id);
  const espera = estado === 'esperando';
  return `<g transform="translate(${x} ${y})" class="aprendiz ${estado}"><ellipse rx="22" ry="5" fill="#000" opacity=".25"/>
    <path d="M-7-32V-3M7-32V-3" stroke="#3a4a5e" stroke-width="10"/><path d="M-13 0H-2V-6H-10ZM2 0H14L11-6H2Z" fill="#2b1c16"/>
    <g transform="translate(0 -64) scale(.68)">${busto(j, espera ? 'atento' : 'calmo')}
      ${braco([ombros.e, [-32, 30], [-24, 46]], j.camisa, j.pele)}</g>
    ${espera ? '' : OFICIOS[oficio] ?? OFICIOS.geral}
    <g transform="translate(0 -64) scale(.68)"><g class="${espera ? 'acena' : ''}">${braco([ombros.d, ...(espera ? [[36, -8], [32, -44]] : [[34, 30], [26, 32]])], j.camisa, j.pele)}</g></g></g>`;
}

/** `fora`: o mestre está no cantinho do descanso. */
export function desenharBancada({ id, estado, ferramenta, agentes }, fora = false) {
  const [atras, sobre] = fora ? ['', VOLTO_JA] : mestre(id, estado, ferramenta);
  return `<svg viewBox="0 6 360 246" aria-hidden="true">
    <g class="${estado === 'chegando' ? 'entra' : ''}">${atras}</g>${TAMPO}${lamparina(!['saiu', 'sem-sinal'].includes(estado), id)}${sobre}
    ${estado === 'esperando' ? '<g class="chamado"><path d="M250 22H296Q304 22 304 30V56Q304 64 296 64H268L254 76V64H250Q242 64 242 56V30Q242 22 250 22Z" fill="#fff"/><path d="M273 31V46" stroke="#c23a1c" stroke-width="7" stroke-linecap="round"/><circle cx="273" cy="56" r="4" fill="#c23a1c"/></g>' : ''}
    ${agentes.slice(0, CABEM).map((a, i) => aprendiz(a, LUGARES[i])).join('')}</svg>`;
}

// ---------- Severino no balcão (viewBox 560 x 330) ----------

export function desenharSeverino(alguemEspera) {
  const pele = '#c98a5c';
  const camisa = '#e0b04a';
  return `<svg viewBox="0 0 560 330" aria-hidden="true">
    <rect x="40" y="26" width="176" height="146" rx="4" fill="#0e3034"/><rect x="34" y="18" width="176" height="146" rx="4" fill="#c98f4e"/><rect x="34" y="18" width="176" height="6" rx="3" fill="#e8b878"/>
    <g stroke-linecap="round"><path d="M66 60V132" stroke="#7a3f24" stroke-width="9"/><path d="M46 46H86V62H46Z" fill="#4d6268"/><path d="M46 46H86V51H46Z" fill="#8fa3a8"/>
    <path d="M110 44H124L136 128 110 134Z" fill="#c9d2d4"/><path d="M108 44H128V30H108Z" fill="#7a3f24"/><path d="M110 134l3-6 3 5 3-6 4 5 3-6 4 4 3-6 3 4" fill="none" stroke="#94612f" stroke-width="2"/>
    <path d="M176 70V130" stroke="#8fa3a8" stroke-width="10"/><path d="M164 42V58Q164 70 176 70 188 70 188 58V42" fill="none" stroke="#8fa3a8" stroke-width="9"/></g>
    <path d="M430 24H520V34H430Z" fill="#94612f"/><path d="M508 34L520 34V70Z" fill="#7d4f28"/>
    <g class="sino ${alguemEspera ? 'toca' : ''}"><path d="M452 34V50" stroke="#33454a" stroke-width="5"/><circle cx="452" cy="112" r="8" fill="#8a5a24"/><path d="M426 106Q434 96 434 76 434 50 452 50 470 50 470 76 470 96 478 106Z" fill="#e4b358"/><path d="M458 51Q470 54 470 76 470 96 478 106H462Q462 70 458 51Z" fill="#b87a30"/><path d="M422 104H482V112H422Z" fill="#c48a35"/><path d="M441 90Q444 64 450 58" fill="none" stroke="#fff3cf" stroke-width="4" stroke-linecap="round"/></g>
    <g transform="translate(290 148) scale(1.7)">
      <path d="M-30 60V16Q-30 2-12 0H12Q30 2 30 16V60Z" fill="${camisa}"/><path d="M12 0Q30 2 30 16V60H18Z" fill="#000" opacity=".14"/>
      <path d="M-19 60V24H19V60Z" fill="#2f5d8c"/><path d="M-19 26L-13 1M19 26L13 1" stroke="#2f5d8c" stroke-width="6"/><circle cx="-16" cy="26" r="2.6" fill="#e4b358"/><circle cx="16" cy="26" r="2.6" fill="#e4b358"/><path d="M-8 32H8V42Q0 47-8 42Z" fill="#244a70"/>
      <rect x="-7" y="-10" width="14" height="14" rx="5" fill="${pele}"/><rect x="-20" y="-42" width="40" height="40" rx="18" fill="${pele}"/><path d="M8-42Q20-38 20-24V-20Q20-4 4-2 14-12 13-24 13-34 8-42Z" fill="#000" opacity=".1"/>
      <path d="M-20-28Q-25-20-20-14ZM20-28Q25-20 20-14Z" fill="#d9dcdc"/><path d="M-21-30Q-22-52 0-52 22-52 21-30Z" fill="#2f5d8c"/><path d="M10-51Q22-48 21-30H12Z" fill="#244a70"/><path d="M-23-31Q0-39 30-30 30-25 24-26 0-33-23-26Z" fill="#1c3a59"/><circle cx="0" cy="-42" r="4.5" fill="#e4b358"/>
      <g fill="#2b1c16"><circle cx="-7" cy="-21" r="2.1"/><circle cx="8" cy="-21" r="2.1"/></g><ellipse cx="1" cy="-15" rx="4.4" ry="3.6" fill="#b87649"/>
      <path d="M1-13Q-7-14-15-6-6-4 1-9 8-4 17-6 9-14 1-13Z" fill="#eef0ee"/>
      ${braco([[-26, 15], [-40, 36], [-18, 46]], camisa, pele, 14)}
      ${alguemEspera ? braco([[26, 15], [52, 2], [80, -14]], camisa, pele, 14) : braco([[26, 15], [40, 36], [20, 46]], camisa, pele, 14)}
    </g>
    <path d="M60 246H500V330H60Z" fill="#7d4f28"/><path d="M80 264H188V330H80ZM206 264H354V330H206ZM372 264H480V330H372Z" fill="#6b4322"/>
    <rect x="44" y="228" width="472" height="20" rx="4" fill="#c98f4e"/><rect x="44" y="228" width="472" height="5" rx="2" fill="#e8b878"/><rect x="44" y="243" width="472" height="5" rx="2" fill="#94612f"/>
    <path d="M236 230L246 218H334L344 230Z" fill="#fbf4e2"/><path d="M290 218V230M254 224H282M298 224H328" stroke="#a9b3b0" stroke-width="2"/>
    <g fill="none" stroke="#e4b358" stroke-width="4"><circle cx="122" cy="214" r="12"/><path d="M130 222L146 226M146 226L144 219M116 224L104 227"/></g></svg>`;
}
