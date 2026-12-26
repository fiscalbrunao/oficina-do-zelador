import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filtrar, grupoDaPasta, mesmaPasta, validarEvento, type Config } from '../src/regras.ts';

const config: Config = {
  porta: 1, token: 'chave', avulsas: true,
  projetos: [{ pasta: '/casa/João/loja', apelido: 'Loja', descricao: false }],
};
const bruto = {
  hook_event_name: 'PreToolUse', session_id: 's-1', cwd: '/casa/João/loja/sub',
  tool_name: 'Bash', tool_input: { command: 'echo ISCA' }, transcript_path: '/x/ISCA.jsonl',
  prompt: 'ISCA', last_assistant_message: 'ISCA', agent_id: 'a-1', agent_type: 'ISCA-agente',
};

test('só passa projeto ligado, incluindo subpastas e acentos', () => {
  assert.equal(grupoDaPasta('/casa/João/loja', config)?.apelido, 'Loja');
  assert.equal(grupoDaPasta('/casa/João/loja/a/b', config)?.apelido, 'Loja');
  assert.equal(grupoDaPasta('/casa/João/loja'.normalize('NFD'), config)?.apelido, 'Loja');
  assert.equal(grupoDaPasta('/casa/João/loja-secreta', config), null);
  assert.equal(grupoDaPasta('/casa/João', config), null);
  assert.equal(grupoDaPasta('', config), null);
});

test('projeto mais específico ganha', () => {
  const dois = { ...config, projetos: [...config.projetos, { pasta: '/casa/João/loja/site', apelido: 'Site', descricao: false }] };
  assert.equal(grupoDaPasta('/casa/João/loja/site/x', dois)?.apelido, 'Site');
});

test('pasta avulsa do app obedece à chave e nunca tem descrição', () => {
  const pasta = 'C:\\Users\\João\\AppData\\Local\\Claude-Data\\c\\scratch-workspaces\\a\\b\\scratch-2026';
  assert.deepEqual(grupoDaPasta(pasta, config), { apelido: 'Avulsas', descricao: false });
  assert.equal(grupoDaPasta(pasta, { ...config, avulsas: false }), null);
});

test('avulsa dentro de pasta ligada não herda a descrição', () => {
  const casa = { ...config, projetos: [{ pasta: 'C:\\Users\\João', apelido: 'Casa', descricao: true }] };
  assert.equal(grupoDaPasta('C:\\Users\\João\\obra', casa)?.descricao, true);
  assert.equal(grupoDaPasta('C:\\Users\\João\\c\\scratch-workspaces\\x', casa)?.descricao, false);
});

test('mesma pasta escrita de outro jeito é a mesma pasta', () => {
  assert.ok(mesmaPasta('C:\\Obras\\Loja\\', 'c:/obras/loja'));
  assert.ok(!mesmaPasta('/obras/Loja', '/obras/loja'));
});

test('caminho do Windows ignora maiúsculas e tipo de barra', () => {
  const win = { ...config, projetos: [{ pasta: 'C:\\Obras\\Loja', apelido: 'Loja', descricao: false }] };
  assert.equal(grupoDaPasta('c:/obras/loja/x', win)?.apelido, 'Loja');
});

test('o filtro nunca deixa passar conteúdo', () => {
  const evento = filtrar(bruto, bruto.cwd, config, 1000);
  assert.ok(evento);
  const texto = JSON.stringify(evento);
  for (const proibido of ['ISCA', 'João', '/casa', 's-1', 'a-1']) assert.ok(!texto.includes(proibido), proibido);
  assert.deepEqual(
    { evento: evento.evento, ferramenta: evento.ferramenta, oficio: evento.oficio, projeto: evento.projeto },
    { evento: 'PreToolUse', ferramenta: 'terminal', oficio: 'geral', projeto: 'Loja' },
  );
});

test('o filtro descarta projeto desligado e evento desconhecido', () => {
  assert.equal(filtrar(bruto, '/outra', config, 1), null);
  assert.equal(filtrar({ ...bruto, hook_event_name: 'Novidade' }, bruto.cwd, config, 1), null);
  assert.equal(filtrar({ ...bruto, session_id: undefined }, bruto.cwd, config, 1), null);
});

test('ofícios saem do tipo de agente', () => {
  const oficio = (agent_type: string) => filtrar({ ...bruto, agent_type }, bruto.cwd, config, 1)?.oficio;
  assert.equal(oficio('Explore'), 'explorador');
  assert.equal(oficio('ecc:security-reviewer'), 'chaveiro');
  assert.equal(oficio('ecc:typescript-reviewer'), 'revisor');
  assert.equal(oficio('ecc:build-error-resolver'), 'ferreiro');
  assert.equal(oficio('ecc:architect'), 'planejador');
});

test('nome herdado de objeto não vira categoria', () => {
  assert.equal(filtrar({ ...bruto, tool_name: 'constructor' }, bruto.cwd, config, 1)?.ferramenta, 'outra');
});

test('o coletor recusa evento com campo a mais, a menos ou inválido', () => {
  const bom = filtrar(bruto, bruto.cwd, config, 1000);
  assert.ok(validarEvento(bom));
  assert.equal(validarEvento({ ...bom, comando: 'x' }), null);
  assert.equal(validarEvento({ ...bom, evento: 'x' }), null);
  assert.equal(validarEvento({ ...bom, sessao: 'texto livre' }), null);
  assert.equal(validarEvento({ ...bom, projeto: 'x'.repeat(41) }), null);
  assert.equal(validarEvento({ ...bom, quando: '1' }), null);
  assert.equal(validarEvento(null), null);
  assert.equal(validarEvento([]), null);
});
