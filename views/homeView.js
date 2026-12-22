// views/homeView.js
const menuLateral = require("./menuLateral");
const termosComponent = require("./termosComponent"); 

function homeView(usuario, notificacoes = [], dashboard = {}, notificacaoAtiva = null) {
  const termosHTML = termosComponent(usuario);
  const qtdNotificacoes = notificacoes.length;
  const isMotorista = usuario && usuario.tipo_usuario === "motorista";

  const fmtData = (data) => {
    if (!data) return "-";
    try {
      return new Date(data).toLocaleDateString("pt-BR");
    } catch {
      return "-";
    }
  };

  const fmtDataHora = (data) => {
    if (!data) return "-";
    try {
      return new Date(data).toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short"
      });
    } catch {
      return "-";
    }
  };

  const fmtMoeda = (valor) => {
    const numero = Number(valor || 0);
    return numero.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL"
    });
  };

  const badgeStatusEntrega = (status) => {
    if (status === "ENTREGUE") {
      return `<span class="badge bg-success" style="font-size:0.65rem;">ENTREGUE</span>`;
    }
    if (status === "NA_ROTA") {
      return `<span class="badge bg-warning text-dark" style="font-size:0.65rem;">NA ROTA</span>`;
    }
    if (status === "NAO_ENTREGUE") {
      return `<span class="badge bg-danger" style="font-size:0.65rem;">NÃO ENTREGUE</span>`;
    }
    return `<span class="badge bg-secondary" style="font-size:0.65rem;">${status || "SEM STATUS"}</span>`;
  };

  const veiculos = Array.isArray(dashboard.veiculos) ? dashboard.veiculos : [];
  const checklists = Array.isArray(dashboard.checklists) ? dashboard.checklists : [];
  const precos = Array.isArray(dashboard.precos) ? dashboard.precos : [];
  const rota = dashboard.rota || null;
  const rotaClientes = Array.isArray(rota?.clientes) ? rota.clientes : [];

  // Dados para o Gráfico Mensal e Select vindos do backend
  const graficoMensal = dashboard.graficoMensal || { labels: [], data: [], ranking: {}, totalAnterior: 0, variacaoPct: 0, totalPeriodoAnterior: 0, variacaoPeriodoPct: 0 };
  const mesesDisponiveis = Array.isArray(dashboard.mesesDisponiveis) ? dashboard.mesesDisponiveis : [];
  const mesSelecionado = dashboard.mesSelecionado || { mes: new Date().getMonth() + 1, ano: new Date().getFullYear(), modo: 'diario' };
  const modoVisao = mesSelecionado.modo || 'diario';

  // --- COMPONENTES DO DASHBOARD (Listas) ---
  const cardsManutencao = veiculos.length
    ? veiculos.slice(0, 3).map((v, i) => `
        <div class="card chk-item border-0 shadow-sm mb-2" data-bs-toggle="modal" data-bs-target="#modalManutencao${i}" style="cursor:pointer;">
          <div class="card-body p-2 px-3 d-flex justify-content-between align-items-center">
            <div class="text-truncate me-3" style="max-width: 85%;">
              <span class="d-block fw-bold text-white text-truncate" style="font-size: 0.8rem;">${v.marca || "-"} ${v.modelo || "-"}</span>
              <div class="d-flex gap-3 text-muted mt-1" style="font-size: 0.7rem;">
                <span class="text-truncate"><i class="ph ph-wrench me-1"></i> ${v.servico || "Sem manutenção"}</span>
                <span><i class="ph ph-calendar-blank me-1"></i> ${v.data_servico ? fmtData(v.data_servico) : "-"}</span>
              </div>
            </div>
            <i class="ph ph-caret-right text-accent opacity-50" style="font-size:0.85rem;"></i>
          </div>
        </div>
      `).join("")
    : `<div class="text-center text-muted p-3" style="font-size:0.8rem;"><i class="ph ph-tray mb-2 fs-2 opacity-25"></i><br>Sem dados</div>`;

  const cardsChecklist = checklists.length
    ? checklists.slice(0, 3).map((c, i) => `
        <div class="card chk-item border-0 shadow-sm mb-2" data-bs-toggle="modal" data-bs-target="#modalChecklist${i}" style="cursor:pointer; border-left-color: #0d6efd !important;">
          <div class="card-body p-2 px-3 d-flex justify-content-between align-items-center">
            <div class="text-truncate me-3" style="max-width: 85%;">
              <span class="d-block fw-bold text-white text-truncate" style="font-size: 0.8rem;">Motorista: ${c.motorista || "-"}</span>
              <div class="d-flex gap-3 text-muted mt-1" style="font-size: 0.7rem;">
                <span class="text-truncate"><i class="ph ph-car-profile me-1"></i> ${c.veiculo || "-"}</span>
                <span><i class="ph ph-clock me-1"></i> ${fmtData(c.criado_em)}</span>
              </div>
            </div>
            <i class="ph ph-caret-right text-accent opacity-50" style="font-size:0.85rem;"></i>
          </div>
        </div>
      `).join("")
    : `<div class="text-center text-muted p-3" style="font-size:0.8rem;"><i class="ph ph-tray mb-2 fs-2 opacity-25"></i><br>Sem dados</div>`;

  const cardsPrecos = precos.length
    ? precos.slice(0, 3).map((p, i) => `
        <div class="card chk-item border-0 shadow-sm mb-2" data-bs-toggle="modal" data-bs-target="#modalPreco${i}" style="cursor:pointer; border-left-color: #198754 !important;">
          <div class="card-body p-2 px-3 d-flex justify-content-between align-items-center">
            <div class="text-truncate me-3" style="max-width: 85%;">
              <span class="d-block fw-bold text-white text-truncate" style="font-size: 0.8rem;">Modelo: ${p.modelo || "-"}</span>
              <div class="d-flex gap-3 text-muted mt-1" style="font-size: 0.7rem;">
                <span class="text-truncate"><i class="ph ph-user-circle-gear me-1"></i> ${p.atualizado_por || "-"}</span>
                <span><i class="ph ph-clock-counter-clockwise me-1"></i> ${fmtDataHora(p.atualizado_em)}</span>
              </div>
            </div>
            <i class="ph ph-caret-right text-accent opacity-50" style="font-size:0.85rem;"></i>
          </div>
        </div>
      `).join("")
    : `<div class="text-center text-muted p-3" style="font-size:0.8rem;"><i class="ph ph-tray mb-2 fs-2 opacity-25"></i><br>Sem dados</div>`;

  const cardRota = rota
    ? `
      <div class="card chk-item border-0 shadow-sm mb-2" data-bs-toggle="modal" data-bs-target="#modalRota" style="cursor:pointer; border-left-color: #ffc107 !important;">
        <div class="card-body p-2 px-3">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <div class="text-truncate me-3">
              <span class="d-block fw-bold text-white text-truncate" style="font-size: 0.8rem;">${rota.titulo || "-"}</span>
              <span class="text-muted" style="font-size: 0.7rem;"><i class="ph ph-calendar-blank me-1"></i> ${fmtData(rota.data_pedido)}</span>
            </div>
            <i class="ph ph-caret-right text-accent opacity-50" style="font-size:0.85rem;"></i>
          </div>
          <div class="bg-custom-darker rounded p-2 border-custom">
            ${(rotaClientes.slice(0, 3)).map(c => `
              <div class="d-flex align-items-center justify-content-between border-bottom border-custom pb-1 mb-1 last-border-0">
                <span class="text-truncate text-white" style="font-size:0.7rem; max-width:70%;">${c.cliente_nome || "-"}</span>
                ${badgeStatusEntrega(c.status)}
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    `
    : `<div class="text-center text-muted p-3" style="font-size:0.8rem;"><i class="ph ph-tray mb-2 fs-2 opacity-25"></i><br>Sem rotas</div>`;

  // --- MONTAGEM DOS ITENS DO CAROUSEL ---
  const carouselItemsHTML = [
    `
    <div class="carousel-item active h-100">
      <h6 class="dashboard-title"><i class="ph-fill ph-wrench"></i> Últimas Manutenções</h6>
      ${cardsManutencao}
    </div>
    `,
    `
    <div class="carousel-item h-100">
      <h6 class="dashboard-title"><i class="ph-fill ph-clipboard-text"></i> Últimos Checklists</h6>
      ${cardsChecklist}
    </div>
    `
  ];

  if (!isMotorista) {
    carouselItemsHTML.push(`
    <div class="carousel-item h-100">
      <h6 class="dashboard-title"><i class="ph-fill ph-tag"></i> Atualizações de Preço</h6>
      ${cardsPrecos}
    </div>
    `);
  }

  carouselItemsHTML.push(`
    <div class="carousel-item h-100">
      <h6 class="dashboard-title"><i class="ph-fill ph-truck"></i> Última Rota</h6>
      ${cardRota}
    </div>
  `);

  const carouselIndicators = carouselItemsHTML.map((_, index) => 
    `<button type="button" data-bs-target="#dashboardCarousel" data-bs-slide-to="${index}" class="${index === 0 ? 'active' : ''}" aria-current="${index === 0 ? 'true' : 'false'}"></button>`
  ).join('');

  // --- MONTAGEM DO SELECT DE MESES ---
  let selectMesesHTML = `<select id="selectMesDashboard" class="form-select form-select-sm w-auto bg-custom-darker border-custom text-white" onchange="mudarFiltroDashboard(null, this.value)">`;
  
  if (mesesDisponiveis.length === 0) {
      const mesAtualStr = new Date().toLocaleString('pt-BR', { month: 'long' });
      const labelFallback = (mesAtualStr.charAt(0).toUpperCase() + mesAtualStr.slice(1)) + ' ' + new Date().getFullYear();
      selectMesesHTML += `<option value="">${labelFallback}</option>`;
  } else {
      mesesDisponiveis.forEach(m => {
          const isSelected = (m.mes == mesSelecionado.mes && m.ano == mesSelecionado.ano) ? "selected" : "";
          selectMesesHTML += `<option value="${m.mes}-${m.ano}" ${isSelected}>${m.label}</option>`;
      });
  }
  selectMesesHTML += `</select>`;

  // --- MODAIS DO DASHBOARD ---
  const modaisManutencao = veiculos.length
    ? veiculos.slice(0, 3).map((v, i) => `
        <div class="modal fade" id="modalManutencao${i}" tabindex="-1">
          <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content erp-modal">
              <div class="modal-header">
                <h6 class="modal-title fw-bold text-white"><i class="ph-fill ph-wrench me-2 text-accent"></i> Detalhes da Manutenção</h6>
                <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
              </div>
              <div class="modal-body text-sm">
                <div class="row g-2 mb-3">
                  <div class="col-6">
                    <span class="text-muted d-block" style="font-size:0.7rem;">Veículo</span>
                    <span class="fw-medium text-white">${v.marca || "-"} ${v.modelo || "-"}</span>
                  </div>
                  <div class="col-6">
                    <span class="text-muted d-block" style="font-size:0.7rem;">Ano / KM Atual</span>
                    <span class="fw-medium text-white">${v.ano || "-"} / ${v.km || "-"} km</span>
                  </div>
                  <div class="col-6">
                    <span class="text-muted d-block" style="font-size:0.7rem;">Data do Serviço</span>
                    <span class="fw-medium text-white">${fmtData(v.data_servico)}</span>
                  </div>
                  <div class="col-6">
                    <span class="text-muted d-block" style="font-size:0.7rem;">KM do Serviço</span>
                    <span class="fw-medium text-white">${v.km_servico || "-"} km</span>
                  </div>
                  <div class="col-6">
                    <span class="text-muted d-block" style="font-size:0.7rem;">Oficina / Mecânico</span>
                    <span class="fw-medium text-white">${v.oficina || "-"} / ${v.mecanico || "-"}</span>
                  </div>
                  <div class="col-6">
                    <span class="text-muted d-block" style="font-size:0.7rem;">Valor</span>
                    <span class="fw-bold text-success">${fmtMoeda(v.valor)}</span>
                  </div>
                </div>
                <div class="p-2 bg-custom-darker rounded border-custom mb-3">
                  <span class="text-muted d-block mb-1" style="font-size:0.7rem;">Serviço Realizado</span>
                  <span class="text-white">${(v.servico || "-").replace(/\n/g, "<br>")}</span>
                </div>
                <div class="d-flex justify-content-between align-items-center">
                  <div>
                    <span class="text-muted d-block" style="font-size:0.7rem;">Atualizado por</span>
                    <span class="fw-medium text-white" style="font-size:0.75rem;">${v.atualizado_por || "-"}</span>
                  </div>
                  <div>
                  ${v.documento
                      ? `<a href="/uploads/${v.documento}" target="_blank" class="btn btn-sm btn-outline-success">
                          <i class="ph ph-paperclip me-1"></i>Ver Documento
                         </a>`
                      : `<span class="text-muted" style="font-size:0.75rem;"><i class="ph ph-file-x me-1"></i>Sem anexo</span>`
                  }
                  </div>
                </div>
              </div>
              <div class="modal-footer bg-custom-darker">
                <button type="button" class="btn btn-sm btn-outline-secondary text-white" data-bs-dismiss="modal">Fechar</button>
              </div>
            </div>
          </div>
        </div>
      `).join("") : "";

  const modaisChecklist = checklists.length
    ? checklists.slice(0, 3).map((c, i) => `
        <div class="modal fade" id="modalChecklist${i}" tabindex="-1">
          <div class="modal-dialog modal-dialog-centered modal-lg">
            <div class="modal-content erp-modal">
              <div class="modal-header">
                <h6 class="modal-title fw-bold text-white"><i class="ph-fill ph-clipboard-text me-2 text-accent"></i> Detalhes do Checklist</h6>
                <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
              </div>
              <div class="modal-body text-sm">
                <div class="row g-2 mb-3">
                  <div class="col-12 col-md-4">
                    <span class="text-muted d-block" style="font-size:0.7rem;">Motorista / Veículo</span>
                    <span class="fw-bold text-white">${c.motorista || "-"} / ${c.veiculo || "-"}</span>
                  </div>
                  <div class="col-6 col-md-4">
                    <span class="text-muted d-block" style="font-size:0.7rem;">Registrado em</span>
                    <span class="fw-medium text-white">${fmtDataHora(c.criado_em)}</span>
                  </div>
                  <div class="col-6 col-md-4">
                    <span class="text-muted d-block" style="font-size:0.7rem;">Responsável Lógistico</span>
                    <span class="fw-medium text-white">${c.responsavel || "-"}</span>
                  </div>
                </div>
                
                <h6 class="fw-bold mt-3 mb-2" style="font-size:0.8rem; color:#08c068;">Itens Inspecionados</h6>
                <div class="row g-2 bg-custom-darker p-2 rounded border-custom mb-3">
                  <div class="col-6 col-md-3"><span class="text-muted d-block" style="font-size:0.65rem;">Óleo</span><span class="fw-medium text-white" style="font-size:0.75rem;">${c.oleo || "-"}</span></div>
                  <div class="col-6 col-md-3"><span class="text-muted d-block" style="font-size:0.65rem;">Água Radiador</span><span class="fw-medium text-white" style="font-size:0.75rem;">${c.agua || "-"}</span></div>
                  <div class="col-6 col-md-3"><span class="text-muted d-block" style="font-size:0.65rem;">Fluído Freio</span><span class="fw-medium text-white" style="font-size:0.75rem;">${c.freio || "-"}</span></div>
                  <div class="col-6 col-md-3"><span class="text-muted d-block" style="font-size:0.65rem;">Direção Hidráulica</span><span class="fw-medium text-white" style="font-size:0.75rem;">${c.direcao || "-"}</span></div>
                  <div class="col-6 col-md-3"><span class="text-muted d-block" style="font-size:0.65rem;">Combustível</span><span class="fw-medium text-white" style="font-size:0.75rem;">${c.combustivel || "-"}</span></div>
                  <div class="col-6 col-md-3"><span class="text-muted d-block" style="font-size:0.65rem;">Pneu (Calibragem)</span><span class="fw-medium text-white" style="font-size:0.75rem;">${c.pneu_calibragem || "-"}</span></div>
                  <div class="col-6 col-md-3"><span class="text-muted d-block" style="font-size:0.65rem;">Pneu (Estado)</span><span class="fw-medium text-white" style="font-size:0.75rem;">${c.pneu_estado || "-"}</span></div>
                  <div class="col-6 col-md-3"><span class="text-muted d-block" style="font-size:0.65rem;">Luzes</span><span class="fw-medium text-white" style="font-size:0.75rem;">${c.luzes || "-"}</span></div>
                  <div class="col-6 col-md-3"><span class="text-muted d-block" style="font-size:0.65rem;">Ruídos</span><span class="fw-medium text-white" style="font-size:0.75rem;">${c.ruidos || "-"}</span></div>
                  <div class="col-6 col-md-3"><span class="text-muted d-block" style="font-size:0.65rem;">Lixo Interno</span><span class="fw-medium text-white" style="font-size:0.75rem;">${c.lixo || "-"}</span></div>
                </div>

                <div class="row g-2">
                  <div class="col-12 col-md-8">
                    <span class="text-muted d-block mb-1" style="font-size:0.7rem;">Observação</span>
                    <div class="p-2 bg-custom-darker rounded border-custom text-white" style="font-size:0.75rem; min-height:40px;">
                      ${c.observacao ? c.observacao.replace(/\n/g, "<br>") : "<em class='text-muted'>Sem observação</em>"}
                    </div>
                  </div>
                  <div class="col-12 col-md-4 d-flex align-items-end justify-content-md-end mt-2 mt-md-0">
                    ${c.foto
                        ? `<a href="/uploads/${c.foto}" target="_blank" class="btn btn-sm btn-outline-success w-100">
                            <i class="ph ph-image me-1"></i>Ver Foto
                           </a>`
                        : `<span class="text-muted w-100 text-center p-2 border-custom rounded" style="font-size:0.75rem;"><i class="ph ph-image-broken me-1"></i>Sem foto</span>`
                    }
                  </div>
                </div>
              </div>
              <div class="modal-footer bg-custom-darker">
                <button type="button" class="btn btn-sm btn-outline-secondary text-white" data-bs-dismiss="modal">Fechar</button>
              </div>
            </div>
          </div>
        </div>
      `).join("") : "";

  const modaisPrecos = precos.length
    ? precos.slice(0, 3).map((p, i) => `
        <div class="modal fade" id="modalPreco${i}" tabindex="-1">
          <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content erp-modal">
              <div class="modal-header">
                <h6 class="modal-title fw-bold text-white"><i class="ph-fill ph-tag me-2 text-success"></i> Detalhes do Preço</h6>
                <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
              </div>
              <div class="modal-body text-sm">
                <div class="row g-2">
                  <div class="col-6">
                    <span class="text-muted d-block" style="font-size:0.7rem;">Código</span>
                    <span class="fw-medium text-white">${p.codigo || "-"}</span>
                  </div>
                  <div class="col-6">
                    <span class="text-muted d-block" style="font-size:0.7rem;">Modelo</span>
                    <span class="fw-bold text-white">${p.modelo || "-"}</span>
                  </div>
                  <div class="col-6">
                    <span class="text-muted d-block" style="font-size:0.7rem;">Preço Parda</span>
                    <span class="fw-bold text-success">${fmtMoeda(p.preco_parda)}</span>
                  </div>
                  <div class="col-6">
                    <span class="text-muted d-block" style="font-size:0.7rem;">Preço Branca</span>
                    <span class="fw-bold text-success">${fmtMoeda(p.preco_branca)}</span>
                  </div>
                  <div class="col-6">
                    <span class="text-muted d-block" style="font-size:0.7rem;">Fornecedor</span>
                    <span class="fw-medium text-white">${p.fornecedor_nome || "-"}</span>
                  </div>
                  <div class="col-6">
                    <span class="text-muted d-block" style="font-size:0.7rem;">% Fornecedor</span>
                    <span class="fw-medium text-white">${p.fornecedor_pct != null ? `${p.fornecedor_pct}%` : "-"}</span>
                  </div>
                </div>
                <hr class="my-3 border-custom">
                <div class="d-flex justify-content-between text-muted" style="font-size:0.75rem;">
                  <span><i class="ph ph-user-circle-gear me-1"></i> Atualizado por: ${p.atualizado_por || "-"}</span>
                  <span><i class="ph ph-clock-counter-clockwise me-1"></i> ${fmtDataHora(p.atualizado_em)}</span>
                </div>
              </div>
              <div class="modal-footer bg-custom-darker">
                <button type="button" class="btn btn-sm btn-outline-secondary text-white" data-bs-dismiss="modal">Fechar</button>
              </div>
            </div>
          </div>
        </div>
      `).join("") : "";

  const modalRota = rota
    ? `
      <div class="modal fade" id="modalRota" tabindex="-1">
        <div class="modal-dialog modal-dialog-centered modal-lg">
          <div class="modal-content erp-modal">
            <div class="modal-header">
              <h6 class="modal-title fw-bold text-white"><i class="ph-fill ph-truck me-2 text-warning"></i> Detalhes da Rota</h6>
              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
            </div>
            <div class="modal-body text-sm">
              <div class="row g-2 mb-3 bg-custom-darker p-2 rounded border-custom">
                <div class="col-12 col-md-4">
                  <span class="text-muted d-block" style="font-size:0.7rem;">Título da Rota</span>
                  <span class="fw-bold text-white">${rota.titulo || "-"}</span>
                </div>
                <div class="col-6 col-md-4">
                  <span class="text-muted d-block" style="font-size:0.7rem;">Data do Pedido</span>
                  <span class="fw-medium text-white">${fmtData(rota.data_pedido)}</span>
                </div>
                <div class="col-6 col-md-4">
                  <span class="text-muted d-block" style="font-size:0.7rem;">Criado por</span>
                  <span class="fw-medium text-white">${rota.criado_por || "-"}</span>
                </div>
              </div>

              <h6 class="fw-bold mb-3" style="font-size:0.8rem; color:#08c068;">Clientes na Rota</h6>
              ${
                rotaClientes.length
                  ? `
                    <div class="row g-2">
                      ${rotaClientes.map(c => `
                        <div class="col-12 col-md-6">
                          <div class="border-custom rounded p-2 h-100 bg-custom-dark">
                            <div class="d-flex justify-content-between align-items-start gap-2 mb-1">
                              <strong class="text-truncate text-white" style="font-size:0.8rem;" title="${c.cliente_nome || "-"}">${c.cliente_nome || "-"}</strong>
                              ${badgeStatusEntrega(c.status)}
                            </div>
                            <div class="text-muted mb-2" style="font-size:0.65rem;">
                              Atualizado por ${c.atualizado_por || "-"} em ${fmtDataHora(c.atualizado_em)}
                            </div>
                            <div class="bg-custom-darker p-1 rounded text-white" style="font-size:0.7rem; min-height:30px;">
                              ${c.observacao && c.observacao.trim() ? c.observacao.replace(/\n/g, "<br>") : "<em class='text-muted'>Sem observação</em>"}
                            </div>
                          </div>
                        </div>
                      `).join("")}
                    </div>
                  `
                  : `<p class="text-muted mb-0" style="font-size:0.8rem;">Nenhum cliente associado a esta rota.</p>`
              }
            </div>
            <div class="modal-footer bg-custom-darker">
              <button type="button" class="btn btn-sm btn-outline-secondary text-white" data-bs-dismiss="modal">Fechar</button>
            </div>
          </div>
        </div>
      </div>
    `
    : "";

  // Modal para exibir o Ranking dos clientes ao clicar na barra do gráfico
  const modalRankingDia = `
    <div class="modal fade" id="modalRankingDia" tabindex="-1">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content erp-modal">
          <div class="modal-header">
            <h6 class="modal-title fw-bold text-white"><i class="ph-fill ph-trophy me-2 text-warning"></i> Ranking <span id="spanDiaModal"></span></h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-0 text-sm" id="corpoModalRanking">
            </div>
          <div class="modal-footer bg-custom-darker">
            <button type="button" class="btn btn-sm btn-outline-secondary text-white" data-bs-dismiss="modal">Fechar</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const menuHTML = menuLateral(usuario, "/home");

  return `
  <!DOCTYPE html>
  <html lang="pt-br">
  <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <meta http-equiv="Cache-Control" content="no-store, no-cache, must-revalidate, max-age=0">
      <meta http-equiv="Pragma" content="no-cache">
      <meta http-equiv="Expires" content="0">
      <link rel="icon" type="image/x-icon" href="/img/favicon.ico">

      <title>Início | Ecoflow</title>
      <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
      <!-- FONT AWESOME MANTIDO PARA GARANTIR COMPATIBILIDADE SE ALGUM MÓDULO NÃO TIVER SIDO ATUALIZADO -->
      <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
      <script src="https://unpkg.com/@phosphor-icons/web"></script>
      <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
      <script src="https://cdn.jsdelivr.net/npm/chartjs-plugin-datalabels@2.0.0"></script>
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>

      <style>
        /* Scrollbars (Dark & Green) */
        ::-webkit-scrollbar { width: 5px; height: 5px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(8, 192, 104, 0.3); border-radius: 10px; }
        ::-webkit-scrollbar-thumb:hover { background: rgba(8, 192, 104, 0.7); }
        html, body, .content { scrollbar-width: thin; scrollbar-color: rgba(8, 192, 104, 0.3) transparent; }

        body { 
          display: flex; 
          height: 100vh; 
          margin: 0; 
          background-color: #1f1f1f;
          color: #ffffff;
          font-family: 'Roboto', system-ui, -apple-system, sans-serif;
        }
        
        .sidebar { width: 240px; background-color: #1f1f1f !important; border-right: 1px solid rgba(255,255,255,0.05); color: white; padding: 20px; display: flex; flex-direction: column;}
        
        .content { flex: 1; padding: 24px; overflow-y: auto; background-color: #1f1f1f; }
        
        .bg-custom-dark { background-color: #2a2a2a !important; }
        .bg-custom-darker { background-color: #222222 !important; }
        .border-custom { border-color: rgba(255,255,255,0.08) !important; border-width: 1px; }
        .text-accent { color: #08c068 !important; }

        .text-dark { color: #ffffff !important; }
        .text-muted { color: rgba(255,255,255,0.5) !important; }

        .btn-primary { background-color: #08c068; border-color: #08c068; color: #1f1f1f; }
        .btn-primary:hover, .btn-primary:focus, .btn-primary:active { background-color: #06a055 !important; border-color: #06a055 !important; color: #ffffff !important; }
        .btn-outline-secondary { color: rgba(255,255,255,0.6); border-color: rgba(255,255,255,0.2); }
        .btn-outline-secondary:hover { background-color: rgba(255,255,255,0.1); color: #fff; border-color: rgba(255,255,255,0.3); }

        .usuario-badge {
            background-color: #2a2a2a;
            color: #08c068;
            padding: 4px 12px;
            border-radius: 20px;
            border: 1px solid rgba(8,192,104,0.3);
            font-size: 0.8rem;
            font-weight: 500;
        }

        .form-select, .form-control { background-color: #222; border: 1px solid rgba(255,255,255,0.1); color: #fff; font-size: 0.8rem; }
        .form-select:focus, .form-control:focus { background-color: #2a2a2a; border-color: #08c068; color: #fff; box-shadow: 0 0 0 0.2rem rgba(8, 192, 104, 0.25); }
        
        .dashboard-section-card {
            border-radius: 12px;
            border: 1px solid rgba(255,255,255,0.05);
            background-color: #2a2a2a;
            box-shadow: 0 4px 10px rgba(0,0,0,0.2);
        }
        .dashboard-title {
            font-size: 0.85rem;
            font-weight: 700;
            color: #08c068;
            margin-bottom: 1rem;
            display: flex;
            align-items: center;
            gap: 8px;
        }
        
        .chk-item { background-color: #2a2a2a; border-left: 2px solid #08c068 !important; border: 1px solid rgba(255,255,255,0.05); transition: background 0.2s; }
        .chk-item:hover { background-color: #333333; }
        
        .carousel-indicators [data-bs-target] { background-color: #08c068; }
        .carousel-item { transition: transform 0.6s ease-in-out, opacity 0.6s ease-out; }

        .erp-modal { border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); background-color: #2a2a2a; color: #fff; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }
        .erp-modal .modal-header { border-bottom: 1px solid rgba(255,255,255,0.08); background-color: #222 !important; }
        .erp-modal .modal-footer { border-top: 1px solid rgba(255,255,255,0.08); background-color: #222 !important; }
        .list-group-item { background-color: transparent !important; border-color: rgba(255,255,255,0.05); color: #fff;}

        /* APPLE STYLE SPINNER LOADER (DARK THEME) */
        .apple-spinner {
            display: inline-block;
            width: 24px;
            height: 24px;
            position: relative;
        }
        .apple-spinner div {
            transform-origin: 12px 12px;
            animation: apple-spinner 1.2s linear infinite;
        }
        .apple-spinner div:after {
            content: " ";
            display: block;
            position: absolute;
            top: 0;
            left: 11px;
            width: 2.5px;
            height: 6px;
            border-radius: 20%;
            background: #08c068;
        }
        .apple-spinner div:nth-child(1) { transform: rotate(0deg); animation-delay: -1.1s; }
        .apple-spinner div:nth-child(2) { transform: rotate(30deg); animation-delay: -1s; }
        .apple-spinner div:nth-child(3) { transform: rotate(60deg); animation-delay: -0.9s; }
        .apple-spinner div:nth-child(4) { transform: rotate(90deg); animation-delay: -0.8s; }
        .apple-spinner div:nth-child(5) { transform: rotate(120deg); animation-delay: -0.7s; }
        .apple-spinner div:nth-child(6) { transform: rotate(150deg); animation-delay: -0.6s; }
        .apple-spinner div:nth-child(7) { transform: rotate(180deg); animation-delay: -0.5s; }
        .apple-spinner div:nth-child(8) { transform: rotate(210deg); animation-delay: -0.4s; }
        .apple-spinner div:nth-child(9) { transform: rotate(240deg); animation-delay: -0.3s; }
        .apple-spinner div:nth-child(10) { transform: rotate(270deg); animation-delay: -0.2s; }
        .apple-spinner div:nth-child(11) { transform: rotate(300deg); animation-delay: -0.1s; }
        .apple-spinner div:nth-child(12) { transform: rotate(330deg); animation-delay: 0s; }
        
        @keyframes apple-spinner {
            0% { opacity: 1; }
            100% { opacity: 0.15; }
        }

        .local-spinner-overlay {
            position: absolute;
            top: 0; left: 0; right: 0; bottom: 0;
            background-color: #222222;
            z-index: 50;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            border-radius: inherit;
            opacity: 0;
            animation: fadeInOverlay 0.2s forwards;
        }
        @keyframes fadeInOverlay { to { opacity: 1; } }

        @media (max-width: 767.98px) {
          body { flex-direction: column; }
          .sidebar { display: none; }
          .content { width: 100%; padding: 16px; }
        }
        .offcanvas { background-color: #1f1f1f !important; }
        .offcanvas-body a { display: block; text-align: left; padding: 12px 15px; color: white; text-decoration: none; margin: 4px 0; border-radius: 6px;}
        .offcanvas-body a:hover, .offcanvas-body a.active { background-color: rgba(255,255,255,0.1); }
        
        /* -------------------------------------------------------------
           ESTILOS DO PAPEL DE PAREDE DINÂMICO
        ------------------------------------------------------------- */
        body.home-has-wallpaper .content {
            background-size: cover;
            background-position: center;
            background-repeat: no-repeat;
            background-attachment: local;
            transition: background-image 0.5s ease-in-out;
        }
        body.home-has-wallpaper .dashboard-section-card,
        body.home-has-wallpaper .chk-item,
        body.home-has-wallpaper .bg-custom-darker,
        body.home-has-wallpaper .bg-custom-dark {
            background-color: rgba(34, 34, 34, 0.85) !important;
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
            border-color: rgba(255,255,255,0.1) !important;
        }

        /* MAPA DE CLIENTES (LEAFLET - TEMA CLARO) */
        #mapaClientesCanvas {
            width: 100%;
            height: 400px;
            border-radius: 8px;
            background-color: #e9ecef;
            border: 1px solid rgba(255,255,255,0.12);
            z-index: 1;
        }
        #mapaClientesCanvas .leaflet-bar a {
            background-color: #ffffff;
            color: #222222;
            border-color: rgba(0,0,0,0.15);
        }
        #mapaClientesCanvas .leaflet-bar a:hover {
            background-color: #f1f3f5;
            color: #08c068;
        }
        .ecoflow-client-marker {
            background: transparent;
            border: none;
        }
        .ecoflow-marker-wrapper {
            position: relative;
            width: 0;
            height: 0;
        }
        .ecoflow-marker-dot {
            position: absolute;
            left: 0;
            top: 0;
            transform: translate(-50%, -50%);
            width: 13px;
            height: 13px;
            border-radius: 50%;
            border: 2px solid #ffffff;
            box-shadow: 0 2px 6px rgba(0,0,0,0.38);
            cursor: pointer;
            transition: transform 0.15s ease;
        }
        .ecoflow-marker-wrapper.ativo .ecoflow-marker-dot {
            background-color: #08c068;
        }
        .ecoflow-marker-wrapper.inativo .ecoflow-marker-dot {
            background-color: #dc3545;
            width: 14px;
            height: 14px;
        }
        .ecoflow-marker-badge {
            position: absolute;
            left: 0;
            bottom: 10px;
            transform: translateX(-50%) scale(0.92);
            display: inline-block;
            max-width: 135px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            padding: 2px 7px;
            border-radius: 999px;
            font-size: 10px;
            font-weight: 700;
            line-height: 1.25;
            box-shadow: 0 2px 6px rgba(0,0,0,0.22);
            cursor: pointer;
            opacity: 0;
            visibility: hidden;
            pointer-events: none;
            transition: opacity 0.18s ease, transform 0.18s ease, visibility 0.18s ease;
        }
        #mapaClientesCanvas.mapa-mostrar-badges .ecoflow-marker-badge,
        .ecoflow-marker-wrapper.destaque .ecoflow-marker-badge {
            opacity: 1;
            visibility: visible;
            pointer-events: auto;
            transform: translateX(-50%) scale(1);
        }
        #mapaClientesCanvas:not(.mapa-mostrar-badges) .ecoflow-marker-dot {
            width: 10px;
            height: 10px;
            border-width: 1.5px;
        }
        #mapaClientesCanvas:not(.mapa-mostrar-badges) .ecoflow-marker-wrapper.inativo .ecoflow-marker-dot {
            width: 11px;
            height: 11px;
        }
        #mapaClientesCanvas:not(.mapa-mostrar-badges) .leaflet-tooltip-top.ecoflow-map-tooltip {
            margin-top: 16px;
        }
        .ecoflow-marker-wrapper.ativo .ecoflow-marker-badge {
            background-color: rgba(255, 255, 255, 0.96);
            color: #1a1a1a;
            border: 1.5px solid #08c068;
        }
        .ecoflow-marker-wrapper.inativo .ecoflow-marker-badge {
            background-color: #dc3545;
            color: #ffffff;
            border: 1.5px solid #ffffff;
        }
        .ecoflow-marker-wrapper:hover .ecoflow-marker-dot {
            transform: translate(-50%, -50%) scale(1.25);
        }
        .ecoflow-marker-wrapper:hover .ecoflow-marker-badge {
            transform: translateX(-50%) translateY(-2px);
        }
        .leaflet-tooltip.ecoflow-map-tooltip {
            background-color: #1c1c1c;
            color: #ffffff;
            border: 1px solid rgba(255,255,255,0.15);
            border-radius: 8px;
            padding: 8px 10px;
            box-shadow: 0 6px 18px rgba(0,0,0,0.35);
            font-size: 0.75rem;
            line-height: 1.35;
        }
        .leaflet-tooltip-top.ecoflow-map-tooltip::before {
            border-top-color: #1c1c1c;
        }
        .map-dot-legend {
            display: inline-block;
            width: 9px;
            height: 9px;
            border-radius: 50%;
        }
        .leaflet-control-attribution {
            background: rgba(255, 255, 255, 0.8) !important;
            color: #555555 !important;
            font-size: 10px !important;
        }
        .leaflet-control-attribution a {
            color: #068f4d !important;
        }
        .mapa-busca-wrapper {
            position: relative;
            width: 230px;
        }
        .mapa-busca-resultados {
            position: absolute;
            top: calc(100% + 4px);
            left: 0;
            right: 0;
            max-height: 240px;
            overflow-y: auto;
            background-color: #222222;
            border: 1px solid rgba(255,255,255,0.12);
            border-radius: 8px;
            box-shadow: 0 10px 25px rgba(0,0,0,0.55);
            z-index: 1050;
            display: none;
        }
        .mapa-busca-item {
            padding: 7px 10px;
            cursor: pointer;
            border-bottom: 1px solid rgba(255,255,255,0.06);
            transition: background-color 0.15s ease;
        }
        .mapa-busca-item:last-child {
            border-bottom: none;
        }
        .mapa-busca-item:hover {
            background-color: rgba(8, 192, 104, 0.14);
        }
        @keyframes pulseTargetMarker {
            0% { box-shadow: 0 0 0 0 rgba(8, 192, 104, 0.85); }
            70% { box-shadow: 0 0 0 14px rgba(8, 192, 104, 0); }
            100% { box-shadow: 0 0 0 0 rgba(8, 192, 104, 0); }
        }
        @keyframes pulseTargetMarkerInativo {
            0% { box-shadow: 0 0 0 0 rgba(220, 53, 69, 0.9); }
            70% { box-shadow: 0 0 0 14px rgba(220, 53, 69, 0); }
            100% { box-shadow: 0 0 0 0 rgba(220, 53, 69, 0); }
        }
        .ecoflow-marker-wrapper.destaque .ecoflow-marker-dot {
            transform: translate(-50%, -50%) scale(1.4);
            animation: pulseTargetMarker 1s ease-out 3;
        }
        .ecoflow-marker-wrapper.inativo.destaque .ecoflow-marker-dot {
            animation: pulseTargetMarkerInativo 1s ease-out 3;
        }
        .ecoflow-marker-wrapper.destaque .ecoflow-marker-badge {
            transform: translateX(-50%) translateY(-3px) scale(1.06);
            box-shadow: 0 4px 12px rgba(0,0,0,0.35);
        }
        @media (max-width: 575.98px) {
            .mapa-busca-wrapper {
                width: 100%;
            }
        }
      </style>
  </head>

  <body>

    <div class="sidebar d-none d-md-flex">
      <div class="text-center mb-4 mt-2">
        <img src="/img/logo-branca.png" alt="Logo da Empresa" class="img-fluid" style="max-width:130px;">
      </div>
      <div class="flex-grow-1">
        ${menuHTML}
      </div>
    </div>

    <div class="offcanvas offcanvas-start bg-dark text-white" tabindex="-1" id="sidebarMenu">
      <div class="offcanvas-header border-bottom border-custom">
        <h5 class="offcanvas-title ms-2"><i class="ph ph-list text-muted me-2"></i> Menu</h5>
        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="offcanvas"></button>
      </div>
      <div class="offcanvas-body">
        <div class="text-center mb-4 mt-2">
            <img src="/img/logo.png" alt="Logo da Empresa" class="img-fluid" style="max-width:140px;">
        </div>
        ${menuHTML}
        <hr class="border-custom mt-4">
        <a href="/logout" class="text-danger mt-2" style="font-size: 0.85rem;"><i class="ph ph-sign-out me-2"></i>Sair</a>
      </div>
    </div>

    <div class="content">
      
      <div class="d-flex align-items-center justify-content-between mb-4 flex-wrap gap-3">
        <div class="d-flex align-items-center gap-3">
            <button class="btn btn-sm btn-outline-secondary border d-md-none shadow-sm" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebarMenu">
                <i class="ph ph-list text-white"></i>
            </button>
            <div>
              <h4 class="mb-0 fw-bold text-white fs-5" style="text-shadow: 0 2px 4px rgba(0,0,0,0.5);">Painel de Controle</h4>
              <span class="text-white-50 d-none d-sm-block" style="font-size:0.75rem; text-shadow: 0 1px 2px rgba(0,0,0,0.8);">Sistema de gestão Ecocaixas</span>
            </div>
        </div>

        <div class="position-relative ms-auto">
            <div class="form-check form-switch mb-0 d-flex align-items-center gap-1">
                <input class="form-check-input cursor-pointer m-0 border-custom shadow-sm" type="checkbox" id="homeWallpaperSwitch" onchange="toggleHomeWallpaper(this.checked)" style="width: 26px; height: 13px;">
                <label class="form-check-label text-white-50 cursor-pointer fw-medium m-0 ms-1" for="homeWallpaperSwitch" style="font-size: 0.75rem; text-shadow: 0 1px 2px rgba(0,0,0,0.8);">
                    <i class="ph ph-image text-accent"></i> Fundo dinâmico
                </label>
            </div>
            
            <div id="wallpaperTooltip" class="position-absolute bg-custom-darker border rounded shadow-lg p-2" style="top: 100%; right: 0; margin-top: 10px; width: 230px; z-index: 1050; border-color: rgba(8,192,104,0.5) !important; opacity: 0; visibility: hidden; transform: translateY(-10px); transition: all 0.3s ease;">
                <div class="position-absolute" style="top: -6px; right: 30px; width: 10px; height: 10px; background-color: #222; border-top: 1px solid rgba(8,192,104,0.5); border-left: 1px solid rgba(8,192,104,0.5); transform: rotate(45deg);"></div>
                <div class="d-flex justify-content-between align-items-start mb-1">
                    <strong class="text-white" style="font-size: 0.75rem;"><i class="ph-fill ph-lightbulb text-warning me-1"></i> Fundo dinâmico</strong>
                    <i class="ph ph-x text-white-50 cursor-pointer hover-text-white" style="font-size: 0.8rem;" onclick="dismissWallpaperTooltip()"></i>
                </div>
                <p class="text-white-50 mb-0" style="font-size: 0.7rem; line-height: 1.3;">Ative para ver uma paisagem diferente a cada dia</p>
            </div>
        </div>
      </div>

      <!-- MÓDULOS RECENTES -->
      <div class="mb-4" id="recentModulesSection" style="display: none;">
        <h6 class="fw-bold text-white mb-3" style="font-size: 0.85rem; text-shadow: 0 1px 2px rgba(0,0,0,0.8);"><i class="ph ph-clock-counter-clockwise text-accent me-2"></i>Acessos recentes</h6>
        <div class="row g-3" id="recentModulesContainer">
            <!-- Renderizado via JS -->
        </div>
      </div>

      <div class="row g-3" id="mainDashboardContainer">
        <div class="${isMotorista ? 'col-12' : 'col-12 col-lg-5'}">
          <div class="card dashboard-section-card h-100 bg-custom-dark border-0">
            <div class="card-body p-3 d-flex flex-column pb-4 position-relative" id="carouselCardBody">
              <div id="dashboardCarousel" class="carousel slide carousel-fade flex-grow-1" data-bs-ride="carousel" data-bs-interval="6000">
                <div class="carousel-indicators mb-0" style="bottom: -20px;">
                  ${carouselIndicators}
                </div>
                <div class="carousel-inner h-100">
                  ${carouselItemsHTML.join("")}
                </div>
              </div>
            </div>
          </div>
        </div>

        ${!isMotorista ? `
        <div class="col-12 col-lg-7">
          <div class="card dashboard-section-card h-100 bg-custom-dark border-0">
            <div class="card-body p-3 d-flex flex-column position-relative" id="chartCardBody">
              
              <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                <h6 class="dashboard-title mb-0"><i class="ph-fill ph-chart-bar text-accent me-2"></i> Volume de Pedidos</h6>
                
                <div class="d-flex align-items-center gap-2">
                    <div class="btn-group shadow-sm" role="group">
                        <button id="btn-diario" type="button" class="btn btn-sm ${modoVisao === 'diario' ? 'btn-primary fw-bold' : 'btn-outline-secondary'}" onclick="mudarFiltroDashboard('diario', null)">Diário</button>
                        <button id="btn-mensal" type="button" class="btn btn-sm ${modoVisao === 'mensal' ? 'btn-primary fw-bold' : 'btn-outline-secondary'}" onclick="mudarFiltroDashboard('mensal', null)">Mensal</button>
                    </div>
                    ${selectMesesHTML}
                </div>
              </div>

              <!-- MINI CONTAINER DE TOTAL COM DOIS BADGES EMPILHADOS -->
              <div class="d-flex align-items-center justify-content-between bg-custom-darker p-2 px-3 rounded border border-custom mb-3 flex-wrap gap-2 shadow-sm">
                  <div class="d-flex align-items-center gap-2">
                      <div class="rounded-circle d-flex align-items-center justify-content-center bg-success bg-opacity-10 text-accent flex-shrink-0" style="width: 34px; height: 34px;">
                          <i class="ph ph-package"></i>
                      </div>
                      <div>
                          <span class="text-muted d-block" style="font-size: 0.65rem; text-transform: uppercase; letter-spacing: 0.5px;">Total do Período</span>
                          <strong class="text-white fs-6" id="totalVolumePeriodo">0 caixas</strong>
                      </div>
                  </div>
                  
                  <!-- BADGES COM LARGURA FIXA E ALINHAMENTO PADRONIZADO -->
                  <div class="d-flex flex-column align-items-end gap-1" style="font-size: 0.75rem; min-width: 165px;">
                      <div id="badgeVariacaoVolume" class="w-100">
                          <span class="badge bg-secondary bg-opacity-10 text-muted border border-secondary w-100 text-center py-1">Calculando...</span>
                      </div>
                      <div id="badgeVariacaoPeriodo" class="w-100">
                          <span class="badge bg-secondary bg-opacity-10 text-muted border border-secondary w-100 text-center py-1">Calculando...</span>
                      </div>
                  </div>
              </div>

              <div class="flex-grow-1 position-relative w-100" style="min-height: 250px;">
                <canvas id="graficoMensalCanvas"></canvas>
              </div>
              <small id="dica-grafico" class="text-muted text-center mt-2" style="font-size: 0.7rem;">
                <i class="ph ph-hand-pointing me-1"></i> Clique em uma barra para ver o ranking de clientes do ${modoVisao === 'diario' ? 'dia' : 'mês'}.
              </small>
            </div>
          </div>
        </div>
        ` : ''}
      </div>

      ${!isMotorista ? `
      <div class="row g-3 mt-1">
        <div class="col-12">
          <div class="card dashboard-section-card bg-custom-dark border-0">
            <div class="card-body p-3 position-relative" id="mapaClientesBody">
              <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                <div class="d-flex align-items-center gap-2 flex-wrap">
                  <h6 class="dashboard-title mb-0"><i class="ph-fill ph-map-pin-line text-accent"></i> Mapa de Clientes</h6>
                  <span id="mapaResumoBadge" class="badge bg-custom-darker border border-custom text-white-50" style="font-size: 0.68rem;">Carregando...</span>
                </div>

                <div class="d-flex align-items-center gap-2 flex-wrap">
                  <div class="mapa-busca-wrapper">
                    <div class="input-group input-group-sm shadow-sm">
                      <span class="input-group-text bg-custom-darker border-custom text-muted px-2">
                        <i class="ph ph-magnifying-glass"></i>
                      </span>
                      <input type="text" id="inputBuscaMapa" class="form-control bg-custom-darker border-custom text-white" placeholder="Buscar pizzaria ou cidade..." autocomplete="off" oninput="buscarClienteNoMapa(this.value)" onfocus="buscarClienteNoMapa(this.value)" onkeydown="handleEnterBuscaMapa(event)" style="font-size: 0.72rem;">
                      <button type="button" id="btnLimparBuscaMapa" class="btn btn-outline-secondary bg-custom-darker border-custom px-2 text-danger" style="display: none; font-size: 0.7rem;" onclick="limparBuscaMapa()" title="Limpar busca">
                        <i class="ph ph-x"></i>
                      </button>
                    </div>
                    <div id="resultadosBuscaMapa" class="mapa-busca-resultados"></div>
                  </div>

                  <div class="btn-group btn-group-sm shadow-sm" role="group" aria-label="Filtrar marcadores do mapa">
                    <button type="button" id="btnMapaTodos" class="btn btn-sm btn-primary fw-bold" style="font-size: 0.72rem;" onclick="filtrarMapaClientes('todos')">
                      Todos (<span id="mapaQtdTodos">0</span>)
                    </button>
                    <button type="button" id="btnMapaAtivos" class="btn btn-sm btn-outline-secondary" style="font-size: 0.72rem;" onclick="filtrarMapaClientes('ativos')">
                      <span class="map-dot-legend me-1" style="background-color: #08c068;"></span> Ativos ≤ 60d (<span id="mapaQtdAtivos">0</span>)
                    </button>
                    <button type="button" id="btnMapaInativos" class="btn btn-sm btn-outline-secondary" style="font-size: 0.72rem;" onclick="filtrarMapaClientes('inativos')">
                      <span class="map-dot-legend me-1" style="background-color: #dc3545;"></span> +60 dias (<span id="mapaQtdInativos">0</span>)
                    </button>
                  </div>

                  <button type="button" class="btn btn-sm btn-outline-secondary" style="font-size: 0.72rem;" onclick="recentralizarMapaClientes()" title="Enquadrar todos os clientes">
                    <i class="ph ph-crosshair"></i>
                  </button>
                </div>
              </div>

              <div id="mapaClientesCanvas"></div>

              <small class="text-muted d-block text-center mt-2" style="font-size: 0.7rem;">
                <i class="ph ph-cursor me-1"></i> Passe o mouse sobre um marcador para ver o cliente e a data do último pedido. Clique para abrir a localização.
              </small>
            </div>
          </div>
        </div>
      </div>
      ` : ''}

    </div>

    <div class="modal fade" id="notificacoesModal" tabindex="-1">
      <div class="modal-dialog modal-lg modal-dialog-scrollable">
        <div class="modal-content erp-modal">
          <div class="modal-header">
            <h6 class="modal-title fw-bold text-white"><i class="ph-fill ph-bell me-2 text-warning"></i> Central de Notificações</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-0 bg-custom-darker">
            ${qtdNotificacoes > 0
              ? `
                <div class="list-group list-group-flush text-sm">
                  ${notificacoes.map(n => `
                    <div class="list-group-item d-flex justify-content-between align-items-start p-3 border-custom border-bottom">
                      <div>
                        <div class="fw-bold text-white mb-1" style="font-size:0.8rem;">
                           ${n.tipo === "checklist" ? '<i class="ph-fill ph-clipboard-text text-accent me-1"></i> Checklist' : 
                             n.tipo === "caixa" ? '<i class="ph-fill ph-package text-success me-1"></i> Cadastro/Tabela' : 
                             n.tipo === "veiculo" ? '<i class="ph-fill ph-car text-info me-1"></i> Veículo' :
                             n.tipo === "entrega" ? '<i class="ph-fill ph-map-pin-line text-warning me-1"></i> Entrega' :
                             '<i class="ph-fill ph-info text-secondary me-1"></i> Notificação'}
                        </div>
                        <div class="text-muted mb-1" style="font-size:0.75rem;">${n.mensagem}</div>
                        <small class="text-muted" style="font-size:0.7rem;">
                          <i class="ph ph-clock me-1"></i> ${new Date(n.criado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                        </small>
                      </div>
                      <form method="POST" action="/notificacoes/${n.id}/excluir" class="ms-3 mt-1">
                        <button type="submit" class="btn btn-sm btn-outline-danger rounded-circle d-flex align-items-center justify-content-center" title="Remover" style="width:26px; height:26px; padding:0;">
                          <i class="ph ph-x" style="font-size:0.75rem;"></i>
                        </button>
                      </form>
                    </div>
                  `).join("")}
                </div>
              `
              : `<div class="text-center text-muted p-5">
                   <i class="ph ph-bell-slash fs-2 mb-3 opacity-25"></i>
                   <p class="mb-0" style="font-size:0.8rem;">Nenhuma notificação no momento.</p>
                 </div>`
            }
          </div>
          <div class="modal-footer bg-custom-darker">
            ${qtdNotificacoes > 0
              ? `
                <form method="POST" action="/notificacoes/limpar" class="me-auto">
                  <button type="submit" class="btn btn-sm btn-outline-danger" style="font-size:0.75rem;">
                    <i class="ph ph-trash me-1"></i> Limpar todas
                  </button>
                </form>
              `
              : ""
            }
            <button type="button" class="btn btn-sm btn-outline-secondary text-white" data-bs-dismiss="modal">Fechar</button>
          </div>
        </div>
      </div>
    </div>

    ${modaisManutencao}
    ${modaisChecklist}
    ${modaisPrecos}
    ${modalRota}
    ${modalRankingDia}

    ${notificacaoAtiva ? `
    <div class="modal fade" id="modalAvisoGlobal" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered modal-lg">
        <div class="modal-content erp-modal shadow-lg border-0" style="border-radius: 12px; overflow: hidden;">
          <div class="modal-header text-white border-0 p-3" style="background-color: #0D5749;">
            <h6 class="modal-title fw-bold" style="font-size:0.95rem;"><i class="ph-fill ph-megaphone me-2"></i> Mensagem do sistema</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4 bg-custom-darker text-center">
            ${notificacaoAtiva.imagem ? `<img src="/uploads/mensagensSistema/${notificacaoAtiva.imagem}" class="img-fluid rounded border-custom mb-4 shadow-sm" style="max-height: 500px; width: 100%; object-fit: contain; background-color: rgba(0,0,0,0.15);">` : '<i class="ph-fill ph-warning-circle text-accent mb-4 opacity-50" style="font-size: 3rem;"></i>'}
            <h5 class="fw-bold text-white mb-3">${notificacaoAtiva.titulo}</h5>
            <p class="text-muted mb-0" style="font-size: 0.95rem; white-space: pre-wrap; text-align: left; line-height: 1.6;">${notificacaoAtiva.mensagem}</p>
          </div>
          <div class="modal-footer bg-custom-dark border-0 justify-content-center p-3">
            <button type="button" class="btn btn-primary px-5 py-2 fw-bold shadow-sm" data-bs-dismiss="modal">Entendido</button>
          </div>
        </div>
      </div>
    </div>
    ` : ''}

    ${termosHTML} <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
    
    <script>
      Chart.defaults.color = 'rgba(255,255,255,0.6)';
      Chart.defaults.borderColor = 'rgba(255,255,255,0.05)';

      let mesSelecionadoJS = ${JSON.stringify(mesSelecionado)};
      let chartData = ${JSON.stringify(graficoMensal)};
      let chartInstance = null;

      function getAppleSpinner(scale = 1) {
          return \`<div class="apple-spinner" style="transform: scale(\${scale});">
                    <div></div><div></div><div></div><div></div><div></div><div></div>
                    <div></div><div></div><div></div><div></div><div></div><div></div>
                  </div>\`;
      }

      function mostrarSpinnerLocal(elementId, texto = '') {
          const el = document.getElementById(elementId);
          if (!el) return;
          if (el.querySelector('.local-spinner-overlay')) return;
          
          const overlay = document.createElement('div');
          overlay.className = 'local-spinner-overlay text-white-50';
          overlay.innerHTML = getAppleSpinner(1.2) + (texto ? \`<span class="mt-3 fw-medium" style="font-size: 0.8rem;">\${texto}</span>\` : '');
          el.appendChild(overlay);
      }

      function ocultarSpinnerLocal(elementId) {
          const el = document.getElementById(elementId);
          if (!el) return;
          const overlay = el.querySelector('.local-spinner-overlay');
          if (overlay) overlay.remove();
      }

      function atualizarMiniContainerVolume() {
          const totalEl = document.getElementById('totalVolumePeriodo');
          const badgeEl = document.getElementById('badgeVariacaoVolume');
          const badgePeriodoEl = document.getElementById('badgeVariacaoPeriodo');
          if (!totalEl || !badgeEl || !chartData || !Array.isArray(chartData.data)) return;

          const totalAtual = chartData.data.reduce((acc, val) => acc + Number(val || 0), 0);
          totalEl.textContent = totalAtual.toLocaleString('pt-BR') + ' caixas';

          const pct = Number(chartData.variacaoPct || 0);
          const periodoLabel = mesSelecionadoJS.modo === 'mensal' ? 'ano passado' : 'mês passado';

          if (pct > 0) {
              badgeEl.innerHTML = \`<span class="badge bg-success bg-opacity-10 text-success border border-success w-100 text-start px-3 py-1"><i class="ph ph-trend-up me-2"></i> +\${pct}% vs \${periodoLabel}</span>\`;
          } else if (pct < 0) {
              badgeEl.innerHTML = \`<span class="badge bg-danger bg-opacity-10 text-danger border border-danger w-100 text-start px-3 py-1"><i class="ph ph-trend-down me-2"></i> \${pct}% vs \${periodoLabel}</span>\`;
          } else {
              badgeEl.innerHTML = \`<span class="badge bg-secondary bg-opacity-10 text-muted border border-secondary w-100 text-start px-3 py-1"><i class="ph ph-minus me-2"></i> 0% vs \${periodoLabel}</span>\`;
          }

          if (badgePeriodoEl) {
              const pctPeriodo = Number(chartData.variacaoPeriodoPct || 0);
              const subLabel = mesSelecionadoJS.modo === 'mensal' ? 'meses anteriores' : 'período passado';
              
              if (pctPeriodo > 0) {
                  badgePeriodoEl.innerHTML = \`<span class="badge bg-success bg-opacity-10 text-success border border-success w-100 text-start px-3 py-1" title="Comparação exata da mesma quantidade decorrida"><i class="ph ph-trend-up me-2"></i> +\${pctPeriodo}% vs \${subLabel}</span>\`;
              } else if (pctPeriodo < 0) {
                  badgePeriodoEl.innerHTML = \`<span class="badge bg-danger bg-opacity-10 text-danger border border-danger w-100 text-center text-start px-3 py-1" title="Comparação exata da mesma quantidade decorrida"><i class="ph ph-trend-down me-2"></i> \${pctPeriodo}% vs \${subLabel}</span>\`;
              } else {
                  badgePeriodoEl.innerHTML = \`<span class="badge bg-secondary bg-opacity-10 text-muted border border-secondary w-100 text-start px-3 py-1" title="Comparação exata da mesma quantidade decorrida"><i class="ph ph-minus me-2"></i> 0% vs \${subLabel}</span>\`;
              }
          }
      }

      async function mudarFiltroDashboard(novoModo, novoValorSelect) {
          let mes = mesSelecionadoJS.mes;
          let ano = mesSelecionadoJS.ano;
          let modo = novoModo || mesSelecionadoJS.modo || 'diario';

          if (novoValorSelect) {
              const parts = novoValorSelect.split('-');
              mes = parts[0];
              ano = parts[1];
          }

          const btnDiario = document.getElementById('btn-diario');
          const btnMensal = document.getElementById('btn-mensal');
          
          if (btnDiario && btnMensal) {
              if (modo === 'diario') {
                  btnDiario.className = 'btn btn-sm btn-primary fw-bold';
                  btnMensal.className = 'btn btn-sm btn-outline-secondary';
              } else {
                  btnMensal.className = 'btn btn-sm btn-primary fw-bold';
                  btnDiario.className = 'btn btn-sm btn-outline-secondary';
              }
          }
          
          const dicaObj = document.getElementById('dica-grafico');
          if (dicaObj) {
              dicaObj.innerHTML = \`<i class="ph ph-hand-pointing me-1"></i> Clique em uma barra para ver o ranking de clientes do \${modo === 'diario' ? 'dia' : 'mês'}.\`;
          }

          try {
              mostrarSpinnerLocal('chartCardBody');

              const response = await fetch(\`/api/dashboard-chart?mes=\${mes}&ano=\${ano}&modo=\${modo}\`);
              if (!response.ok) throw new Error('Falha ao buscar dados do gráfico');
              
              const dadosResposta = await response.json();
              
              chartData = dadosResposta.graficoMensal;
              mesSelecionadoJS = dadosResposta.mesSelecionado;

              if (chartInstance) {
                  chartInstance.data.labels = chartData.labels;
                  chartInstance.data.datasets[0].data = chartData.data;
                  chartInstance.update();
              }

              atualizarMiniContainerVolume();
          } catch (error) {
              console.error("Erro na requisição AJAX:", error);
              alert("Não foi possível atualizar o gráfico. Tente novamente.");
          } finally {
              ocultarSpinnerLocal('chartCardBody');
          }
      }

      document.addEventListener('DOMContentLoaded', function() {
        const canvasObj = document.getElementById('graficoMensalCanvas');
        if (!canvasObj) return;

        Chart.register(ChartDataLabels);

        const ctx = canvasObj.getContext('2d');
        
        chartInstance = new Chart(ctx, {
          type: 'bar',
          data: {
            labels: chartData.labels,
            datasets: [{
              label: 'Quantidade Total de Pedidos',
              data: chartData.data,
              backgroundColor: '#08c068',
              borderRadius: 4,
              barPercentage: 0.6,
              hoverBackgroundColor: '#06a055'
            }]
          },
          plugins: [ChartDataLabels],
          options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: {
              padding: { top: 25 }
            },
            onHover: (event, chartElement) => {
                event.native.target.style.cursor = chartElement[0] ? 'pointer' : 'default';
            },
            onClick: (event, elements, chart) => {
              if (elements.length > 0) {
                const index = elements[0].index;
                const chaveClicada = chart.data.labels[index]; 
                
                const rankingData = chartData.ranking ? chartData.ranking[chaveClicada] : [];
                
                if (mesSelecionadoJS.modo === 'mensal') {
                    document.getElementById('spanDiaModal').textContent = \`do Mês \${chaveClicada}/\${mesSelecionadoJS.ano}\`;
                } else {
                    const mesFormatadoModal = String(mesSelecionadoJS.mes).padStart(2, '0') + '/' + mesSelecionadoJS.ano;
                    document.getElementById('spanDiaModal').textContent = \`do Dia \${chaveClicada}/\${mesFormatadoModal}\`;
                }
                
                let htmlRanking = '';
                if (rankingData && rankingData.length > 0) {
                    htmlRanking = '<ul class="list-group list-group-flush bg-custom-darker">';
                    rankingData.forEach((item, i) => {
                        let medalha = '';
                        if(i === 0) medalha = '<i class="ph-fill ph-medal text-warning me-2 fs-5"></i>';
                        else if(i === 1) medalha = '<i class="ph-fill ph-medal text-secondary me-2 fs-5"></i>';
                        else if(i === 2) medalha = '<i class="ph-fill ph-medal me-2 fs-5" style="color: #cd7f32;"></i>';
                        else medalha = \`<span class="me-2 text-muted fw-bold ms-1" style="width:20px; display:inline-block; font-size:0.75rem;">\${i+1}º</span>\`;

                        htmlRanking += \`
                        <li class="list-group-item d-flex justify-content-between align-items-center px-3 py-2 border-custom border-bottom">
                            <div style="font-size:0.8rem;">\${medalha} <strong class="text-white">\${item.cliente_nome}</strong></div>
                            <span class="badge bg-success rounded-pill px-2 py-1" style="font-size:0.65rem;">\${item.quantidade} un.</span>
                        </li>\`;
                    });
                    htmlRanking += '</ul>';
                } else {
                    htmlRanking = '<div class="text-center text-muted p-4"><i class="ph ph-package mb-3 fs-2 opacity-25"></i><br><span style="font-size:0.8rem;">Nenhum pedido ou ranking encontrado.</span></div>';
                }
                
                document.getElementById('corpoModalRanking').innerHTML = htmlRanking;
                const modal = new bootstrap.Modal(document.getElementById('modalRankingDia'));
                modal.show();
              }
            },
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: function(context) {
                    return context.parsed.y + ' caixas solicitadas';
                  }
                }
              },
              datalabels: {
                anchor: 'end',
                align: 'top',
                color: '#ffffff',
                font: { weight: 'bold', size: 10 },
                formatter: function(value) { return value > 0 ? value : ''; }
              }
            },
            scales: {
              y: { beginAtZero: true, ticks: { precision: 0 } },
              x: {
                grid: { display: false },
                ticks: {
                  autoSkip: false,
                  maxRotation: window.innerWidth < 768 ? 90 : 0,
                  minRotation: 0,
                  font: { size: window.innerWidth < 768 ? 9 : 10 }
                }
              }
            }
          }
        });

        atualizarMiniContainerVolume();
      });
    </script>

    <script>
      // =========================================================================
      // RASTREAMENTO E RENDERIZAÇÃO DOS MÓDULOS RECENTES E PAPEL DE PAREDE
      // =========================================================================
      
      const STORAGE_KEY = 'ecoflow_recent_modules_${usuario.nome}';
      const WALLPAPER_KEY = 'ecoflow_home_wallpaper_global'; 
      const TOOLTIP_KEY = 'ecoflow_wallpaper_tooltip_seen_${usuario.nome}';

      const dailyWallpapers = [
          'https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=2672&auto=format&fit=crop', 
          'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=2670&auto=format&fit=crop', 
          'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?q=80&w=2613&auto=format&fit=crop', 
          'https://images.unsplash.com/photo-1546182990-dffeafbe841d?q=80&w=2659&auto=format&fit=crop', 
          'https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?q=80&w=2574&auto=format&fit=crop', 
          'https://images.unsplash.com/photo-1501854140801-50d01698950b?q=80&w=2775&auto=format&fit=crop', 
          'https://images.unsplash.com/photo-1514565131-fce0801e5785?q=80&w=2756&auto=format&fit=crop'  
      ];

      function showWallpaperTooltip() {
          if (!localStorage.getItem(TOOLTIP_KEY)) {
              setTimeout(() => {
                  const tooltip = document.getElementById('wallpaperTooltip');
                  if (tooltip) {
                      tooltip.style.opacity = '1';
                      tooltip.style.visibility = 'visible';
                      tooltip.style.transform = 'translateY(0)';
                      
                      setTimeout(dismissWallpaperTooltip, 12000);
                  }
              }, 1200); 
          }
      }

      function dismissWallpaperTooltip() {
          localStorage.setItem(TOOLTIP_KEY, '1');
          const tooltip = document.getElementById('wallpaperTooltip');
          if (tooltip) {
              tooltip.style.opacity = '0';
              tooltip.style.visibility = 'hidden';
              tooltip.style.transform = 'translateY(-10px)';
          }
      }

      function applyHomeWallpaper(enabled) {
          const contentDiv = document.querySelector('.content');
          if (!contentDiv) return;
          
          if (enabled) {
              const dayOfWeek = new Date().getDay();
              const bgUrl = dailyWallpapers[dayOfWeek];
              
              contentDiv.style.backgroundImage = 'linear-gradient(to bottom, rgba(31,31,31,0.9) 0%, rgba(31,31,31,0.4) 100%), url(' + bgUrl + ')';
              document.body.classList.add('home-has-wallpaper');
          } else {
              contentDiv.style.backgroundImage = '';
              document.body.classList.remove('home-has-wallpaper');
          }
      }

      function toggleHomeWallpaper(checked) {
          localStorage.setItem(WALLPAPER_KEY, checked ? '1' : '0');
          applyHomeWallpaper(checked);
          dismissWallpaperTooltip();
      }

      function renderRecentModules() {
          const container = document.getElementById('recentModulesContainer');
          const section = document.getElementById('recentModulesSection');
          if (!container || !section) return;

          let recents = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
          
          let cacheAlterado = false;
          recents = recents.map(m => {
              if (m.name && m.name.toLowerCase().includes('acessar')) {
                  m.name = m.name.split('\\n')[0].replace('Acessar módulo', '').trim();
                  cacheAlterado = true;
              }
              return m;
          });
          if (cacheAlterado) localStorage.setItem(STORAGE_KEY, JSON.stringify(recents));

          if (recents.length === 0) {
              const links = document.querySelectorAll('.sidebar a[href^="/"]');
              links.forEach(l => {
                  const h = l.getAttribute('href');
                  if (h !== '/home' && h !== '/logout' && h !== '#' && recents.length < 3) {
                      let textNode = Array.from(l.childNodes).find(n => n.nodeType === Node.TEXT_NODE && n.nodeValue.trim() !== '');
                      let n = textNode ? textNode.nodeValue.trim() : l.innerText.trim();
                      
                      let iconEl = l.querySelector('i');
                      let iHtml = '<i class="ph-fill ph-cube"></i>';
                      if (iconEl) {
                          const clone = iconEl.cloneNode(true);
                          clone.className = clone.className.replace(/me-\\d+/g, '').replace(/ms-\\d+/g, '').replace(/text-\\w+/g, '').trim();
                          iHtml = clone.outerHTML;
                      }
                      if (n && !recents.find(r => r.href === h)) {
                          recents.push({href: h, name: n, iconHTML: iHtml});
                      }
                  }
              });
          }

          if (recents.length > 0) {
              section.style.display = 'block';
              container.innerHTML = recents.map(m => \`
                  <div class="col-12 col-md-4">
                      <a href="\${m.href}" class="text-decoration-none" data-name="\${m.name}">
                          <div class="card bg-custom-dark border-custom shadow-sm h-100 chk-item" style="border-left: 3px solid #08c068 !important; border-radius: 8px; transition: all 0.2s;">
                              <div class="card-body p-2 px-3 d-flex align-items-center gap-3">
                                  <div class="rounded bg-custom-darker d-flex align-items-center justify-content-center border-custom shadow-sm flex-shrink-0" style="width: 38px; height: 38px; font-size: 1.1rem; color: #08c068;">
                                      \${m.iconHTML}
                                  </div>
                                  <div class="flex-grow-1 overflow-hidden d-flex flex-column justify-content-center">
                                      <strong class="mb-1 fw-bold text-white text-truncate" style="font-size: 0.85rem; line-height: 1; text-shadow: 0 1px 2px rgba(0,0,0,0.8);">\${m.name}</strong>
                                      <span class="text-white-50 text-truncate" style="font-size: 0.7rem; line-height: 1; text-shadow: 0 1px 2px rgba(0,0,0,0.8);">Acessar módulo</span>
                                  </div>
                                  <i class="ph ph-caret-right text-muted opacity-50" style="font-size: 0.8rem;"></i>
                              </div>
                          </div>
                      </a>
                  </div>
              \`).join('');
          }
      }

      document.addEventListener('click', function(e) {
          const link = e.target.closest('a');
          if (link && link.href) {
              const hrefAttr = link.getAttribute('href');
              if (hrefAttr && hrefAttr.startsWith('/') && hrefAttr !== '/home' && hrefAttr !== '/logout' && hrefAttr !== '#') {
                  
                  let name = link.getAttribute('data-name'); 
                  let iHtml = '<i class="ph-fill ph-cube"></i>';

                  if (!name) {
                      let textNode = Array.from(link.childNodes).find(n => n.nodeType === Node.TEXT_NODE && n.nodeValue.trim() !== '');
                      if (textNode) {
                          name = textNode.nodeValue.trim();
                      } else {
                          name = link.innerText.trim();
                      }

                      let iconEl = link.querySelector('i');
                      if (iconEl) {
                          const clone = iconEl.cloneNode(true);
                          clone.className = clone.className.replace(/me-\\d+/g, '').replace(/ms-\\d+/g, '').replace(/text-\\w+/g, '').trim();
                          iHtml = clone.outerHTML;
                      }
                  } else {
                      let iconEl = link.querySelector('.rounded i');
                      if (iconEl) iHtml = iconEl.outerHTML;
                  }

                  if (name) {
                      let recents = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
                      recents = recents.filter(m => m.href !== hrefAttr);
                      recents.unshift({ href: hrefAttr, name, iconHTML: iHtml });
                      if (recents.length > 3) recents = recents.slice(0, 3);
                      localStorage.setItem(STORAGE_KEY, JSON.stringify(recents));
                  }
              }
          }
      });
    </script>

    <script>
      function mostrarSkeletonGlobais() {
          mostrarSpinnerLocal('carouselCardBody');
          if (document.getElementById('chartCardBody')) {
              mostrarSpinnerLocal('chartCardBody');
          }
      }

      function ocultarSkeletonGlobais() {
          ocultarSpinnerLocal('carouselCardBody');
          if (document.getElementById('chartCardBody')) {
              ocultarSpinnerLocal('chartCardBody');
          }

          if(typeof renderRecentModules === 'function') renderRecentModules();

          const isWallpaperEnabled = localStorage.getItem(WALLPAPER_KEY) === '1';
          const sw = document.getElementById('homeWallpaperSwitch');
          if (sw) sw.checked = isWallpaperEnabled;
          applyHomeWallpaper(isWallpaperEnabled);
          
          showWallpaperTooltip();
      }

      mostrarSkeletonGlobais();

      if (document.readyState === 'complete') {
          setTimeout(ocultarSkeletonGlobais, 100);
      } else {
          window.addEventListener('load', ocultarSkeletonGlobais);
      }
    </script>

    ${notificacaoAtiva ? `
    <script>
      window.addEventListener('load', () => {
          const notifId = 'aviso_${notificacaoAtiva.id}';
          
          if (!sessionStorage.getItem(notifId)) {
              setTimeout(() => {
                  const modalEl = document.getElementById('modalAvisoGlobal');
                  if (modalEl) {
                      const modal = new bootstrap.Modal(modalEl);
                      modal.show();
                      sessionStorage.setItem(notifId, 'true');
                  }
              }, 600);
          }
      });
    </script>
    ` : ''}

    <script>
      window.addEventListener('load', () => {
          const urlParams = new URLSearchParams(window.location.search);
          if (urlParams.has('erro')) {
              const tipoErro = urlParams.get('erro');
              if (tipoErro === 'acesso_negado') {
                  alert('Acesso Restrito! O seu perfil não tem permissão para acessar esta funcionalidade.');
              }
              if (window.history.replaceState) {
                  const url = new URL(window.location.href);
                  url.searchParams.delete('erro');
                  window.history.replaceState({}, document.title, url.toString());
              }
          }
      });
    </script>
    <script>
      // =========================================================================
      // MAPA INTERATIVO DE CLIENTES (LEAFLET)
      // =========================================================================
      let mapaClientesInstance = null;
      let mapaClientesLayerGroup = null;
      let listaClientesMapa = [];
      let filtroMapaAtual = 'todos';
      let marcadoresPorIndice = new Map();
      let resultadosBuscaAtual = [];
      let timerDestaqueMapa = null;

      function escapeHtmlMapa(str) {
          return String(str || '')
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;')
              .replace(/"/g, '&quot;')
              .replace(/'/g, '&#39;');
      }

      function formatarDataMapa(isoStr) {
          if (!isoStr) return 'Sem registros no caderno';
          try {
              return new Date(isoStr).toLocaleDateString('pt-BR');
          } catch {
              return '-';
          }
      }

      function normalizarTextoMapa(str) {
          return String(str || '')
              .normalize('NFD')
              .replace(/[\\u0300-\\u036f]/g, '')
              .toLowerCase()
              .trim();
      }

      function renderizarMarcadoresMapa(filtro = 'todos', ajustarZoom = true) {
          if (!mapaClientesInstance || !mapaClientesLayerGroup) return;

          mapaClientesLayerGroup.clearLayers();
          marcadoresPorIndice.clear();
          const bounds = [];

          const filtrados = listaClientesMapa
              .map((cli, idx) => ({ cli, idx }))
              .filter(({ cli }) => {
                  if (filtro === 'ativos') return !cli.inativo;
                  if (filtro === 'inativos') return cli.inativo;
                  return true;
              });

          // Renderiza ativos primeiro e inativos por cima para os pontos vermelhos ficarem bem visíveis
          const ordenados = [...filtrados].sort((a, b) => Number(a.cli.inativo) - Number(b.cli.inativo));

          ordenados.forEach(({ cli, idx }) => {
              const classeStatus = cli.inativo ? 'inativo' : 'ativo';
              const zIndexBase = cli.inativo ? 200 : 100;

              const markerIcon = L.divIcon({
                  className: 'ecoflow-client-marker',
                  html: \`
                      <div class="ecoflow-marker-wrapper \${classeStatus}" data-cli-idx="\${idx}">
                          <span class="ecoflow-marker-badge">\${escapeHtmlMapa(cli.nome)}</span>
                          <span class="ecoflow-marker-dot"></span>
                      </div>
                  \`,
                  iconSize: [0, 0],
                  iconAnchor: [0, 0]
              });

              const marker = L.marker([cli.lat, cli.lng], {
                  icon: markerIcon,
                  zIndexOffset: zIndexBase
              });

              const dataUltimo = formatarDataMapa(cli.ultimo_pedido);
              const textoDias = cli.dias_sem_pedido === null
                  ? '<span style="color: #ff6b7a; font-weight: 600;">Nunca registrado no caderno</span>'
                  : (cli.inativo
                      ? \`<span style="color: #ff6b7a; font-weight: 600;">Há \${cli.dias_sem_pedido} dias sem pedido</span>\`
                      : \`<span style="color: #08c068; font-weight: 600;">Há \${cli.dias_sem_pedido} dia(s)</span>\`);

              const cidadeHtml = cli.cidade
                  ? \`<div style="color: rgba(255,255,255,0.55); font-size: 0.68rem;">\${escapeHtmlMapa(cli.cidade)}</div>\`
                  : '';

              const tooltipHtml = \`
                  <div style="min-width: 170px;">
                      <div style="font-weight: 700; color: #fff; font-size: 0.8rem;">\${escapeHtmlMapa(cli.nome)}</div>
                      \${cidadeHtml}
                      <div style="margin-top: 5px; padding-top: 5px; border-top: 1px solid rgba(255,255,255,0.1);">
                          <div style="color: rgba(255,255,255,0.8);">Último pedido: <strong>\${dataUltimo}</strong></div>
                          <div>\${textoDias}</div>
                      </div>
                  </div>
              \`;

              marker.bindTooltip(tooltipHtml, {
                  direction: 'top',
                  offset: [0, -32],
                  opacity: 0.98,
                  className: 'ecoflow-map-tooltip'
              });

              marker.on('mouseover', function() {
                  this.setZIndexOffset(1000);
              });
              marker.on('mouseout', function() {
                  this.setZIndexOffset(zIndexBase);
              });

              if (cli.link_endereco) {
                  marker.on('click', function() {
                      window.open(cli.link_endereco, '_blank', 'noopener,noreferrer');
                  });
              }

              marker.addTo(mapaClientesLayerGroup);
              marcadoresPorIndice.set(idx, marker);
              bounds.push([cli.lat, cli.lng]);
          });

          if (ajustarZoom && bounds.length > 0) {
              mapaClientesInstance.fitBounds(bounds, { padding: [30, 30], maxZoom: 13 });
          }
      }

      function filtrarMapaClientes(novoFiltro, ajustarZoom = true) {
          filtroMapaAtual = novoFiltro;
          const botoes = {
              todos: 'btnMapaTodos',
              ativos: 'btnMapaAtivos',
              inativos: 'btnMapaInativos'
          };
          Object.entries(botoes).forEach(([chave, id]) => {
              const btn = document.getElementById(id);
              if (!btn) return;
              btn.className = chave === novoFiltro
                  ? 'btn btn-sm btn-primary fw-bold'
                  : 'btn btn-sm btn-outline-secondary';
          });
          renderizarMarcadoresMapa(novoFiltro, ajustarZoom);
      }

      function recentralizarMapaClientes() {
          renderizarMarcadoresMapa(filtroMapaAtual, true);
      }

      function buscarClienteNoMapa(termoRaw) {
          const box = document.getElementById('resultadosBuscaMapa');
          const btnLimpar = document.getElementById('btnLimparBuscaMapa');
          if (!box) return;

          const termo = normalizarTextoMapa(termoRaw);
          if (btnLimpar) btnLimpar.style.display = termo ? 'inline-flex' : 'none';

          if (!termo) {
              resultadosBuscaAtual = [];
              box.style.display = 'none';
              box.innerHTML = '';
              return;
          }

          resultadosBuscaAtual = listaClientesMapa
              .map((cli, idx) => ({ cli, idx }))
              .filter(({ cli }) =>
                  normalizarTextoMapa(cli.nome).includes(termo) ||
                  normalizarTextoMapa(cli.cidade).includes(termo)
              )
              .slice(0, 12);

          if (resultadosBuscaAtual.length === 0) {
              box.innerHTML = '<div class="px-3 py-2 text-muted text-center" style="font-size: 0.72rem;">Nenhuma pizzaria encontrada</div>';
          } else {
              box.innerHTML = resultadosBuscaAtual.map(({ cli, idx }) => {
                  const corDot = cli.inativo ? '#dc3545' : '#08c068';
                  const cidadeTxt = cli.cidade ? \` • \${escapeHtmlMapa(cli.cidade)}\` : '';
                  const dataTxt = formatarDataMapa(cli.ultimo_pedido);
                  return \`
                      <div class="mapa-busca-item" onclick="irParaClienteNoMapa(\${idx})">
                          <div class="d-flex align-items-center gap-2">
                              <span class="map-dot-legend flex-shrink-0" style="background-color: \${corDot};"></span>
                              <div class="text-truncate flex-grow-1">
                                  <div class="text-white fw-semibold text-truncate" style="font-size: 0.74rem;">\${escapeHtmlMapa(cli.nome)}</div>
                                  <div class="text-muted text-truncate" style="font-size: 0.65rem;">Último: \${dataTxt}\${cidadeTxt}</div>
                              </div>
                              <i class="ph ph-navigation-arrow text-accent flex-shrink-0" style="font-size: 0.75rem;"></i>
                          </div>
                      </div>
                  \`;
              }).join('');
          }

          box.style.display = 'block';
      }

      function handleEnterBuscaMapa(event) {
          if (event.key === 'Enter') {
              event.preventDefault();
              if (resultadosBuscaAtual.length > 0) {
                  irParaClienteNoMapa(resultadosBuscaAtual[0].idx);
              }
          } else if (event.key === 'Escape') {
              const box = document.getElementById('resultadosBuscaMapa');
              if (box) box.style.display = 'none';
          }
      }

      function limparBuscaMapa() {
          const input = document.getElementById('inputBuscaMapa');
          const box = document.getElementById('resultadosBuscaMapa');
          const btnLimpar = document.getElementById('btnLimparBuscaMapa');
          if (input) input.value = '';
          if (box) {
              box.style.display = 'none';
              box.innerHTML = '';
          }
          if (btnLimpar) btnLimpar.style.display = 'none';
          resultadosBuscaAtual = [];
          recentralizarMapaClientes();
      }

      function irParaClienteNoMapa(idx) {
          const cli = listaClientesMapa[idx];
          if (!cli || !mapaClientesInstance) return;

          const input = document.getElementById('inputBuscaMapa');
          const box = document.getElementById('resultadosBuscaMapa');
          const btnLimpar = document.getElementById('btnLimparBuscaMapa');

          if (input) input.value = cli.nome;
          if (btnLimpar) btnLimpar.style.display = 'inline-flex';
          if (box) box.style.display = 'none';

          // Se o cliente estiver oculto pelo filtro atual, muda para "Todos" sem dar fitBounds antes do voo
          if (!marcadoresPorIndice.has(idx)) {
              filtrarMapaClientes('todos', false);
          }

          const marker = marcadoresPorIndice.get(idx);

          // Fecha tooltips abertos e limpa destaque anterior
          marcadoresPorIndice.forEach(m => m.closeTooltip());
          document.querySelectorAll('.ecoflow-marker-wrapper.destaque').forEach(el => el.classList.remove('destaque'));
          if (timerDestaqueMapa) clearTimeout(timerDestaqueMapa);

          mapaClientesInstance.stop();
          mapaClientesInstance.flyTo([cli.lat, cli.lng], 16, {
              animate: true,
              duration: 1.35,
              easeLinearity: 0.25
          });

          const focarMarcador = () => {
              if (!marker) return;
              marker.setZIndexOffset(2000);
              marker.openTooltip();

              const elMarker = marker.getElement();
              const wrapper = elMarker ? elMarker.querySelector('.ecoflow-marker-wrapper') : null;
              if (wrapper) {
                  wrapper.classList.add('destaque');
                  timerDestaqueMapa = setTimeout(() => {
                      wrapper.classList.remove('destaque');
                  }, 3500);
              }
          };

          mapaClientesInstance.once('moveend', focarMarcador);
      }

      document.addEventListener('click', (e) => {
          if (!e.target.closest('.mapa-busca-wrapper')) {
              const box = document.getElementById('resultadosBuscaMapa');
              if (box) box.style.display = 'none';
          }
      });

      async function inicializarMapaClientes() {
          const containerEl = document.getElementById('mapaClientesCanvas');
          if (!containerEl || typeof L === 'undefined') return;

          mostrarSpinnerLocal('mapaClientesBody', 'Carregando mapa...');

          try {
              const ZOOM_MINIMO_BADGES = 14;
              const atualizarVisibilidadeBadgesMapa = () => {
                  if (!mapaClientesInstance) return;
                  if (mapaClientesInstance.getZoom() >= ZOOM_MINIMO_BADGES) {
                      containerEl.classList.add('mapa-mostrar-badges');
                  } else {
                      containerEl.classList.remove('mapa-mostrar-badges');
                  }
              };

              mapaClientesInstance = L.map('mapaClientesCanvas', {
                  center: [-12.7037, -38.3242],
                  zoom: 10,
                  scrollWheelZoom: true
              });

              mapaClientesInstance.on('zoomend', atualizarVisibilidadeBadgesMapa);
              atualizarVisibilidadeBadgesMapa();

              L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
                  attribution: '&copy; OpenStreetMap contributors',
                  maxZoom: 19
              }).addTo(mapaClientesInstance);

              mapaClientesLayerGroup = L.layerGroup().addTo(mapaClientesInstance);

              const resp = await fetch('/api/mapa-clientes');
              const data = await resp.json();

              if (resp.ok && data.success) {
                  listaClientesMapa = Array.isArray(data.clientes) ? data.clientes : [];
                  const resumo = data.resumo || { total: 0, ativos: 0, inativos: 0 };

                  const elTodos = document.getElementById('mapaQtdTodos');
                  const elAtivos = document.getElementById('mapaQtdAtivos');
                  const elInativos = document.getElementById('mapaQtdInativos');
                  const elBadge = document.getElementById('mapaResumoBadge');

                  if (elTodos) elTodos.textContent = resumo.total;
                  if (elAtivos) elAtivos.textContent = resumo.ativos;
                  if (elInativos) elInativos.textContent = resumo.inativos;
                  if (elBadge) elBadge.textContent = resumo.total + ' cliente(s) mapeado(s)';

                  renderizarMarcadoresMapa('todos');
              }
          } catch (err) {
              console.error('Erro ao inicializar mapa de clientes:', err);
              const elBadge = document.getElementById('mapaResumoBadge');
              if (elBadge) elBadge.textContent = 'Erro ao carregar mapa';
          } finally {
              ocultarSpinnerLocal('mapaClientesBody');
              setTimeout(() => {
                  if (mapaClientesInstance) mapaClientesInstance.invalidateSize();
              }, 250);
          }
      }

      document.addEventListener('DOMContentLoaded', () => {
          inicializarMapaClientes();
      });
    </script>

    <script src="./script/checkLogin.js"></script>
  </body>
  </html>
  `;
}

module.exports = homeView;