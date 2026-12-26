// O que cada um faz quando está de folga. Ninguém manda: cada pessoa tem seus
// gostos (saem do id) e troca de canto quando dá vontade.

import { AMBIENTES, desenharAmbiente, desenharFolga } from './canto.js';

/** Onde dá para ficar, em coordenadas do ambiente (300 x 285), com os pés em x, y. */
export const LUGARES = [
  { canto: 'cafe', x: 92, y: 236, pose: 'cafe' }, { canto: 'cafe', x: 214, y: 240, pose: 'cafe' },
  { canto: 'agua', x: 132, y: 232, pose: 'agua' }, { canto: 'agua', x: 216, y: 244, pose: 'agua' },
  { canto: 'sofa', x: 92, y: 222, pose: 'lendo' }, { canto: 'sofa', x: 168, y: 222, pose: 'lendo' },
  { canto: 'lazer', x: 71, y: 234, pose: 'jogando' }, { canto: 'lazer', x: 229, y: 234, pose: 'jogando' },
];
export const NOMES = { cafe: 'no cafezinho', agua: 'tomando uma água', sofa: 'no sofá', lazer: 'no dominó' };

const LARGURA = 300;
const ALTURA = 285;
const PASSO = 85; // px por segundo
const ANTES_DE_SAIR = 5_000;
/** Quem já descansava quando a página abriu aparece sentado, sem refazer o caminho. */
const JA_ESTAVA = 20_000;
const SONECA = 30 * 60_000;
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

const gosto = (id, canto) => 1 + (parseInt(id[8 + Object.keys(AMBIENTES).indexOf(canto)], 16) % 4);

/** Sorteia o próximo lugar livre, de preferência em outro canto e ao gosto da pessoa. */
export function escolher(id, livres, atual, sorte = Math.random) {
  const outros = livres.filter((l) => l.canto !== atual?.canto);
  const opcoes = outros.length > 0 ? outros : livres;
  let ponto = sorte() * opcoes.reduce((t, l) => t + gosto(id, l.canto), 0);
  return opcoes.find((l) => (ponto -= gosto(id, l.canto)) < 0) ?? opcoes.at(-1) ?? null;
}

export class Folga {
  #pessoas = new Map();
  #area;
  #camada;
  #parada;
  #noite = null;

