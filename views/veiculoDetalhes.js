// views/veiculoDetalhes.js
const menuLateral = require("./menuLateral");
const termosComponent = require("./termosComponent");

function veiculoDetalhes(usuario, veiculo, checklists = [], alertas = [], alertasRecorrentes = [], todosVeiculos = []) {
  const termosHTML = termosComponent(usuario);

  const escapeAttr = (str) =>
    String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  const escapeHtml = (str) =>
    String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  const fmtKM = (n) => Number(n || 0).toLocaleString("pt-BR");
  const fmtMoeda = (n) =>
    Number(n || 0).toLocaleString("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const toDateInput = (d) => {
    if (!d) return "";
    if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10);
    try {
      const dt = new Date(d);
      if (isNaN(dt.getTime())) return "";
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, "0");
      const day = String(dt.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    } catch {
      return "";
    }
  };

  const fmtData = (d) => {
    const iso = toDateInput(d);
    if (!iso) return "-";
    const [y, m, day] = iso.split("-");
    return `${day}/${m}/${y}`;
  };

  const hojeIso = toDateInput(new Date());
  const temFotoHero = Boolean(veiculo.foto);

  const midiaHeroHtml = temFotoHero
    ? `<img
         src="/uploads/${veiculo.foto}"
         onerror="this.style.display='none'; this.nextElementSibling.classList.remove('d-none'); this.closest('.vehicle-png-stage').classList.add('sem-foto');"
         alt="${escapeAttr(veiculo.marca)} ${escapeAttr(veiculo.modelo)}"
         class="vehicle-hero-png"
       />
       <div class="vehicle-hero-empty d-none">
         <i class="fa-solid fa-car-side"></i>
         <span>Sem imagem cadastrada</span>
       </div>`
    : `<div class="vehicle-hero-empty">
         <i class="fa-solid fa-car-side"></i>
         <span>Sem imagem cadastrada</span>
       </div>`;

  // Veículos de fundo no Hero (efeito slider com clique para alternar)
  const listaFrota = Array.isArray(todosVeiculos) ? todosVeiculos : [];
  const idxAtualFrota = listaFrota.findIndex((item) => Number(item.id) === Number(veiculo.id));

  let veiculoPrev1 = null;
  let veiculoNext1 = null;
  let veiculoPrev2 = null;
  let veiculoNext2 = null;

  if (listaFrota.length === 2) {
    veiculoNext1 = listaFrota.find((item) => Number(item.id) !== Number(veiculo.id)) || null;
  } else if (listaFrota.length >= 3) {
    const baseIdx = idxAtualFrota >= 0 ? idxAtualFrota : 0;
    const totalFrota = listaFrota.length;
    veiculoPrev1 = listaFrota[(baseIdx - 1 + totalFrota) % totalFrota];
    veiculoNext1 = listaFrota[(baseIdx + 1) % totalFrota];

    if (totalFrota >= 5) {
      veiculoPrev2 = listaFrota[(baseIdx - 2 + totalFrota) % totalFrota];
      veiculoNext2 = listaFrota[(baseIdx + 2) % totalFrota];
    }
  }

  const renderBgSliderVehicle = (vItem, posClass, mostrarLabel = true) => {
    if (!vItem) return "";
    const isPrev = posClass.startsWith("pos-prev");
    const titulo = `${vItem.marca || ""} ${vItem.modelo || ""}`.trim();
    const midia = vItem.foto
      ? `<img src="/uploads/${vItem.foto}"
              onerror="this.style.display='none'; this.nextElementSibling.classList.remove('d-none');"
              alt="${escapeAttr(titulo)}"
              class="hero-bg-vehicle-img"
              draggable="false" />
         <div class="hero-bg-vehicle-empty d-none">
           <i class="fa-solid fa-car-side"></i>
         </div>`
      : `<div class="hero-bg-vehicle-empty">
           <i class="fa-solid fa-car-side"></i>
         </div>`;

    const labelHtml = mostrarLabel
      ? `<span class="hero-bg-vehicle-label">
           ${isPrev ? `<i class="fa-solid fa-chevron-left me-1"></i>` : ""}
           <span class="text-truncate">${escapeHtml(vItem.modelo || titulo)}</span>
           ${!isPrev ? `<i class="fa-solid fa-chevron-right ms-1"></i>` : ""}
         </span>`
      : "";

    return `
      <a href="/veiculos/${vItem.id}"
         class="hero-bg-vehicle ${posClass}"
         title="Abrir ${escapeAttr(titulo)}">
        ${midia}
        ${labelHtml}
      </a>
    `;
  };

  const fundoSliderVeiculosHtml =
    renderBgSliderVehicle(veiculoPrev2, "pos-prev-2", false) +
    renderBgSliderVehicle(veiculoNext2, "pos-next-2", false) +
    renderBgSliderVehicle(veiculoPrev1, "pos-prev", true) +
    renderBgSliderVehicle(veiculoNext1, "pos-next", true);

  // Classificação automática de manutenções preventivas (óleo, filtros, correia, revisão, etc.)
  const normalizarTextoBusca = (str) =>
    String(str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .trim();

  const isManutencaoPreventiva = (servico) => {
    const txt = normalizarTextoBusca(servico);
    if (!txt) return false;

    const termosPreventivosDiretos =
      /\b(troca\s+de\s+oleo|filtros?|correia\s+dentada|kit\s+correia|correia\s+(do\s+)?alternador|correia\s+de\s+acessorios?|correia\s+poly[\s-]?v|revisao(\s+(geral|preventiva|periodica|\d+))?|preventiv[ao]s?|alinhamento|balanceamento|geometria|rodizio|fluido\s+de\s+(freio|direcao|arrefecimento)|limpeza\s+de\s+bicos?|higienizacao|palhetas?|velas?\s+de\s+ignicao|troca\s+de\s+velas?)\b/;

    if (termosPreventivosDiretos.test(txt)) return true;

    const excecaoCorretiva =
      /\b(vazamento|vazando|retentor|carter|junta|cabecote|bomba\s+de\s+oleo|bomba\s+d'?agua|sensor|cebolinha|mangueira|radiador\s+furado|retifica)\b/;

    if (/\b(oleo|lubrificante|aditivo|arrefecimento)\b/.test(txt) && !excecaoCorretiva.test(txt)) {
      return true;
    }

    return false;
  };

  const extrairAnoServico = (d) => {
    const iso = toDateInput(d);
    if (!iso) return null;
    const ano = parseInt(iso.slice(0, 4), 10);
    return Number.isFinite(ano) ? ano : null;
  };

  // Métricas resumidas do veículo (ano atual + anos anteriores com registros)
  const anoAtual = new Date().getFullYear();
  const dadosManutencoesResumo = checklists.map((c) => ({
    ano: extrairAnoServico(c.data_servico),
    valor: Number(c.valor || 0),
    preventiva: isManutencaoPreventiva(c.servico),
  }));

  const anosAnteriores = [
    ...new Set(
      dadosManutencoesResumo
        .map((m) => m.ano)
        .filter((ano) => ano !== null && ano < anoAtual)
    ),
  ].sort((a, b) => b - a);

  const temAnosAnteriores = anosAnteriores.length > 0;
  const manutencoesAnoAtual = dadosManutencoesResumo.filter((m) => m.ano === anoAtual);
  const totalGastoAnoAtual = manutencoesAnoAtual.reduce((acc, m) => acc + m.valor, 0);
  const qtdServicosAnoAtual = manutencoesAnoAtual.length;
  const jsonManutencoesResumo = JSON.stringify(dadosManutencoesResumo).replace(/</g, "\\u003c");

  const qtdVencidos = alertas.filter((a) => a.status === "vencido").length;
  const qtdProximos = alertas.filter((a) => a.status === "proximo").length;
  const ultimaManutencao = checklists.length > 0 ? checklists[0] : null;
  const alertasCriticos = alertas.filter((a) => a.status === "vencido" || a.status === "proximo");

  // Badge geral de saúde do veículo no Hero
  let statusGeralHero = `
    <span class="hero-pill hero-pill-ok">
      <i class="fa-solid fa-shield-halved me-1"></i> Manutenção em dia
    </span>`;
  if (qtdVencidos > 0) {
    statusGeralHero = `
      <span class="hero-pill hero-pill-danger">
        <i class="fa-solid fa-triangle-exclamation me-1"></i> ${qtdVencidos} troca(s) vencida(s)
      </span>`;
  } else if (qtdProximos > 0) {
    statusGeralHero = `
      <span class="hero-pill hero-pill-warning">
        <i class="fa-solid fa-clock me-1"></i> ${qtdProximos} troca(s) próxima(s)
      </span>`;
  }

  const placaHeroHtml = veiculo.placa
    ? `
      <span class="placa-mercosul-hero shadow-sm" title="Placa do veículo">
        <span class="placa-faixa">BRASIL</span>
        <span class="placa-codigo">${escapeHtml(veiculo.placa)}</span>
      </span>
    `
    : "";

  const modaisDinamicos = [];

  // =========================================================================
  // 1. CARDS E MODAIS DE ALERTAS DE TROCA (KM / MESES / AMBOS)
  // =========================================================================
  const cardsAlertas = alertas.length
    ? alertas
        .map((a) => {
          const isVencido = a.status === "vencido";
          const isProximo = a.status === "proximo";

          const corBorda = isVencido ? "#dc3545" : isProximo ? "#ffc107" : "#08c068";
          const badgeClass = isVencido
            ? "bg-danger bg-opacity-10 text-danger border-danger"
            : isProximo
            ? "bg-warning bg-opacity-10 text-warning border-warning"
            : "bg-success bg-opacity-10 text-accent border-success";
          const badgeIcon = isVencido
            ? "fa-triangle-exclamation"
            : isProximo
            ? "fa-clock"
            : "fa-circle-check";
          const badgeTexto = isVencido
            ? "VENCIDO"
            : isProximo
            ? "PRÓXIMA"
            : "EM DIA";

          const tipoBadge =
            a.tipo_alerta === "km"
              ? "Por KM"
              : a.tipo_alerta === "meses"
              ? "Por Data"
              : "KM ou Data";

          let infoKmHtml = "";
          if (a.usa_km) {
            const textoKm =
              a.km_restante <= 0
                ? `<span class="text-danger fw-bold">Passou ${fmtKM(Math.abs(a.km_restante))} km</span>`
                : `<span class="${a.status_km === "proximo" ? "text-warning" : "text-accent"} fw-bold">Faltam ${fmtKM(a.km_restante)} km</span>`;
            infoKmHtml = `
              <div class="d-flex justify-content-between align-items-center mt-2" style="font-size: 0.74rem;">
                <span class="text-muted"><i class="fa-solid fa-gauge-high me-1"></i> Próx.: <strong class="text-white">${fmtKM(a.proximo_km)} km</strong></span>
                ${textoKm}
              </div>
              <div class="text-muted" style="font-size: 0.66rem;">
                Última: ${fmtKM(a.ultimo_km)} km • Ciclo: ${fmtKM(a.intervalo_km)} km
              </div>
            `;
          }

          let infoTempoHtml = "";
          let proxSugeridaIso = "";
          if (a.usa_meses) {
            const textoDias =
              a.dias_restantes < 0
                ? `<span class="text-danger fw-bold">Atrasado há ${Math.abs(a.dias_restantes)} dia(s)</span>`
                : a.dias_restantes === 0
                ? `<span class="text-danger fw-bold">Alerta hoje</span>`
                : `<span class="${a.status_tempo === "proximo" ? "text-warning" : "text-accent"} fw-bold">Faltam ${a.dias_restantes} dia(s)</span>`;

            infoTempoHtml = `
              <div class="d-flex justify-content-between align-items-center mt-2" style="font-size: 0.74rem;">
                <span class="text-muted"><i class="fa-regular fa-calendar-check me-1"></i> Dia do Alerta: <strong class="text-white">${fmtData(a.proxima_data)}</strong></span>
                ${textoDias}
              </div>
              <div class="text-muted" style="font-size: 0.66rem;">
                ${a.ultima_data ? `Última troca: ${fmtData(a.ultima_data)}` : "Data definida para o alerta"}
              </div>
            `;

            const dtUltIso = toDateInput(a.ultima_data);
            const dtProxIso = toDateInput(a.proxima_data);
            if (dtUltIso && dtProxIso) {
              const [y1, m1, d1] = dtUltIso.split("-").map(Number);
              const [y2, m2, d2] = dtProxIso.split("-").map(Number);
              const diffDias = Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 86400000);
              if (diffDias > 0) {
                const proxSug = new Date();
                proxSug.setDate(proxSug.getDate() + diffDias);
                proxSugeridaIso = toDateInput(proxSug);
              }
            }
          }

          // Modal: Registrar Troca
          modaisDinamicos.push(`
            <div class="modal fade" id="registrarTrocaAlerta${a.id}" tabindex="-1" data-bs-backdrop="static">
              <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
                <form method="POST" action="/veiculos/alertas/registrar-troca/${a.id}" enctype="multipart/form-data" class="modal-content erp-modal shadow-lg" onsubmit="prepararSubmissaoSimples(event, this, 'Troca registrada com sucesso!')">
                  <div class="modal-header erp-modal-header">
                    <div class="d-flex align-items-center gap-3">
                      <div class="modal-icon-box">
                        <i class="fa-solid fa-rotate"></i>
                      </div>
                      <div>
                        <h6 class="modal-title fw-bold text-white mb-0" style="font-size: 0.9rem;">Registrar Troca</h6>
                        <span class="text-white-50" style="font-size: 0.72rem;">${escapeHtml(a.item)}</span>
                      </div>
                    </div>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                  </div>
                  <div class="modal-body p-4">
                    <div class="modal-section-card mb-3">
                      <div class="row g-3">
                        <div class="col-6">
                          <label class="modal-field-label">Oficina</label>
                          <input type="text" name="oficina" class="form-control form-control-sm" value="${escapeAttr(a.oficina || "")}" placeholder="Nome da oficina" required>
                        </div>
                        <div class="col-6">
                          <label class="modal-field-label">Mecânico</label>
                          <input type="text" name="mecanico" class="form-control form-control-sm" value="${escapeAttr(a.mecanico || "")}" placeholder="Responsável" required>
                        </div>
                        <div class="col-12">
                          <label class="modal-field-label">Observação (opcional)</label>
                          <textarea name="observacao" class="form-control form-control-sm" rows="2" placeholder="Ex: Marca do óleo, peças trocadas ou detalhes da troca..."></textarea>
                        </div>
                      </div>
                    </div>

                    <div class="modal-section-card mb-3">
                      <div class="row g-2">
                        <div class="col-12 col-md-4">
                          <label class="modal-field-label">Data da Troca</label>
                          <input type="date" name="ultima_data" class="form-control form-control-sm" value="${hojeIso}" required>
                        </div>
                        <div class="col-6 col-md-4">
                          <label class="modal-field-label">KM na Troca</label>
                          <div class="input-group input-group-sm">
                            <input type="text" name="ultimo_km" class="form-control form-control-sm mask-km" oninput="maskKM(this)" value="${fmtKM(veiculo.km)}" required>
                            <span class="input-group-text">km</span>
                          </div>
                        </div>
                        <div class="col-6 col-md-4">
                          <label class="modal-field-label">Valor Total</label>
                          <div class="input-group input-group-sm">
                            <span class="input-group-text">R$</span>
                            <input type="text" name="valor" class="form-control form-control-sm mask-moeda" oninput="maskMoeda(this)" placeholder="0,00" required>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div class="modal-section-card mb-3">
                      <label class="modal-field-label">Anexar Nota Fiscal / Comprovante (opcional)</label>
                      <input type="file" name="documento" class="form-control form-control-sm" accept=".pdf,image/*">
                    </div>

                    <div class="modal-section-card">
                      <div class="row g-2">
                        <div class="col-12">
                          <div class="form-check form-switch mb-0">
                            <input class="form-check-input" type="checkbox" name="renovar_alerta" value="1" id="checkRenovarAlerta${a.id}" checked onchange="toggleRenovarAlerta(${a.id}, this.checked)">
                            <label class="form-check-label text-white fw-semibold" for="checkRenovarAlerta${a.id}" style="font-size: 0.78rem;">
                              Renovar alerta para o próximo ciclo
                            </label>
                          </div>
                        </div>
                        ${
                          a.usa_meses
                            ? `
                        <div class="col-12 mt-2" id="blocoProximaDataTroca${a.id}">
                          <label class="modal-field-label">Dia para o Próximo Alerta</label>
                          <input type="date" name="proxima_data" class="form-control form-control-sm" value="${proxSugeridaIso}" required>
                        </div>`
                            : ""
                        }
                        <div class="col-12">
                          <small id="avisoRenovarTroca${a.id}" class="text-white-50 d-block" style="font-size: 0.7rem;">
                            <i class="fa-solid fa-circle-info text-accent me-1"></i> A contagem da próxima troca será reiniciada automaticamente.
                          </small>
                          <small id="avisoNaoRenovarTroca${a.id}" class="text-warning d-none" style="font-size: 0.7rem;">
                            <i class="fa-solid fa-clock-rotate-left me-1"></i> Sem renovação, este alerta sairá do container de alertas e irá para Manutenções Recorrentes.
                          </small>
                        </div>
                        <div class="col-12 pt-2 mt-1 border-top border-custom">
                          <div class="form-check mb-0">
                            <input class="form-check-input" type="checkbox" name="lancar_historico" value="1" id="checkLancarHist${a.id}" checked>
                            <label class="form-check-label text-white-50" for="checkLancarHist${a.id}" style="font-size: 0.75rem;">
                              Lançar também no Histórico de Manutenção
                            </label>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div class="modal-footer erp-modal-footer d-flex gap-2">
                    <button type="button" class="btn btn-sm btn-outline-secondary text-white flex-grow-1 py-2" data-bs-dismiss="modal">Cancelar</button>
                    <button type="submit" class="btn btn-sm btn-success fw-bold text-dark flex-grow-1 py-2 shadow-sm"><i class="fa-solid fa-check me-1"></i> Confirmar Troca</button>
                  </div>
                </form>
              </div>
            </div>
          `);

          // Modal: Editar Alerta
          modaisDinamicos.push(`
            <div class="modal fade" id="editarAlerta${a.id}" tabindex="-1" data-bs-backdrop="static">
              <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
                <form method="POST" action="/veiculos/alertas/editar/${a.id}" class="modal-content erp-modal shadow-lg" onsubmit="prepararSubmissaoSimples(event, this, 'Alerta Atualizado!')">
                  <div class="modal-header erp-modal-header">
                    <div class="d-flex align-items-center gap-3">
                      <div class="modal-icon-box icon-warning">
                        <i class="fa-solid fa-pen-to-square"></i>
                      </div>
                      <div>
                        <h6 class="modal-title fw-bold text-white mb-0" style="font-size: 0.9rem;">Editar Alerta de Troca</h6>
                        <span class="text-white-50" style="font-size: 0.72rem;">${escapeHtml(a.item)}</span>
                      </div>
                    </div>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                  </div>
                  <div class="modal-body p-4">
                    <div class="modal-section-card mb-3">
                      <div class="row g-3">
                        <div class="col-12">
                          <label class="modal-field-label">Item de Manutenção</label>
                          <input type="text" name="item" list="sugestoesItensAlerta" class="form-control form-control-sm" value="${escapeAttr(a.item)}" required>
                        </div>
                        <div class="col-12">
                          <label class="modal-field-label">Critério do Alerta</label>
                          <select name="tipo_alerta" class="form-select form-select-sm" onchange="alternarCamposAlerta(this, 'editAlerta${a.id}')">
                            <option value="km" ${a.tipo_alerta === "km" ? "selected" : ""}>Por Quilometragem (KM)</option>
                            <option value="meses" ${a.tipo_alerta === "meses" ? "selected" : ""}>Por Data (Dia do Alerta)</option>
                            <option value="ambos" ${a.tipo_alerta === "ambos" ? "selected" : ""}>Por KM ou Data (o que vencer primeiro)</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <div class="modal-section-card mb-3 ${a.tipo_alerta === "meses" ? "d-none" : ""}" id="editAlerta${a.id}_km">
                      <div class="row g-2">
                        <div class="col-6">
                          <label class="modal-field-label">Trocar a cada (KM)</label>
                          <div class="input-group input-group-sm">
                            <input type="text" name="intervalo_km" class="form-control form-control-sm mask-km" oninput="maskKM(this)" value="${a.intervalo_km ? fmtKM(a.intervalo_km) : ""}" placeholder="10.000" ${a.tipo_alerta !== "meses" ? "required" : ""}>
                            <span class="input-group-text">km</span>
                          </div>
                        </div>
                        <div class="col-6">
                          <label class="modal-field-label">KM da Última Troca</label>
                          <div class="input-group input-group-sm">
                            <input type="text" name="ultimo_km" class="form-control form-control-sm mask-km" oninput="maskKM(this)" value="${a.ultimo_km != null ? fmtKM(a.ultimo_km) : fmtKM(veiculo.km)}" ${a.tipo_alerta !== "meses" ? "required" : ""}>
                            <span class="input-group-text">km</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div class="modal-section-card mb-3 ${a.tipo_alerta === "km" ? "d-none" : ""}" id="editAlerta${a.id}_meses">
                      <div class="row g-2">
                        <div class="col-6">
                          <label class="modal-field-label">Dia do Alerta</label>
                          <input type="date" name="proxima_data" class="form-control form-control-sm" value="${toDateInput(a.proxima_data)}" ${a.tipo_alerta !== "km" ? "required" : ""}>
                        </div>
                        <div class="col-6">
                          <label class="modal-field-label">Data da Última Troca</label>
                          <input type="date" name="ultima_data" class="form-control form-control-sm" value="${toDateInput(a.ultima_data) || hojeIso}" ${a.tipo_alerta !== "km" ? "required" : ""}>
                        </div>
                      </div>
                    </div>

                    <div class="modal-section-card">
                      <label class="modal-field-label">Observação (opcional)</label>
                      <input type="text" name="observacao" class="form-control form-control-sm" value="${escapeAttr(a.observacao || "")}" placeholder="Ex: Óleo 5W30 sintético + filtro">
                    </div>
                  </div>
                  <div class="modal-footer erp-modal-footer d-flex gap-2">
                    <button type="button" class="btn btn-sm btn-outline-secondary text-white flex-grow-1 py-2" data-bs-dismiss="modal">Cancelar</button>
                    <button type="submit" class="btn btn-sm btn-success fw-bold text-dark flex-grow-1 py-2 shadow-sm"><i class="fa-solid fa-check me-1"></i> Salvar Alterações</button>
                  </div>
                </form>
              </div>
            </div>
          `);

          // Modal: Excluir Alerta
          modaisDinamicos.push(`
            <div class="modal fade" id="excluirAlerta${a.id}" tabindex="-1" data-bs-backdrop="static">
              <div class="modal-dialog modal-sm modal-dialog-centered">
                <form method="POST" action="/veiculos/alertas/excluir/${a.id}" class="modal-content erp-modal shadow-lg" onsubmit="prepararSubmissaoSimples(event, this, 'Alerta Excluído!')">
                  <div class="modal-header erp-modal-header">
                    <div class="d-flex align-items-center gap-2">
                      <div class="modal-icon-box icon-danger">
                        <i class="fa-solid fa-trash-can"></i>
                      </div>
                      <h6 class="modal-title fw-bold text-white mb-0" style="font-size: 0.9rem;">Excluir Alerta</h6>
                    </div>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                  </div>
                  <div class="modal-body p-4 text-center">
                    <p class="text-white-50 mb-0" style="font-size:0.82rem; line-height: 1.5;">
                      Deseja remover o alerta preventivo de <strong class="text-white">${escapeHtml(a.item)}</strong>?
                    </p>
                  </div>
                  <div class="modal-footer erp-modal-footer d-flex gap-2">
                    <button type="button" class="btn btn-sm btn-outline-secondary flex-grow-1 text-white py-2" data-bs-dismiss="modal">Cancelar</button>
                    <button type="submit" class="btn btn-sm btn-danger fw-bold flex-grow-1 py-2 shadow-sm">Excluir</button>
                  </div>
                </form>
              </div>
            </div>
          `);

          return `
            <div class="col-12 col-md-6">
              <div class="alert-module-card h-100 d-flex flex-column" style="border-left: 3px solid ${corBorda} !important;">
                <div class="d-flex justify-content-between align-items-start gap-2 mb-1">
                  <div style="min-width: 0;">
                    <h6 class="fw-bold text-white mb-1 text-truncate" style="font-size: 0.86rem;" title="${escapeAttr(a.item)}">
                      ${escapeHtml(a.item)}
                    </h6>
                    <span class="badge bg-custom-dark border border-custom text-white-50" style="font-size: 0.6rem;">${tipoBadge}</span>
                  </div>
                  <span class="badge border ${badgeClass} flex-shrink-0" style="font-size: 0.6rem;">
                    <i class="fa-solid ${badgeIcon} me-1"></i>${badgeTexto}
                  </span>
                </div>

                ${infoKmHtml}
                ${infoTempoHtml}

                ${
                  a.observacao
                    ? `<div class="mt-2 p-2 rounded bg-custom-dark border border-custom text-white-50" style="font-size: 0.68rem;"><i class="fa-regular fa-note-sticky me-1 text-accent"></i>${escapeHtml(a.observacao)}</div>`
                    : ""
                }
                ${
                  a.documento
                    ? `<div class="mt-2">
                         <a href="/uploads/${a.documento}" target="_blank" class="text-accent text-decoration-none d-inline-flex align-items-center gap-1 fw-medium" style="font-size: 0.7rem;">
                           <i class="fa-solid fa-paperclip"></i> Ver comprovante da última troca
                         </a>
                       </div>`
                    : ""
                }

                <div class="progress mt-3 bg-custom-dark" style="height: 5px; border-radius: 99px;">
                  <div class="progress-bar" role="progressbar" style="width: ${a.percentual}%; background-color: ${corBorda};"></div>
                </div>

                <div class="mt-auto pt-3 d-flex justify-content-between align-items-center gap-2">
                  <button type="button" class="btn btn-sm btn-outline-success fw-bold flex-grow-1 py-1" style="font-size: 0.72rem;" data-bs-toggle="modal" data-bs-target="#registrarTrocaAlerta${a.id}">
                    <i class="fa-solid fa-rotate me-1"></i> Registrar Troca
                  </button>
                  <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-warning py-1 px-2" data-bs-toggle="modal" data-bs-target="#editarAlerta${a.id}" title="Editar alerta">
                    <i class="fa-solid fa-pen" style="font-size: 0.7rem;"></i>
                  </button>
                  <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-danger py-1 px-2" data-bs-toggle="modal" data-bs-target="#excluirAlerta${a.id}" title="Excluir alerta">
                    <i class="fa-solid fa-trash" style="font-size: 0.7rem;"></i>
                  </button>
                </div>
              </div>
            </div>
          `;
        })
        .join("")
    : `
      <div class="col-12">
        <div class="text-center text-muted p-4 bg-custom-darker rounded border border-custom" style="font-size: 0.8rem;">
          <i class="fa-solid fa-bell-slash fa-2x opacity-25 mb-2 d-block"></i>
          Nenhum alerta de troca configurado ainda.<br>
          <span style="font-size: 0.72rem;">Cadastre alertas de óleo, filtros, correia ou pneus para acompanhar por KM ou meses.</span>
        </div>
      </div>
    `;

  // =========================================================================
  // 1.5. ITENS E MODAIS DE MANUTENÇÕES RECORRENTES (ALERTAS NÃO RENOVADOS)
  // =========================================================================
  const listaRecorrentesHtml = alertasRecorrentes.length
    ? alertasRecorrentes
        .map((a) => {
          const tipoBadge =
            a.tipo_alerta === "km"
              ? "Por KM"
              : a.tipo_alerta === "meses"
              ? "Por Data"
              : "KM ou Data";

          // Modal: Reativar / Renovar alerta recorrente
          modaisDinamicos.push(`
            <div class="modal fade" id="reativarAlerta${a.id}" tabindex="-1" data-bs-backdrop="static">
              <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
                <form method="POST" action="/veiculos/alertas/reativar/${a.id}" class="modal-content erp-modal shadow-lg" onsubmit="prepararSubmissaoSimples(event, this, 'Alerta renovado e movido para Alertas Ativos!')">
                  <div class="modal-header erp-modal-header">
                    <div class="d-flex align-items-center gap-3">
                      <div class="modal-icon-box">
                        <i class="fa-solid fa-rotate"></i>
                      </div>
                      <div>
                        <h6 class="modal-title fw-bold text-white mb-0" style="font-size: 0.9rem;">Renovar Alerta</h6>
                        <span class="text-white-50" style="font-size: 0.72rem;">${escapeHtml(a.item)}</span>
                      </div>
                    </div>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                  </div>
                  <div class="modal-body p-4">
                    <div class="modal-section-card mb-3">
                      <label class="modal-field-label">Critério do Alerta</label>
                      <select name="tipo_alerta" class="form-select form-select-sm" onchange="alternarCamposAlerta(this, 'reativarAlerta${a.id}')">
                        <option value="km" ${a.tipo_alerta === "km" ? "selected" : ""}>Por Quilometragem (KM)</option>
                        <option value="meses" ${a.tipo_alerta === "meses" ? "selected" : ""}>Por Data (Dia do Alerta)</option>
                        <option value="ambos" ${a.tipo_alerta === "ambos" ? "selected" : ""}>Por KM ou Data (o que vencer primeiro)</option>
                      </select>
                    </div>

                    <div class="modal-section-card mb-3 ${a.tipo_alerta === "meses" ? "d-none" : ""}" id="reativarAlerta${a.id}_km">
                      <div class="row g-2">
                        <div class="col-6">
                          <label class="modal-field-label">Trocar a cada (KM)</label>
                          <div class="input-group input-group-sm">
                            <input type="text" name="intervalo_km" class="form-control form-control-sm mask-km" oninput="maskKM(this)" value="${a.intervalo_km ? fmtKM(a.intervalo_km) : ""}" placeholder="10.000" ${a.tipo_alerta !== "meses" ? "required" : ""}>
                            <span class="input-group-text">km</span>
                          </div>
                        </div>
                        <div class="col-6">
                          <label class="modal-field-label">KM da Última Troca</label>
                          <div class="input-group input-group-sm">
                            <input type="text" name="ultimo_km" class="form-control form-control-sm mask-km" oninput="maskKM(this)" value="${fmtKM(a.ultimo_km != null ? a.ultimo_km : veiculo.km)}" ${a.tipo_alerta !== "meses" ? "required" : ""}>
                            <span class="input-group-text">km</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div class="modal-section-card mb-3 ${a.tipo_alerta === "km" ? "d-none" : ""}" id="reativarAlerta${a.id}_meses">
                      <div class="row g-2">
                        <div class="col-6">
                          <label class="modal-field-label">Dia do Alerta</label>
                          <input type="date" name="proxima_data" class="form-control form-control-sm" ${a.tipo_alerta !== "km" ? "required" : ""}>
                        </div>
                        <div class="col-6">
                          <label class="modal-field-label">Data da Última Troca</label>
                          <input type="date" name="ultima_data" class="form-control form-control-sm" value="${toDateInput(a.ultima_data) || hojeIso}" ${a.tipo_alerta !== "km" ? "required" : ""}>
                        </div>
                      </div>
                    </div>

                    <div class="modal-section-card">
                      <label class="modal-field-label">Observação (opcional)</label>
                      <input type="text" name="observacao" class="form-control form-control-sm" value="${escapeAttr(a.observacao || "")}" placeholder="Ex: Óleo 5W30 sintético + filtro">
                    </div>
                  </div>
                  <div class="modal-footer erp-modal-footer d-flex gap-2">
                    <button type="button" class="btn btn-sm btn-outline-secondary text-white flex-grow-1 py-2" data-bs-dismiss="modal">Cancelar</button>
                    <button type="submit" class="btn btn-sm btn-success fw-bold text-dark flex-grow-1 py-2 shadow-sm"><i class="fa-solid fa-check me-1"></i> Reativar Alerta</button>
                  </div>
                </form>
              </div>
            </div>
          `);

          // Modal: Excluir item recorrente
          modaisDinamicos.push(`
            <div class="modal fade" id="excluirAlerta${a.id}" tabindex="-1" data-bs-backdrop="static">
              <div class="modal-dialog modal-sm modal-dialog-centered">
                <form method="POST" action="/veiculos/alertas/excluir/${a.id}" class="modal-content erp-modal shadow-lg" onsubmit="prepararSubmissaoSimples(event, this, 'Registro Excluído!')">
                  <div class="modal-header erp-modal-header">
                    <div class="d-flex align-items-center gap-2">
                      <div class="modal-icon-box icon-danger">
                        <i class="fa-solid fa-trash-can"></i>
                      </div>
                      <h6 class="modal-title fw-bold text-white mb-0" style="font-size: 0.9rem;">Excluir Registro</h6>
                    </div>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                  </div>
                  <div class="modal-body p-4 text-center">
                    <p class="text-white-50 mb-0" style="font-size:0.82rem; line-height: 1.5;">
                      Deseja excluir <strong class="text-white">${escapeHtml(a.item)}</strong> das manutenções recorrentes?
                    </p>
                  </div>
                  <div class="modal-footer erp-modal-footer d-flex gap-2">
                    <button type="button" class="btn btn-sm btn-outline-secondary flex-grow-1 text-white py-2" data-bs-dismiss="modal">Cancelar</button>
                    <button type="submit" class="btn btn-sm btn-danger fw-bold flex-grow-1 py-2 shadow-sm">Excluir</button>
                  </div>
                </form>
              </div>
            </div>
          `);

          return `
            <div class="modal-section-card mb-2">
              <div class="d-flex justify-content-between align-items-start gap-2 flex-wrap">
                <div style="min-width: 0;">
                  <div class="d-flex align-items-center gap-2 flex-wrap">
                    <strong class="text-white" style="font-size: 0.86rem;">${escapeHtml(a.item)}</strong>
                    <span class="badge bg-custom-dark border border-custom text-white-50" style="font-size: 0.6rem;">${tipoBadge}</span>
                    <span class="badge bg-secondary bg-opacity-25 border border-secondary border-opacity-50 text-white-50" style="font-size: 0.6rem;">Não renovado</span>
                  </div>
                  <div class="d-flex flex-wrap gap-3 text-muted mt-1" style="font-size: 0.72rem;">
                    <span><i class="fa-regular fa-calendar me-1 text-accent"></i> Última troca: ${fmtData(a.ultima_data)}</span>
                    ${a.ultimo_km != null ? `<span><i class="fa-solid fa-gauge-high me-1"></i> ${fmtKM(a.ultimo_km)} km</span>` : ""}
                    ${a.oficina ? `<span><i class="fa-solid fa-wrench me-1"></i> ${escapeHtml(a.oficina)}</span>` : ""}
                    ${a.mecanico ? `<span><i class="fa-solid fa-user-gear me-1"></i> ${escapeHtml(a.mecanico)}</span>` : ""}
                    ${a.valor != null && Number(a.valor) > 0 ? `<span class="text-accent fw-semibold"><i class="fa-solid fa-coins me-1"></i> R$ ${fmtMoeda(a.valor)}</span>` : ""}
                  </div>
                  ${
                    a.observacao
                      ? `<div class="mt-2 p-2 rounded bg-custom-dark border border-custom text-white-50" style="font-size: 0.7rem;"><i class="fa-regular fa-note-sticky me-1 text-accent"></i>${escapeHtml(a.observacao)}</div>`
                      : ""
                  }
                  ${
                    a.documento
                      ? `<div class="mt-2">
                           <a href="/uploads/${a.documento}" target="_blank" class="text-accent text-decoration-none d-inline-flex align-items-center gap-1 fw-medium" style="font-size: 0.72rem;">
                             <i class="fa-solid fa-paperclip"></i> Ver comprovante
                           </a>
                         </div>`
                      : ""
                  }
                </div>
                <div class="d-flex align-items-center gap-2 flex-shrink-0">
                  <button type="button" class="btn btn-sm btn-outline-success fw-bold px-3 py-1" style="font-size: 0.74rem;" data-bs-toggle="modal" data-bs-target="#reativarAlerta${a.id}" data-bs-dismiss="modal">
                    <i class="fa-solid fa-rotate me-1"></i> Renovar
                  </button>
                  <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-danger py-1 px-2" data-bs-toggle="modal" data-bs-target="#excluirAlerta${a.id}" data-bs-dismiss="modal" title="Excluir">
                    <i class="fa-solid fa-trash" style="font-size: 0.72rem;"></i>
                  </button>
                </div>
              </div>
            </div>
          `;
        })
        .join("")
    : `
      <div class="text-center text-muted p-4 bg-custom-darker rounded border border-custom" style="font-size: 0.8rem;">
        <i class="fa-solid fa-clock-rotate-left fa-2x opacity-25 mb-2 d-block"></i>
        Nenhuma manutenção recorrente arquivada.<br>
        <span style="font-size: 0.72rem;">Alertas concluídos sem renovação aparecem aqui para consulta ou reativação futura.</span>
      </div>
    `;

  const modalManutencoesRecorrentesHtml = `
    <div class="modal fade" id="modalManutencoesRecorrentes" tabindex="-1">
      <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content erp-modal shadow-lg">
          <div class="modal-header erp-modal-header">
            <div class="d-flex align-items-center gap-3">
              <div class="modal-icon-box">
                <i class="fa-solid fa-clock-rotate-left"></i>
              </div>
              <div>
                <h6 class="modal-title fw-bold text-white mb-0" style="font-size: 0.9rem;">Manutenções Recorrentes</h6>
                <span class="text-white-50" style="font-size: 0.72rem;">Alertas concluídos sem renovação — você pode renovar quando precisar</span>
              </div>
            </div>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4">
            ${listaRecorrentesHtml}
          </div>
          <div class="modal-footer erp-modal-footer">
            <button type="button" class="btn btn-sm btn-outline-secondary text-white px-4 py-2" data-bs-dismiss="modal">Fechar</button>
          </div>
        </div>
      </div>
    </div>
  `;

  // =========================================================================
  // 2. LISTA E MODAIS DO HISTÓRICO DE MANUTENÇÃO (CHECKLISTS)
  // =========================================================================
  const listaChecks = checklists.length
    ? checklists
        .map((c, idx) => {
          const numeroRegistro = checklists.length - idx;
          const servicoTitulo =
            (c.servico || "").length > 90
              ? `${c.servico.slice(0, 90)}…`
              : c.servico || "Serviço";

          let anexoHtml = `<span class="text-white-50 text-center d-block w-100 p-2 rounded bg-custom-dark border border-custom" style="font-size:0.75rem;"><i class="fa-solid fa-file-circle-xmark me-1 opacity-75"></i> Sem documento anexo</span>`;
          if (c.documento) {
            const ext = c.documento.split(".").pop().toLowerCase();
            const isImage = ["jpg", "jpeg", "png", "gif", "webp"].includes(ext);

            if (isImage) {
              anexoHtml = `
                <div class="text-center mb-2">
                  <img src="/uploads/${c.documento}" alt="Anexo" class="img-fluid rounded border border-custom shadow-sm" style="max-height: 200px; object-fit: cover;">
                </div>
                <a class="btn btn-sm btn-outline-success fw-bold w-100 py-2" href="/uploads/${c.documento}" target="_blank"><i class="fa-solid fa-expand me-1"></i> Ver Imagem Completa</a>
              `;
            } else if (ext === "pdf") {
              anexoHtml = `
                <div class="d-flex align-items-center justify-content-between p-3 border border-custom rounded bg-custom-dark">
                  <div class="d-flex align-items-center gap-3">
                    <i class="fa-solid fa-file-pdf fa-2x text-danger"></i>
                    <div>
                      <div class="fw-bold text-white" style="font-size: 0.8rem;">Documento PDF anexado</div>
                      <small class="text-white-50" style="font-size: 0.7rem;">Nota fiscal ou ordem de serviço</small>
                    </div>
                  </div>
                  <a class="btn btn-sm btn-outline-danger fw-bold px-3" href="/uploads/${c.documento}" target="_blank"><i class="fa-solid fa-arrow-up-right-from-square me-1"></i> Abrir</a>
                </div>
              `;
            } else {
              anexoHtml = `<a class="btn btn-sm btn-outline-success w-100 fw-bold py-2" href="/uploads/${c.documento}" target="_blank"><i class="fa-solid fa-paperclip me-1"></i> Visualizar Documento Anexo</a>`;
            }
          }

          // Modal Detalhes do Checklist
          modaisDinamicos.push(`
            <div class="modal fade" id="detalheChecklist${c.id}" tabindex="-1">
              <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
                <div class="modal-content erp-modal shadow-lg">
                  <div class="modal-header erp-modal-header">
                    <div class="d-flex align-items-center gap-3">
                      <div class="modal-icon-box">
                        <i class="fa-solid fa-wrench"></i>
                      </div>
                      <div>
                        <h6 class="modal-title fw-bold text-white mb-0" style="font-size: 0.9rem;">Detalhes da Manutenção</h6>
                        <span class="text-white-50" style="font-size: 0.72rem;">${fmtData(c.data_servico)} • ${fmtKM(c.km_servico)} km</span>
                      </div>
                    </div>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                  </div>
                  <div class="modal-body p-4">
                    <div class="modal-section-card mb-3">
                      <div class="d-flex justify-content-between align-items-center pb-3 mb-3 border-bottom border-custom">
                        <div>
                          <span class="modal-field-label mb-0">Valor Total</span>
                          <span class="fw-bold text-accent" style="font-size:1.35rem;">R$ ${fmtMoeda(c.valor)}</span>
                        </div>
                        <span class="badge bg-custom-dark border border-custom text-white px-3 py-2" style="font-size: 0.74rem;">
                          <i class="fa-solid fa-gauge-high text-accent me-1"></i> ${fmtKM(c.km_servico)} km
                        </span>
                      </div>
                      <div class="row g-3">
                        <div class="col-6">
                          <span class="modal-field-label mb-1">Oficina</span>
                          <span class="fw-semibold text-white" style="font-size: 0.82rem;">${escapeHtml(c.oficina || "-")}</span>
                        </div>
                        <div class="col-6">
                          <span class="modal-field-label mb-1">Mecânico</span>
                          <span class="fw-semibold text-white" style="font-size: 0.82rem;">${escapeHtml(c.mecanico || "-")}</span>
                        </div>
                      </div>
                    </div>

                    <div class="modal-section-card mb-3">
                      <span class="modal-field-label">Serviço Realizado</span>
                      <div class="text-white" style="font-size: 0.82rem; line-height: 1.55;">
                        ${escapeHtml(c.servico || "").replace(/\n/g, "<br>")}
                      </div>
                    </div>

                    <div class="modal-section-card">
                      <span class="modal-field-label">Comprovante / Anexo</span>
                      ${anexoHtml}
                    </div>
                  </div>
                  <div class="modal-footer erp-modal-footer d-flex gap-2">
                    <button class="btn btn-sm btn-outline-secondary flex-grow-1 text-white py-2" data-bs-dismiss="modal">Fechar</button>
                    <button class="btn btn-sm btn-warning fw-bold text-dark px-3 py-2 shadow-sm" data-bs-toggle="modal" data-bs-target="#editarChecklist${c.id}" data-bs-dismiss="modal">
                      <i class="fa-solid fa-pen me-1"></i> Editar
                    </button>
                    <button class="btn btn-sm btn-danger px-3 py-2 shadow-sm" data-bs-toggle="modal" data-bs-target="#excluirChecklist${c.id}" data-bs-dismiss="modal" title="Excluir">
                      <i class="fa-solid fa-trash"></i>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          `);

          // Modal Editar Checklist
          modaisDinamicos.push(`
            <div class="modal fade" id="editarChecklist${c.id}" tabindex="-1" data-bs-backdrop="static">
              <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
                <form method="POST" action="/veiculos/checklists/editar/${c.id}" enctype="multipart/form-data" class="modal-content erp-modal shadow-lg" onsubmit="prepararSubmissaoSimples(event, this, 'Manutenção Atualizada!')">
                  <input type="hidden" name="redirect_to" value="/veiculos/${veiculo.id}">
                  <div class="modal-header erp-modal-header">
                    <div class="d-flex align-items-center gap-3">
                      <div class="modal-icon-box icon-warning">
                        <i class="fa-solid fa-pen-to-square"></i>
                      </div>
                      <div>
                        <h6 class="modal-title fw-bold text-white mb-0" style="font-size: 0.9rem;">Editar Manutenção</h6>
                        <span class="text-white-50" style="font-size: 0.72rem;">Atualize os dados do serviço registrado</span>
                      </div>
                    </div>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                  </div>
                  <div class="modal-body p-4">
                    <div class="modal-section-card mb-3">
                      <div class="row g-3">
                        <div class="col-12">
                          <label class="modal-field-label">Serviço Realizado</label>
                          <textarea name="servico" class="form-control form-control-sm" rows="3" required>${escapeHtml(c.servico || "")}</textarea>
                        </div>
                        <div class="col-6">
                          <label class="modal-field-label">Oficina</label>
                          <input type="text" name="oficina" class="form-control form-control-sm" value="${escapeAttr(c.oficina || "")}" required>
                        </div>
                        <div class="col-6">
                          <label class="modal-field-label">Mecânico</label>
                          <input type="text" name="mecanico" class="form-control form-control-sm" value="${escapeAttr(c.mecanico || "")}" required>
                        </div>
                      </div>
                    </div>

                    <div class="modal-section-card mb-3">
                      <div class="row g-2">
                        <div class="col-12 col-md-4">
                          <label class="modal-field-label">Data</label>
                          <input type="date" name="data_servico" class="form-control form-control-sm" value="${toDateInput(c.data_servico)}" required>
                        </div>
                        <div class="col-6 col-md-4">
                          <label class="modal-field-label">KM Serviço</label>
                          <div class="input-group input-group-sm">
                            <input type="text" name="km_servico" class="form-control form-control-sm mask-km" oninput="maskKM(this)" value="${fmtKM(c.km_servico)}" required>
                            <span class="input-group-text">km</span>
                          </div>
                        </div>
                        <div class="col-6 col-md-4">
                          <label class="modal-field-label">Valor Total</label>
                          <div class="input-group input-group-sm">
                            <span class="input-group-text">R$</span>
                            <input type="text" name="valor" class="form-control form-control-sm mask-moeda" oninput="maskMoeda(this)" value="${fmtMoeda(c.valor)}" required>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div class="modal-section-card">
                      <label class="modal-field-label">Substituir Comprovante / Nota (opcional)</label>
                      <input type="file" name="documento" class="form-control form-control-sm" accept=".pdf,image/*">
                    </div>
                  </div>
                  <div class="modal-footer erp-modal-footer d-flex gap-2">
                    <button type="button" class="btn btn-sm btn-outline-secondary text-white flex-grow-1 py-2" data-bs-dismiss="modal">Cancelar</button>
                    <button type="submit" class="btn btn-sm btn-success fw-bold text-dark flex-grow-1 py-2 shadow-sm"><i class="fa-solid fa-check me-1"></i> Salvar Alterações</button>
                  </div>
                </form>
              </div>
            </div>
          `);

          // Modal Excluir Checklist
          modaisDinamicos.push(`
            <div class="modal fade" id="excluirChecklist${c.id}" tabindex="-1" data-bs-backdrop="static">
              <div class="modal-dialog modal-sm modal-dialog-centered">
                <form method="POST" action="/veiculos/checklists/excluir/${c.id}" class="modal-content erp-modal shadow-lg" onsubmit="prepararSubmissaoSimples(event, this, 'Manutenção Excluída!')">
                  <input type="hidden" name="redirect_to" value="/veiculos/${veiculo.id}">
                  <div class="modal-header erp-modal-header">
                    <div class="d-flex align-items-center gap-2">
                      <div class="modal-icon-box icon-danger">
                        <i class="fa-solid fa-trash-can"></i>
                      </div>
                      <h6 class="modal-title fw-bold text-white mb-0" style="font-size: 0.9rem;">Excluir Manutenção</h6>
                    </div>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                  </div>
                  <div class="modal-body p-4 text-center">
                    <p class="text-white-50 mb-0" style="font-size:0.82rem; line-height: 1.5;">
                      Deseja excluir este registro do histórico?<br>
                      <span class="text-danger" style="font-size: 0.74rem;">Esta ação não pode ser desfeita.</span>
                    </p>
                  </div>
                  <div class="modal-footer erp-modal-footer d-flex gap-2">
                    <button type="button" class="btn btn-sm btn-outline-secondary flex-grow-1 text-white py-2" data-bs-dismiss="modal">Cancelar</button>
                    <button type="submit" class="btn btn-sm btn-danger fw-bold flex-grow-1 py-2 shadow-sm">Excluir</button>
                  </div>
                </form>
              </div>
            </div>
          `);

          const badgeAnexoMini = c.documento
            ? `<span class="text-info" title="Possui documento em anexo"><i class="fa-solid fa-paperclip me-1"></i>Anexo</span>`
            : "";

          const badgePreventivaMini = isManutencaoPreventiva(c.servico)
            ? `<span class="text-warning" title="Classificada como manutenção preventiva"><i class="fa-solid fa-oil-can me-1"></i>Preventiva</span>`
            : "";

          return `
            <div
              class="chk-item lesson-row d-flex align-items-center justify-content-between gap-3 mb-2"
              style="cursor: pointer;"
              data-bs-toggle="modal"
              data-bs-target="#detalheChecklist${c.id}"
              data-servico="${escapeAttr((c.servico || "").toLowerCase())}"
              data-oficina="${escapeAttr((c.oficina || "").toLowerCase())}"
              data-mecanico="${escapeAttr((c.mecanico || "").toLowerCase())}"
              data-data="${escapeAttr(fmtData(c.data_servico).toLowerCase())}"
              data-valor="${escapeAttr(String(c.valor || "").toLowerCase())}"
              data-km="${escapeAttr(String(c.km_servico || "").toLowerCase())}"
            >
              <div class="d-flex align-items-center gap-3 flex-grow-1" style="min-width: 0;">
                <div class="lesson-index flex-shrink-0">${String(numeroRegistro).padStart(2, "0")}</div>
                <div class="text-truncate flex-grow-1" style="min-width: 0;">
                  <span class="d-block fw-semibold text-truncate text-white" style="font-size: 0.86rem;">${escapeHtml(servicoTitulo)}</span>
                  <div class="d-flex flex-wrap align-items-center gap-3 text-muted mt-1" style="font-size: 0.72rem;">
                    <span><i class="fa-regular fa-calendar me-1 text-accent"></i> ${fmtData(c.data_servico)}</span>
                    <span><i class="fa-solid fa-wrench me-1"></i> ${escapeHtml(c.oficina || "-")}</span>
                    <span><i class="fa-solid fa-user-gear me-1"></i> ${escapeHtml(c.mecanico || "-")}</span>
                    <span><i class="fa-solid fa-gauge-high me-1"></i> ${fmtKM(c.km_servico)} km</span>
                    ${badgePreventivaMini}
                    ${badgeAnexoMini}
                  </div>
                </div>
              </div>
              <div class="d-flex align-items-center gap-3 flex-shrink-0">
                <span class="badge bg-success bg-opacity-10 text-accent border border-success border-opacity-25 px-2 py-1" style="font-size: 0.74rem;">
                  R$ ${fmtMoeda(c.valor)}
                </span>
                <i class="fa-solid fa-chevron-right text-muted" style="font-size: 0.75rem;"></i>
              </div>
            </div>
          `;
        })
        .join("")
    : `<div class="text-center text-muted p-5 bg-custom-darker rounded border border-custom" style="font-size:0.8rem;"><i class="fa-solid fa-inbox mb-2 fa-2x opacity-25 d-block"></i>Nenhum registro de manutenção para este veículo.</div>`;

  // Mini lista de alertas urgentes no card lateral (sticky)
  const resumoUrgentesLateral = alertasCriticos.length
    ? `
      <div class="mt-3 pt-3 border-top border-custom">
        <span class="text-uppercase fw-bold d-block mb-2" style="font-size: 0.65rem; letter-spacing: 0.6px; color: rgba(255,255,255,0.55);">
          <i class="fa-solid fa-bell text-warning me-1"></i> Atenção Prioritária
        </span>
        <div class="d-flex flex-column gap-2">
          ${alertasCriticos
            .slice(0, 4)
            .map((a) => {
              const isVenc = a.status === "vencido";
              const detalhe =
                a.usa_km && a.status_km === a.status
                  ? a.km_restante <= 0
                    ? `Passou ${fmtKM(Math.abs(a.km_restante))} km`
                    : `Faltam ${fmtKM(a.km_restante)} km`
                  : a.dias_restantes <= 0
                  ? `Atrasado ${Math.abs(a.dias_restantes)}d`
                  : `Faltam ${a.dias_restantes}d`;
              return `
                <div class="d-flex align-items-center justify-content-between p-2 rounded bg-custom-darker border ${isVenc ? "border-danger border-opacity-50" : "border-warning border-opacity-50"}" style="cursor: pointer;" data-bs-toggle="modal" data-bs-target="#registrarTrocaAlerta${a.id}">
                  <div class="text-truncate me-2" style="min-width: 0;">
                    <div class="text-white fw-semibold text-truncate" style="font-size: 0.74rem;">${escapeHtml(a.item)}</div>
                    <small class="${isVenc ? "text-danger" : "text-warning"}" style="font-size: 0.66rem;">${detalhe}</small>
                  </div>
                  <i class="fa-solid fa-rotate text-white-50" style="font-size: 0.72rem;" title="Registrar troca"></i>
                </div>
              `;
            })
            .join("")}
        </div>
      </div>
    `
    : "";

  const opcoesManutencoesAlerta = checklists.length
    ? checklists
        .map((c) => {
          const itemLimpo = String(c.servico || "Manutenção").replace(/\s+/g, " ").trim().slice(0, 120);
          const resumo = itemLimpo.length > 55 ? `${itemLimpo.slice(0, 55)}…` : itemLimpo;
          const dataFmt = fmtData(c.data_servico);
          const kmFmt = fmtKM(c.km_servico);
          return `<option value="${escapeAttr(itemLimpo)}" data-km="${Number(c.km_servico || 0)}" data-data="${toDateInput(c.data_servico)}">${escapeHtml(resumo)} — ${dataFmt} (${kmFmt} km)</option>`;
        })
        .join("")
    : "";

  const menuHTML = menuLateral(usuario, "/veiculos");

  return `
  <!DOCTYPE html>
  <html lang="pt-br">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <title>${escapeHtml(veiculo.marca)} ${escapeHtml(veiculo.modelo)} | Ecoflow</title>
    <link rel="icon" type="image/x-icon" href="/img/favicon.ico">
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <style>
      ::-webkit-scrollbar { width: 5px; height: 5px; }
      ::-webkit-scrollbar-track { background: transparent; }
      ::-webkit-scrollbar-thumb { background: rgba(8, 192, 104, 0.3); border-radius: 10px; }
      ::-webkit-scrollbar-thumb:hover { background: rgba(8, 192, 104, 0.7); }
      html, body, .content, .table-responsive, .modal-body, .offcanvas-body { scrollbar-width: thin; scrollbar-color: rgba(8, 192, 104, 0.3) transparent; }

      body { display: flex; height: 100vh; margin: 0; background-color: #1f1f1f; color: #ffffff; font-family: 'Segoe UI', sans-serif; }
      .sidebar { width: 240px; background-color: #1f1f1f; border-right: 1px solid rgba(255,255,255,0.05); color: white; padding: 20px; display: flex; flex-direction: column; }
      .content { flex: 1; padding: 0; overflow-y: auto; position: relative; background-color: #1f1f1f; }

      .bg-custom-dark { background-color: #262626 !important; }
      .bg-custom-darker { background-color: #202020 !important; }
      .border-custom { border-color: rgba(255,255,255,0.08) !important; border-width: 1px; }
      .text-accent { color: #08c068 !important; }
      .text-dark { color: #ffffff !important; }
      .text-muted { color: rgba(255,255,255,0.52) !important; }

      .btn-primary, .btn-success { background-color: #08c068; border-color: #08c068; color: #1f1f1f; }
      .btn-primary:hover, .btn-success:hover, .btn-primary:active, .btn-success:active { background-color: #06a055 !important; border-color: #06a055 !important; color: #ffffff !important; }
      .btn-outline-primary, .btn-outline-success { color: #08c068; border-color: #08c068; }
      .btn-outline-primary:hover, .btn-outline-success:hover { background-color: #08c068; color: #1f1f1f; border-color: #08c068; }
      .btn-outline-secondary { color: rgba(255,255,255,0.72); border-color: rgba(255,255,255,0.2); }
      .btn-outline-secondary:hover { background-color: rgba(255,255,255,0.1); color: #fff; border-color: rgba(255,255,255,0.35); }

      .form-control, .form-select, .input-group-text {
        background-color: #1c1c1c;
        border: 1px solid rgba(255,255,255,0.11);
        color: #fff;
        font-size: 0.8rem;
      }
      .form-control:focus, .form-select:focus {
        background-color: #222222;
        border-color: #08c068;
        color: #fff;
        box-shadow: 0 0 0 0.2rem rgba(8, 192, 104, 0.22);
      }
      .form-control::placeholder { color: rgba(255,255,255,0.34) !important; }
      .input-group-text { background-color: #242424; color: rgba(255,255,255,0.6); }
      #switchRemoverPreventivas {
        background-color: #2b2b2b;
        border-color: rgba(255,255,255,0.22);
      }
      #switchRemoverPreventivas:checked {
        background-color: #08c068;
        border-color: #08c068;
      }
      #switchRemoverPreventivas:focus {
        box-shadow: 0 0 0 0.2rem rgba(8, 192, 104, 0.22);
      }

      /* =====================================================================
         HERO ESTILO PÁGINA DE DESCRIÇÃO DE CURSO (PARALLAX POR TRÁS)
      ===================================================================== */
      .vehicle-hero {
        position: sticky;
        top: 0;
        z-index: 1;
        overflow: hidden;
        padding: 24px 32px 48px 32px;
        background: linear-gradient(
          180deg,
          #0c3322 0%,
          #122b20 32%,
          #19231f 68%,
          #1f1f1f 100%
        );
        border-bottom: 1px solid rgba(255,255,255,0.04);
      }

      .vehicle-hero::before {
        content: "";
        position: absolute;
        top: -120px;
        right: 4%;
        width: 620px;
        height: 460px;
        background: radial-gradient(circle, rgba(8, 192, 104, 0.3) 0%, rgba(8, 192, 104, 0.06) 45%, transparent 72%);
        pointer-events: none;
        z-index: 0;
      }

      .vehicle-hero-inner {
        position: relative;
        z-index: 2;
        max-width: 1320px;
        margin: 0 auto;
        will-change: transform, opacity;
      }

      .hero-kicker {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 0.7rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 1px;
        color: #08c068;
        background: rgba(8, 192, 104, 0.12);
        border: 1px solid rgba(8, 192, 104, 0.3);
        padding: 4px 10px;
        border-radius: 6px;
      }

      .hero-title {
        font-size: clamp(1.85rem, 3.2vw, 2.7rem);
        font-weight: 800;
        letter-spacing: -0.6px;
        line-height: 1.1;
        color: #ffffff;
      }

      /* Placa Mercosul no Hero */
      .placa-mercosul-hero {
        display: inline-flex;
        flex-direction: column;
        overflow: hidden;
        border-radius: 4px;
        border: 1.5px solid rgba(255,255,255,0.28);
        background: #f4f6f8;
        min-width: 112px;
        text-align: center;
        line-height: 1;
      }
      .placa-mercosul-hero .placa-faixa {
        background: #0038a8;
        color: #ffffff;
        font-size: 0.48rem;
        font-weight: 800;
        letter-spacing: 1.2px;
        padding: 3px 8px;
      }
      .placa-mercosul-hero .placa-codigo {
        color: #111111;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.88rem;
        font-weight: 900;
        letter-spacing: 1.4px;
        padding: 4px 10px;
      }

      .hero-meta-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px;
        margin-top: 16px;
      }

      .hero-pill {
        display: inline-flex;
        align-items: center;
        font-size: 0.76rem;
        font-weight: 600;
        padding: 5px 11px;
        border-radius: 6px;
        border: 1px solid rgba(255,255,255,0.12);
        background: rgba(0, 0, 0, 0.28);
        color: #ffffff;
        backdrop-filter: blur(6px);
      }

      .hero-pill-km {
        background: rgba(8, 192, 104, 0.16);
        border-color: rgba(8, 192, 104, 0.45);
        color: #7ef2b6;
      }

      .hero-pill-ok {
        background: rgba(8, 192, 104, 0.14);
        border-color: rgba(8, 192, 104, 0.4);
        color: #08c068;
      }

      .hero-pill-warning {
        background: rgba(255, 193, 7, 0.14);
        border-color: rgba(255, 193, 7, 0.45);
        color: #ffc107;
      }

      .hero-pill-danger {
        background: rgba(220, 53, 69, 0.18);
        border-color: rgba(220, 53, 69, 0.55);
        color: #ff6b7a;
      }

      /* Destaque GRANDE do Veículo PNG + Veículos de fundo estilo slider */
      .vehicle-png-stage {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 310px;
        padding: 8px 0 22px 0;
      }

      .vehicle-png-stage::after {
        content: "";
        position: absolute;
        bottom: 6px;
        left: 50%;
        transform: translateX(-50%);
        width: 74%;
        height: 32px;
        background: radial-gradient(ellipse at center, rgba(0, 0, 0, 0.82) 0%, rgba(8, 192, 104, 0.16) 45%, transparent 75%);
        filter: blur(7px);
        pointer-events: none;
        z-index: 4;
      }

      .vehicle-png-stage.sem-foto::after {
        display: none;
      }

      .vehicle-hero-png {
        position: relative;
        z-index: 5;
        width: 100%;
        max-width: 560px;
        max-height: 340px;
        object-fit: contain;
        pointer-events: none;
        filter: drop-shadow(0 24px 30px rgba(0, 0, 0, 0.82));
      }

      .hero-bg-vehicle {
        position: absolute;
        top: 50%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-decoration: none;
        transition: opacity 0.25s ease, filter 0.25s ease;
      }

      .hero-bg-vehicle.pos-prev,
      .hero-bg-vehicle.pos-next {
        width: 48%;
        max-width: 300px;
        z-index: 2;
        opacity: 0.34;
        filter: brightness(0.6) saturate(0.75) blur(0.4px);
      }

      .hero-bg-vehicle.pos-prev {
        left: -6%;
        transform: translateY(-58%) scale(0.8);
      }

      .hero-bg-vehicle.pos-next {
        right: -6%;
        transform: translateY(-58%) scale(0.8);
      }

      .hero-bg-vehicle.pos-prev:hover,
      .hero-bg-vehicle.pos-next:hover {
        opacity: 0.85;
        filter: brightness(0.96) saturate(1);
        z-index: 3;
      }

      .hero-bg-vehicle.pos-prev-2,
      .hero-bg-vehicle.pos-next-2 {
        width: 36%;
        max-width: 210px;
        z-index: 1;
        opacity: 0.15;
        filter: brightness(0.45) saturate(0.6) blur(1px);
      }

      .hero-bg-vehicle.pos-prev-2 {
        left: -14%;
        transform: translateY(-64%) scale(0.64);
      }

      .hero-bg-vehicle.pos-next-2 {
        right: -14%;
        transform: translateY(-64%) scale(0.64);
      }

      .hero-bg-vehicle.pos-prev-2:hover,
      .hero-bg-vehicle.pos-next-2:hover {
        opacity: 0.45;
        filter: brightness(0.8) saturate(0.9);
      }

      .hero-bg-vehicle-img {
        width: 100%;
        max-height: 175px;
        object-fit: contain;
        filter: drop-shadow(0 12px 16px rgba(0, 0, 0, 0.72));
      }

      .hero-bg-vehicle-empty {
        width: 130px;
        height: 85px;
        border-radius: 8px;
        border: 1px dashed rgba(255, 255, 255, 0.16);
        background: rgba(0, 0, 0, 0.25);
        display: flex;
        align-items: center;
        justify-content: center;
        color: rgba(255, 255, 255, 0.35);
        font-size: 2rem;
      }

      .hero-bg-vehicle-label {
        margin-top: 6px;
        display: inline-flex;
        align-items: center;
        max-width: 150px;
        padding: 3px 9px;
        border-radius: 5px;
        background: rgba(0, 0, 0, 0.55);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: rgba(255, 255, 255, 0.85);
        font-size: 0.66rem;
        font-weight: 600;
        backdrop-filter: blur(4px);
      }

      .hero-bg-vehicle:hover .hero-bg-vehicle-label {
        border-color: rgba(8, 192, 104, 0.55);
        color: #7ef2b6;
      }

      .vehicle-hero-empty {
        position: relative;
        z-index: 5;
        width: 100%;
        max-width: 440px;
        height: 220px;
        border-radius: 8px;
        border: 1px dashed rgba(255, 255, 255, 0.14);
        background: rgba(0, 0, 0, 0.18);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 10px;
        color: rgba(255, 255, 255, 0.3);
      }

      .vehicle-hero-empty i {
        font-size: 3.4rem;
      }

      .vehicle-hero-empty span {
        font-size: 0.78rem;
        font-weight: 600;
      }

      /* =====================================================================
         CORPO PRINCIPAL (SOBREPÕE O HERO COM EFEITO PARALLAX)
      ===================================================================== */
      .course-body-sheet {
        position: relative;
        z-index: 10;
        background-color: #1f1f1f;
        margin-top: -16px;
        padding-top: 24px;
        border-top: 1px solid rgba(255,255,255,0.06);
        box-shadow: 0 -24px 48px rgba(0, 0, 0, 0.65);
      }

      .course-body-container {
        max-width: 1320px;
        margin: 0 auto;
        padding: 0 32px 36px 32px;
        position: relative;
        z-index: 11;
      }

      .section-box {
        background-color: #262626;
        border: 1px solid rgba(255,255,255,0.06);
        border-radius: 8px;
        padding: 22px;
        box-shadow: 0 8px 24px rgba(0,0,0,0.22);
      }

      .section-heading {
        font-size: 0.98rem;
        font-weight: 700;
        color: #ffffff;
        margin-bottom: 2px;
      }

      .alert-module-card {
        background-color: #202020;
        border: 1px solid rgba(255,255,255,0.07);
        border-radius: 6px;
        padding: 14px 16px;
        transition: background-color 0.18s ease;
      }

      .alert-module-card:hover {
        background-color: #242424;
      }

      .lesson-row {
        background-color: #202020;
        border: 1px solid rgba(255,255,255,0.06);
        border-left: 3px solid #08c068;
        border-radius: 6px;
        padding: 12px 16px;
        transition: background-color 0.18s ease, border-color 0.18s ease;
      }

      .lesson-row:hover {
        background-color: #2b2b2b;
        border-color: rgba(8, 192, 104, 0.35);
      }

      .lesson-index {
        width: 30px;
        height: 30px;
        border-radius: 6px;
        background: rgba(8, 192, 104, 0.12);
        border: 1px solid rgba(8, 192, 104, 0.25);
        color: #08c068;
        font-weight: 700;
        font-size: 0.72rem;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .course-sticky-card {
        position: sticky;
        top: 20px;
        background-color: #262626;
        border: 1px solid rgba(255,255,255,0.08);
        border-radius: 8px;
        padding: 22px;
        box-shadow: 0 12px 30px rgba(0,0,0,0.32);
      }

      .spec-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 8px 0;
        border-bottom: 1px solid rgba(255,255,255,0.06);
        font-size: 0.78rem;
      }
      .spec-row:last-child { border-bottom: none; }

      /* =====================================================================
         MODAIS (BORDAS PADRÃO E FUNDO SÓLIDO SEM DEGRADÊ)
      ===================================================================== */
      .erp-modal {
        border-radius: 8px;
        border: 1px solid rgba(255,255,255,0.1);
        background-color: #262626;
        color: #fff;
        box-shadow: 0 16px 40px rgba(0,0,0,0.6);
        overflow: hidden;
      }
      .erp-modal-header {
        padding: 14px 20px;
        border-bottom: 1px solid rgba(255,255,255,0.08);
        background-color: #1f1f1f;
      }
      .erp-modal-footer {
        padding: 12px 20px;
        background-color: #1f1f1f;
        border-top: 1px solid rgba(255,255,255,0.08);
      }
      .modal-icon-box {
        width: 34px;
        height: 34px;
        border-radius: 6px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 0.9rem;
        flex-shrink: 0;
        background: rgba(8, 192, 104, 0.14);
        border: 1px solid rgba(8, 192, 104, 0.35);
        color: #08c068;
      }
      .modal-icon-box.icon-warning {
        background: rgba(255, 193, 7, 0.14);
        border-color: rgba(255, 193, 7, 0.38);
        color: #ffc107;
      }
      .modal-icon-box.icon-danger {
        background: rgba(220, 53, 69, 0.16);
        border-color: rgba(220, 53, 69, 0.42);
        color: #ff6b7a;
      }
      .modal-section-card {
        background-color: #1f1f1f;
        border: 1px solid rgba(255,255,255,0.07);
        border-radius: 6px;
        padding: 14px;
      }
      .modal-field-label {
        display: block;
        font-size: 0.67rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.45px;
        color: rgba(255,255,255,0.56);
        margin-bottom: 5px;
      }

      .toast { transform: translateX(120%); transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1), opacity 0.4s ease !important; }
      .toast.showing, .toast.show { transform: translateX(0); }
      .toast-timer { height: 4px; background: #08c068; width: 100%; position: absolute; bottom: 0; left: 0; transform-origin: left; }
      @keyframes shrinkToast { from { width: 100%; } to { width: 0%; } }

      .modal.fade .modal-dialog { transform: scale(0.92) translateY(20px); transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1) !important; }
      .modal.show .modal-dialog { transform: scale(1) translateY(0); }

      /* Loading Overlay */
      .apple-spinner { display: inline-block; width: 26px; height: 26px; position: relative; }
      .apple-spinner div { transform-origin: 13px 13px; animation: apple-spinner 1.2s linear infinite; }
      .apple-spinner div:after { content: " "; display: block; position: absolute; top: 0; left: 12px; width: 2.5px; height: 6.5px; border-radius: 20%; background: #08c068; }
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
      @keyframes apple-spinner { 0% { opacity: 1; } 100% { opacity: 0.15; } }

      #loadingOverlayDetalhes {
        position: fixed;
        inset: 0;
        background: rgba(18, 18, 18, 0.55);
        backdrop-filter: blur(2px);
        z-index: 2000;
        display: none;
        align-items: center;
        justify-content: center;
      }

      @media (max-width: 991.98px) {
        .course-sticky-card { position: static; }
      }

      @media (max-width: 767.98px) {
        body { flex-direction: column; }
        .sidebar { display: none; }
        .content { width: 100%; }
        .vehicle-hero { padding: 18px 16px 34px 16px; }
        .course-body-sheet { margin-top: -10px; padding-top: 18px; }
        .course-body-container { padding: 0 16px 24px 16px; }
        .vehicle-png-stage { min-height: 225px; }
        .vehicle-hero-png { max-width: 82%; max-height: 220px; }
        .hero-bg-vehicle.pos-prev,
        .hero-bg-vehicle.pos-next {
          width: 44%;
          max-width: 165px;
          opacity: 0.28;
        }
        .hero-bg-vehicle.pos-prev { left: -4%; transform: translateY(-56%) scale(0.76); }
        .hero-bg-vehicle.pos-next { right: -4%; transform: translateY(-56%) scale(0.76); }
        .hero-bg-vehicle.pos-prev-2,
        .hero-bg-vehicle.pos-next-2 { display: none; }
        .hero-bg-vehicle-img { max-height: 115px; }
        .hero-bg-vehicle-label { font-size: 0.58rem; padding: 2px 6px; }
      }
      .offcanvas { background-color: #1f1f1f !important; }
    </style>
  </head>
  <body>

    <div id="loadingOverlayDetalhes">
      <div class="d-flex flex-column align-items-center bg-custom-darker p-4 rounded border border-custom shadow-lg">
        <div class="apple-spinner">
          <div></div><div></div><div></div><div></div><div></div><div></div>
          <div></div><div></div><div></div><div></div><div></div><div></div>
        </div>
        <span class="text-white-50 mt-2" style="font-size: 0.78rem;">Atualizando...</span>
      </div>
    </div>

    <div class="sidebar d-none d-md-flex">
      <div class="text-center mb-4 mt-2">
        <img src="/img/logo-branca.png" alt="Logo da Empresa" class="img-fluid" style="max-width:130px;">
      </div>
      <div class="flex-grow-1">
        ${menuHTML}
      </div>
    </div>

    <div class="offcanvas offcanvas-start text-white" tabindex="-1" id="sidebarMenu">
      <div class="offcanvas-header border-bottom border-custom">
        <h5 class="offcanvas-title ms-2" style="font-size: 0.9rem;"><i class="fa-solid fa-bars text-muted me-2"></i> Menu</h5>
        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="offcanvas"></button>
      </div>
      <div class="offcanvas-body">
        <div class="text-center mb-4 mt-2">
          <img src="/img/logo.png" alt="Logo da Empresa" class="img-fluid" style="max-width:140px;">
        </div>
        ${menuHTML}
        <hr class="border-custom mt-4">
        <a href="/logout" class="text-danger mt-2" style="font-size: 0.85rem;"><i class="fas fa-sign-out-alt me-2"></i>Sair do Sistema</a>
      </div>
    </div>

    <div class="content">
      <!-- HERO SECTION COM DEGRADÊ DE CIMA PARA BAIXO + VEÍCULO PNG EM DESTAQUE GRANDE -->
      <section class="vehicle-hero">
        <div class="vehicle-hero-inner">
          <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
            <div class="d-flex align-items-center gap-2">
              <button class="btn btn-sm btn-outline-secondary border-custom d-md-none" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebarMenu">
                <i class="fa-solid fa-bars text-white"></i>
              </button>
              <a href="/veiculos" class="btn btn-sm btn-outline-secondary border-custom text-white px-3" style="background: rgba(0,0,0,0.25);">
                <i class="fa-solid fa-arrow-left me-1"></i> Frota de Veículos
              </a>
              <span class="text-white-50 d-none d-sm-inline" style="font-size: 0.75rem;">
                / ${escapeHtml(veiculo.marca)} ${escapeHtml(veiculo.modelo)}
              </span>
            </div>

            <div class="d-flex align-items-center gap-2">
              <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-warning px-3" style="background: rgba(0,0,0,0.25);" data-bs-toggle="modal" data-bs-target="#editarVeiculoModal">
                <i class="fa-solid fa-pen me-1"></i> Editar Veículo
              </button>
            </div>
          </div>

          <div class="row g-4 align-items-center">
            <!-- Coluna de Informações Principais -->
            <div class="col-12 col-lg-5 order-2 order-lg-1">
              <span class="hero-kicker mb-3">
                <i class="fa-solid fa-car-side"></i> Ficha de Manutenção
              </span>

              <h1 class="hero-title mb-2">
                ${escapeHtml(veiculo.marca)} ${escapeHtml(veiculo.modelo)}
              </h1>

              <div class="hero-meta-bar">
                ${placaHeroHtml}
                <span class="hero-pill">
                  <i class="fa-regular fa-calendar me-1 text-accent"></i> Ano ${veiculo.ano}
                </span>
                <span class="hero-pill hero-pill-km">
                  <i class="fa-solid fa-gauge-high me-1"></i> ${fmtKM(veiculo.km)} km
                </span>
                ${statusGeralHero}
              </div>

              <div class="d-flex flex-wrap gap-2 mt-4">
                <button type="button" class="btn btn-sm btn-success fw-bold text-dark px-3 py-2 shadow-sm" style="font-size: 0.8rem;" data-bs-toggle="modal" data-bs-target="#novoChecklistModal">
                  <i class="fa-solid fa-plus me-1"></i> Lançar Manutenção
                </button>
                <button type="button" class="btn btn-sm btn-outline-success fw-bold px-3 py-2" style="font-size: 0.8rem; background: rgba(8,192,104,0.08);" data-bs-toggle="modal" data-bs-target="#novoAlertaModal">
                  <i class="fa-solid fa-bell me-1"></i> Novo Alerta
                </button>
                <button type="button" class="btn btn-sm btn-outline-secondary text-white px-3 py-2" style="font-size: 0.8rem; background: rgba(0,0,0,0.22);" data-bs-toggle="modal" data-bs-target="#atualizarKmModal">
                  <i class="fa-solid fa-gauge-high me-1 text-accent"></i> Atualizar KM
                </button>
              </div>
            </div>

            <!-- Coluna do Veículo PNG em Destaque Grande + Fundo estilo Slider -->
            <div class="col-12 col-lg-7 order-1 order-lg-2">
              <div class="vehicle-png-stage ${temFotoHero ? "" : "sem-foto"}">
                ${fundoSliderVeiculosHtml}
                ${midiaHeroHtml}
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- CONTEÚDO EM 2 COLUNAS (SOBREPOSIÇÃO PARALLAX) -->
      <div class="course-body-sheet">
        <div class="course-body-container">
          <div class="row g-4">

          <!-- COLUNA PRINCIPAL (ALERTAS + HISTÓRICO DE MANUTENÇÃO) -->
          <div class="col-12 col-lg-8 d-flex flex-column gap-4">

            <!-- SEÇÃO 1: ALERTAS PREVENTIVOS -->
            <div class="section-box">
              <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <div>
                  <h2 class="section-heading">
                    <i class="fa-solid fa-bell text-warning me-2"></i> Alertas de Troca Preventiva
                  </h2>
                  <span class="text-muted" style="font-size: 0.74rem;">
                    Controle de óleo, filtros, correia, freios e pneus por KM ou data
                  </span>
                </div>
                <div class="d-flex align-items-center gap-2 flex-wrap">
                  <button type="button" class="btn btn-sm btn-outline-secondary text-white px-3" style="font-size: 0.75rem;" data-bs-toggle="modal" data-bs-target="#modalManutencoesRecorrentes">
                    <i class="fa-solid fa-clock-rotate-left text-accent me-1"></i> Manutenções Recorrentes
                    ${alertasRecorrentes.length > 0 ? `<span class="badge bg-success text-dark ms-1">${alertasRecorrentes.length}</span>` : ""}
                  </button>
                  <button type="button" class="btn btn-sm btn-outline-success fw-bold px-3" style="font-size: 0.75rem;" data-bs-toggle="modal" data-bs-target="#novoAlertaModal">
                    <i class="fa-solid fa-plus me-1"></i> Adicionar Alerta
                  </button>
                </div>
              </div>

              <div class="row g-3">
                ${cardsAlertas}
              </div>
            </div>

            <!-- SEÇÃO 2: HISTÓRICO DE MANUTENÇÃO -->
            <div class="section-box">
              <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <div>
                  <h2 class="section-heading">
                    <i class="fa-solid fa-layer-group text-accent me-2"></i> Histórico de Manutenção
                  </h2>
                  <span class="text-muted" style="font-size: 0.74rem;">
                    ${checklists.length} serviço(s) registrado(s) — clique em qualquer item para abrir detalhes e anexos
                  </span>
                </div>
                <button type="button" class="btn btn-sm btn-success fw-bold text-dark px-3 shadow-sm" style="font-size: 0.75rem;" data-bs-toggle="modal" data-bs-target="#novoChecklistModal">
                  <i class="fa-solid fa-plus me-1"></i> Novo Registro
                </button>
              </div>

              <div class="bg-custom-darker border border-custom rounded p-2 mb-3">
                <div class="row g-2 align-items-center">
                  <div class="col">
                    <div class="input-group input-group-sm">
                      <span class="input-group-text bg-custom-darker border-0"><i class="fa-solid fa-magnifying-glass text-muted"></i></span>
                      <input type="text" id="searchInputDetalhe" class="form-control border-0 ps-0 shadow-none text-white bg-custom-darker" placeholder="Buscar serviço, oficina, mecânico, data, KM ou valor...">
                    </div>
                  </div>
                  <div class="col-auto d-flex gap-2">
                    <button class="btn btn-sm btn-primary text-dark fw-bold px-3" id="searchBtnDetalhe">Buscar</button>
                    <button class="btn btn-sm btn-outline-secondary border-custom text-danger px-3" id="clearBtnDetalhe" title="Limpar busca"><i class="fa-solid fa-eraser"></i></button>
                  </div>
                </div>
              </div>

              <div id="checksListDetalhe">
                ${listaChecks}
              </div>

              <div id="noResultDetalhe" class="d-none">
                <div class="text-center text-muted p-4 bg-custom-darker rounded border border-custom" style="font-size:0.8rem;">
                  <i class="fa-solid fa-magnifying-glass-minus fa-2x mb-2 opacity-25 d-block"></i>
                  Nenhum resultado encontrado na busca.
                </div>
              </div>
            </div>

          </div>

          <!-- COLUNA LATERAL FIXA -->
          <div class="col-12 col-lg-4">
            <div class="course-sticky-card">
              <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                <div style="min-width: 0;">
                  <span id="labelGastoPeriodo" class="text-muted text-uppercase fw-bold d-block" style="font-size: 0.65rem; letter-spacing: 0.7px;">Gastos em ${anoAtual}</span>
                  <div id="valorGastoPeriodo" class="fw-bold text-accent" style="font-size: 1.55rem; line-height: 1.2;">
                    R$ ${fmtMoeda(totalGastoAnoAtual)}
                  </div>
                </div>
                <span id="badgeQtdServicosPeriodo" class="badge bg-custom-darker border border-custom text-white-50 flex-shrink-0" style="font-size: 0.68rem;">
                  ${qtdServicosAnoAtual} serviço(s)
                </span>
              </div>

              ${
                temAnosAnteriores
                  ? `
              <div class="mb-2">
                <select id="selectAnoGastoVeiculo" class="form-select form-select-sm bg-custom-darker border-custom text-white" onchange="atualizarResumoGastos()" aria-label="Selecionar ano das manutenções">
                  <option value="${anoAtual}" selected>${anoAtual} (Ano atual)</option>
                  ${anosAnteriores.map((ano) => `<option value="${ano}">${ano}</option>`).join("")}
                  ${anosAnteriores.length > 1 ? `<option value="anteriores">Todos os anos anteriores</option>` : ""}
                  <option value="todos">Todos os anos</option>
                </select>
              </div>`
                  : ""
              }

              <div class="p-2 px-3 rounded bg-custom-darker border border-custom mb-3">
                <div class="form-check form-switch d-flex align-items-center justify-content-between gap-2 ps-0 mb-0">
                  <label class="form-check-label text-white-50" for="switchRemoverPreventivas" style="font-size: 0.73rem; cursor: pointer;" title="Exclui do cálculo: troca de óleo, filtros, correia dentada, revisão preventiva, alinhamento/balanceamento e fluidos">
                    <i class="fa-solid fa-filter-circle-xmark text-accent me-1"></i> Remover preventivas
                  </label>
                  <input class="form-check-input m-0 flex-shrink-0" type="checkbox" role="switch" id="switchRemoverPreventivas" style="cursor: pointer;" onchange="atualizarResumoGastos()">
                </div>
                <small id="infoPreventivasRemovidas" class="text-muted d-block mt-1" style="font-size: 0.66rem;">
                  Óleo, filtros, correia dentada, revisão...
                </small>
              </div>

              <script type="application/json" id="dadosManutencoesResumo" data-ano-atual="${anoAtual}">${jsonManutencoesResumo}</script>

              <div class="row g-2 mb-3">
                <div class="col-6">
                  <div class="p-2 px-3 rounded bg-custom-darker border ${qtdVencidos > 0 ? "border-danger border-opacity-50" : "border-custom"}">
                    <span class="text-muted d-block" style="font-size: 0.64rem; text-transform: uppercase;">Vencidos</span>
                    <strong class="${qtdVencidos > 0 ? "text-danger" : "text-white"}" style="font-size: 1.15rem;">${qtdVencidos}</strong>
                  </div>
                </div>
                <div class="col-6">
                  <div class="p-2 px-3 rounded bg-custom-darker border ${qtdProximos > 0 ? "border-warning border-opacity-50" : "border-custom"}">
                    <span class="text-muted d-block" style="font-size: 0.64rem; text-transform: uppercase;">Próx. Trocas</span>
                    <strong class="${qtdProximos > 0 ? "text-warning" : "text-white"}" style="font-size: 1.15rem;">${qtdProximos}</strong>
                  </div>
                </div>
              </div>

              <div class="mb-3">
                <div class="spec-row">
                  <span class="text-muted"><i class="fa-solid fa-car me-2 text-accent"></i>Veículo</span>
                  <strong class="text-white text-truncate ms-2">${escapeHtml(veiculo.marca)} ${escapeHtml(veiculo.modelo)}</strong>
                </div>
                <div class="spec-row">
                  <span class="text-muted"><i class="fa-solid fa-id-card me-2 text-accent"></i>Placa</span>
                  <strong class="text-white" style="font-family: ui-monospace, monospace; letter-spacing: 0.8px;">${veiculo.placa ? escapeHtml(veiculo.placa) : "Não informada"}</strong>
                </div>
                <div class="spec-row">
                  <span class="text-muted"><i class="fa-regular fa-calendar me-2 text-accent"></i>Ano</span>
                  <strong class="text-white">${veiculo.ano}</strong>
                </div>
                <div class="spec-row">
                  <span class="text-muted"><i class="fa-solid fa-gauge-high me-2 text-accent"></i>Hodômetro</span>
                  <strong class="text-accent">${fmtKM(veiculo.km)} km</strong>
                </div>
                <div class="spec-row">
                  <span class="text-muted"><i class="fa-solid fa-wrench me-2 text-accent"></i>Última revisão</span>
                  <strong class="text-white">${ultimaManutencao ? fmtData(ultimaManutencao.data_servico) : "Nenhuma"}</strong>
                </div>
                <div class="spec-row">
                  <span class="text-muted"><i class="fa-solid fa-bell me-2 text-accent"></i>Alertas ativos</span>
                  <strong class="text-white">${alertas.length}</strong>
                </div>
                ${
                  veiculo.atualizado_por
                    ? `<div class="spec-row">
                        <span class="text-muted"><i class="fa-solid fa-user-check me-2 text-accent"></i>Atualizado por</span>
                        <span class="text-white-50">${escapeHtml(veiculo.atualizado_por)}</span>
                      </div>`
                    : ""
                }
              </div>

              <div class="d-grid gap-2">
                <button type="button" class="btn btn-sm btn-success fw-bold text-dark py-2 shadow-sm" data-bs-toggle="modal" data-bs-target="#atualizarKmModal">
                  <i class="fa-solid fa-gauge-high me-1"></i> Atualizar Quilometragem
                </button>
                <button type="button" class="btn btn-sm btn-outline-secondary text-white py-2" data-bs-toggle="modal" data-bs-target="#editarVeiculoModal">
                  <i class="fa-solid fa-image me-1 text-warning"></i> Editar Dados / Placa / PNG
                </button>
              </div>

              ${resumoUrgentesLateral}
            </div>
          </div>

          </div>
        </div>
      </div>
    </div>

    <datalist id="sugestoesItensAlerta">
      <option value="Troca de Óleo do Motor">
      <option value="Filtro de Óleo">
      <option value="Filtro de Ar">
      <option value="Filtro de Combustível">
      <option value="Correia Dentada">
      <option value="Pastilha de Freio">
      <option value="Fluido de Freio">
      <option value="Alinhamento e Balanceamento">
      <option value="Rodízio / Troca de Pneus">
      <option value="Bateria">
      <option value="Revisão Geral">
    </datalist>

    <!-- MODAL: NOVO ALERTA DE TROCA -->
    <div class="modal fade" id="novoAlertaModal" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <form method="POST" action="/veiculos/${veiculo.id}/alertas/novo" class="modal-content erp-modal shadow-lg" onsubmit="prepararSubmissaoSimples(event, this, 'Alerta de Troca Criado!')">
          <div class="modal-header erp-modal-header">
            <div class="d-flex align-items-center gap-3">
              <div class="modal-icon-box icon-warning">
                <i class="fa-solid fa-bell"></i>
              </div>
              <div>
                <h6 class="modal-title fw-bold text-white mb-0" style="font-size: 0.9rem;">Novo Alerta de Troca</h6>
                <span class="text-white-50" style="font-size: 0.72rem;">Configure lembretes preventivos por KM ou dia do alerta</span>
              </div>
            </div>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4">
            <div class="modal-section-card mb-3">
              <div class="row g-3">
                <div class="col-12">
                  <label class="modal-field-label">Item de Manutenção</label>
                  <select id="novoAlertaSelectItem" name="item" class="form-select form-select-sm" data-km-veiculo="${Number(veiculo.km || 0)}" data-hoje="${hojeIso}" onchange="selecionarManutencaoAlerta(this)" required>
                    <option value="" disabled selected>${checklists.length ? "Selecione uma manutenção registrada..." : "Nenhuma manutenção registrada (selecione Outro item)"}</option>
                    ${opcoesManutencoesAlerta}
                    <option value="__outro__">+ Outro item (digitar manualmente)</option>
                  </select>
                  <div id="novoAlertaItemCustomWrap" class="d-none mt-2">
                    <input type="text" id="novoAlertaItemCustom" list="sugestoesItensAlerta" class="form-control form-control-sm" placeholder="Ex: Troca de Óleo do Motor" disabled>
                  </div>
                </div>
                <div class="col-12">
                  <label class="modal-field-label">Critério do Alerta</label>
                  <select name="tipo_alerta" class="form-select form-select-sm" onchange="alternarCamposAlerta(this, 'novoAlerta')">
                    <option value="km">Por Quilometragem (KM)</option>
                    <option value="meses">Por Data (Dia do Alerta)</option>
                    <option value="ambos" selected>Por KM ou Data (o que vencer primeiro)</option>
                  </select>
                </div>
              </div>
            </div>

            <div class="modal-section-card mb-3" id="novoAlerta_km">
              <div class="row g-2">
                <div class="col-6">
                  <label class="modal-field-label">Trocar a cada (KM)</label>
                  <div class="input-group input-group-sm">
                    <input type="text" name="intervalo_km" class="form-control form-control-sm mask-km" oninput="maskKM(this)" placeholder="10.000" required>
                    <span class="input-group-text">km</span>
                  </div>
                </div>
                <div class="col-6">
                  <label class="modal-field-label">KM da Última Troca</label>
                  <div class="input-group input-group-sm">
                    <input type="text" id="novoAlertaUltimoKm" name="ultimo_km" class="form-control form-control-sm mask-km" oninput="maskKM(this)" value="${fmtKM(veiculo.km)}" required>
                    <span class="input-group-text">km</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="modal-section-card mb-3" id="novoAlerta_meses">
              <div class="row g-2">
                <div class="col-6">
                  <label class="modal-field-label">Dia do Alerta</label>
                  <input type="date" name="proxima_data" class="form-control form-control-sm" required>
                </div>
                <div class="col-6">
                  <label class="modal-field-label">Data da Última Troca</label>
                  <input type="date" id="novoAlertaUltimaData" name="ultima_data" class="form-control form-control-sm" value="${hojeIso}" required>
                </div>
              </div>
            </div>

            <div class="modal-section-card">
              <label class="modal-field-label">Observação (opcional)</label>
              <input type="text" name="observacao" class="form-control form-control-sm" placeholder="Ex: Óleo 5W30 sintético + filtro">
            </div>
          </div>
          <div class="modal-footer erp-modal-footer d-flex gap-2">
            <button type="button" class="btn btn-sm btn-outline-secondary text-white flex-grow-1 py-2" data-bs-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-success fw-bold text-dark flex-grow-1 py-2 shadow-sm"><i class="fa-solid fa-check me-1"></i> Salvar Alerta</button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL: LANÇAR NOVA MANUTENÇÃO -->
    <div class="modal fade" id="novoChecklistModal" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <form method="POST" action="/veiculos/${veiculo.id}/checklists/novo" enctype="multipart/form-data" class="modal-content erp-modal shadow-lg" onsubmit="prepararSubmissaoSimples(event, this, 'Manutenção Registrada!')">
          <input type="hidden" name="redirect_to" value="/veiculos/${veiculo.id}">
          <div class="modal-header erp-modal-header">
            <div class="d-flex align-items-center gap-3">
              <div class="modal-icon-box">
                <i class="fa-solid fa-wrench"></i>
              </div>
              <div>
                <h6 class="modal-title fw-bold text-white mb-0" style="font-size: 0.9rem;">Lançar Manutenção</h6>
                <span class="text-white-50" style="font-size: 0.72rem;">${escapeHtml(veiculo.marca)} ${escapeHtml(veiculo.modelo)}${veiculo.placa ? ` • ${escapeHtml(veiculo.placa)}` : ""}</span>
              </div>
            </div>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4">
            <div class="modal-section-card mb-3">
              <div class="row g-3">
                <div class="col-12">
                  <label class="modal-field-label">Serviço Realizado</label>
                  <textarea name="servico" class="form-control form-control-sm" rows="3" required placeholder="Descreva os serviços executados e peças trocadas"></textarea>
                </div>
                <div class="col-6">
                  <label class="modal-field-label">Oficina</label>
                  <input type="text" name="oficina" class="form-control form-control-sm" placeholder="Nome da oficina" required>
                </div>
                <div class="col-6">
                  <label class="modal-field-label">Mecânico</label>
                  <input type="text" name="mecanico" class="form-control form-control-sm" placeholder="Responsável" required>
                </div>
              </div>
            </div>

            <div class="modal-section-card mb-3">
              <div class="row g-2">
                <div class="col-12 col-md-4">
                  <label class="modal-field-label">Data</label>
                  <input type="date" name="data_servico" class="form-control form-control-sm" value="${hojeIso}" required>
                </div>
                <div class="col-6 col-md-4">
                  <label class="modal-field-label">KM Serviço</label>
                  <div class="input-group input-group-sm">
                    <input type="text" name="km_servico" class="form-control form-control-sm mask-km" oninput="maskKM(this)" value="${fmtKM(veiculo.km)}" required>
                    <span class="input-group-text">km</span>
                  </div>
                </div>
                <div class="col-6 col-md-4">
                  <label class="modal-field-label">Valor Total</label>
                  <div class="input-group input-group-sm">
                    <span class="input-group-text">R$</span>
                    <input type="text" name="valor" class="form-control form-control-sm mask-moeda" oninput="maskMoeda(this)" placeholder="0,00" required>
                  </div>
                </div>
              </div>
            </div>

            <div class="modal-section-card">
              <label class="modal-field-label">Anexar Nota Fiscal / Comprovante (opcional)</label>
              <input type="file" name="documento" class="form-control form-control-sm" accept=".pdf,image/*">
            </div>
          </div>
          <div class="modal-footer erp-modal-footer d-flex gap-2">
            <button type="button" class="btn btn-sm btn-outline-secondary flex-grow-1 text-white py-2" data-bs-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-success fw-bold text-dark flex-grow-1 py-2 shadow-sm"><i class="fa-solid fa-check me-1"></i> Salvar Manutenção</button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL: ATUALIZAR KM RÁPIDO -->
    <div class="modal fade" id="atualizarKmModal" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-sm modal-dialog-centered">
        <form method="POST" action="/veiculos/${veiculo.id}/atualizar-km" class="modal-content erp-modal shadow-lg" onsubmit="prepararSubmissaoSimples(event, this, 'Quilometragem Atualizada!')">
          <div class="modal-header erp-modal-header">
            <div class="d-flex align-items-center gap-2">
              <div class="modal-icon-box">
                <i class="fa-solid fa-gauge-high"></i>
              </div>
              <div>
                <h6 class="modal-title fw-bold text-white mb-0" style="font-size: 0.9rem;">Atualizar KM</h6>
                <span class="text-white-50" style="font-size: 0.7rem;">Hodômetro atual</span>
              </div>
            </div>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4">
            <div class="modal-section-card">
              <label class="modal-field-label">Quilometragem Atual</label>
              <div class="input-group input-group-sm">
                <input type="text" name="km" class="form-control form-control-sm mask-km fw-bold" oninput="maskKM(this)" value="${fmtKM(veiculo.km)}" required>
                <span class="input-group-text">km</span>
              </div>
              <small class="text-white-50 d-block mt-2" style="font-size: 0.68rem;">
                <i class="fa-solid fa-circle-info text-accent me-1"></i> Alertas por KM são recalculados na hora.
              </small>
            </div>
          </div>
          <div class="modal-footer erp-modal-footer d-flex gap-2">
            <button type="button" class="btn btn-sm btn-outline-secondary flex-grow-1 text-white py-2" data-bs-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-success fw-bold text-dark flex-grow-1 py-2 shadow-sm">Salvar</button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL: EDITAR VEÍCULO -->
    <div class="modal fade" id="editarVeiculoModal" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <form method="POST" action="/veiculos/editar/${veiculo.id}" enctype="multipart/form-data" class="modal-content erp-modal shadow-lg" onsubmit="prepararSubmissaoSimples(event, this, 'Veículo Atualizado!')">
          <input type="hidden" name="redirect_to" value="/veiculos/${veiculo.id}">
          <div class="modal-header erp-modal-header">
            <div class="d-flex align-items-center gap-3">
              <div class="modal-icon-box icon-warning">
                <i class="fa-solid fa-pen-to-square"></i>
              </div>
              <div>
                <h6 class="modal-title fw-bold text-white mb-0" style="font-size: 0.9rem;">Editar Veículo</h6>
                <span class="text-white-50" style="font-size: 0.72rem;">Dados cadastrais, placa e imagem</span>
              </div>
            </div>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4">
            <div class="modal-section-card mb-3">
              <div class="row g-3">
                <div class="col-12 col-md-6">
                  <label class="modal-field-label">Marca</label>
                  <input type="text" name="marca" class="form-control form-control-sm" value="${escapeAttr(veiculo.marca)}" required>
                </div>
                <div class="col-12 col-md-6">
                  <label class="modal-field-label">Modelo</label>
                  <input type="text" name="modelo" class="form-control form-control-sm" value="${escapeAttr(veiculo.modelo)}" required>
                </div>
                <div class="col-12 col-md-4">
                  <label class="modal-field-label">Placa</label>
                  <input type="text" name="placa" class="form-control form-control-sm text-uppercase fw-bold" oninput="maskPlaca(this)" maxlength="8" value="${escapeAttr(veiculo.placa || "")}" placeholder="ABC1D23">
                </div>
                <div class="col-6 col-md-4">
                  <label class="modal-field-label">Ano</label>
                  <input type="number" name="ano" class="form-control form-control-sm" value="${veiculo.ano}" required>
                </div>
                <div class="col-6 col-md-4">
                  <label class="modal-field-label">KM Atual</label>
                  <div class="input-group input-group-sm">
                    <input type="text" name="km" class="form-control form-control-sm mask-km" oninput="maskKM(this)" value="${fmtKM(veiculo.km)}" required>
                    <span class="input-group-text">km</span>
                  </div>
                </div>
              </div>
            </div>
            <div class="modal-section-card">
              <label class="modal-field-label">Atualizar Imagem (PNG sem fundo recomendado)</label>
              <input type="file" name="foto" class="form-control form-control-sm" accept="image/*">
            </div>
          </div>
          <div class="modal-footer erp-modal-footer d-flex gap-2">
            <button type="button" class="btn btn-sm btn-outline-secondary flex-grow-1 text-white py-2" data-bs-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-success text-dark fw-bold flex-grow-1 py-2 shadow-sm"><i class="fa-solid fa-check me-1"></i> Salvar Alterações</button>
          </div>
        </form>
      </div>
    </div>

    ${modalManutencoesRecorrentesHtml}
    ${modaisDinamicos.join("")}

    <div class="toast-container position-fixed bottom-0 end-0 p-4" style="z-index: 2050;">
      <div id="sucessoToast" class="toast shadow-lg border-0 bg-custom-darker text-white overflow-hidden position-relative" style="border: 1px solid rgba(8,192,104,0.3) !important;" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="toast-header bg-transparent border-bottom-0 pb-0 pt-3 px-3 text-white d-flex justify-content-between">
          <div>
            <i class="fa-solid fa-circle-check fs-5 me-2 text-accent"></i>
            <strong class="fs-6" id="sucessoTitulo">Concluído!</strong>
          </div>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast"></button>
        </div>
        <div class="toast-body pt-1 pb-4 px-3 position-relative">
          <p class="text-white mb-0" style="font-size:0.8rem; opacity: 0.8;" id="sucessoSub">Operação realizada com sucesso.</p>
        </div>
        <div class="toast-timer position-absolute bottom-0 start-0" id="sucessoTimer" style="display: none;"></div>
      </div>

      <div id="erroToast" class="toast shadow-lg border-0 bg-custom-darker text-white overflow-hidden position-relative" style="border: 1px solid rgba(220,53,69,0.3) !important;" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="toast-header bg-transparent border-bottom-0 pb-0 pt-3 px-3 text-white d-flex justify-content-between">
          <div>
            <i class="fa-solid fa-circle-xmark fs-5 me-2 text-danger"></i>
            <strong class="fs-6" id="erroTitulo">Erro!</strong>
          </div>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast"></button>
        </div>
        <div class="toast-body pt-1 pb-4 px-3 position-relative">
          <p class="text-white mb-0" style="font-size:0.8rem; opacity: 0.8;" id="erroSub">Ocorreu um erro ao processar.</p>
        </div>
        <div class="toast-timer position-absolute bottom-0 start-0 bg-danger" id="erroTimer" style="display: none; height: 4px;"></div>
      </div>
    </div>

    ${termosHTML}

    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
    <script>
      function mostrarToast(tipo, titulo, mensagem) {
        const toastEl = document.getElementById(tipo === 'sucesso' ? 'sucessoToast' : 'erroToast');
        if (!toastEl) return;

        document.getElementById(tipo === 'sucesso' ? 'sucessoTitulo' : 'erroTitulo').innerText = titulo;
        document.getElementById(tipo === 'sucesso' ? 'sucessoSub' : 'erroSub').innerText = mensagem;

        const timerEl = document.getElementById(tipo === 'sucesso' ? 'sucessoTimer' : 'erroTimer');
        if (timerEl) {
          timerEl.style.display = 'block';
          timerEl.style.animation = 'none';
          timerEl.offsetHeight;
          timerEl.style.animation = 'shrinkToast 5s linear forwards';
        }

        const oldInstance = bootstrap.Toast.getInstance(toastEl);
        if (oldInstance) oldInstance.dispose();
        new bootstrap.Toast(toastEl, { autohide: true, delay: 5000 }).show();
      }

      function maskMoeda(i) {
        let v = i.value.replace(/\\D/g, '');
        if (!v) { i.value = ''; return; }
        v = (v / 100).toFixed(2) + '';
        v = v.replace('.', ',');
        v = v.replace(/(\\d)(?=(\\d{3})+(?!\\d))/g, '$1.');
        i.value = v;
      }

      function maskKM(i) {
        let v = i.value.replace(/\\D/g, '');
        if (!v) { i.value = ''; return; }
        v = v.replace(/(\\d)(?=(\\d{3})+(?!\\d))/g, '$1.');
        i.value = v;
      }

      function maskPlaca(i) {
        let v = i.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
        if (v.length === 7 && /^\\d{4}$/.test(v.slice(3))) {
          v = v.slice(0, 3) + '-' + v.slice(3);
        }
        i.value = v;
      }

      function selecionarManutencaoAlerta(selectEl) {
        if (!selectEl) return;
        const opt = selectEl.options[selectEl.selectedIndex];
        const customWrap = document.getElementById('novoAlertaItemCustomWrap');
        const customInput = document.getElementById('novoAlertaItemCustom');
        const kmInput = document.getElementById('novoAlertaUltimoKm');
        const dataInput = document.getElementById('novoAlertaUltimaData');

        if (selectEl.value === '__outro__') {
          selectEl.removeAttribute('name');
          if (customWrap) customWrap.classList.remove('d-none');
          if (customInput) {
            customInput.disabled = false;
            customInput.required = true;
            customInput.setAttribute('name', 'item');
            customInput.focus();
          }
          if (kmInput) {
            const kmPadrao = Number(selectEl.dataset.kmVeiculo || 0);
            kmInput.value = Number.isFinite(kmPadrao) ? kmPadrao.toLocaleString('pt-BR') : '';
          }
          if (dataInput && selectEl.dataset.hoje) {
            dataInput.value = selectEl.dataset.hoje;
          }
          return;
        }

        selectEl.setAttribute('name', 'item');
        if (customWrap) customWrap.classList.add('d-none');
        if (customInput) {
          customInput.disabled = true;
          customInput.required = false;
          customInput.removeAttribute('name');
          customInput.value = '';
        }

        if (opt && opt.dataset.km !== undefined && kmInput) {
          const kmVal = Number(opt.dataset.km || 0);
          kmInput.value = Number.isFinite(kmVal) ? kmVal.toLocaleString('pt-BR') : '';
        }
        if (opt && opt.dataset.data && dataInput) {
          dataInput.value = opt.dataset.data;
        }
      }

      function alternarCamposAlerta(selectEl, prefixo) {
        const tipo = selectEl.value;
        const blocoKm = document.getElementById(prefixo + '_km');
        const blocoMeses = document.getElementById(prefixo + '_meses');

        if (blocoKm) {
          const mostrarKm = tipo === 'km' || tipo === 'ambos';
          blocoKm.classList.toggle('d-none', !mostrarKm);
          blocoKm.querySelectorAll('input').forEach(inp => inp.required = mostrarKm);
        }
        if (blocoMeses) {
          const mostrarMeses = tipo === 'meses' || tipo === 'ambos';
          blocoMeses.classList.toggle('d-none', !mostrarMeses);
          blocoMeses.querySelectorAll('input').forEach(inp => inp.required = mostrarMeses);
        }
      }

      function toggleRenovarAlerta(alertaId, checked) {
        const blocoData = document.getElementById('blocoProximaDataTroca' + alertaId);
        const avisoRenovar = document.getElementById('avisoRenovarTroca' + alertaId);
        const avisoNaoRenovar = document.getElementById('avisoNaoRenovarTroca' + alertaId);

        if (blocoData) {
          blocoData.classList.toggle('d-none', !checked);
          blocoData.querySelectorAll('input').forEach(inp => inp.required = checked);
        }
        if (avisoRenovar) {
          avisoRenovar.classList.toggle('d-none', !checked);
          avisoRenovar.classList.toggle('d-block', checked);
        }
        if (avisoNaoRenovar) {
          avisoNaoRenovar.classList.toggle('d-none', checked);
          avisoNaoRenovar.classList.toggle('d-block', !checked);
        }
      }

      function toggleCamposHistoricoTroca(alertaId, checked) {
        const bloco = document.getElementById('camposHistTroca' + alertaId);
        if (!bloco) return;
        bloco.classList.toggle('d-none', !checked);
      }

      let isSubmitting = false;

      async function prepararSubmissaoSimples(event, formElement, titleMsg) {
        if (event) event.preventDefault();
        if (!formElement.checkValidity()) {
          formElement.reportValidity();
          return;
        }
        if (isSubmitting) return;

        formElement.querySelectorAll('.mask-moeda').forEach(inp => {
          if (inp.value) inp.value = inp.value.replace(/\\./g, '').replace(',', '.');
        });
        formElement.querySelectorAll('.mask-km').forEach(inp => {
          if (inp.value) inp.value = inp.value.replace(/\\./g, '');
        });

        const modalEl = formElement.closest('.modal');
        if (modalEl) {
          const modal = bootstrap.Modal.getInstance(modalEl) || bootstrap.Modal.getOrCreateInstance(modalEl);
          modal.hide();
        }
        document.querySelectorAll('.modal-backdrop').forEach(b => b.remove());
        document.body.classList.remove('modal-open');
        document.body.style = '';

        const overlay = document.getElementById('loadingOverlayDetalhes');
        if (overlay) overlay.style.display = 'flex';
        isSubmitting = true;

        try {
          let fetchOptions = { method: formElement.method || 'POST' };
          if (formElement.enctype === 'multipart/form-data') {
            fetchOptions.body = new FormData(formElement);
          } else {
            const urlParams = new URLSearchParams();
            const fd = new FormData(formElement);
            for (const [k, v] of fd.entries()) urlParams.append(k, v);
            fetchOptions.headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
            fetchOptions.body = urlParams.toString();
          }

          const response = await fetch(formElement.action, fetchOptions);

          if (response.ok) {
            const html = await response.text();
            const doc = new DOMParser().parseFromString(html, 'text/html');

            const selectAnoAntigo = document.getElementById('selectAnoGastoVeiculo');
            const switchPrevAntigo = document.getElementById('switchRemoverPreventivas');
            const anoSelecionadoAntes = selectAnoAntigo ? selectAnoAntigo.value : null;
            const removerPrevAntes = switchPrevAntigo ? switchPrevAntigo.checked : false;

            const oldContent = document.querySelector('.content');
            const newContent = doc.querySelector('.content');
            if (oldContent && newContent) {
              oldContent.innerHTML = newContent.innerHTML;
            }

            const preservarModais = ['sidebarMenu', 'modalFotoPerfil', 'modalMeuPerfil', 'modalTermos'];
            document.querySelectorAll('.modal').forEach(m => {
              if (!preservarModais.includes(m.id)) m.remove();
            });
            doc.querySelectorAll('.modal').forEach(m => {
              if (!preservarModais.includes(m.id)) document.body.appendChild(m.cloneNode(true));
            });

            const novoSelectAno = document.getElementById('selectAnoGastoVeiculo');
            if (novoSelectAno && anoSelecionadoAntes && Array.from(novoSelectAno.options).some(o => o.value === anoSelecionadoAntes)) {
              novoSelectAno.value = anoSelecionadoAntes;
            }
            const novoSwitchPrev = document.getElementById('switchRemoverPreventivas');
            if (novoSwitchPrev) {
              novoSwitchPrev.checked = removerPrevAntes;
            }

            mostrarToast('sucesso', 'Concluído!', titleMsg);
            initBuscaHistorico();
            initParallaxHero();
            atualizarResumoGastos();
          } else {
            mostrarToast('erro', 'Erro no Servidor', 'Não foi possível salvar os dados.');
          }
        } catch (err) {
          console.error(err);
          mostrarToast('erro', 'Falha de Conexão', 'Verifique sua internet e tente novamente.');
        } finally {
          isSubmitting = false;
          if (overlay) overlay.style.display = 'none';
        }
      }

      function initBuscaHistorico() {
        const input = document.getElementById('searchInputDetalhe');
        const btnSearch = document.getElementById('searchBtnDetalhe');
        const btnClear = document.getElementById('clearBtnDetalhe');
        const list = document.getElementById('checksListDetalhe');
        const noResult = document.getElementById('noResultDetalhe');

        if (!input || !btnSearch || !btnClear || !list) return;

        const doSearch = () => {
          const term = (input.value || '').toLowerCase().trim();
          const items = list.querySelectorAll('.chk-item');
          if (!items.length) return;

          let found = 0;
          items.forEach(el => {
            if (!term) {
              el.classList.remove('d-none');
              found++;
              return;
            }
            const hay =
              (el.dataset.servico || '') + ' ' +
              (el.dataset.oficina || '') + ' ' +
              (el.dataset.mecanico || '') + ' ' +
              (el.dataset.data || '') + ' ' +
              (el.dataset.valor || '') + ' ' +
              (el.dataset.km || '');

            if (hay.indexOf(term) !== -1) {
              el.classList.remove('d-none');
              found++;
            } else {
              el.classList.add('d-none');
            }
          });

          if (noResult) {
            noResult.classList.toggle('d-none', found > 0);
          }
        };

        btnSearch.onclick = (e) => { e.preventDefault(); doSearch(); };
        btnClear.onclick = (e) => {
          e.preventDefault();
          input.value = '';
          list.querySelectorAll('.chk-item').forEach(el => el.classList.remove('d-none'));
          if (noResult) noResult.classList.add('d-none');
        };
        input.onkeydown = (e) => {
          if (e.key === 'Enter') { e.preventDefault(); doSearch(); }
        };
      }

      function initParallaxHero() {
        const contentEl = document.querySelector('.content');
        if (!contentEl) return;

        let ticking = false;
        const aplicarParallax = () => {
          ticking = false;
          const hero = contentEl.querySelector('.vehicle-hero');
          const heroInner = contentEl.querySelector('.vehicle-hero-inner');
          const heroPng = contentEl.querySelector('.vehicle-hero-png');
          if (!hero || !heroInner) return;

          const scrollTop = contentEl.scrollTop;
          const heroHeight = hero.offsetHeight || 400;
          const progress = Math.min(1, Math.max(0, scrollTop / heroHeight));

          heroInner.style.transform =
            'translate3d(0, ' + Math.round(-scrollTop * 0.22) + 'px, 0) scale(' + (1 - progress * 0.04).toFixed(4) + ')';
          heroInner.style.opacity = Math.max(0.12, 1 - progress * 0.85).toFixed(3);

          if (heroPng) {
            heroPng.style.transform = 'translate3d(0, ' + Math.round(scrollTop * 0.1) + 'px, 0)';
          }
        };

        if (!contentEl.dataset.parallaxBound) {
          contentEl.dataset.parallaxBound = '1';
          contentEl.addEventListener('scroll', () => {
            if (!ticking) {
              ticking = true;
              window.requestAnimationFrame(aplicarParallax);
            }
          }, { passive: true });
        }

        aplicarParallax();
      }

      function fmtMoedaFront(n) {
        return Number(n || 0).toLocaleString('pt-BR', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2
        });
      }

      function atualizarResumoGastos() {
        const dadosEl = document.getElementById('dadosManutencoesResumo');
        const labelEl = document.getElementById('labelGastoPeriodo');
        const valorEl = document.getElementById('valorGastoPeriodo');
        const badgeEl = document.getElementById('badgeQtdServicosPeriodo');
        const infoPrevEl = document.getElementById('infoPreventivasRemovidas');
        if (!dadosEl || !valorEl) return;

        let lista = [];
        try {
          lista = JSON.parse(dadosEl.textContent || '[]');
        } catch {
          lista = [];
        }

        const anoAtual = Number(dadosEl.dataset.anoAtual || new Date().getFullYear());
        const selectAno = document.getElementById('selectAnoGastoVeiculo');
        const switchPrev = document.getElementById('switchRemoverPreventivas');

        const periodo = selectAno ? selectAno.value : String(anoAtual);
        const removerPreventivas = Boolean(switchPrev && switchPrev.checked);

        let filtradasPeriodo = [];
        let tituloPeriodo = 'Gastos em ' + anoAtual;

        if (periodo === 'todos') {
          filtradasPeriodo = lista;
          tituloPeriodo = 'Investimento Total';
        } else if (periodo === 'anteriores') {
          filtradasPeriodo = lista.filter(m => m.ano !== null && m.ano < anoAtual);
          tituloPeriodo = 'Gastos (Anos anteriores)';
        } else {
          const anoEscolhido = Number(periodo);
          filtradasPeriodo = lista.filter(m => m.ano === anoEscolhido);
          tituloPeriodo = 'Gastos em ' + anoEscolhido;
        }

        const preventivasNoPeriodo = filtradasPeriodo.filter(m => m.preventiva);
        const consideradas = removerPreventivas
          ? filtradasPeriodo.filter(m => !m.preventiva)
          : filtradasPeriodo;

        const totalExibido = consideradas.reduce((acc, m) => acc + Number(m.valor || 0), 0);
        const totalRemovido = preventivasNoPeriodo.reduce((acc, m) => acc + Number(m.valor || 0), 0);

        if (labelEl) labelEl.textContent = tituloPeriodo;
        valorEl.textContent = 'R$ ' + fmtMoedaFront(totalExibido);
        if (badgeEl) badgeEl.textContent = consideradas.length + ' serviço(s)';

        if (infoPrevEl) {
          if (removerPreventivas) {
            if (preventivasNoPeriodo.length > 0) {
              infoPrevEl.innerHTML =
                '<i class="fa-solid fa-circle-info text-warning me-1"></i>' +
                preventivasNoPeriodo.length + ' preventiva(s) fora do cálculo (-R$ ' + fmtMoedaFront(totalRemovido) + ')';
            } else {
              infoPrevEl.innerHTML =
                '<i class="fa-solid fa-check text-accent me-1"></i>Nenhuma preventiva registrada neste período.';
            }
          } else {
            infoPrevEl.textContent = 'Óleo, filtros, correia dentada, revisão...';
          }
        }
      }

      window.addEventListener('load', () => {
        initBuscaHistorico();
        initParallaxHero();
        atualizarResumoGastos();
      });
    </script>
    <script src="/script/checkLogin.js"></script>
  </body>
  </html>
  `;
}

module.exports = veiculoDetalhes;