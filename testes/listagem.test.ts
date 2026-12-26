import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { consultar, ErroDaListagem } from '../src/listagem.ts';

// Um "claude" de mentira no começo do PATH. Ele imita o que o de verdade faz de errado.
const semShell = process.platform === 'win32' && 'os programas de mentira são scripts de Linux';
const pathOriginal = process.env.PATH;
const casaOriginal = process.env.HOME;
after(() => { process.env.PATH = pathOriginal; process.env.HOME = casaOriginal; });

function claudeDeMentira(script: string): string {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'oficina-João-'));
  fs.writeFileSync(path.join(pasta, 'claude'), `#!/bin/sh\n${script}\n`, { mode: 0o755 });
  process.env.PATH = `${pasta}:${pathOriginal}`;
  process.env.HOME = pasta;
  return pasta;
}
const vivo = (pid: number) => { try { process.kill(pid, 0); return true; } catch { return false; } };

test('resposta pronta não espera um processo esquecido pelo Claude', { skip: semShell }, async () => {
  const pasta = claudeDeMentira('echo "[]"; sleep 30 & echo $! > "$HOME/pid"');
  let presas = 0;
  const inicio = performance.now();
  assert.equal((await consultar({ aoPrender: () => { presas += 1; } })).trim(), '[]');
  assert.ok(performance.now() - inicio < 5_000);
  assert.equal(presas, 1);
  process.kill(Number(fs.readFileSync(path.join(pasta, 'pid'), 'utf8')));
});

test('nem um processo que segura só a saída de erros', { skip: semShell }, async () => {
  const pasta = claudeDeMentira('echo "[]"; sleep 30 >/dev/null & echo $! > "$HOME/pid"');
  assert.equal((await consultar({ prazo: 4_000 })).trim(), '[]');
  process.kill(Number(fs.readFileSync(path.join(pasta, 'pid'), 'utf8')));
});

test('resposta normal, mesmo grande, chega inteira e sem alarme', { skip: semShell }, async () => {
  claudeDeMentira('printf "["; head -c 300000 /dev/zero | tr "\\0" " "; echo "]"');
  let presas = 0;
  assert.equal((await consultar({ aoPrender: () => { presas += 1; } })).length, 300_003);
  assert.equal(presas, 0);
});

test('comando travado é encerrado no prazo, sem deixar nada rodando', { skip: semShell }, async () => {
  const pasta = claudeDeMentira('echo $$ > "$HOME/pid"; exec sleep 30');
  await assert.rejects(consultar({ prazo: 300 }), (e: ErroDaListagem) => e.falha === 'demorou');
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(vivo(Number(fs.readFileSync(path.join(pasta, 'pid'), 'utf8'))), false);
});

test('diz a diferença entre dar erro e não existir', { skip: semShell }, async () => {
  claudeDeMentira('echo "explodiu" >&2; exit 3');
  await assert.rejects(consultar(), (e: ErroDaListagem) => e.falha === 'falhou' && e.detalhe === 'explodiu');
  const vazia = fs.mkdtempSync(path.join(os.tmpdir(), 'oficina-João-'));
  process.env.HOME = vazia;
  process.env.PATH = vazia;
  await assert.rejects(consultar(), (e: ErroDaListagem) => e.falha === 'nao-encontrado');
});
