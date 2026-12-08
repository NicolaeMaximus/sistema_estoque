// Lógica de interface do front-end (Vanilla JS)
let estadoApp = {
  token: localStorage.getItem('estoque_token') || null,
  usuario: JSON.parse(localStorage.getItem('estoque_usuario') || 'null'),
  produtos: [],
  alertas: { estoqueBaixo: [], validadeProximaOuVencida: [] },
  movimentacoes: [],
};

function esc(valor) {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatarNumero(valor) {
  return Number(valor || 0).toFixed(2).replace('.', ',');
}

function abrirDialogo({
  titulo = 'Confirmar ação',
  mensagem = '',
  textoConfirmar = 'Confirmar',
  perigoso = false,
  comInput = false,
  labelInput = 'Motivo',
  valorInicial = '',
}) {
  return new Promise((resolve) => {
    const dialog = document.getElementById('app-dialog');
    const titleEl = document.getElementById('dialog-title');
    const msgEl = document.getElementById('dialog-message');
    const inputWrap = document.getElementById('dialog-input-wrap');
    const inputLabel = document.getElementById('dialog-input-label');
    const inputEl = document.getElementById('dialog-input');
    const confirmBtn = document.getElementById('dialog-confirm');
    const cancelBtn = document.getElementById('dialog-cancel');
    const formEl = document.getElementById('dialog-form');

    titleEl.textContent = titulo;
    msgEl.textContent = mensagem;
    confirmBtn.textContent = textoConfirmar;
    confirmBtn.className = `btn ${perigoso ? 'btn-danger' : 'btn-primary'}`;

    inputWrap.classList.toggle('hidden', !comInput);
    inputLabel.textContent = labelInput;
    inputEl.value = valorInicial;

    const finalizar = (resultado) => {
      formEl.removeEventListener('submit', onSubmit);
      cancelBtn.removeEventListener('click', onCancel);
      dialog.removeEventListener('cancel', onCancel);
      if (dialog.open) dialog.close();
      resolve(resultado);
    };

    const onSubmit = (e) => {
      e.preventDefault();
      finalizar(comInput ? inputEl.value : true);
    };

    const onCancel = () => finalizar(comInput ? null : false);

    formEl.addEventListener('submit', onSubmit);
    cancelBtn.addEventListener('click', onCancel);
    dialog.addEventListener('cancel', onCancel);

    dialog.showModal();
    if (comInput) inputEl.focus();
  });
}

async function apiFetch(url, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (estadoApp.token) {
    headers.Authorization = `Bearer ${estadoApp.token}`;
  }

  const resposta = await fetch(url, { ...options, headers });
  const dados = await resposta.json().catch(() => ({}));

  if (!resposta.ok) {
    const erro = new Error(dados.erro || `Erro HTTP ${resposta.status}`);
    erro.status = resposta.status;
    erro.dados = dados;
    throw erro;
  }
  return dados;
}

function exibirToast(mensagem, tipo = 'success') {
  const toast = document.getElementById('global-toast');
  toast.textContent = mensagem;
  toast.className = `toast toast-${tipo}`;
  toast.classList.remove('hidden');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => {
    toast.classList.add('hidden');
  }, 6000);
}

function preencherLogin(login, senha) {
  document.getElementById('login-input').value = login;
  document.getElementById('senha-input').value = senha;
}

function alternarVisibilidadeSenha() {
  const input = document.getElementById('senha-input');
  const btn = document.getElementById('toggle-senha');
  const mostrando = input.type === 'text';
  input.type = mostrando ? 'password' : 'text';
  btn.setAttribute('aria-label', mostrando ? 'Mostrar senha' : 'Ocultar senha');
}

function alternarSidebar() {
  const sidebar = document.getElementById('erp-sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (window.innerWidth <= 900) {
    const aberto = sidebar.classList.toggle('mobile-open');
    backdrop.classList.toggle('visible', aberto);
  } else {
    sidebar.classList.toggle('collapsed');
  }
}

function fecharSidebarMobile() {
  document.getElementById('erp-sidebar').classList.remove('mobile-open');
  document.getElementById('sidebar-backdrop').classList.remove('visible');
}

function filtrarMenuSidebar(termo) {
  const busca = String(termo || '').trim().toLowerCase();
  const isAdmin = estadoApp.usuario?.perfil === 'Administrador';

  document.querySelectorAll('.sidebar-link').forEach((btn) => {
    if (btn.classList.contains('admin-only') && !isAdmin) {
      btn.classList.add('hidden');
      return;
    }
    const texto = btn.innerText.toLowerCase();
    btn.classList.toggle('hidden', busca !== '' && !texto.includes(busca));
  });
}

function irParaAba(tabId) {
  let tituloPagina = 'Visão Geral';
  document.querySelectorAll('.sidebar-link').forEach((btn) => {
    const ativo = btn.dataset.tab === tabId;
    btn.classList.toggle('active', ativo);
    if (ativo && btn.dataset.title) {
      tituloPagina = btn.dataset.title;
    }
  });

  document.getElementById('topbar-page-title').textContent = tituloPagina;

  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === tabId);
  });

  if (window.innerWidth <= 900) {
    fecharSidebarMobile();
  }

  if (tabId === 'tab-relatorios' && estadoApp.usuario?.perfil === 'Administrador') {
    carregarRelatorios();
  }
  if (tabId === 'tab-usuarios' && estadoApp.usuario?.perfil === 'Administrador') {
    carregarUsuarios();
  }
}

