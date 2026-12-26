// Máquina de estados: junta os avisos dos hooks (detalhe, na hora) com a
// listagem do Claude (correção periódica). Sem relógio nem rede aqui dentro.

import type { Evento, Ferramenta, Oficio } from './regras.ts';

export type Estado =
  | 'chegando' | 'trabalhando' | 'esperando' | 'descansando' | 'falhou' | 'sem-sinal' | 'saiu';
export type Motivo = 'permissao' | 'resposta';

export interface AgenteVisto {
  id: string; oficio: Oficio; estado: 'trabalhando' | 'esperando' | 'sem-sinal';
  ferramenta: Ferramenta | null; desde: number; ultimoSinal: number;
}
export interface SessaoVista {
  id: string; projeto: string; descricao: string | null; estado: Estado; motivo: Motivo | null;
  ferramenta: Ferramenta | null; desde: number; ultimoSinal: number; agentes: AgenteVisto[];
}
export interface ItemListado {
  sessao: string; projeto: string; descricao: string | null; estado: Estado | null; motivo: Motivo | null;
}

type EstadoDoMestre = Exclude<Estado, 'esperando'>;
type Aprendiz = Omit<AgenteVisto, 'estado'> & { quieto: boolean };
interface Sessao {
  id: string; projeto: string; descricao: string | null;
  mestre: EstadoDoMestre; desde: number; ferramenta: Ferramenta | null;
  /** Quem espera por você. Enquanto houver alguém, a sessão toda aparece esperando. */
  maos: Map<string, { motivo: Motivo; desde: number }>;
  aprendizes: Map<string, Aprendiz>;
  /** Horário de saída de cada aprendiz, para ignorar avisos atrasados dele. */
  saidas: Map<string, number>;
  ultimoSinal: number; ultimoDoMestre: number; listada: boolean; ausencias: number;
}

const MESTRE = 'mestre';
/** A listagem diz que alguém espera, mas não diz quem. */
const ALGUEM = 'alguem';

const MIN = 60_000;
export const LIMITES = {
  silencio: 3 * MIN,
  silencioComFerramenta: 12 * MIN,
  sumico: 60 * MIN,
  esquecimento: 24 * 60 * MIN,
  despedida: MIN,
  /** Folga para a listagem perceber que uma sessão acabou de sair. */
  folgaDaListagem: 3_000,
} as const;

const ORDEM: Estado[] = ['esperando', 'falhou', 'trabalhando', 'chegando', 'sem-sinal', 'descansando', 'saiu'];

export class Oficina {
  #sessoes = new Map<string, Sessao>();

  receber(e: Evento, agora: number): void {
    // Um relógio adiantado faria os avisos seguintes parecerem velhos.
    const quando = Math.min(e.quando, agora);
    const s = this.#sessoes.get(e.sessao) ?? this.#abrir(e.sessao, e.projeto, quando);
    s.projeto = e.projeto;
    if (e.agente) this.#doAprendiz(s, e, e.agente, quando);
    else this.#doMestre(s, e, quando);
  }

