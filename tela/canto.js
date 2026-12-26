// Arte do cantinho do descanso: os quatro ambientes e as pessoas de folga.
// Cada ambiente tem 300 x 285, com o chão a partir de y = 172.

import { braco, busto, jeito, ombros } from './desenho.js';

const FUNDO = `<rect width="300" height="173" fill="#8f4b3b"/><path d="M0 118H300V173H0Z" fill="#7a3d30"/><rect y="115" width="300" height="5" fill="#b5674f"/>
  <rect y="172" width="300" height="113" fill="#a8733f"/><rect y="168" width="300" height="7" fill="#5d2d22"/><path d="M0 200H300M0 230H300M0 260H300" stroke="#93622f" stroke-width="2"/>`;
const CANECAS = [['#f6efe0', 172], ['#4f8f8b', 198], ['#e0b04a', 224]]
  .map(([cor, x]) => `<path d="M${x} 62H${x + 15}V77H${x}Z" fill="${cor}"/><path d="M${x + 15} 65Q${x + 22} 65 ${x + 22} 69 ${x + 22} 74 ${x + 15} 74" fill="none" stroke="${cor}" stroke-width="3"/>`).join('');

const cafe = () => `${FUNDO}
  <rect x="156" y="77" width="104" height="7" rx="2" fill="#c98f4e"/><path d="M166 84V94M250 84V94" stroke="#94612f" stroke-width="5"/>${CANECAS}
  <rect x="36" y="12" width="88" height="34" rx="4" fill="#2b1c16"/><text x="80" y="35" text-anchor="middle" font-size="18" font-family="Georgia, serif" fill="#f8f1e2">Cafezinho</text>
  <path d="M34 146H266V206H34Z" fill="#7d4f28"/><path d="M46 154H142V198H46ZM158 154H254V198H158Z" fill="#6b4322"/><rect x="26" y="138" width="248" height="11" rx="3" fill="#c98f4e"/><rect x="26" y="138" width="248" height="3" rx="1" fill="#e8b878"/>
  <path d="M66 138V88H96" fill="none" stroke="#33454a" stroke-width="5"/><ellipse cx="96" cy="89" rx="15" ry="4" fill="#8fa3a8"/><path d="M82 90H110L99 116H93Z" fill="#e9d7b4"/><path d="M85 97H107L99 116H93Z" fill="#8a5432"/>
  <path d="M96 116V124" stroke="#5a341d" stroke-width="2.5" class="pinga"/><path d="M84 122H108L111 138H81Z" fill="#cfe9ea"/><path d="M82.500 130H109.500L111 138H81Z" fill="#4a2817"/>
  <path d="M136 138V104Q136 96 148 96 160 96 160 104V138Z" fill="#c23a1c"/><path d="M151 96Q160 97 160 104V138H153Z" fill="#8f2813"/><rect x="140" y="88" width="16" height="9" rx="3" fill="#f6efe0"/><path d="M160 108Q171 110 160 126" fill="none" stroke="#f6efe0" stroke-width="4"/>
  <ellipse cx="216" cy="137" rx="34" ry="5" fill="#f6efe0"/><g fill="#e9b862"><circle cx="198" cy="129" r="8"/><circle cx="215" cy="129" r="8"/><circle cx="232" cy="129" r="8"/><circle cx="207" cy="119" r="8"/><circle cx="224" cy="119" r="8"/></g><g fill="#c98f3c"><circle cx="201" cy="131" r="2"/><circle cx="218" cy="131" r="2"/><circle cx="227" cy="121" r="2"/></g>
  <g class="vapor" fill="none" stroke="#f6efe0" stroke-width="2.4" stroke-linecap="round" opacity=".6"><path d="M90 82Q86 76 90 70 94 64 90 58"/><path d="M102 82Q98 76 102 70 106 64 102 58"/></g>`;