function aplicarPermissoesDePerfil() {
  const isAdmin = estadoApp.usuario && estadoApp.usuario.perfil === 'Administrador';
  document.querySelectorAll('.admin-only').forEach((el) => {
    el.classList.toggle('hidden', !isAdmin);
  });

  const nome = estadoApp.usuario.nome || 'Usuário';
  document.getElementById('user-nome').textContent = nome;
  const iniciais = nome
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
  document.getElementById('user-avatar-initials').textContent = iniciais || 'U';

  const badge = document.getElementById('user-perfil-badge');
  badge.textContent = estadoApp.usuario.perfil;
  badge.className = `badge ${isAdmin ? 'badge-admin' : 'badge-func'}`;
}

async function carregarTudo() {
  try {
    const [produtos, alertas, movs] = await Promise.all([
      apiFetch('/api/produtos'),
      apiFetch('/api/alertas'),
      apiFetch('/api/movimentacoes?limite=100'),
    ]);

    estadoApp.produtos = produtos;
    estadoApp.alertas = alertas;
    estadoApp.movimentacoes = movs;

    renderizarDashboard();
    renderizarTabelaProdutos();
    popularSelectsDeProdutos();
    renderizarTabelaMovimentacoes();
  } catch (err) {
    if (err.status === 401) {
      fazerLogout();
    } else {
      exibirToast(err.message, 'error');
    }
  }
}

function renderizarDashboard() {
  const { estoqueBaixo, validadeProximaOuVencida } = estadoApp.alertas;
  const totalAlertas = estoqueBaixo.length + validadeProximaOuVencida.length;

  document.getElementById('kpi-total-produtos').textContent = estadoApp.produtos.length;
  document.getElementById('kpi-estoque-baixo').textContent = estoqueBaixo.length;
  document.getElementById('kpi-validade').textContent = validadeProximaOuVencida.length;
  document.getElementById('kpi-movimentacoes').textContent = estadoApp.movimentacoes.length;

  const bellBadge = document.getElementById('bell-count');
  bellBadge.textContent = totalAlertas;
  bellBadge.classList.toggle('is-clear', totalAlertas === 0);

  const badgeEst = document.getElementById('badge-count-estoque');
  badgeEst.textContent = estoqueBaixo.length;
  badgeEst.className = `count-pill tabular ${estoqueBaixo.length === 0 ? 'count-pill-ok' : 'count-pill-warn'}`;

  const badgeVal = document.getElementById('badge-count-validade');
  badgeVal.textContent = validadeProximaOuVencida.length;
  badgeVal.className = `count-pill tabular ${validadeProximaOuVencida.length === 0 ? 'count-pill-ok' : 'count-pill-danger'}`;

  // Mini tabela de movimentações recentes
  const miniBody = document.getElementById('mini-movimentacoes-body');
  const ultimas = estadoApp.movimentacoes.slice(0, 5);
  if (ultimas.length === 0) {
    miniBody.innerHTML = '<tr><td colspan="3" class="muted">Sem registros recentes.</td></tr>';
  } else {
    miniBody.innerHTML = ultimas
      .map((m) => {
        const pillClass =
          m.tipo === 'Saida'
            ? 'pill-venda'
            : m.tipo === 'Entrada'
            ? 'pill-orcamento'
            : 'pill-perda';
        const pillText = m.tipo === 'Saida' ? 'Saída' : m.tipo === 'Entrada' ? 'Entrada' : 'Perda';
        const primeiroNome = (m.usuarioNome || '').split(' ')[0];
        return `
          <tr>
            <td>
              <strong>${esc(m.produtoNome)}</strong><br/>
              <small class="muted">${esc(primeiroNome)}</small>
            </td>
            <td class="text-right tabular">${formatarNumero(m.quantidade)}</td>
            <td class="text-right"><span class="${pillClass}">${pillText}</span></td>
          </tr>
        `;
      })
      .join('');
  }

  // Gráfico de barras por categoria com escala dinâmica
  const categorias = [
    { nome: 'Mercearia Seca', curto: 'Mercearia' },
    { nome: 'Laticínios e Frios', curto: 'Laticínios' },
    { nome: 'Hortifrúti', curto: 'Hortifrúti' },
    { nome: 'Bebidas', curto: 'Bebidas' },
    { nome: 'Limpeza e Higiene', curto: 'Limpeza' },
  ];

  const totaisCat = categorias.map((c) => {
    const soma = estadoApp.produtos
      .filter((p) => p.categoria === c.nome)
      .reduce((acc, p) => acc + Number(p.saldoDisponivel || 0), 0);
    return { ...c, total: Number(soma.toFixed(2)) };
  });

  const brutoMax = Math.max(...totaisCat.map((c) => c.total), 10);
  const tetoEscala = Math.ceil(brutoMax / 10) * 10;
  const yScale = document.getElementById('grafico-y-scale');
  yScale.innerHTML = [1, 0.75, 0.5, 0.25, 0]
    .map((f) => `<span>${Math.round(tetoEscala * f)}</span>`)
    .join('');

  const chartArea = document.getElementById('grafico-categorias-bars');
  chartArea.innerHTML = totaisCat
    .map((c) => {
      const alturaPx = Math.max(Math.round((c.total / tetoEscala) * 145), 6);
      return `
        <div class="chart-col" title="${esc(c.nome)}: ${formatarNumero(c.total)}">
          <span class="chart-bar-val tabular">${formatarNumero(c.total)}</span>
          <div class="chart-bar" style="height: ${alturaPx}px;"></div>
          <span class="chart-bar-label">${esc(c.curto)}</span>
        </div>
      `;
    })
    .join('');

  // Alertas de estoque baixo
  const containerEstoque = document.getElementById('lista-alertas-estoque');
  if (estoqueBaixo.length === 0) {
    containerEstoque.innerHTML = '<div class="empty-state">Nenhum produto abaixo do estoque mínimo.</div>';
  } else {
    containerEstoque.innerHTML = estoqueBaixo
      .map(
        (a) => `
        <div class="alert-item alert-item-warning">
          <div>
            <strong>${esc(a.produtoNome || 'Produto')}</strong>
            <div>${esc(a.mensagem)}</div>
          </div>
          ${
            estadoApp.usuario.perfil === 'Administrador'
              ? `<button type="button" class="btn btn-outline btn-sm" onclick="preencherEntradaRapida(${Number(a.produtoId)})">Repor</button>`
              : ''
          }
        </div>
      `
      )
      .join('');
  }

  // Alertas de validade próxima ou vencida
  const containerValidade = document.getElementById('lista-alertas-validade');
  if (validadeProximaOuVencida.length === 0) {
    containerValidade.innerHTML = '<div class="empty-state">Nenhum lote próximo do vencimento ou vencido.</div>';
  } else {
    containerValidade.innerHTML = validadeProximaOuVencida
      .map((a) => {
        const isVencido = a.estadoLote === 'Vencido';
        return `
        <div class="alert-item ${isVencido ? 'alert-item-danger' : 'alert-item-warning'}">
          <div>
            <strong>${esc(a.produtoNome || 'Produto')}</strong>
            <span class="mono">[${esc(a.codigoLote || '-')}]</span>
            <span class="badge ${isVencido ? 'badge-danger' : 'badge-warning'}">
              ${isVencido ? 'Vencido' : 'Vence em breve'}
            </span>
            <div>${esc(a.mensagem)}</div>
          </div>
          <div>
            ${
              isVencido && estadoApp.usuario.perfil === 'Administrador'
                ? `<button type="button" class="btn btn-danger btn-sm" onclick="confirmarBaixaPerda(${Number(a.loteId)}, '${esc(a.codigoLote)}')">Baixar Perda</button>`
                : ''
            }
          </div>
        </div>
      `;
      })
      .join('');
  }
}

