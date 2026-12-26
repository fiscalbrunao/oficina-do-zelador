import assert from 'node:assert/strict';
import { test } from 'node:test';
import { desenharBancada, desenharSeverino } from '../tela/desenho.js';
import { AMBIENTES, desenharAmbiente, desenharFolga, POSES } from '../tela/canto.js';
import { FERRAMENTAS, OFICIOS } from '../src/regras.ts';

const ESTADOS = ['chegando', 'trabalhando', 'esperando', 'descansando', 'falhou', 'sem-sinal', 'saiu'];
const id = '0123456789abcdef';

test('todo estado, ferramenta e ofício tem desenho completo e aceito pela CSP', () => {
  const desenhos = [desenharSeverino(true), desenharSeverino(false)];
  for (const estado of ESTADOS) for (const ferramenta of [null, ...FERRAMENTAS]) {
    const agentes = OFICIOS.map((oficio) => ({ id, oficio, estado: estado === 'esperando' ? estado : 'trabalhando' }));
    desenhos.push(desenharBancada({ id, estado, ferramenta, agentes }));
  }
  for (const nome of Object.keys(AMBIENTES)) desenhos.push(desenharAmbiente(nome, true), desenharAmbiente(nome, false));
  for (const pose of POSES) desenhos.push(desenharFolga(id, pose));
  for (const d of desenhos) {
    assert.doesNotMatch(d, /undefined|NaN|null|\[object/);
    for (const [tag] of d.matchAll(/<\w+[^>]*>/g)) {
      // A animação apagaria o transform do atributo e soltaria a peça do lugar.
      assert.ok(!(tag.includes('transform=') && /class="(vaivem|bate|acena|gira|mira|toca|chamado|entra|bebe|passo-a|passo-b|respira|rabo|bolhas|notas)/.test(tag)), tag);
    }
    assert.doesNotMatch(d, /style=|<script|<style|\son\w+=|href=/);
  }
});
