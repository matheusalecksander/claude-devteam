<div align="center">

# claude-devteam

**Um time de desenvolvimento de subagents especializados para o Claude Code.**

Uma sessão orquestradora planeja, delega, integra e verifica. Especialistas baratos fazem o trabalho mecânico, e especialistas caros entram só quando a decisão importa.

![Claude Code plugin](https://img.shields.io/badge/Claude_Code-plugin-D97757)
![Agentes](https://img.shields.io/badge/agentes-10-4c6ef5)
![Idioma](https://img.shields.io/badge/idioma-pt--BR-009c3b)
![Licença](https://img.shields.io/badge/licen%C3%A7a-MIT-informational)

</div>

---

## Por quê

Um único agente fazendo tudo gasta o modelo mais caro em lint e typo, mistura planejamento com execução e se autoavalia. Este plugin separa os papéis, como num time de verdade:

- **Planejamento, implementação, testes e documentação são agentes diferentes**, cada um com instruções, ferramentas e modelo próprios.
- **O custo segue a dificuldade:** Haiku para tarefas mecânicas, Sonnet para o trabalho do dia a dia e o modelo mais forte só para arquitetura e bugs difíceis.
- **Ninguém aprova o próprio trabalho:** quem implementa não declara pronto, e quem orquestra roda os gates de novo.
- **Nada entra no `main` sem você:** commit, push e PR só acontecem com autorização explícita.

## Arquitetura

```mermaid
flowchart TB
    U([Você]) <--> O

    subgraph S[Sessão principal]
        O[Orchestrator<br/><sub>instruções injetadas por hook SessionStart</sub>]
    end

    O -- decisões difíceis --> OR[oracle<br/><sub>fable · só aconselha</sub>]
    O -- planejamento --> PO[po<br/><sub>sonnet</sub>]
    O -- planejamento e validação --> QA[qa<br/><sub>sonnet</sub>]
    O -- código --> IM[implementer<br/><sub>sonnet · N em paralelo</sub>]
    O -- UI/UX --> DE[designer<br/><sub>sonnet</sub>]
    O -- mecânico --> FX[fixer<br/><sub>haiku</sub>]
    O -- documentação --> DO[docs<br/><sub>haiku</sub>]
    O -- pesquisa --> LI[librarian<br/><sub>haiku · só leitura</sub>]
    O -- imagens --> OB[observer<br/><sub>sonnet · só leitura</sub>]
    O -- áudio --> TR[transcriber<br/><sub>haiku · só leitura</sub>]

    PO -. issues .-> GH[(GitHub Project)]
```

## O time

| Agente | Modelo · esforço | Papel | Pode editar? |
|---|---|---|:---:|
| **Orchestrator** (sessão principal) | o da sessão | Entende o pedido, planeja, delega, integra e verifica | ✅ |
| `oracle` | fable · xhigh | Arquitetura, trade-offs difíceis de reverter, bugs que resistiram a uma tentativa | ❌ |
| `po` | sonnet · medium | Requisitos, épicos, histórias com critérios de aceite, backlog no GitHub Projects | ✅ |
| `qa` | sonnet · medium | Estratégia de testes, quality gates, testes automatizados e validação da entrega | ✅ |
| `implementer` | sonnet · medium | Features, refactors e correções a partir de um plano claro | ✅ |
| `designer` | sonnet · medium | Telas, componentes, acessibilidade e design system | ✅ |
| `observer` | sonnet · low | Screenshots, prints de erro, mockups e PDFs visuais | ❌ |
| `librarian` | haiku · low | Documentação de bibliotecas (context7 primeiro, web depois) | ❌ |
| `fixer` | haiku · low | Lint, formatação, renomes e ajustes triviais bem especificados | ✅ |
| `docs` | haiku · low | README, mensagens de commit, changelog e descrição de PR | ✅ |
| `transcriber` | haiku · low | Áudio para texto com whisper.cpp local | ❌ |

Os agentes marcados com ❌ têm `disallowedTools: Edit, Write, NotebookEdit` no frontmatter. A restrição é aplicada pelo Claude Code, não depende do prompt.

## Fluxo de uma task

O fluxo completo está em [`docs/fluxo-de-desenvolvimento.md`](plugins/devteam/docs/fluxo-de-desenvolvimento.md). Há dois trilhos: o **rápido**, para correções pontuais, e o **completo**, para features e mudanças que tocam banco, contrato ou mais de um módulo.

```mermaid
flowchart LR
    A[Issue e<br/>critérios de aceite] --> B[po + qa<br/>histórias e<br/>quality gates]
    B --> C[Plano em goals<br/>revisado com você]
    C --> D[Worktree de<br/>origin/main]
    D --> E

    subgraph G[Para cada goal]
        E[TDD:<br/>teste falhando] --> F[Código]
        F --> H[Gate local<br/>format · lint ·<br/>typecheck · testes · build]
        H --> I[Auto-review<br/>do diff]
        I --> J{Você aprova<br/>o diff?}
        J -- não --> F
    end

    J -- sim --> K[Commit do goal]
    K --> L[Rebase em origin/main<br/>e gate de novo]
    L --> M[Push e PR<br/>quando você mandar]
```

## Como evita regressões

Os controles funcionam em camadas. Alguns são aplicados pela ferramenta, outros são regras de processo que o orchestrator segue e cobra dos agentes.

| Camada | Mecanismo | Como é garantido |
|---|---|---|
| **Antes do código** | O `qa` deriva casos de teste e quality gates dos critérios de aceite do `po`. A skill `verification-planning` monta o caminho de evidência de mudanças não triviais. | Processo |
| **Isolamento** | Cada task roda numa git worktree própria criada de `origin/main`. Dois agentes nunca editam o mesmo arquivo ao mesmo tempo. | Processo + git |
| **Escopo** | O `implementer` faz só o que foi pedido e para e reporta quando o plano parece errado, em vez de adivinhar. | Prompt do agente |
| **Agentes só de leitura** | `oracle`, `librarian`, `observer` e `transcriber` não podem editar arquivos. | Ferramenta (`disallowedTools`) |
| **Por goal** | TDD, depois o gate local completo (format, lint, typecheck, testes e build), sem `--fix` escondido. Cada commit compila e passa nos testes. | Gates do projeto-alvo |
| **Verificação independente** | O orchestrator não aceita o relato do subagent. Ele roda os gates de novo, e o `qa` reporta cada gate como ✅, ❌ ou ⏭️, com a saída real. | Processo |
| **Gate humano** | O diff de cada goal é apresentado e o trabalho para ali. Commit, push, PR e mudanças em issues só acontecem com OK explícito. | Processo |
| **Integração** | A branch é atualizada sempre com `rebase origin/main` e o gate roda de novo. Conflito que muda lógica já aprovada volta para aprovação. Push com `--force-with-lease`. | Processo |
| **Revisão de alto risco** | O `oracle` entra em decisões difíceis de reverter e quando a primeira tentativa de um bug falha. | Processo |

> **Limites honestos:** a maior parte do processo está escrita nas instruções dos agentes, então o modelo pode desviar. O que é verificado por máquina são os gates do projeto onde o time trabalha (testes, lint, typecheck e build), as restrições de ferramenta dos agentes e o seu OK antes de cada commit. O plugin em si não tem testes nem CI; só o `session-panel` tem testes.

## Instalação

```bash
git clone https://github.com/matheusalecksander/claude-devteam.git
claude plugin marketplace add ./claude-devteam
claude plugin install devteam@matheus-plugins
claude plugin install session-panel@matheus-plugins   # opcional

# recomendado: documentação atualizada para o librarian
claude mcp add --transport http --scope user context7 https://mcp.context7.com/mcp
```

Reinicie o Claude Code. A partir daí, toda sessão começa como Orchestrator.

### Dependências opcionais

| Recurso | Precisa de |
|---|---|
| `devteam-md2pdf` (relatório em PDF) | `brew install pandoc typst` |
| `devteam-transcribe` (áudio) | `brew install whisper-cpp ffmpeg` e um modelo ggml em `~/.cache/whisper-cpp/` (ou `WHISPER_MODEL`) |
| Backlog no GitHub Projects | `gh` autenticado com o escopo `project` |

## Configuração local

Dados do seu ambiente (board, base de planejamento, conta do `gh`) ficam **fora do repositório**, em `~/.claude/devteam.local.md`. O hook do plugin anexa esse arquivo às instruções do orchestrator, e o `po` e a skill de relatório também o leem.

```markdown
- Base de planejamento: `~/projetos/planejamento/`
- Board: GitHub Project número `3`, owner `minha-org`
- Conta do `gh`: `meu-usuario`; não troque a conta ativa.
- Worktrees: `~/projetos/worktrees/<repo>/<chave>`
- Relatório: destinatário é a gestão; autor `Seu Nome`.
```

Sem esse arquivo, o time funciona normalmente e pergunta o que precisar.

## O que vem no repositório

```
.claude-plugin/marketplace.json     marketplace local com os dois plugins
plugins/
├── devteam/
│   ├── agents/                     os 10 especialistas (frontmatter: modelo, esforço, ferramentas)
│   ├── hooks/
│   │   ├── hooks.json              SessionStart: injeta o orchestrator e o contexto local
│   │   └── orchestrator.md         instruções do tech lead
│   ├── skills/
│   │   ├── verification-planning/  caminho de evidência antes de implementar
│   │   └── relatorio/              relatório de desenvolvimento em PDF para a gestão
│   ├── docs/
│   │   ├── fluxo-de-desenvolvimento.md
│   │   └── templates/              visão, brainstorm, requisitos e ADR
│   └── bin/                        devteam-md2pdf e devteam-transcribe (entram no PATH)
└── session-panel/                  painel lateral: limites de uso, contexto, custo e subagents ativos
```

## Desenvolvimento

Depois de editar um plugin, suba `version` no `plugin.json` dele e rode:

```bash
claude plugin marketplace update matheus-plugins
claude plugin update devteam@matheus-plugins
```

## Licença

[MIT](LICENSE)