function renderizarBadgeEstadoLote(estado) {
  const mapa = {
    Disponivel: { classe: 'badge-success', texto: 'Disponível' },
    EstoqueBaixo: { classe: 'badge-warning', texto: 'Estoque Baixo' },
    VencimentoProximo: { classe: 'badge-warning', texto: 'Vencimento Próximo' },
    Vencido: { classe: 'badge-danger', texto: 'Vencido' },
    Esgotado: { classe: 'badge-neutral', texto: 'Esgotado' },
    Removido: { classe: 'badge-neutral', texto: 'Removido' },
  };
  const info = mapa[estado] || { classe: 'badge-neutral', texto: estado };
  return `<span class="badge ${info.classe}">${esc(info.texto)}</span>`;
}

function renderizarTabelaProdutos() {
  const categoriaFiltro = document.getElementById('filtro-categoria').value;
  const buscaFiltro = document.getElementById('filtro-busca').value.trim().toLowerCase();
  const isAdmin = estadoApp.usuario?.perfil === 'Administrador';

  const filtrados = estadoApp.produtos.filter((p) => {
    if (categoriaFiltro && p.categoria !== categoriaFiltro) return false;
    if (buscaFiltro && !p.nome.toLowerCase().includes(buscaFiltro)) return false;
    return true;
  });

  const tbody = document.getElementById('tabela-produtos-body');
  if (filtrados.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" class="muted">Nenhum produto encontrado.</td></tr>';
    return;
  }

  tbody.innerHTML = filtrados
    .map((p) => {
      const lotesHTML =
        p.lotes.length === 0
          ? '<span class="muted">Sem lotes</span>'
          : `<div class="lotes-Sublist">
              ${p.lotes
                .map(
                  (l) => `
                <div class="lote-pill">
                  <span>
                    <strong class="mono">[${esc(l.codigoLote)}]</strong>
                    <span class="tabular">${l.quantidadeAtual} ${esc(p.unidadeMedida)}</span>
                    ${l.dataValidade ? `<span class="muted tabular"> · Val: ${esc(l.dataValidade)}</span>` : ''}
                  </span>
                  <span class="btn-row">
                    ${renderizarBadgeEstadoLote(l.estado)}
                    ${
                      isAdmin && l.estado === 'Vencido' && l.quantidadeAtual > 0
                        ? `<button type="button" class="btn btn-danger btn-sm" onclick="confirmarBaixaPerda(${Number(l.id)}, '${esc(l.codigoLote)}')">Baixar Perda</button>`
                        : ''
                    }
                  </span>
                </div>`
                )
                .join('')}
            </div>`;

      return `
        <tr>
          <td class="mono tabular">#${p.id}</td>
          <td><strong>${esc(p.nome)}</strong></td>
          <td>${esc(p.categoria)}</td>
          <td>${p.perecivel ? '<span class="badge badge-warning">Sim</span>' : '<span class="badge badge-neutral">Não</span>'}</td>
          <td class="text-right tabular">R$ ${formatarNumero(p.precoVenda)}</td>
          <td>
            <strong class="tabular">${p.saldoDisponivel} ${esc(p.unidadeMedida)}</strong>
            ${p.estoqueBaixo ? '<div style="margin-top:4px;"><span class="badge badge-warning">Estoque Baixo</span></div>' : ''}
            ${p.saldoVencido > 0 ? `<div style="margin-top:4px;"><span class="badge badge-danger">+${p.saldoVencido} vencido(s)</span></div>` : ''}
          </td>
          <td class="text-right tabular">${p.estoqueMinimo} ${esc(p.unidadeMedida)}</td>
          <td>${lotesHTML}</td>
          <td class="${isAdmin ? '' : 'hidden'}">
            <div class="btn-row">
              <button type="button" class="btn btn-outline btn-sm" onclick="prepararEdicaoProduto(${Number(p.id)})">Editar</button>
              <button type="button" class="btn btn-danger btn-sm" onclick="excluirProduto(${Number(p.id)})">Excluir</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}

function popularSelectsDeProdutos() {
  const selectSaida = document.getElementById('saida-produto');
  const selectEntrada = document.getElementById('entrada-produto');
  const valorAtualSaida = selectSaida.value;

  const opcoesHTML = estadoApp.produtos
    .map(
      (p) =>
        `<option value="${p.id}">${esc(p.nome)} (${esc(p.categoria)}) — Saldo: ${p.saldoDisponivel} ${esc(p.unidadeMedida)}</option>`
    )
    .join('');

  selectSaida.innerHTML = opcoesHTML;
  selectEntrada.innerHTML = opcoesHTML;

  if (valorAtualSaida && estadoApp.produtos.some((p) => String(p.id) === String(valorAtualSaida))) {
    selectSaida.value = valorAtualSaida;
  }

  atualizarLotesDaSaida();
  inicializarLinhasMassaSeVazio();
}

function atualizarLotesDaSaida() {
  const idProd = Number(document.getElementById('saida-produto').value);
  const produto = estadoApp.produtos.find((p) => p.id === idProd);
  const selectLote = document.getElementById('saida-lote');
  const containerPreview = document.getElementById('saida-resumo-lotes');

  if (!produto) {
    selectLote.innerHTML = '<option value="">Nenhum lote disponível</option>';
    containerPreview.innerHTML = '<p class="muted">Selecione um produto.</p>';
    return;
  }

  const lotesComSaldo = produto.lotes.filter((l) => Number(l.quantidadeAtual) > 0);

  if (lotesComSaldo.length === 0) {
    selectLote.innerHTML = '<option value="">Sem estoque disponível</option>';
    containerPreview.innerHTML = `<div class="alert-box alert-error">O produto "${esc(produto.nome)}" está sem saldo em estoque.</div>`;
    return;
  }

  const primeiroLoteValido = lotesComSaldo.find((l) => !l.vencido) || lotesComSaldo[0];

  selectLote.innerHTML =
    `<option value="">Automático (vencimento mais próximo primeiro)</option>` +
    lotesComSaldo
      .map(
        (l) =>
          `<option value="${l.id}" ${l.id === primeiroLoteValido.id ? 'selected' : ''}>
            Lote ${esc(l.codigoLote)} | Saldo: ${l.quantidadeAtual} ${esc(produto.unidadeMedida)} | Validade: ${esc(l.dataValidade || 'N/A')} (${esc(l.estado)})
          </option>`
      )
      .join('');

  containerPreview.innerHTML = `
    <div style="margin-bottom: 12px;">
      <strong>${esc(produto.nome)}</strong> — Saldo Disponível: <strong class="tabular">${produto.saldoDisponivel} ${esc(produto.unidadeMedida)}</strong>
      <span class="muted tabular">(Mínimo: ${produto.estoqueMinimo} ${esc(produto.unidadeMedida)})</span>
    </div>
    <div class="lotes-Sublist">
      ${lotesComSaldo
        .map(
          (l, idx) => `
          <div class="lote-pill">
            <div>
              <strong>${idx + 1}º Lote: <span class="mono">[${esc(l.codigoLote)}]</span></strong><br/>
              Saldo: <strong class="tabular">${l.quantidadeAtual} ${esc(produto.unidadeMedida)}</strong> ·
              Validade: <strong class="tabular">${esc(l.dataValidade || 'Não perecível')}</strong>
              ${
                l.diasParaVencer !== null
                  ? ` <span class="muted tabular">(${l.diasParaVencer < 0 ? `Venceu há ${Math.abs(l.diasParaVencer)} dia(s)` : `Faltam ${l.diasParaVencer} dia(s)`})</span>`
                  : ''
              }
            </div>
            <div>${renderizarBadgeEstadoLote(l.estado)}</div>
          </div>
        `
        )
        .join('')}
    </div>
  `;
}

document.getElementById('saida-produto').addEventListener('change', atualizarLotesDaSaida);

document.getElementById('form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const erroBox = document.getElementById('login-erro');
  erroBox.classList.add('hidden');

  const login = document.getElementById('login-input').value.trim();
  const senha = document.getElementById('senha-input').value;

  try {
    const dados = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ login, senha }),
    });

    estadoApp.token = dados.token;
    estadoApp.usuario = dados.usuario;
    localStorage.setItem('estoque_token', dados.token);
    localStorage.setItem('estoque_usuario', JSON.stringify(dados.usuario));

    document.getElementById('login-view').classList.add('hidden');
    document.getElementById('app-view').classList.remove('hidden');

    aplicarPermissoesDePerfil();
    irParaAba('tab-dashboard');
    await carregarTudo();
  } catch (err) {
    erroBox.textContent = err.message;
    erroBox.classList.remove('hidden');
  }
});

async function fazerLogout() {
  try {
    if (estadoApp.token) {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    }
  } catch (_) {}
  estadoApp.token = null;
  estadoApp.usuario = null;
  localStorage.removeItem('estoque_token');
  localStorage.removeItem('estoque_usuario');
  fecharSidebarMobile();
  document.getElementById('app-view').classList.add('hidden');
  document.getElementById('login-view').classList.remove('hidden');
}

document.getElementById('btn-logout').addEventListener('click', fazerLogout);

document.getElementById('form-saida').addEventListener('submit', async (e) => {
  e.preventDefault();
  const produtoId = Number(document.getElementById('saida-produto').value);
  const loteIdVal = document.getElementById('saida-lote').value;
  const loteId = loteIdVal ? Number(loteIdVal) : undefined;
  const quantidade = Number(document.getElementById('saida-quantidade').value);
  const observacao = document.getElementById('saida-obs').value.trim();

  const containerAvisos = document.getElementById('saida-avisos-resultado');
  containerAvisos.innerHTML = '';

  try {
    const res = await apiFetch('/api/estoque/saida', {
      method: 'POST',
      body: JSON.stringify({ produtoId, loteId, quantidade, observacao }),
    });

    exibirToast(res.mensagem, res.avisos && res.avisos.length > 0 ? 'warning' : 'success');

    if (res.avisos && res.avisos.length > 0) {
      containerAvisos.innerHTML = res.avisos
        .map(
          (av) =>
            `<div class="alert-item alert-item-warning" style="margin-bottom:8px;">
              <div>${esc(av.mensagem)}</div>
            </div>`
        )
        .join('');
    } else {
      containerAvisos.innerHTML = `<div class="toast toast-success" style="margin:0;">${esc(res.mensagem)}</div>`;
    }

    document.getElementById('saida-quantidade').value = '';
    document.getElementById('saida-obs').value = '';
    await carregarTudo();
  } catch (err) {
    exibirToast(err.message, 'error');
    containerAvisos.innerHTML = `<div class="alert-box alert-error">${esc(err.message)}</div>`;
  }
});

document.getElementById('form-produto').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('prod-id').value;
  const payload = {
    nome: document.getElementById('prod-nome').value.trim(),
    categoria: document.getElementById('prod-categoria').value,
    unidadeMedida: document.getElementById('prod-unidade').value,
    precoVenda: Number(document.getElementById('prod-preco').value),
    estoqueMinimo: Number(document.getElementById('prod-minimo').value),
    perecivel: document.getElementById('prod-perecivel').checked,
  };

  try {
    const res = await apiFetch(id ? `/api/produtos/${id}` : '/api/produtos', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    });
    exibirToast(res.mensagem, 'success');
    limparFormProduto();
    await carregarTudo();
  } catch (err) {
    exibirToast(err.message, 'error');
  }
});

function prepararEdicaoProduto(id) {
  const p = estadoApp.produtos.find((item) => item.id === id);
  if (!p) return;
  document.getElementById('prod-id').value = p.id;
  document.getElementById('prod-nome').value = p.nome;
  document.getElementById('prod-categoria').value = p.categoria;
  document.getElementById('prod-unidade').value = p.unidadeMedida;
  document.getElementById('prod-preco').value = p.precoVenda;
  document.getElementById('prod-minimo').value = p.estoqueMinimo;
  document.getElementById('prod-perecivel').checked = Boolean(p.perecivel);
  document.getElementById('titulo-form-produto').textContent = `Editando Produto: ${p.nome}`;
  document.getElementById('btn-cancelar-edicao').classList.remove('hidden');
  document.getElementById('prod-nome').focus();
}

function limparFormProduto() {
  document.getElementById('form-produto').reset();
  document.getElementById('prod-id').value = '';
  document.getElementById('titulo-form-produto').textContent = 'Cadastrar Produto';
  document.getElementById('btn-cancelar-edicao').classList.add('hidden');
}

async function excluirProduto(id) {
  const p = estadoApp.produtos.find((item) => item.id === id);
  if (!p) return;

  const confirmado = await abrirDialogo({
    titulo: 'Excluir produto',
    mensagem: `Deseja excluir permanentemente "${p.nome}" do catálogo?`,
    textoConfirmar: 'Excluir produto',
    perigoso: true,
  });
  if (!confirmado) return;

  try {
    const res = await apiFetch(`/api/produtos/${id}`, { method: 'DELETE' });
    exibirToast(res.mensagem, 'success');
    await carregarTudo();
  } catch (err) {
    exibirToast(err.message, 'error');
  }
}

document.getElementById('form-entrada').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    produtoId: Number(document.getElementById('entrada-produto').value),
    codigoLote: document.getElementById('entrada-lote').value.trim(),
    quantidade: Number(document.getElementById('entrada-quantidade').value),
    dataValidade: document.getElementById('entrada-validade').value || null,
    observacao: document.getElementById('entrada-obs').value.trim(),
  };

  try {
    const res = await apiFetch('/api/estoque/entrada', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    exibirToast(res.mensagem, 'success');
    document.getElementById('form-entrada').reset();
    await carregarTudo();
  } catch (err) {
    exibirToast(err.message, 'error');
  }
});

function preencherEntradaRapida(produtoId) {
  irParaAba('tab-entrada');
  document.getElementById('entrada-produto').value = produtoId;
  document.getElementById('entrada-lote').focus();
}

async function confirmarBaixaPerda(loteId, codigoLote) {
  const motivo = await abrirDialogo({
    titulo: 'Registrar perda por vencimento',
    mensagem: `Confirmar baixa de perda do lote vencido [${codigoLote}]? O saldo será zerado e registrado no histórico.`,
    textoConfirmar: 'Baixar Perda',
    perigoso: true,
    comInput: true,
    labelInput: 'Motivo da baixa',
    valorInicial: 'Descarte por validade vencida',
  });
  if (motivo === null) return;

  try {
    const res = await apiFetch('/api/estoque/perda', {
      method: 'POST',
      body: JSON.stringify({ loteId, motivo }),
    });
    exibirToast(res.mensagem, 'success');
    await carregarTudo();
  } catch (err) {
    exibirToast(err.message, 'error');
  }
}

function inicializarLinhasMassaSeVazio() {
  const container = document.getElementById('massa-linhas-container');
  if (container.children.length === 0 && estadoApp.produtos.length > 0) {
    adicionarLinhaMassa();
    adicionarLinhaMassa();
  }
}

function adicionarLinhaMassa() {
  const container = document.getElementById('massa-linhas-container');
  const modo = document.getElementById('massa-tipo').value;
  const div = document.createElement('div');
  div.className = 'form-row massa-item-row step-box';

  const opcoesProd = estadoApp.produtos
    .map((p) => `<option value="${p.id}">${esc(p.nome)} (Saldo: ${p.saldoDisponivel} ${esc(p.unidadeMedida)})</option>`)
    .join('');

  div.innerHTML = `
    <div class="form-group mb-0">
      <label>Produto</label>
      <select class="massa-prod" required>${opcoesProd}</select>
    </div>
    <div class="form-group mb-0">
      <label>Quantidade</label>
      <input type="number" class="massa-qtd" step="0.01" min="0.01" placeholder="Ex: 3" required />
    </div>
    <div class="form-group mb-0 massa-campo-entrada ${modo === 'Entrada' ? '' : 'hidden'}">
      <label>Código do Lote</label>
      <input type="text" class="massa-lote" placeholder="Ex: LOTE-M1" />
    </div>
    <div class="form-group mb-0 massa-campo-entrada ${modo === 'Entrada' ? '' : 'hidden'}">
      <label>Validade</label>
      <input type="date" class="massa-val" />
    </div>
    <div class="form-group mb-0" style="flex: 0 0 auto; align-self: end;">
      <button type="button" class="btn btn-outline btn-sm" onclick="this.closest('.massa-item-row').remove()">Remover</button>
    </div>
  `;
  container.appendChild(div);
}

function atualizarModoMassa() {
  const modo = document.getElementById('massa-tipo').value;
  document.querySelectorAll('.massa-campo-entrada').forEach((el) => {
    el.classList.toggle('hidden', modo !== 'Entrada');
  });
}

document.getElementById('form-massa').addEventListener('submit', async (e) => {
  e.preventDefault();
  const operacao = document.getElementById('massa-tipo').value;
  const observacaoGeral = document.getElementById('massa-obs').value.trim();
  const linhas = Array.from(document.querySelectorAll('.massa-item-row'));

  const itens = linhas.map((row) => ({
    produtoId: Number(row.querySelector('.massa-prod').value),
    quantidade: Number(row.querySelector('.massa-qtd').value),
    codigoLote: row.querySelector('.massa-lote')?.value?.trim(),
    dataValidade: row.querySelector('.massa-val')?.value || null,
  }));

  try {
    const res = await apiFetch('/api/estoque/massa', {
      method: 'POST',
      body: JSON.stringify({ operacao, observacaoGeral, itens }),
    });
    exibirToast(res.mensagem, 'success');
    document.getElementById('massa-linhas-container').innerHTML = '';
    adicionarLinhaMassa();
    await carregarTudo();
  } catch (err) {
    exibirToast(err.message, 'error');
  }
});

async function carregarMovimentacoes() {
  const tipo = document.getElementById('filtro-mov-tipo').value;
  const url = tipo ? `/api/movimentacoes?tipo=${encodeURIComponent(tipo)}` : '/api/movimentacoes';
  try {
    estadoApp.movimentacoes = await apiFetch(url);
    renderizarTabelaMovimentacoes();
  } catch (err) {
    exibirToast(err.message, 'error');
  }
}

function renderizarTabelaMovimentacoes() {
  const tbody = document.getElementById('tabela-movimentacoes-body');
  if (estadoApp.movimentacoes.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="muted">Nenhuma movimentação encontrada.</td></tr>';
    return;
  }

  tbody.innerHTML = estadoApp.movimentacoes
    .map((m) => {
      const badgeTipo =
        m.tipo === 'Entrada'
          ? '<span class="pill-orcamento">Entrada</span>'
          : m.tipo === 'Saida'
          ? '<span class="pill-venda">Saída</span>'
          : '<span class="pill-perda">Perda</span>';

      return `
        <tr>
          <td class="mono tabular">#${m.id}</td>
          <td class="tabular">${esc(m.dataHora)}</td>
          <td>${badgeTipo}</td>
          <td><strong>${esc(m.produtoNome)}</strong></td>
          <td><span class="mono">[${esc(m.codigoLote)}]</span> ${m.dataValidade ? `<small class="muted tabular">(Val: ${esc(m.dataValidade)})</small>` : ''}</td>
          <td class="text-right tabular"><strong>${m.quantidade} ${esc(m.unidadeMedida)}</strong></td>
          <td>${esc(m.usuarioNome)} <span class="badge badge-neutral">${esc(m.usuarioPerfil)}</span></td>
          <td>${esc(m.observacao || '-')}</td>
        </tr>
      `;
    })
    .join('');
}

async function carregarRelatorios() {
  const container = document.getElementById('relatorios-conteudo');
  try {
    const r = await apiFetch('/api/relatorios');
    container.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card" style="cursor:default;">
          <div class="kpi-top">
            <span class="kpi-label">Patrimônio Total em Estoque</span>
          </div>
          <div class="kpi-value tabular">R$ ${formatarNumero(r.resumoFinanceiroPatrimonial.valorTotalPatrimonio)}</div>
          <div class="kpi-foot">Inventário físico atual</div>
        </div>

        <div class="kpi-card kpi-card-danger" style="cursor:default;">
          <div class="kpi-top">
            <span class="kpi-label">Perdas Baixadas Acumuladas</span>
          </div>
          <div class="kpi-value tabular">R$ ${formatarNumero(r.resumoFinanceiroPatrimonial.valorTotalPrejuizoPerdas)}</div>
          <div class="kpi-foot">Histórico de vencimento</div>
        </div>

        <div class="kpi-card kpi-card-warn" style="cursor:default;">
          <div class="kpi-top">
            <span class="kpi-label">Lotes Vencidos Pendentes</span>
          </div>
          <div class="kpi-value tabular">${r.resumoFinanceiroPatrimonial.totalLotesVencidosPendentes}</div>
          <div class="kpi-foot">Aguardando baixa</div>
        </div>
      </div>

      <div class="two-col-grid mb-16">
        <section class="surface-card">
          <div class="card-header">
            <h3 class="card-title">Produtos com Maior Saída</h3>
          </div>
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr><th>Produto</th><th>Categoria</th><th class="text-right">Total Saídas</th><th class="text-right">Valor Estimado</th></tr>
              </thead>
              <tbody>
                ${
                  r.produtosMaisVendidos.length === 0
                    ? '<tr><td colspan="4" class="muted">Nenhuma saída registrada.</td></tr>'
                    : r.produtosMaisVendidos
                        .map(
                          (p) =>
                            `<tr><td><strong>${esc(p.nome)}</strong></td><td>${esc(p.categoria)}</td><td class="text-right tabular">${p.totalSaidas} ${esc(p.unidadeMedida)}</td><td class="text-right tabular">R$ ${formatarNumero(p.valorEstimadoSaidas)}</td></tr>`
                        )
                        .join('')
                }
              </tbody>
            </table>
          </div>
        </section>

        <section class="surface-card">
          <div class="card-header">
            <h3 class="card-title">Produtos Parados no Estoque</h3>
          </div>
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr><th>Produto</th><th class="text-right">Saldo Parado</th><th>Desde</th><th class="text-right">Valor Imobilizado</th></tr>
              </thead>
              <tbody>
                ${
                  r.produtosParados.length === 0
                    ? '<tr><td colspan="4" class="muted">Nenhum produto parado.</td></tr>'
                    : r.produtosParados
                        .map(
                          (p) =>
                            `<tr><td><strong>${esc(p.nome)}</strong></td><td class="text-right tabular">${p.saldoEmEstoque} ${esc(p.unidadeMedida)}</td><td class="tabular">${esc(p.entradaMaisAntiga)}</td><td class="text-right tabular">R$ ${formatarNumero(p.valorParadoEmEstoque)}</td></tr>`
                        )
                        .join('')
                }
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div class="two-col-grid">
        <section class="surface-card">
          <div class="card-header">
            <h3 class="card-title">Histórico de Perdas por Vencimento</h3>
          </div>
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr><th>Status</th><th>Lote</th><th>Produto</th><th class="text-right">Qtd</th><th class="text-right">Prejuízo</th></tr>
              </thead>
              <tbody>
                ${
                  r.perdasPorVencimento.perdasBaixadas.length === 0 &&
                  r.perdasPorVencimento.lotesVencidosPendentesBaixa.length === 0
                    ? '<tr><td colspan="5" class="muted">Nenhuma perda ou lote vencido registrado.</td></tr>'
                    : r.perdasPorVencimento.perdasBaixadas
                        .map(
                          (p) =>
                            `<tr><td><span class="badge badge-neutral">Baixa Realizada</span></td><td class="mono">${esc(p.codigoLote)}</td><td>${esc(p.produtoNome)}</td><td class="text-right tabular">${p.quantidade} ${esc(p.unidadeMedida)}</td><td class="text-right tabular">R$ ${formatarNumero(p.prejuizoEstimado)}</td></tr>`
                        )
                        .join('') +
                      r.perdasPorVencimento.lotesVencidosPendentesBaixa
                        .map(
                          (v) =>
                            `<tr><td><span class="badge badge-danger">Vencido em Estoque</span></td><td class="mono">${esc(v.codigoLote)}</td><td>${esc(v.produtoNome)}</td><td class="text-right tabular">${v.quantidadeAtual} ${esc(v.unidadeMedida)}</td><td class="text-right tabular">R$ ${formatarNumero(v.prejuizoPotencial)}</td></tr>`
                        )
                        .join('')
                }
              </tbody>
            </table>
          </div>
        </section>

        <section class="surface-card">
          <div class="card-header">
            <h3 class="card-title">Movimentações por Funcionário</h3>
          </div>
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr><th>Funcionário</th><th>Perfil</th><th class="text-right">Operações</th><th class="text-right">Saídas</th><th class="text-right">Entradas</th></tr>
              </thead>
              <tbody>
                ${r.movimentacoesPorFuncionario
                  .map(
                    (f) =>
                      `<tr><td><strong>${esc(f.nome)}</strong></td><td>${esc(f.perfil)}</td><td class="text-right tabular">${f.totalOperacoes}</td><td class="text-right tabular">${f.qtdTotalSaidas}</td><td class="text-right tabular">${f.qtdTotalEntradas}</td></tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    `;
  } catch (err) {
    exibirToast(err.message, 'error');
  }
}

function exportarRelatorio(formato) {
  const url =
    formato === 'csv'
      ? `/api/relatorios/exportar/csv?token=${encodeURIComponent(estadoApp.token)}`
      : `/api/relatorios/exportar/pdf?token=${encodeURIComponent(estadoApp.token)}`;
  window.open(url, '_blank');
}

async function carregarUsuarios() {
  try {
    const usuarios = await apiFetch('/api/usuarios');
    const tbody = document.getElementById('tabela-usuarios-body');
    tbody.innerHTML = usuarios
      .map(
        (u) => `
        <tr>
          <td class="mono tabular">#${u.id}</td>
          <td><strong>${esc(u.nome)}</strong></td>
          <td><code>${esc(u.login)}</code></td>
          <td><span class="badge ${u.perfil === 'Administrador' ? 'badge-admin' : 'badge-func'}">${esc(u.perfil)}</span></td>
          <td class="text-right tabular">${u.totalMovimentacoes}</td>
          <td>
            ${
              u.id !== estadoApp.usuario.id && u.totalMovimentacoes === 0
                ? `<button type="button" class="btn btn-danger btn-sm" onclick="removerUsuario(${Number(u.id)})">Excluir</button>`
                : '<small class="muted">Ativo</small>'
            }
          </td>
        </tr>
      `
      )
      .join('');
  } catch (err) {
    exibirToast(err.message, 'error');
  }
}

document.getElementById('form-usuario').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    nome: document.getElementById('usr-nome').value.trim(),
    login: document.getElementById('usr-login').value.trim(),
    senha: document.getElementById('usr-senha').value,
    perfil: document.getElementById('usr-perfil').value,
  };
  try {
    const res = await apiFetch('/api/usuarios', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    exibirToast(res.mensagem, 'success');
    document.getElementById('form-usuario').reset();
    carregarUsuarios();
  } catch (err) {
    exibirToast(err.message, 'error');
  }
});

async function removerUsuario(id) {
  const confirmado = await abrirDialogo({
    titulo: 'Remover funcionário',
    mensagem: 'Deseja remover esta conta de funcionário? Esta ação não pode ser desfeita.',
    textoConfirmar: 'Remover',
    perigoso: true,
  });
  if (!confirmado) return;

  try {
    const res = await apiFetch(`/api/usuarios/${id}`, { method: 'DELETE' });
    exibirToast(res.mensagem, 'success');
    carregarUsuarios();
  } catch (err) {
    exibirToast(err.message, 'error');
  }
}

document.querySelectorAll('.sidebar-link').forEach((btn) => {
  btn.addEventListener('click', () => irParaAba(btn.dataset.tab));
});

window.addEventListener('DOMContentLoaded', async () => {
  if (estadoApp.token && estadoApp.usuario) {
    document.getElementById('login-view').classList.add('hidden');
    document.getElementById('app-view').classList.remove('hidden');
    aplicarPermissoesDePerfil();
    await carregarTudo();
  }
});
