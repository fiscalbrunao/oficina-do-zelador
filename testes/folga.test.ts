import assert from 'node:assert/strict';
import { test } from 'node:test';

Object.assign(globalThis, { matchMedia: () => ({ matches: false }) });
const { escolher, LUGARES } = await import('../tela/folga.js');
const { POSES } = await import('../tela/canto.js');
const id = '0123456789abcdef';

test('a vontade leva a outro canto, sempre a um lugar livre', () => {
  const atual = LUGARES[0]!;
  for (let i = 0; i < 100; i += 1) {
    const destino = escolher(id, LUGARES.slice(1), atual, () => i / 100);
    assert.ok(destino && destino.canto !== atual.canto);
  }
});

test('com um só canto livre ainda se ajeita, e cheio fica onde está', () => {
  assert.equal(escolher(id, [LUGARES[1]], LUGARES[0]), LUGARES[1]);
  assert.equal(escolher(id, [], LUGARES[0]), null);
});

test('com o tempo, todo mundo passa por todos os cantos', () => {
  const vistos = new Set(Array.from({ length: 200 }, (_, i) => escolher(id, LUGARES, null, () => i / 200)?.canto));
  assert.equal(vistos.size, 4);
});

test('todo lugar tem uma pose desenhada', () => {
  for (const l of LUGARES) assert.ok(POSES.includes(l.pose));
});