const agua = (noite) => `${FUNDO}
  <rect x="166" y="24" width="104" height="82" rx="4" fill="#c98f4e"/><rect x="174" y="32" width="88" height="66" fill="${noite ? '#1b2b4d' : '#a9d8e6'}"/>
  ${noite ? '<circle cx="240" cy="50" r="10" fill="#f8f1e2"/><circle cx="235" cy="47" r="9" fill="#1b2b4d"/><g fill="#f8f1e2"><circle cx="188" cy="44" r="1.600"/><circle cx="206" cy="58" r="1.600"/><circle cx="196" cy="70" r="1.300"/></g>' : '<circle cx="242" cy="50" r="11" fill="#ffd98a"/><path d="M182 62Q184 54 192 56 196 48 204 54 212 54 212 62Z" fill="#fff"/>'}
  <path d="M174 98V84Q194 70 214 82 238 68 262 84V98Z" fill="${noite ? '#23473a' : '#6f9a4e'}"/><path d="M218 32V98M174 65H262" stroke="#c98f4e" stroke-width="5"/><rect x="160" y="104" width="116" height="8" rx="2" fill="#e8b878"/>
  <ellipse cx="62" cy="212" rx="40" ry="6" fill="#000" opacity=".22"/><path d="M34 128H90V210H34Z" fill="#f1ece0"/><path d="M76 128H90V210H76Z" fill="#cfc6b3"/><rect x="42" y="140" width="28" height="22" rx="3" fill="#9aa8a8"/><path d="M50 140V148M62 140V148" stroke="#2f5d8c" stroke-width="5"/>
  <path d="M46 128V120Q32 116 32 104V60Q32 50 44 50H80Q92 50 92 60V104Q92 116 78 120V128Z" fill="#7cc4de"/><path d="M34 70Q48 65 62 70 76 75 90 70V104Q90 115 77 119V127H47V119Q34 115 34 104Z" fill="#3d95bd"/><path d="M32 84H92M32 98H92" stroke="#2f7fa5" stroke-width="2"/><path d="M41 58V110" stroke="#fff" stroke-width="4" opacity=".5" stroke-linecap="round"/>
  <g class="bolhas" fill="#e6f6fb"><circle cx="58" cy="104" r="4"/><circle cx="70" cy="94" r="3"/><circle cx="63" cy="84" r="2.500"/></g>
  <path d="M94 150H106V176H94Z" fill="#dfeff2"/><path d="M95 156H105M95 162H105M95 168H105" stroke="#a9c5cb" stroke-width="1.500"/>
  <path d="M252 186H288L282 214H258Z" fill="#c8643f"/><path d="M272 186H288L282 214H274Z" fill="#a34c2d"/><g fill="#5f8f4a"><path d="M270 188Q236 172 238 140 266 150 270 188Z"/><path d="M270 188Q262 150 278 122 292 152 270 188Z"/><path d="M270 188Q280 160 298 154 300 182 270 188Z"/></g>`;

const CACHORRO = `<g transform="translate(236 226)"><ellipse cx="0" cy="12" rx="42" ry="5" fill="#000" opacity=".2"/><g class="respira"><path d="M-34 12Q-40-14-6-15 30-16 34 12Z" fill="#c98442"/><path d="M4-15Q30-14 34 12H12Q22-4 4-15Z" fill="#a8682f"/></g><path d="M32 8Q48 6 44-6" fill="none" stroke="#c98442" stroke-width="7" stroke-linecap="round" class="rabo"/>
  <path d="M-50 12Q-56-4-40-10-26-12-20 0-18 12-28 12Z" fill="#d89552"/><path d="M-30-8Q-18-10-17 6-26 8-30-8Z" fill="#8a5024"/><ellipse cx="-51" cy="6" rx="4" ry="3" fill="#2b1c16"/><path d="M-43 0Q-40 3-37 0" fill="none" stroke="#2b1c16" stroke-width="1.800" stroke-linecap="round"/></g>`;