  /** `parada` diz se o usuário desligou as animações. */
  constructor(area, parada) {
    this.#area = area;
    this.#parada = () => parada() || semMovimento.matches;
    this.#pintar();
    this.#camada = document.createElement('div');
    this.#camada.className = 'gente';
    area.append(this.#camada);
    new ResizeObserver(() => { for (const p of this.#pessoas.values()) this.#pousar(p); }).observe(area);
  }

  #pintar() {
    const hora = new Date().getHours();
    const noite = hora < 6 || hora >= 18;
    if (noite === this.#noite) return;
    this.#noite = noite;
    for (const canto of Object.keys(AMBIENTES)) {
      const e = this.#area.querySelector(`[data-canto=${canto}]`);
      e.innerHTML = desenharAmbiente(canto, noite);
    }
  }

  /** Em que canto a sessão está, ou null se ela está na bancada. */
  onde(id) { return this.#pessoas.get(id)?.lugar.canto ?? null; }

  atualizar(sessoes) {
    const agora = Date.now();
    this.#pintar();
    const ociosas = new Map(sessoes.filter((s) => s.estado === 'descansando' && agora - s.desde > ANTES_DE_SAIR).map((s) => [s.id, s]));
    for (const [id, p] of this.#pessoas) if (!ociosas.has(id)) this.#voltar(id, p);
    for (const [id, s] of ociosas) {
      const p = this.#pessoas.get(id) ?? this.#chegar(id, agora - s.desde > JA_ESTAVA);
      if (!p) continue; // Cantinho cheio: descansa na própria bancada.
      p.sono = agora - s.desde > SONECA;
      if (p.nome.textContent !== s.projeto) p.nome.textContent = s.projeto;
      if (!p.andando) this.#fazer(p);
      if (agora > p.vontade && !this.#parada()) this.#passear(p);
    }
    const bebendo = [...this.#pessoas.values()].some((p) => p.lugar.canto === 'agua' && !p.andando);
    this.#area.classList.toggle('servindo-agua', bebendo);
  }

  #livres() {
    const ocupados = new Set([...this.#pessoas.values()].map((p) => p.lugar));
    return LUGARES.filter((l) => !ocupados.has(l));
  }

  #chegar(id, direto) {
    const lugar = escolher(id, this.#livres(), null);
    if (!lugar) return null;
    const e = document.createElement('div');
    e.className = 'pessoa';
    const corpo = document.createElement('div');
    corpo.className = 'corpo';
    const nome = document.createElement('span');
    nome.className = 'nome';
    e.append(corpo, nome);
    this.#camada.append(e);
    const p = { id, e, corpo, nome, lugar, pose: '', andando: false, sono: false, vontade: 0, relogio: 0, x: -40, y: 0 };
    this.#pessoas.set(id, p);
    p.y = this.#medir(lugar).y;
    if (direto) {
      p.vontade = Date.now() + 10_000 + Math.random() * 50_000;
      this.#pousar(p);
    } else this.#andar(p, lugar);
    return p;
  }

  #voltar(id, p) {
    clearTimeout(p.relogio);
    this.#pessoas.delete(id);
    p.e.classList.add('indo');
    setTimeout(() => p.e.remove(), 300);
  }

  #passear(p) {
    const lugar = escolher(p.id, this.#livres(), p.lugar);
    if (lugar) this.#andar(p, lugar);
    else p.vontade = Date.now() + 15_000;
  }

  #medir(lugar) {
    const canto = this.#area.querySelector(`[data-canto=${lugar.canto}]`);
    const escala = canto.offsetWidth / LARGURA;
    return { x: canto.offsetLeft + lugar.x * escala, y: canto.offsetTop + lugar.y * (canto.offsetHeight / ALTURA), escala };
  }

  #colocar(p, segundos) {
    const { x, y, escala } = this.#medir(p.lugar);
    p.x = x;
    p.y = y;
    p.e.style.width = `${104 * escala}px`;
    p.nome.style.maxWidth = `${Math.round(116 * Math.min(1, escala))}px`;
    p.e.style.transitionDuration = `${segundos}s`;
    p.e.style.transform = `translate(${x}px, ${y}px)`;
    p.e.style.zIndex = String(Math.round(y));
  }

  #andar(p, lugar) {
    const destino = this.#medir(lugar);
    // Um ponto de partida já desenhado, senão não há o que animar.
    p.e.style.width = `${104 * destino.escala}px`;
    if (!p.pose) { p.e.style.transform = `translate(${p.x}px, ${p.y}px)`; void p.e.offsetWidth; }
    const segundos = this.#parada() ? 0 : Math.max(0.8, Math.hypot(destino.x - p.x, destino.y - p.y) / (PASSO * (0.8 + Math.random() * 0.4)));
    p.corpo.classList.toggle('virado', destino.x < p.x);
    p.lugar = lugar;
    p.andando = true;
    // Fica de 20 a 60 segundos e aí muda de ideia.
    p.vontade = Date.now() + segundos * 1000 + 20_000 + Math.random() * 40_000;
    this.#posar(p, 'andando');
    this.#colocar(p, segundos);
    p.relogio = setTimeout(() => this.#pousar(p), segundos * 1000);
  }

  /** Chegou, ou a janela mudou de tamanho: assenta no lugar sem caminhar. */
  #pousar(p) {
    clearTimeout(p.relogio);
    p.andando = false;
    this.#colocar(p, 0);
    this.#fazer(p);
  }

  #fazer(p) {
    this.#posar(p, p.sono && p.lugar.canto === 'sofa' ? 'dormindo' : p.lugar.pose);
    p.corpo.classList.toggle('virado', p.lugar.canto === 'lazer' && p.lugar.x > LARGURA / 2);
  }

  #posar(p, pose) {
    if (p.pose === pose) return;
    p.pose = pose;
    p.corpo.innerHTML = desenharFolga(p.id, pose);
  }
}
