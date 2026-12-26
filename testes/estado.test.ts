import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITES, Oficina, type ItemListado } from '../src/estado.ts';
import type { Evento, NomeEvento } from '../src/regras.ts';

const S = 'a'.repeat(16);
const A = 'b'.repeat(16);
const MIN = 60_000;

const ev = (evento: NomeEvento, quando: number, extra: Partial<Evento> = {}): Evento => ({
  v: 1, sessao: S, agente: null, oficio: null, evento, ferramenta: null, projeto: 'Loja', quando, ...extra,
});
const item = (estado: ItemListado['estado'], extra: Partial<ItemListado> = {}): ItemListado => ({
  sessao: S, projeto: 'Loja', estado, motivo: estado === 'esperando' ? 'permissao' : null, descricao: null, ...extra,
});
function oficina(...eventos: Evento[]) {
  const o = new Oficina();
  for (const e of eventos) o.receber(e, e.quando);
  return o;
}
const unica = (o: Oficina) => {
  const [s, ...resto] = o.retrato();
  assert.ok(s); assert.equal(resto.length, 0);
  return s;
};

test('um turno completo', () => {
  const o = oficina(ev('SessionStart', 1));
  assert.equal(unica(o).estado, 'chegando');
  o.receber(ev('UserPromptSubmit', 2), 2);
  assert.equal(unica(o).estado, 'trabalhando');
  o.receber(ev('PreToolUse', 3, { ferramenta: 'editar' }), 3);
  assert.equal(unica(o).ferramenta, 'editar');
  o.receber(ev('PostToolUse', 4, { ferramenta: 'editar' }), 4);
  assert.equal(unica(o).ferramenta, null);
  o.receber(ev('Stop', 5), 5);
  assert.equal(unica(o).estado, 'descansando');
  assert.equal(unica(o).desde, 5);
});

test('ferramenta que falha não derruba o agente, turno que falha sim', () => {
  const o = oficina(ev('UserPromptSubmit', 1), ev('PostToolUseFailure', 2, { ferramenta: 'terminal' }));
  assert.equal(unica(o).estado, 'trabalhando');
  o.receber(ev('StopFailure', 3), 3);
  assert.equal(unica(o).estado, 'falhou');
});

test('pedido de permissão levanta a mão, e seguir trabalhando abaixa', () => {
  const o = oficina(ev('UserPromptSubmit', 1), ev('PreToolUse', 2, { ferramenta: 'terminal' }), ev('PermissionRequest', 3));
  assert.equal(unica(o).estado, 'esperando');
  assert.equal(unica(o).motivo, 'permissao');
  o.receber(ev('PostToolUse', 4, { ferramenta: 'terminal' }), 4);
  assert.equal(unica(o).estado, 'trabalhando');
  assert.equal(unica(o).motivo, null);
});

test('pergunta ao usuário também levanta a mão', () => {
  const o = oficina(ev('PreToolUse', 1, { ferramenta: 'pergunta' }));
  assert.equal(unica(o).estado, 'esperando');
  assert.equal(unica(o).motivo, 'resposta');
});

test('interromper e negar abaixam a mão', () => {
  assert.equal(unica(oficina(ev('PermissionRequest', 1), ev('Interrupt', 2))).estado, 'descansando');
  assert.equal(unica(oficina(ev('PermissionRequest', 1), ev('PermissionDenied', 2))).estado, 'trabalhando');
});

test('aviso atrasado não desfaz um mais novo', () => {
  const o = oficina(ev('UserPromptSubmit', 1), ev('Stop', 5));
  o.receber(ev('PostToolUse', 4), 6);
  assert.equal(unica(o).estado, 'descansando');
});

test('SessionStart no meio da conversa não muda o estado', () => {
  assert.equal(unica(oficina(ev('UserPromptSubmit', 1), ev('SessionStart', 2))).estado, 'trabalhando');
});

test('aprendiz chega, trabalha e sai sem mexer no mestre', () => {
  const doAgente = { agente: A, oficio: 'explorador' as const };
  const o = oficina(ev('UserPromptSubmit', 1), ev('Stop', 2), ev('SubagentStart', 3, doAgente),
    ev('PreToolUse', 4, { ...doAgente, ferramenta: 'ler' }));
  assert.equal(unica(o).estado, 'descansando');
  assert.deepEqual(unica(o).agentes.map((a) => [a.oficio, a.estado, a.ferramenta]), [['explorador', 'trabalhando', 'ler']]);
  o.receber(ev('SubagentStop', 6, doAgente), 6);
  o.receber(ev('PostToolUse', 5, doAgente), 7);
  assert.equal(unica(o).agentes.length, 0);
});

test('permissão pedida por um aprendiz só é resolvida por ele', () => {
  const o = oficina(ev('UserPromptSubmit', 1), ev('SubagentStart', 2, { agente: A }), ev('PermissionRequest', 3, { agente: A }));
  assert.equal(unica(o).estado, 'esperando');
  o.receber(ev('PostToolUse', 4), 4);
  assert.equal(unica(o).estado, 'esperando');
  o.receber(ev('PostToolUse', 5, { agente: A }), 5);
  assert.equal(unica(o).estado, 'trabalhando');
});

test('listagem corrige a mão levantada que sobrou do Esc', () => {
  const o = oficina(ev('PermissionRequest', 1000));
  o.conciliar([item('descansando')], 5000, 5100);
  assert.equal(unica(o).estado, 'descansando');
});