const sofa = () => `${FUNDO}
  <rect x="22" y="30" width="74" height="58" rx="3" fill="#c98f4e"/><rect x="29" y="37" width="60" height="44" fill="#f1ddb0"/><path d="M29 81V66Q44 50 58 64 72 48 89 62V81Z" fill="#4f8f8b"/><circle cx="72" cy="48" r="5" fill="#d8683f"/>
  <path d="M262 92V198" stroke="#33454a" stroke-width="5"/><path d="M246 200H278V206H246Z" fill="#33454a"/><circle cx="262" cy="84" r="37" fill="#ffd98a" opacity=".16"/><path d="M248 60H276L286 94H238Z" fill="#ffe1a0"/>
  <ellipse cx="142" cy="232" rx="134" ry="22" fill="#4f8f8b"/><ellipse cx="142" cy="232" rx="116" ry="16" fill="none" stroke="#f1ddb0" stroke-width="3"/>
  <path d="M40 206H52V214H40ZM208 206H220V214H208Z" fill="#4a2817"/><path d="M42 118Q42 104 58 104H202Q218 104 218 118V180H42Z" fill="#3f6f9c"/><path d="M130 106V170" stroke="#33597f" stroke-width="3"/>
  <rect x="44" y="168" width="172" height="40" rx="8" fill="#5488b5"/><path d="M44 190H216V200Q216 208 208 208H52Q44 208 44 200Z" fill="#33597f"/><rect x="24" y="142" width="28" height="66" rx="13" fill="#4a7ba8"/><rect x="208" y="142" width="28" height="66" rx="13" fill="#33597f"/>
  <path d="M58 138L84 132 90 158 64 164Z" fill="#e0b04a"/>${CACHORRO}`;

const lazer = () => `${FUNDO}
  <rect x="164" y="82" width="106" height="7" rx="2" fill="#c98f4e"/><path d="M174 89V99M260 89V99" stroke="#94612f" stroke-width="5"/><rect x="180" y="48" width="66" height="34" rx="5" fill="#7a3f24"/><circle cx="197" cy="65" r="11" fill="#e9d7b4"/><circle cx="197" cy="65" r="5" fill="#5a341d"/><rect x="214" y="55" width="25" height="9" fill="#ffd98a"/><circle cx="220" cy="73" r="3.500" fill="#e4b358"/><circle cx="233" cy="73" r="3.500" fill="#e4b358"/><path d="M238 48L254 26" stroke="#8fa3a8" stroke-width="2.500"/>
  <g class="notas" fill="#ffd98a"><path d="M160 58V38L174 34V54" fill="none" stroke="#ffd98a" stroke-width="3"/><circle cx="156" cy="58" r="5"/><circle cx="170" cy="54" r="5"/></g>
  <circle cx="72" cy="66" r="35" fill="#2b1c16"/><circle cx="72" cy="66" r="29" fill="#f1ddb0"/><circle cx="72" cy="66" r="20" fill="#4f8f8b"/><circle cx="72" cy="66" r="12" fill="#f1ddb0"/><circle cx="72" cy="66" r="5" fill="#d8683f"/><path d="M76 62L94 50M95 44V52H102" stroke="#e4b358" stroke-width="3" fill="none"/>
  <ellipse cx="150" cy="232" rx="66" ry="8" fill="#000" opacity=".22"/><path d="M142 186H158V226H142Z" fill="#6b4322"/><path d="M122 232Q150 214 178 232Z" fill="#6b4322"/>
  <path d="M54 200H88V206H54ZM58 206H64V230H58ZM78 206H84V230H78ZM212 200H246V206H212ZM216 206H222V230H216ZM236 206H242V230H236Z" fill="#7d4f28"/>
  <ellipse cx="150" cy="184" rx="60" ry="15" fill="#94612f"/><ellipse cx="150" cy="180" rx="60" ry="15" fill="#c98f4e"/>
  <g fill="#fbf4e2" stroke="#2b1c16" stroke-width="1"><path d="M112 178H128V184H112ZM129 178H145V184H129ZM146 174H153V188H146ZM154 176H170V182H154ZM171 174H178V187H171Z"/></g><path d="M120 178V184M137 178V184M146 181H153M162 176V182M171 180.500H178" stroke="#2b1c16"/>`;

