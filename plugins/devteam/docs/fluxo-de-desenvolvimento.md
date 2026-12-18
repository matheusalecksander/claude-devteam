# Fluxo de desenvolvimento

Como uma task sai do backlog e chega ao `main`. Vale para todos os repos dos sistemas.
Planejamento de produto (visão, brainstorm, requisitos, ADRs) segue o `README.md` da base de planejamento, com os modelos de [`templates/`](templates/).

## 1. Escopo de escrita

- Planejamento, rascunhos, planos de execução e notas de review ficam na base de planejamento.
- Código só é escrito **dentro da worktree da task**, nunca no checkout principal do repo.
- Nada é alterado num repo de sistema sem autorização para **aquela** task. Autorização não é
  retroativa nem implícita: "implementa a #42" autoriza o código da #42, não docs ou outro repo.
- Escrita externa também precisa de autorização: comentar ou mudar status de issue, push, PR.
- Na dúvida, perguntar antes.

## 2. Trilhos

Antes de começar, dizer qual trilho será usado e por quê.

| Trilho | Quando | Etapas |
|---|---|---|
| **Rápido** | Correção pontual, ajuste pequeno, sem decisão de design | 1, 4, 6–10 (um goal só) |
| **Completo** | Feature, refactor, mudança que toca banco, contrato ou mais de um módulo | todas |

## 3. Pipeline

1. **Ler a issue** (`gh issue view`) e os critérios de aceite.
2. **Brainstorming** da solução; dúvidas de produto voltam para a issue/`po`.
3. **Plano de execução** dividido em **goals**, em ordem. Cada goal tem: o que muda, arquivos,
   testes que o cobrem e como validar. Cada goal vira um commit.
4. **Revisão do plano** com o solicitante (incluindo a lista de goals).
5. **Worktree** a partir de `origin/main` (§ 4).
6. **TDD** no goal atual: teste falhando → código → teste passando.
7. **Gate local** do goal: format, lint, typecheck, testes, build (comandos no `CLAUDE.md` do repo).
   Tudo limpo, sem `--fix` escondido no fim.
8. **Auto-review** do diff do goal (correção, escopo, testes).
9. **Pausa para aprovação**: apresentar o diff e parar. O commit só acontece com OK explícito.
10. **Commit** do goal. O goal seguinte começa só depois do commit.
11. **Atualizar a branch** depois do último goal (§ 5). Em task longa, também entre goals.
12. **Push** — somente quando o solicitante mandar.
13. **PR** — somente quando o solicitante mandar (§ 6).
14. **Limpeza** após o merge: remover worktree e branch local, mover a issue no board.

## 4. Branch e worktree

```bash
git -C <repo> fetch origin
git -C <repo> worktree add -b <tipo>/<chave>-<desc> ../worktrees/<repo>/<chave> origin/main
```

- Tipos: `feat`, `fix`, `refactor`, `chore`, `docs`, `test`. Ex.: `feat/PRJ-128-busca-cep`.
- `<chave>`: a chave da issue (`PRJ-128`) ou o número (`42`).
- Nunca mexer no `main` local nem trabalhar no checkout principal.
- Limpeza: `git -C <repo> worktree remove <caminho>` e `git -C <repo> branch -D <branch>`.

## 5. Atualizar a branch

```bash
git fetch origin && git rebase origin/main
# gate local completo de novo (§ 3, etapa 7)
```

- **Nunca** `git merge main` dentro da branch: sempre rebase.
- Conflito se resolve na branch, nunca na tela do PR.
- Se a resolução mudar lógica de um commit já aprovado, apresentar o diff de novo antes do push.
- Se o gate alterar arquivos depois do rebase, parar e apresentar — não criar commit sem aprovação.
- Migration: sempre aditiva. Em conflito, descartar a sua e gerar de novo com a ferramenta do repo;
  nunca editar arquivos de controle de migration na mão. Preferir a migration num goal só.
- Push após rebase: `git push --force-with-lease` (nunca `--force`).

## 6. Commits e PR

**Commit**: português, `tipo(escopo): efeito`, assunto até 50 caracteres, corpo quebrado em 72,
explicando o porquê. Sem coautor e sem qualquer menção a ferramenta de IA. Cada commit compila e
passa nos testes.

**PR**:
- Título `tipo(escopo): efeito` em português — vira a mensagem do squash.
- Corpo com seis blocos: **Contexto · O que muda · Como testar · Riscos e impacto · Fora de escopo ·
  Evidência**. Bloco que não se aplica recebe `—`, não é apagado.
- `Closes #N` para fechar a issue.
- Merge sempre por **Squash**, com *delete source branch*.
- Acima de ~400 linhas alteradas: fatiar ou justificar no PR.
- Não pronto → abrir como **Draft**.
