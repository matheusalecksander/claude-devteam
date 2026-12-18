---
name: relatorio
description: Gera um relatório de desenvolvimento em PDF para a gestão a partir do GitHub Project, das issues/PRs e da base de planejamento. Use quando o usuário pedir relatório, status, resumo para a gestão ou prestação de contas de um período.
argument-hint: "[período, ex.: semana | mês | 2026-09-01..2026-09-30] [foco opcional]"
---

# Relatório de desenvolvimento

Gere um relatório objetivo, em português e em linguagem de negócio, para a gestão. Período: `$ARGUMENTS`. Se não houver argumento, use os últimos 7 dias. Datas no formato DD/MM/AAAA.

## 0. Configuração
Leia `~/.claude/devteam.local.md`: caminho da base de planejamento (`<base>`), owner e número do Project, destinatário e autor do relatório. Se não existir, pergunte ao usuário.

## 1. Coletar dados (somente leitura)
- Itens do board: `gh project item-list <numero> --owner <owner> --format json --limit 500` (status, prioridade, tamanho, entrega prevista, repositório).
- Para cada repositório presente no board, no período:
  - Issues fechadas: `gh issue list -R <repo> --state closed --search "closed:>=AAAA-MM-DD" --json number,title,closedAt,labels,url`
  - PRs mergeados: `gh pr list -R <repo> --state merged --search "merged:>=AAAA-MM-DD" --json number,title,mergedAt,url`
- Metas: `<base>/metas.md`. Decisões tomadas no período: `projetos/*/decisoes/`.
- Não invente números. Se algum dado não estiver disponível, diga isso no relatório.

## 2. Escrever o Markdown
Salve em `<base>/relatorios/AAAA-MM-DD-relatorio.md`, com front matter YAML (`title: Relatório de Desenvolvimento`, `subtitle: <período>`, `author: <autor>`, `date: <hoje>`) e as seções:

1. **Resumo executivo**: 3 a 5 frases. O que avançou, o que importa e se há algum alerta.
2. **Entregas do período**: tabela com sistema, entrega (descrita pelo valor para o negócio, não pelo detalhe técnico) e data.
3. **Em andamento**: o que está sendo feito, com previsão de entrega quando houver.
4. **Próximos passos**: itens "Pronto" de maior prioridade.
5. **Metas**: progresso de cada meta de `metas.md`.
6. **Riscos e bloqueios**: o que pode atrasar, e o que precisa de decisão ou apoio da gestão.
7. **Decisões tomadas**: só se houver ADRs no período.

Seja conciso: no máximo ~2 páginas. Evite jargão; quando um termo técnico for necessário, explique em poucas palavras.

## 3. Gerar o PDF
- Rode `devteam-md2pdf <arquivo.md>` (está no PATH via plugin). O PDF fica ao lado do `.md`.
- Mostre ao usuário o caminho do PDF e um resumo de 3 linhas. Não faça commit sem ele pedir.
