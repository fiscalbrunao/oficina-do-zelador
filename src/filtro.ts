// Chamado pelos hooks do Claude Code a cada aviso.
// Regra de ouro: sai sempre com sucesso, rápido e sem escrever nada. Uma falha
// aqui não pode atrasar, bloquear nem aparecer para o agente.

import http from 'node:http';
import { filtrar, lerConfig, type Config, type Evento } from './regras.ts';

const LIMITE_ENVIO_MS = 400;
const quando = Date.now();

function enviar(evento: Evento, { porta, token }: Config): Promise<void> {
  return new Promise((resolver) => {
    const corpo = JSON.stringify(evento);
    const pedido = http.request({
      host: '127.0.0.1', port: porta, path: '/eventos', method: 'POST',
      headers: {
        'content-type': 'application/json',
        'content-length': Buffer.byteLength(corpo),
        authorization: `Bearer ${token}`,
      },
    }, (resposta) => { resposta.resume(); resposta.on('close', () => resolver()); });
    // Prazo total, e não de inatividade: vale também para um coletor travado.
    setTimeout(() => { pedido.destroy(); resolver(); }, LIMITE_ENVIO_MS);
    pedido.on('error', () => resolver());
    pedido.end(corpo);
  });
}

try {
  const partes: Buffer[] = [];
  for await (const parte of process.stdin) partes.push(parte as Buffer);
  const bruto = JSON.parse(Buffer.concat(partes).toString('utf8')) as Record<string, unknown>;
  const config = lerConfig();
  // A pasta do projeto não muda se o agente der um cd; o cwd do aviso, sim.
  const pasta = process.env.CLAUDE_PROJECT_DIR || String(bruto.cwd ?? '');
  const evento = filtrar(bruto, pasta, config, quando);
  if (evento) await enviar(evento, config);
} catch { /* de propósito: ver a regra de ouro */ }
process.exit(0);