export const AMBIENTES = { cafe, agua, sofa, lazer };
export const desenharAmbiente = (nome, noite) => `<svg viewBox="0 0 300 285">${AMBIENTES[nome](noite)}</svg>`;

// ---------- pessoas de folga (origem nos pés) ----------

const CALCA = '#3a4a5e';
const perna = (x, classe = '') => `<g class="${classe}"><path d="M${x}-34V-4" stroke="${CALCA}" stroke-width="10"/><path d="M${x - 6}-1H${x + 7}V-6H${x - 4}Z" fill="#2b1c16"/></g>`;
const SENTADO = `<path d="M-8-32L-13-24V-4M8-32L13-24V-4" fill="none" stroke="${CALCA}" stroke-width="11" stroke-linejoin="round"/><path d="M-20 0H-7V-6H-17ZM20 0H7V-6H17Z" fill="#2b1c16"/>`;
const BEBIDAS = {
  cafe: '<path d="M4-14H19V1H4Z" fill="#f6efe0"/><path d="M19-11Q26-11 26-6 26-1 19-1" fill="none" stroke="#f6efe0" stroke-width="3"/>',
  agua: '<path d="M4-17H18L16 2H6Z" fill="#dfeff2"/><path d="M5-9H17L16 2H6Z" fill="#7cc4de"/>',
};
const LIVRO = '<path d="M0 44L-22 38V18Q-10 15 0 22 10 15 22 18V38Z" fill="#fbf4e2"/><path d="M0 22V44M-17 25L-5 28M5 28L17 25" stroke="#a9b3b0" stroke-width="2"/>';
const SONO = '<g class="sopro" fill="none" stroke="#f8f1e2" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M22-52H31L22-42H31"/><path d="M37-70H49L37-57H49"/></g>';

export const POSES = ['andando', 'cafe', 'agua', 'lendo', 'dormindo', 'jogando'];

export function desenharFolga(id, pose) {
  const j = jeito(id);
  const b = (lado, cotovelo, mao) => braco([ombros[lado], cotovelo, mao], j.camisa, j.pele);
  const sentado = ['lendo', 'dormindo', 'jogando'].includes(pose);
  const solto = (lado) => b(lado, lado === 'e' ? [-30, 30] : [30, 30], lado === 'e' ? [-25, 48] : [25, 48]);
  const maos = {
    andando: solto('e') + solto('d'),
    cafe: `${solto('e')}<g class="bebe">${b('d', [38, 24], [18, 2])}${BEBIDAS.cafe}</g>`,
    agua: `${solto('e')}<g class="bebe">${b('d', [38, 24], [18, 2])}${BEBIDAS.agua}</g>`,
    lendo: LIVRO + b('e', [-36, 32], [-20, 34]) + b('d', [36, 32], [20, 34]),
    dormindo: b('e', [-34, 32], [-6, 42]) + b('d', [34, 32], [8, 42]) + SONO,
    jogando: `${b('e', [-34, 32], [-14, 42])}<g class="bate">${b('d', [38, 28], [34, 16])}<rect x="30" y="2" width="9" height="16" fill="#fbf4e2" stroke="#2b1c16"/></g>`,
  }[pose];
  const rosto = pose === 'dormindo' ? 'sereno' : 'calmo';
  const pernas = sentado ? SENTADO : perna(-7, pose === 'andando' ? 'passo-a' : '') + perna(7, pose === 'andando' ? 'passo-b' : '');
  return `<svg viewBox="-45 -122 90 128"><ellipse rx="24" ry="5" fill="#000" opacity=".25"/>${pernas}
    <g transform="translate(0 ${sentado ? -56 : -64}) scale(.68)">${busto(j, rosto)}${maos}</g></svg>`;
}