test('listagem mais velha que o último aviso não muda o estado', () => {
  const o = oficina(ev('PermissionRequest', 1000));
  o.conciliar([item('trabalhando')], 900, 1100);
  assert.equal(unica(o).estado, 'esperando');
});

test('listagem sozinha mostra sessão que os hooks não avisaram', () => {
  const o = new Oficina();
  o.conciliar([item('esperando', { descricao: 'Arrumar vitrine' })], 1, 2);
  assert.equal(unica(o).estado, 'esperando');
  assert.equal(unica(o).descricao, 'Arrumar vitrine');
});

test('sumir duas vezes da listagem encerra, uma vez não', () => {
  const o = new Oficina();
  o.conciliar([item('descansando')], 1, 1);
  o.conciliar([], 2, 2);
  assert.equal(unica(o).estado, 'descansando');
  o.conciliar([], 3, 3);
  assert.equal(unica(o).estado, 'saiu');
});

test('sessão que nunca apareceu na listagem não é encerrada por ausência', () => {
  const o = oficina(ev('UserPromptSubmit', 1));
  o.conciliar([], 2, 2); o.conciliar([], 3, 3); o.conciliar([], 4, 4);
  assert.equal(unica(o).estado, 'trabalhando');
});

test('silêncio vira sem sinal, com mais paciência se há ferramenta aberta', () => {
  const o = oficina(ev('UserPromptSubmit', 0));
  o.envelhecer(LIMITES.silencio + 1);
  assert.equal(unica(o).estado, 'sem-sinal');
  const comFerramenta = oficina(ev('PreToolUse', 0, { ferramenta: 'terminal' }));
  comFerramenta.envelhecer(LIMITES.silencio + 1);
  assert.equal(unica(comFerramenta).estado, 'trabalhando');
  comFerramenta.envelhecer(LIMITES.silencioComFerramenta + 1);
  assert.equal(unica(comFerramenta).estado, 'sem-sinal');
});

test('listagem que confirma a sessão evita o sem sinal', () => {
  const o = oficina(ev('UserPromptSubmit', 0));
  o.conciliar([item('trabalhando')], 10 * MIN, 10 * MIN);
  o.envelhecer(10 * MIN + 1);
  assert.equal(unica(o).estado, 'trabalhando');
});

test('quem saiu some da tela depois de um tempo e pode voltar', () => {
  const o = oficina(ev('SessionStart', 1), ev('SessionEnd', 2));
  assert.equal(unica(o).estado, 'saiu');
  o.receber(ev('SessionStart', 3), 3);
  assert.equal(unica(o).estado, 'chegando');
  o.receber(ev('SessionEnd', 4), 4);
  o.envelhecer(4 + LIMITES.despedida + 1);
  assert.equal(o.retrato().length, 0);
});

test('listagem atrasada não ressuscita quem acabou de sair', () => {
  const o = oficina(ev('SessionStart', 1000), ev('SessionEnd', 2000));
  o.conciliar([item('descansando')], 2500, 2600);
  assert.equal(unica(o).estado, 'saiu');
});

test('quem espera você vem primeiro', () => {
  const o = oficina(ev('UserPromptSubmit', 1), ev('PermissionRequest', 2, { sessao: 'c'.repeat(16) }));
  assert.deepEqual(o.retrato().map((s) => s.estado), ['esperando', 'trabalhando']);
});

// ---------- casos achados na revisão ----------

const B = 'd'.repeat(16);

test('resolver uma mão não esconde a outra', () => {
  const o = oficina(ev('UserPromptSubmit', 1), ev('PermissionRequest', 2, { agente: A }), ev('PermissionRequest', 3, { agente: B }),
    ev('PostToolUse', 4, { agente: B }));
  assert.equal(unica(o).estado, 'esperando');
  assert.deepEqual(unica(o).agentes.map((a) => a.estado), ['esperando', 'trabalhando']);
  o.receber(ev('PostToolUse', 5, { agente: A }), 5);
  assert.equal(unica(o).estado, 'trabalhando');
});

test('o pedido do mestre sobrevive ao do aprendiz', () => {
  const o = oficina(ev('PermissionRequest', 1), ev('PermissionRequest', 2, { agente: A }), ev('PostToolUse', 3, { agente: A }));
  assert.equal(unica(o).estado, 'esperando');
});

test('aprendiz que pediu e saiu devolve o mestre ao descanso', () => {
  const o = oficina(ev('Stop', 1), ev('PermissionRequest', 2, { agente: A }), ev('SubagentStop', 3, { agente: A }));
  assert.equal(unica(o).estado, 'descansando');
});

test('mão de aprendiz perdido não fica presa', () => {
  const o = oficina(ev('PermissionRequest', 1, { agente: A }), ev('UserPromptSubmit', 2));
  assert.equal(unica(o).estado, 'trabalhando');
});

test('sessão que a listagem dá por encerrada não reaparece', () => {
  const o = new Oficina();
  o.conciliar([item('trabalhando')], 1, 1);
  for (let t = 10_000; t < 5 * MIN; t += 5_000) { o.conciliar([item('saiu')], t, t); o.envelhecer(t); }
  assert.equal(o.retrato().length, 0);
});

test('pergunta que também pede permissão continua sendo pergunta', () => {
  const o = oficina(ev('PreToolUse', 1, { ferramenta: 'pergunta' }), ev('PermissionRequest', 2, { ferramenta: 'pergunta' }));
  assert.equal(unica(o).motivo, 'resposta');
});
