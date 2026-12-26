# Oficina do Zelador

Escritório virtual autoral para acompanhar, ao vivo e no próprio PC, os agentes do Claude Code: quem trabalha, quem descansa e quem espera por você.

**Estado:** fase 3. O Severino fica no balcão e toca a sineta quando alguém espera por você; cada sessão é uma bancada e cada subagente, um aprendiz com seu ofício. Quem está ocioso vai para o cantinho do descanso. O plano está em [docs/PROJETO.md](docs/PROJETO.md).

## Usar

Precisa do Node.js 22.18 ou mais novo e do Claude Code. Não há nada para instalar com npm.

Na pasta da Oficina, ligue os avisos no Claude Code (só na primeira vez):

```bash
node src/principal.ts instalar
```

Abra a Oficina e entre no endereço que aparecer. Deixe o terminal aberto:

```bash
node src/principal.ts
```

No Windows, dê dois cliques em **Abrir Oficina.cmd**: ele busca a versão nova, abre a Oficina e o navegador. Para ter um ícone na área de trabalho, clique nele com o botão direito, **Mostrar mais opções**, **Enviar para**, **Área de trabalho (criar atalho)**.

As conversas do app sem projeto (**Avulsas**) já vêm ligadas. Para mostrar um projeto:

```bash
node src/principal.ts projeto "C:\caminho\do\projeto" "Apelido"
```

Com `--descricao` no fim, o nome da conversa também aparece na tela. Veja os outros comandos com `node src/principal.ts ajuda`.

Se mudar a pasta da Oficina de lugar, rode `instalar` de novo. Sem o atalho, atualize com `git pull` e abra a Oficina de novo. Para desligar tudo, `node src/principal.ts remover`.

## O que ela sabe

Só isto: tipo de aviso, categoria da ferramenta (lendo, editando, no terminal…), ofício do aprendiz, apelido do projeto e horário. Prompts, respostas, comandos, caminhos e conteúdo de arquivos são descartados no filtro, antes de chegar ao coletor.

- Pasta que não está ligada não aparece. **Não ligue projetos com dados pessoais ou de sistemas da empresa.**
- O estado das sessões fica só na memória. Em disco há apenas `~/.oficina-do-zelador/config.json`, com suas escolhas e a chave de acesso.
- O coletor só atende o próprio PC e não faz chamadas à internet.
- A Oficina só olha: não aprova, não responde e não manda nada aos agentes.
- `instalar` acrescenta entradas ao `settings.json` do Claude Code e guarda uma cópia antes.

## Limites

- Sessões na nuvem (claude.ai/code) não aparecem.
- No Windows com o app do Claude, falta confirmar que os avisos chegam. Se não chegarem, a própria tela diz, e a Oficina segue só com a listagem: mostra quem trabalha e quem espera, sem ferramentas nem aprendizes. Em Linux, tudo foi testado.
- No Windows, a listagem do Claude às vezes deixa um processo `git` esquecido ([defeito conhecido](https://github.com/anthropics/claude-code/issues/101182)). A Oficina não espera por ele e passa a consultar só a cada 30 segundos.
- Depois de recarregar a página, o navegador só libera o som da sineta com um clique.

## Desenvolver

```bash
npm ci && npm test && npm run tipos
```
