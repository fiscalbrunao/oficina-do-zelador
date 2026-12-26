import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { comandoDoFiltro, comOficina, mudarAjustes, semOficina, situacaoDosAvisos } from '../src/instalar.ts';
import { EVENTOS } from '../src/regras.ts';

const PRINCIPAL = fileURLToPath(new URL('../src/principal.ts', import.meta.url));
let pasta: string;
let arquivo: string;
beforeEach(() => {
  pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'oficina-João-'));
  arquivo = path.join(pasta, 'settings.json');
  process.env.CLAUDE_CONFIG_DIR = pasta;
  process.env.OFICINA_CASA = path.join(pasta, 'casa');
});
const meus = {
  model: 'x',
  hooks: {
    Stop: [{ hooks: [{ type: 'command', command: 'meu-aviso' }] }],
    PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'meu-guarda' }] }],
  },
};

test('instalar soma aos hooks do usuário e remover devolve como era', () => {
  const com = comOficina(meus, comandoDoFiltro()) as typeof meus;
  assert.equal(com.hooks.Stop.length, 2);
  assert.deepEqual(com.hooks.PreToolUse[0], meus.hooks.PreToolUse[0]);
  assert.deepEqual(Object.keys(com.hooks).sort(), [...EVENTOS].sort());
  assert.deepEqual(semOficina(com), meus);
  assert.deepEqual(semOficina(comOficina({ model: 'x' }, comandoDoFiltro())), { model: 'x' });
});

test('instalar duas vezes não duplica', () => {
  const uma = comOficina(meus, comandoDoFiltro());
  assert.deepEqual(comOficina(uma, comandoDoFiltro()), uma);
});

test('guarda cópia antes de mudar e não toca em JSON quebrado', () => {
  fs.writeFileSync(arquivo, JSON.stringify(meus));
  const copia = mudarAjustes((a) => comOficina(a, comandoDoFiltro()));
  assert.ok(copia);
  assert.deepEqual(JSON.parse(fs.readFileSync(copia, 'utf8')), meus);
  assert.equal(mudarAjustes((a) => comOficina(a, comandoDoFiltro())), null);

  fs.writeFileSync(arquivo, '{ // comentário');
  assert.throws(() => mudarAjustes(semOficina), /Não mexi em nada/);
  assert.equal(fs.readFileSync(arquivo, 'utf8'), '{ // comentário');
});

test('reconhece avisos ligados, desligados e de outra pasta', () => {
  assert.equal(situacaoDosAvisos(), 'desligados');
  fs.writeFileSync(arquivo, JSON.stringify(meus));
  assert.equal(situacaoDosAvisos(), 'desligados');
  mudarAjustes((a) => comOficina(a, comandoDoFiltro()));
  assert.equal(situacaoDosAvisos(), 'ligados');
  mudarAjustes((a) => comOficina(a, comandoDoFiltro().replace('/src/', '/pasta-velha/src/')));
  assert.equal(situacaoDosAvisos(), 'outra-pasta');
  fs.writeFileSync(arquivo, '{');
  assert.equal(situacaoDosAvisos(), 'ilegivel');
});

test('comandos de projeto e avulsas', () => {
  const rodar = (...args: string[]) => execFileSync(process.execPath, ['--no-warnings', PRINCIPAL, ...args], { encoding: 'utf8', stdio: 'pipe' });
  assert.match(rodar('projeto', pasta, 'Minha loja'), /Minha loja: /);
  assert.match(rodar('avulsas', 'nao'), /Avulsas: desligadas/);
  assert.match(rodar('tirar', pasta), /Nenhum projeto ligado/);
  assert.throws(() => rodar('tirar', pasta));
  assert.throws(() => rodar('projeto', '/nao/existe', 'x'));
  assert.throws(() => rodar('avulsas', 'talvez'));
});
