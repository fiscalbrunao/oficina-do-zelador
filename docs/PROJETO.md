# Oficina do Zelador: projeto e processo (v0.9, só local)

Escritório virtual autoral para acompanhar, ao vivo, os agentes do Claude Code em andamento no seu PC. Projeto aprovado em 26/12/2026; na mesma data, a nuvem saiu do escopo por decisão do dono. Fase 2 (coletor) aprovada após o teste no Windows. Fase atual: 3 (oficina), pronta para avaliação.

## 1. O pedido

- **Resultado:** uma tela no navegador do PC que mostra quem está trabalhando, quem está parado e quem espera por você.
- **Decidido:** só o Claude Code do PC; V1 **só acompanha**; tema **Oficina do Zelador**; navegador no PC.
- **Restrições:** 100% autoral (nenhum código ou arte do Habblaud ou de outros); dados pessoais e de sistemas da empresa nunca entram (LGPD); o escritório nunca pode atrasar ou travar um agente; nada sai do seu PC.
- **Fora do escopo:** sessões na nuvem (claude.ai/code, inclusive as abertas pelo celular) não aparecem na Oficina.

## 2. Referência: o que o Habblaud faz

Estudado só para entender o problema ([repositório](https://github.com/marmottajr/habblaud), licença MIT).

- Projeto vira sala, agente vira personagem em pixel art, com estados (trabalhando, precisa de você, ocioso, saindo).
- Lê arquivos locais do Claude Code, que são formato interno e podem mudar.
- Aprova permissões, manda mensagens, mostra consumo do plano, tem "vida social" e temas.

O que a Oficina tem de próprio: o conceito, a arte, o Severino como coordenador e a captura por hooks documentados, sem depender de arquivos internos.

## 3. Conceito (proposta, ajuste à vontade)

| Elemento | Na oficina |
|---|---|
| Severino | **Um só**, no balcão central: resume tudo e toca a sineta quando alguém precisa de você |
| Sessão | Uma bancada, com um mestre de ofício |
| Subagentes | Aprendizes ao redor da bancada |
| Tipo de agente | Ofício: planejador com prancheta, revisor com lupa, segurança como chaveiro, explorador com lanterna, correção de build na bigorna |
| Ferramenta em uso | Ler (óculos), editar (plaina), terminal (torno), web (luneta), delegar (apito) |
| Fila de atenção | Quadro de ordens de serviço: quem espera, há quanto tempo |

| Estado | Visual | Entra quando |
|---|---|---|
| Chegando | entra pela porta | início da sessão |
| Trabalhando | na bancada | pedido ou ferramenta |
| Esperando você | mão levantada e sineta | permissão ou pergunta |
| Descansando | café | fim do turno |
| Falhou | ferramenta quebrada | erro no turno |
| Sem sinal | esmaecido, "desde as HH:MM" | silêncio de 3 min (12 com ferramenta aberta) |
| Saiu | apaga a lamparina | fim da sessão, ou sumiu da listagem duas vezes seguidas |

**Cantinho do descanso.** Depois de 5 segundos descansando, o mestre deixa a plaquinha "Volto já" na bancada e vai para o cantinho: cafezinho, garrafão de água, sofá ou dominó. Troca de canto a cada 20 a 60 segundos, por gosto próprio, e cochila no sofá depois de 30 minutos. Volta à bancada assim que a sessão recebe trabalho. É só encenação do estado "descansando": não consome nada do Claude. Cabem 8 pessoas; as demais descansam na própria bancada.

**Atalho e diagnóstico.** `Abrir Oficina.cmd` procura a versão nova, confere os avisos e a listagem do Claude, abre a Oficina e o navegador. Se algo falha, a tela diz o motivo e mostra quando chegou o último aviso. `node src/principal.ts conferir` faz a mesma checagem sem mudar nada.

## 4. Arquitetura

```mermaid
flowchart LR
  L[Claude Code] -->|hook| F[Filtro]
  F --> C[Coletor em 127.0.0.1]
  A[claude agents --json] --> C
  C -->|SSE| U[Oficina no navegador]
```

| Peça | Escolha |
|---|---|
| Coletor | Node LTS + TypeScript, um processo só, o mínimo de dependências |
| Tela | Vite + TypeScript, arte SVG original animada com CSS (sugestão, no lugar de pixel art) |
| Captura | Hooks do Claude Code com script de filtro, assíncronos, menos os de encerramento |
| Correção de presença | `claude agents --json` a cada 5 s com movimento, 15 s sem, 30 s se o Claude deixar processos esquecidos |
| Fora da V1 | Leitura de transcripts e OpenTelemetry |

### Evento (lista fechada de campos)

Versão, id do evento, id aleatório de sessão e de agente, tipo de agente (de uma lista conhecida), tipo de evento, categoria da ferramenta, apelido do projeto escolhido por você, horário.

**Opcional, desligado de início e ligado por projeto:** descrição curta da tarefa. Fica só no seu PC.

**Nunca são guardados:** respostas, conteúdo de arquivos, comandos, caminhos, mensagens de erro.

## 5. Segurança (obrigatório na V1)

- [ ] Filtro por lista de campos permitidos antes de o dado chegar ao coletor.
- [ ] Tudo desligado por padrão, ligado projeto a projeto (e Avulsas à parte). Nunca ligar projeto que toque dados pessoais ou sistemas da empresa. Avulsas nunca têm descrição da tarefa, porque a pasta não diz do que tratam.
- [ ] Teste com textos-isca para provar que nada sensível chega ao disco.
- [ ] Hook falha em silêncio: tempo curto, sempre sai com sucesso, sem saída e sem decisão.
- [ ] Coletor só em `127.0.0.1`, validando `Host` e `Origin`, com token, para que nenhum site aberto no navegador leia ou injete eventos.
- [ ] Nenhuma chamada à internet: sem fontes, scripts ou imagens de fora.
- [ ] V1 sem nenhum caminho de volta até os agentes.

Na fase 2 o estado das sessões fica só na memória. Guardar histórico em SQLite por 7 dias ficou para a fase 4, que é quando ele será usado.

## 6. Processo de execução com o ECC

Cada fase só começa com a anterior aprovada por você.

| Fase | Entrega | Agentes ECC | Pronto quando |
|---|---|---|---|
| 0. Projeto (concluída) | Este documento | architect, security-reviewer | aprovado |
| 1. Provas (concluída) | P1 e P2 no seu PC | nenhum | as duas passaram |
| 2. Coletor | Filtro, coletor, máquina de estados, lista simples | tdd-guide, typescript-reviewer, security-reviewer | suas sessões aparecem certas; textos-isca não vazam |
| 3. Oficina | Cena, bancadas, Severino, sineta | a11y-architect, code-reviewer | você entende o estado em uma olhada |
| 4. Acabamento | Início automático, checagem de instalação, histórico | e2e-runner, doc-updater | instala do zero seguindo o README |

Em toda fase: testes primeiro, revisão antes de juntar, tudo em um repositório novo e próprio.

## 7. Provas

| # | Verificar | Linux de teste | Seu PC (Windows, Claude Code 2.1.358, Node 26) |
|---|---|---|---|
| P1 | Hooks disparam, custo, coletor desligado, vazamento | Passou, 54 ms no filtro | **Passou**, 68 ms no filtro, a isca não vazou |
| P2 | `claude agents --json` lista suas sessões | Passou, com status | **Passou**: listou a sessão aberta, com status `idle` (na primeira rodada não havia sessão aberta) |
| P1b | "Esperando você" numa sessão interativa | Passou: o hook `PermissionRequest` dispara na hora; `Notification`, 6 s depois | Não testado |

**O que as provas mudaram no projeto**

- A sineta usa `PermissionRequest`, não `Notification`, que chega atrasado.
- Ao cancelar um pedido de permissão com Esc, nenhum dos 8 hooks registrados no teste avisou. Quem mostrou a volta para "parado" foi a listagem. Com o hook `Interrupt` registrado, o aviso chega na hora (testado).
- A listagem traz `status` (`busy`, `idle`, `waiting`) e `waitingFor`, então corrige o estado, e não só a presença.
- Sumir da listagem duas vezes seguidas encerra a sessão na Oficina.
- A pasta listada indica que a sessão foi aberta pelo app do Claude, sem projeto escolhido: ele cria uma pasta avulsa por conversa. Ligar "por pasta de projeto" não alcança essas sessões, então elas viram um grupo próprio, **Avulsas**, com chave de ligar e desligar.
- Os hooks ficam na configuração do usuário, e o filtro descarta na hora tudo que não for projeto ligado ou Avulsas ligada. A pasta serve só para essa decisão e não é guardada.
- A listagem traz o nome da conversa e a pasta. O coletor aproveita só id, tipo, status, motivo da espera e horário, e descarta o resto.
- O caminho do usuário tem acento ("ã"): incluir nos testes.
- **Pendente no Windows** (a sessão do app já apareceu na tela, falta ver ferramentas e aprendizes)**:** confirmar que os hooks do usuário disparam no app, porque a P1 rodou pelo terminal. Se não dispararem, a listagem sozinha ainda dá o estado, sem ferramentas nem aprendizes.
- Hooks assíncronos. Um coletor travado custaria até 0,48 s por chamada se fossem síncronos.

**Investigação da oficina vazia no Windows (26/12/2026, causa ainda não confirmada no PC)**

- `claude agents --json` tem um [defeito aberto no Windows](https://github.com/anthropics/claude-code/issues/101182): às vezes sai e deixa um `git` segurando a resposta. Imitado em Linux, cada consulta levava 20 s. Agora a Oficina espera 1 s depois da saída, usa o que chegou e consulta menos.
- Hooks no app: a [documentação](https://code.claude.com/docs/en/hooks.md) diz que rodam no app desktop, e o registro de mudanças do Claude Code cita correções deles ali até a 2.1.354. O [relato contrário](https://github.com/desktop/desktop/issues/22138) é da 2.1.138 e foi fechado sem análise, por estar no repositório errado.
- O app usa uma cópia própria do Claude Code e só enxerga o Node se for reiniciado depois da instalação. Por isso os avisos agora chamam o Node pelo caminho completo, sem interpretador (exige Claude Code 2.1.139 ou mais novo).
- Se uma conversa começa a trabalhar e nenhum aviso chega, a tela passa a dizer. É a prova que falta sobre o app.

**Limites da prova:** o veredito `P2_listagemFunciona` só confirmava que o comando rodava, não que achava sessões. Os 68 ms medem só o filtro, sem o que o Claude gasta para chamá-lo no Windows, e não houve medição do Claude sem hooks para comparar.

## 8. Riscos

1. Estado falso, porque eventos de fim podem se perder: mostrar a idade do último sinal e conferir com a listagem.
2. Hooks e CLI mudam com versões: um único adaptador, que ignora o que não conhece.
3. Dado sensível gravado no PC: filtro na origem e projetos ligados um a um.

## 9. Decisões tomadas

O grupo Avulsas começa ligado, só com categorias de atividade.

## Fontes

[Hooks](https://code.claude.com/docs/en/hooks.md), [sessões e transcripts](https://code.claude.com/docs/en/sessions.md), [visão de agentes](https://code.claude.com/docs/en/agent-view.md), [Habblaud](https://github.com/marmottajr/habblaud).
