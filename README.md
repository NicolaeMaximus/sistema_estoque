# Sistema de Controle de Estoque da Mercearia

**Disciplina:** ECOT11A – Laboratório de Engenharia de Software I (UNIFEI)  
**Professor:** Edvard  
**Autor:** Nicolae Lopes — Matrícula `2024014650`  
**Repositório:** [https://github.com/NicolaeMaximus/sistema_estoque](https://github.com/NicolaeMaximus/sistema_estoque)

Sistema web em Node.js, Express e SQLite (`node:sqlite`) para controle de estoque de mercearia, com gestão de validade por lote (regra FEFO), alertas separados de reposição e vencimento, controle de acesso por perfil e relatórios com exportação em CSV e PDF (sem atuação como PDV nem emissão de nota fiscal).

## Pré-requisitos

* **Node.js** 22.5+ (recomendado 24.x, com suporte nativo ao `node:sqlite`) e **npm**.

## Como executar localmente

```bash
git clone https://github.com/NicolaeMaximus/sistema_estoque.git
cd sistema_estoque
npm install
npm start
```

Após iniciar o servidor, acesse pelo navegador:

* **[http://localhost:3000](http://localhost:3000)**

*(Na primeira execução, o banco local `estoque.db` é criado e populado automaticamente com os dados de demonstração.)*

## Credenciais de acesso

| Perfil | Usuário | Senha | Permissões |
| :--- | :--- | :--- | :--- |
| **Administrador** | `admin` | `admin123` | Acesso total (produtos, entrada de lotes, saídas, baixa de perdas, relatórios CSV/PDF e pessoas). |
| **Funcionário** | `carlos` | `func123` | Acesso operacional (painel, produtos, saídas, lançamento em massa e histórico; rotas administrativas bloqueadas com `HTTP 403`). |
| **Funcionário** | `mariana` | `func123` | Acesso operacional (mesmas permissões de Funcionário). |

## Como verificar o projeto

### 1. Testes automatizados

Execute no terminal dentro da pasta do projeto:

```bash
npm test
```

A suíte (`tests/ct_suite.test.js`) valida os casos `CT01` a `CT05`, regras `RN-I` a `RN-IV`, requisitos `RE-I` e `RE-II` e o bloqueio `HTTP 403` para usuários do perfil Funcionário.

### 2. Verificação manual pela interface web

1. **Painel:** faça login como `admin` para visualizar os indicadores e os quadros separados de *Itens para Repor* (estoque baixo) e *Vencimento Próximo / Vencidos*.
2. **Saídas / Baixas:** selecione **Leite Integral 1L** para confirmar a priorização FEFO pelo lote mais próximo do vencimento; tente retirar quantidade acima do saldo para verificar o bloqueio (`RN-I`), e selecione o lote vencido de **Iogurte Natural 170g** para validar o bloqueio de saída comum (`RE-I`).
3. **Demais módulos:** utilize os menus **Produtos**, **Entrada de Lotes**, **Lançamento em Massa**, **Histórico**, **Relatórios** (com exportação em CSV e PDF) e **Pessoas**.
4. **Controle de perfil:** entre com `carlos` / `func123` e confirme que os menus administrativos ficam ocultos e rotas restritas retornam `HTTP 403`.
