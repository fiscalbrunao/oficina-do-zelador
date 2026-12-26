// Usado pelo atalho "Abrir Oficina.cmd": busca a versão nova antes de abrir.
// Nunca impede a abertura: se não der, explica e segue com a versão do PC.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pasta = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const git = (...args: string[]) => spawnSync('git', args, {
  cwd: pasta, encoding: 'utf8', timeout: 30_000, windowsHide: true, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
});

function atualizar(): string {
  if (!fs.existsSync(path.join(pasta, '.git'))) {
    return 'Esta pasta veio de um ZIP, então não se atualiza sozinha. Abrindo a versão que está aqui.';
  }
  const antes = git('rev-parse', 'HEAD');
  if (antes.error) return 'O Git não está instalado, então não procurei novidades. Abrindo a versão que está aqui.';
  const { status, stderr } = git('pull', '--ff-only', '--quiet');
  if (status !== 0) {
    const motivo = stderr?.trim() || 'demorou demais para responder';
    return `Não consegui atualizar. Abrindo a versão que está aqui.\nMotivo: ${motivo}`;
  }
  return git('rev-parse', 'HEAD').stdout === antes.stdout ? 'Você já tem a versão mais nova.' : 'Oficina atualizada!';
}

console.log('Procurando novidades...');
console.log(`${atualizar()}\n`);