  #abrir(id: string, projeto: string, quando: number): Sessao {
    const nova: Sessao = {
      id, projeto, descricao: null, mestre: 'chegando', desde: quando, ferramenta: null,
      maos: new Map(), aprendizes: new Map(), saidas: new Map(),
      ultimoSinal: quando, ultimoDoMestre: 0, listada: false, ausencias: 0,
    };
    this.#sessoes.set(id, nova);
    return nova;
  }

  #mudar(s: Sessao, mestre: EstadoDoMestre, quando: number, ferramenta: Ferramenta | null = null): void {
    if (s.mestre !== mestre) s.desde = quando;
    s.mestre = mestre;
    s.ferramenta = ferramenta;
    if (mestre === 'saiu') {
      s.maos.clear(); s.aprendizes.clear(); s.saidas.clear();
      s.listada = false; s.ausencias = 0;
    }
  }

  #levantarMao(s: Sessao, quem: string, e: Evento, quando: number): void {
    const motivo: Motivo = e.ferramenta === 'pergunta' ? 'resposta' : 'permissao';
    s.maos.set(quem, { motivo, desde: s.maos.get(quem)?.desde ?? quando });
  }

  #doMestre(s: Sessao, e: Evento, quando: number): void {
    if (quando < s.ultimoDoMestre) return;
    s.ultimoDoMestre = quando;
    s.ultimoSinal = Math.max(s.ultimoSinal, quando);
    if (e.evento === 'SessionStart') {
      // Também dispara no meio da conversa, ao compactar: aí não muda nada.
      if (s.mestre === 'saiu' || s.mestre === 'sem-sinal') this.#mudar(s, 'chegando', quando);
      return;
    }
    if (e.evento === 'SubagentStart' || e.evento === 'SubagentStop') return; // Sem id não há o que mostrar.

    // Você escreveu ou interrompeu: nenhum pedido antigo continua na tela.
    if (e.evento === 'UserPromptSubmit' || e.evento === 'Interrupt') s.maos.clear();
    s.maos.delete(MESTRE);
    s.maos.delete(ALGUEM);
    switch (e.evento) {
      case 'PreToolUse': this.#mudar(s, 'trabalhando', quando, e.ferramenta); break;
      case 'Stop':
      case 'Interrupt': this.#mudar(s, 'descansando', quando); break;
      case 'StopFailure': this.#mudar(s, 'falhou', quando); break;
      case 'SessionEnd': this.#mudar(s, 'saiu', quando); break;
      default: this.#mudar(s, 'trabalhando', quando);
    }
    const pergunta = e.evento === 'PreToolUse' && e.ferramenta === 'pergunta';
    if (e.evento === 'PermissionRequest' || pergunta) this.#levantarMao(s, MESTRE, e, quando);
  }

  #doAprendiz(s: Sessao, e: Evento, id: string, quando: number): void {
    const conhecido = s.aprendizes.get(id);
    const encerrada = s.mestre === 'saiu' && quando <= s.desde;
    if (encerrada || quando < (conhecido?.ultimoSinal ?? s.saidas.get(id) ?? 0)) return;
    s.ultimoSinal = Math.max(s.ultimoSinal, quando);
    s.maos.delete(id);
    if (e.evento === 'SubagentStop') {
      s.aprendizes.delete(id);
      s.saidas.set(id, quando);
      return;
    }
    s.saidas.delete(id);
    s.aprendizes.set(id, {
      id, oficio: e.oficio ?? 'geral', quieto: false, desde: conhecido?.desde ?? quando, ultimoSinal: quando,
      ferramenta: e.evento === 'PreToolUse' ? e.ferramenta : null,
    });
    if (e.evento === 'PermissionRequest') this.#levantarMao(s, id, e, quando);
    if (s.mestre === 'saiu') this.#mudar(s, 'trabalhando', quando);
  }

  /** `consultadaEm` é quando a consulta começou: avisos mais novos que ela ganham. */
  conciliar(lista: ItemListado[], consultadaEm: number, agora: number): void {
    const presentes = new Set<string>();
    for (const item of lista) {
      const existente = this.#sessoes.get(item.sessao);
      if (item.estado === 'saiu' && !existente) continue;
      if (existente?.mestre === 'saiu' && consultadaEm < existente.desde + LIMITES.folgaDaListagem) continue;
      presentes.add(item.sessao);
      const s = existente ?? this.#abrir(item.sessao, item.projeto, agora);
      s.projeto = item.projeto;
      s.descricao = item.descricao;
      s.listada = true;
      s.ausencias = 0;
      if (existente && s.ultimoSinal >= consultadaEm) continue;
      s.ultimoSinal = agora;
      this.#seguirListagem(s, item, agora);
    }
    for (const s of this.#sessoes.values()) {
      if (!s.listada || presentes.has(s.id) || s.ultimoSinal >= consultadaEm) continue;
      s.ausencias += 1;
      if (s.ausencias >= 2) this.#mudar(s, 'saiu', agora);
    }
  }

  #seguirListagem(s: Sessao, { estado, motivo }: ItemListado, agora: number): void {
    if (estado === 'esperando') {
      if (s.mestre !== 'trabalhando') this.#mudar(s, 'trabalhando', agora);
      if (s.maos.size === 0) s.maos.set(ALGUEM, { motivo: motivo ?? 'resposta', desde: agora });
      return;
    }
    if (estado) s.maos.clear();
    const novo = estado ?? (s.mestre === 'saiu' ? 'descansando' : s.mestre);
    // Para a listagem, um turno que falhou é só uma sessão parada.
    const falhaMantida = novo === 'descansando' && s.mestre === 'falhou';
    if (novo !== s.mestre && !falhaMantida) this.#mudar(s, novo, agora);
  }

  /** Aplica a passagem do tempo: quem ficou quieto demais, quem já foi embora. */
  envelhecer(agora: number): void {
    for (const s of this.#sessoes.values()) {
      if (s.mestre === 'saiu') {
        if (agora - s.desde > LIMITES.despedida) this.#sessoes.delete(s.id);
        continue;
      }
      this.#envelhecerAprendizes(s, agora);
      const quieta = agora - s.ultimoSinal;
      const ativa = s.maos.size === 0 && (s.mestre === 'trabalhando' || s.mestre === 'chegando');
      const limite = s.ferramenta ? LIMITES.silencioComFerramenta : LIMITES.silencio;
      if (quieta > LIMITES.esquecimento || (s.mestre === 'sem-sinal' && quieta > LIMITES.sumico)) this.#mudar(s, 'saiu', agora);
      else if (ativa && quieta > limite) this.#mudar(s, 'sem-sinal', agora);
    }
  }

  #envelhecerAprendizes(s: Sessao, agora: number): void {
    for (const a of s.aprendizes.values()) {
      const silencio = agora - a.ultimoSinal;
      a.quieto = silencio > LIMITES.silencioComFerramenta;
      // Com a mão levantada ele pode estar só esperando você, por horas.
      if (silencio > (s.maos.has(a.id) ? LIMITES.esquecimento : LIMITES.sumico)) {
        s.aprendizes.delete(a.id);
        s.maos.delete(a.id);
      }
    }
    for (const [id, saiu] of s.saidas) if (agora - saiu > LIMITES.despedida) s.saidas.delete(id);
  }

  get movimentada(): boolean {
    return this.retrato().some((s) => !['descansando', 'saiu'].includes(s.estado) || s.agentes.length > 0);
  }

  retrato(): SessaoVista[] {
    return [...this.#sessoes.values()].map(retratar)
      .sort((a, b) => ORDEM.indexOf(a.estado) - ORDEM.indexOf(b.estado) || a.desde - b.desde);
  }
}

function retratar(s: Sessao): SessaoVista {
  const mao = [...s.maos.values()].sort((a, b) => a.desde - b.desde)[0];
  return {
    id: s.id, projeto: s.projeto, descricao: s.descricao,
    estado: mao ? 'esperando' : s.mestre, motivo: mao?.motivo ?? null,
    ferramenta: mao ? null : s.ferramenta, desde: mao?.desde ?? s.desde, ultimoSinal: s.ultimoSinal,
    agentes: [...s.aprendizes.values()].map(({ quieto, ...a }) => ({
      ...a, estado: s.maos.has(a.id) ? 'esperando' : quieto ? 'sem-sinal' : 'trabalhando',
    })),
  };
}
