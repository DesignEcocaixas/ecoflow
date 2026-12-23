// views/veiculosView.js
const menuLateral = require("./menuLateral");
const termosComponent = require("./termosComponent");

function veiculosView(usuario, veiculos = [], checklistsMap = {}, alertasMap = {}) {
  const termosHTML = termosComponent(usuario);
  const fmtKM = (n) => Number(n || 0).toLocaleString("pt-BR");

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

  const renderPlacaBadge = (placa) => {
    if (!placa) return "";
    return `
      <span class="placa-mercosul-mini shadow-sm" title="Placa do veículo">
        <span class="placa-faixa">BR</span>
        <span class="placa-codigo">${escapeHtml(placa)}</span>
      </span>
    `;
  };

  const modaisVeiculos = [];
  const quickPills = [];

  const slidesHtml = veiculos.length
    ? veiculos
        .map((v, idx) => {
          const checks = checklistsMap[v.id] || [];
          const alertas = alertasMap[v.id] || [];
          const vencidos = alertas.filter((a) => a.status === "vencido").length;
          const proximos = alertas.filter((a) => a.status === "proximo").length;

          const midiaHtml = v.foto
            ? `<img src="/uploads/${v.foto}"
                    onerror="this.style.display='none'; this.nextElementSibling.classList.remove('d-none');"
                    alt="${escapeAttr(v.marca)} ${escapeAttr(v.modelo)}"
                    class="slide-vehicle-img"
                    draggable="false">
               <div class="vehicle-empty-placeholder d-none">
                 <i class="fa-solid fa-car-side"></i>
                 <span>Sem foto</span>
               </div>`
            : `<div class="vehicle-empty-placeholder">
                 <i class="fa-solid fa-car-side"></i>
                 <span>Sem foto</span>
               </div>`;

          let badgeAlerta = `<span class="badge bg-custom-darker border border-custom text-white-50" style="font-size: 0.66rem;"><i class="fa-solid fa-bell-slash me-1"></i> Sem alertas</span>`;
          let statusDotClass = "dot-neutral";

          if (vencidos > 0) {
            badgeAlerta = `<span class="badge bg-danger text-white shadow-sm" style="font-size: 0.66rem;"><i class="fa-solid fa-triangle-exclamation me-1"></i> ${vencidos} vencido(s)</span>`;
            statusDotClass = "dot-danger";
          } else if (proximos > 0) {
            badgeAlerta = `<span class="badge bg-warning text-dark fw-bold shadow-sm" style="font-size: 0.66rem;"><i class="fa-solid fa-clock me-1"></i> ${proximos} próximo(s)</span>`;
            statusDotClass = "dot-warning";
          } else if (alertas.length > 0) {
            badgeAlerta = `<span class="badge bg-success bg-opacity-10 border border-success border-opacity-50 text-accent" style="font-size: 0.66rem;"><i class="fa-solid fa-circle-check me-1"></i> Alertas em dia</span>`;
            statusDotClass = "dot-ok";
          }

          // Pill de atalho rápido abaixo do slider
          quickPills.push(`
            <button type="button"
                    class="fleet-quick-pill ${idx === 0 ? "active" : ""}"
                    data-pill-index="${idx}"
                    onclick="irParaSlide(${idx})"
                    title="${escapeAttr(v.marca)} ${escapeAttr(v.modelo)}">
              <span class="pill-status-dot ${statusDotClass}"></span>
              <span class="text-truncate" style="max-width: 140px;">${escapeHtml(v.modelo)}</span>
              ${v.placa ? `<span class="pill-placa d-none d-md-inline">${escapeHtml(v.placa)}</span>` : ""}
            </button>
          `);

          // Modais fora da árvore com transform (evita bug de z-index/fixed no Bootstrap)
          modaisVeiculos.push(`
            <!-- MODAL EDITAR VEÍCULO -->
            <div class="modal fade" id="editarVeiculo${v.id}" tabindex="-1" data-bs-backdrop="static">
              <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
                <form method="POST" action="/veiculos/editar/${v.id}" enctype="multipart/form-data" class="modal-content erp-modal shadow-lg" onsubmit="prepararSubmissaoSimples(event, this, 'Veículo Atualizado!')">
                  <div class="modal-header erp-modal-header">
                    <div class="d-flex align-items-center gap-3">
                      <div class="modal-icon-box icon-warning">
                        <i class="fa-solid fa-pen-to-square"></i>
                      </div>
                      <div>
                        <h6 class="modal-title fw-bold text-white mb-0" style="font-size: 0.9rem;">Editar Veículo</h6>
                        <span class="text-white-50" style="font-size: 0.72rem;">${escapeHtml(v.marca)} ${escapeHtml(v.modelo)}</span>
                      </div>
                    </div>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                  </div>
                  <div class="modal-body p-4">
                    <div class="modal-section-card mb-3">
                      <div class="row g-3">
                        <div class="col-12 col-md-6">
                          <label class="modal-field-label">Marca</label>
                          <input type="text" name="marca" class="form-control form-control-sm" value="${escapeAttr(v.marca)}" required>
                        </div>
                        <div class="col-12 col-md-6">
                          <label class="modal-field-label">Modelo</label>
                          <input type="text" name="modelo" class="form-control form-control-sm" value="${escapeAttr(v.modelo)}" required>
                        </div>
                        <div class="col-12 col-md-4">
                          <label class="modal-field-label">Placa</label>
                          <input type="text" name="placa" class="form-control form-control-sm text-uppercase fw-bold" oninput="maskPlaca(this)" maxlength="8" value="${escapeAttr(v.placa || "")}" placeholder="ABC1D23">
                        </div>
                        <div class="col-6 col-md-4">
                          <label class="modal-field-label">Ano</label>
                          <input type="number" name="ano" class="form-control form-control-sm" value="${v.ano}" required>
                        </div>
                        <div class="col-6 col-md-4">
                          <label class="modal-field-label">KM Atual</label>
                          <div class="input-group input-group-sm">
                            <input type="text" name="km" class="form-control form-control-sm mask-km" oninput="maskKM(this)" value="${fmtKM(v.km)}" required>
                            <span class="input-group-text">km</span>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div class="modal-section-card">
                      <label class="modal-field-label">Imagem do Veículo (PNG sem fundo recomendado)</label>
                      <input type="file" name="foto" class="form-control form-control-sm" accept="image/*">
                      ${v.foto ? `<div class="text-white-50 mt-2" style="font-size:0.7rem;"><i class="fa-solid fa-image text-accent me-1"></i> Atual: ${escapeHtml(v.foto)}</div>` : ""}
                    </div>
                  </div>
                  <div class="modal-footer erp-modal-footer d-flex gap-2">
                    <button type="button" class="btn btn-sm btn-outline-secondary flex-grow-1 text-white py-2" data-bs-dismiss="modal">Cancelar</button>
                    <button type="submit" class="btn btn-sm btn-success text-dark fw-bold flex-grow-1 py-2 shadow-sm"><i class="fa-solid fa-check me-1"></i> Salvar Alterações</button>
                  </div>
                </form>
              </div>
            </div>

            <!-- MODAL EXCLUIR VEÍCULO -->
            <div class="modal fade" id="excluirVeiculo${v.id}" tabindex="-1" data-bs-backdrop="static">
              <div class="modal-dialog modal-sm modal-dialog-centered">
                <form method="POST" action="/veiculos/excluir/${v.id}" class="modal-content erp-modal shadow-lg" onsubmit="prepararSubmissaoSimples(event, this, 'Veículo Excluído!')">
                  <div class="modal-header erp-modal-header">
                    <div class="d-flex align-items-center gap-2">
                      <div class="modal-icon-box icon-danger">
                        <i class="fa-solid fa-trash-can"></i>
                      </div>
                      <h6 class="modal-title fw-bold text-white mb-0" style="font-size: 0.9rem;">Excluir Veículo</h6>
                    </div>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                  </div>
                  <div class="modal-body p-4 text-center">
                    <p class="text-white-50 mb-0" style="font-size:0.82rem; line-height: 1.5;">
                      Deseja remover <strong class="text-white">${escapeHtml(v.marca)} ${escapeHtml(v.modelo)}</strong>${v.placa ? ` (${escapeHtml(v.placa)})` : ""}?<br>
                      <span class="text-danger" style="font-size: 0.74rem;">Todo o histórico e alertas serão apagados.</span>
                    </p>
                  </div>
                  <div class="modal-footer erp-modal-footer d-flex gap-2">
                    <button type="button" class="btn btn-sm btn-outline-secondary flex-grow-1 text-white py-2" data-bs-dismiss="modal">Cancelar</button>
                    <button type="submit" class="btn btn-sm btn-danger fw-bold flex-grow-1 py-2 shadow-sm">Sim, Excluir</button>
                  </div>
                </form>
              </div>
            </div>
          `);

          return `
            <div class="fleet-slide ${idx === 0 ? "is-active" : ""}"
                 data-slide-index="${idx}"
                 data-href="/veiculos/${v.id}"
                 onclick="clicarSlideVeiculo(event, ${idx}, '/veiculos/${v.id}')">
              <div class="fleet-card">
                <!-- Área da Imagem em Destaque -->
                <div class="fleet-card-stage">
                  <div class="fleet-stage-top">
                    <span class="badge shadow-sm" style="background-color: #08c068; color: #1f1f1f; font-weight: 700; font-size: 0.74rem;">
                      <i class="fa-solid fa-gauge-high me-1"></i> ${fmtKM(v.km)} km
                    </span>
                    <div class="d-flex align-items-center gap-2">
                      ${badgeAlerta}
                      <span class="badge bg-custom-darker border border-custom text-white" style="font-size: 0.72rem;">${v.ano}</span>
                    </div>
                  </div>

                  <div class="fleet-img-wrap">
                    ${midiaHtml}
                  </div>
                </div>

                <!-- Corpo de Informações -->
                <div class="fleet-card-body">
                  <div class="mb-2" style="min-width: 0;">
                    <span class="fleet-brand-label">${escapeHtml(v.marca)}</span>
                    <h4 class="fleet-model-title text-truncate mb-0" title="${escapeAttr(v.marca)} ${escapeAttr(v.modelo)}">
                      ${escapeHtml(v.modelo)}
                    </h4>
                  </div>

                  <!-- Resumo Compacto (visível em todos os slides, inclusive os menores ao fundo) -->
                  <div class="fleet-mini-info">
                    <span><i class="fa-solid fa-wrench text-accent me-1"></i> ${checks.length} manutenção(ões)</span>
                    <span><i class="fa-solid fa-bell text-warning me-1"></i> ${alertas.length} alerta(s)</span>
                    <span class="ms-auto">
                      ${v.placa ? renderPlacaBadge(v.placa) : `<span class="text-muted"><i class="fa-solid fa-id-card me-1"></i>Sem placa</span>`}
                    </span>
                  </div>

                  <!-- Ações (destacadas no slide central ativo) -->
                  <div class="fleet-card-actions">
                    <a href="/veiculos/${v.id}"
                       class="btn btn-sm btn-success fw-bold text-dark flex-grow-1 py-2 shadow-sm text-decoration-none d-flex align-items-center justify-content-center gap-2"
                       onclick="event.stopPropagation();">
                      <i class="fa-solid fa-folder-open"></i> Abrir Ficha Técnica
                    </a>
                    <button type="button"
                            class="btn btn-sm btn-outline-secondary border-custom text-warning py-2 px-3"
                            onclick="event.stopPropagation();"
                            data-bs-toggle="modal"
                            data-bs-target="#editarVeiculo${v.id}"
                            title="Editar veículo">
                      <i class="fa-solid fa-pen"></i>
                    </button>
                    <button type="button"
                            class="btn btn-sm btn-outline-secondary border-custom text-danger py-2 px-3"
                            onclick="event.stopPropagation();"
                            data-bs-toggle="modal"
                            data-bs-target="#excluirVeiculo${v.id}"
                            title="Excluir veículo">
                      <i class="fa-solid fa-trash"></i>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          `;
        })
        .join("")
    : "";

  const showcaseSectionHtml = veiculos.length
    ? `
      <div class="fleet-slider-area" id="fleetShowcaseShell">
        <div class="fleet-showcase-viewport" id="fleetSliderViewport">
          ${
            veiculos.length > 1
              ? `
                <button type="button" class="fleet-nav-btn fleet-nav-prev" onclick="moverSlide(-1)" title="Veículo anterior (Seta esquerda)">
                  <i class="fa-solid fa-chevron-left"></i>
                </button>
              `
              : ""
          }

          <div class="fleet-slides-track" id="fleetSlidesTrack">
            ${slidesHtml}
          </div>

          ${
            veiculos.length > 1
              ? `
                <button type="button" class="fleet-nav-btn fleet-nav-next" onclick="moverSlide(1)" title="Próximo veículo (Seta direita)">
                  <i class="fa-solid fa-chevron-right"></i>
                </button>
              `
              : ""
          }
        </div>

        <!-- Barra inferior de seleção rápida + contador -->
        <div class="fleet-controls-footer">
          <div class="fleet-quick-pills" id="fleetQuickPills">
            ${quickPills.join("")}
          </div>
          <div class="fleet-counter-row">
            <span class="text-muted d-none d-md-inline" style="font-size: 0.72rem;">
              <i class="fa-solid fa-arrows-left-right text-accent me-1"></i>
              Use as setas, clique nos veículos laterais ou arraste para trocar
            </span>
            <span class="text-muted d-inline d-md-none" style="font-size: 0.7rem;">
              <i class="fa-solid fa-hand-pointer text-accent me-1"></i>
              Deslize ou toque nas setas para trocar
            </span>
            <span class="badge bg-custom-darker border border-custom text-white px-2 py-1" id="fleetCounterBadge" style="font-size: 0.72rem;">
              1 / ${veiculos.length}
            </span>
          </div>
        </div>
      </div>
    `
    : `
      <div class="fleet-empty-state bg-custom-darker border border-custom rounded text-center p-5 mt-3">
        <i class="fa-solid fa-car-side fa-3x text-muted opacity-25 mb-3 d-block"></i>
        <h6 class="text-white fw-bold mb-1">Nenhum veículo cadastrado na frota</h6>
        <p class="text-muted mb-3" style="font-size: 0.8rem;">Cadastre o primeiro veículo para acompanhar manutenção, KM e alertas preventivos.</p>
        <button class="btn btn-sm btn-success fw-bold text-dark px-4 py-2" data-bs-toggle="modal" data-bs-target="#novoVeiculoModal">
          <i class="fa-solid fa-plus me-1"></i> Cadastrar Primeiro Veículo
        </button>
      </div>
    `;

  const menuHTML = menuLateral(usuario, "/veiculos");

  return `
  <!DOCTYPE html>
  <html lang="pt-br">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <title>Veículos | Ecoflow</title>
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
      .content { flex: 1; padding: 24px; overflow-y: auto; overflow-x: hidden; position: relative; background-color: #1f1f1f; display: flex; flex-direction: column; }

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
      .btn-outline-secondary { color: rgba(255,255,255,0.68); border-color: rgba(255,255,255,0.18); }
      .btn-outline-secondary:hover { background-color: rgba(255,255,255,0.08); color: #fff; border-color: rgba(255,255,255,0.3); }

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

      /* =====================================================================
         SLIDER SHOWCASE MANUAL (1 DESTAQUE CENTRAL + OUTROS MENORES AO FUNDO)
      ===================================================================== */
      .fleet-slider-area {
        position: relative;
        flex: 1;
        display: flex;
        flex-direction: column;
        justify-content: center;
        min-height: 490px;
        overflow: hidden;
      }

      .fleet-showcase-viewport {
        position: relative;
        width: 100%;
        height: 455px;
        display: flex;
        align-items: center;
        justify-content: center;
        user-select: none;
        touch-action: pan-y;
        overflow: hidden;
      }

      .fleet-slides-track {
        position: relative;
        width: 100%;
        height: 100%;
      }

      .fleet-slide {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 520px;
        max-width: calc(100% - 110px);
        transform: translate(-50%, -50%) scale(0.55);
        opacity: 0;
        pointer-events: none;
        z-index: 1;
        transition:
          transform 0.45s cubic-bezier(0.22, 1, 0.36, 1),
          opacity 0.4s ease,
          filter 0.4s ease;
        will-change: transform, opacity;
      }

      /* Slide Central Ativo */
      .fleet-slide.pos-0 {
        transform: translate(-50%, -50%) scale(1);
        opacity: 1;
        z-index: 30;
        pointer-events: auto;
        filter: none;
        cursor: pointer;
      }

      /* Slides Laterais Imediatos (Atrás e Menores) */
      .fleet-slide.pos-left-1 {
        transform: translate(calc(-50% - 340px), -50%) scale(0.76);
        opacity: 0.72;
        z-index: 20;
        pointer-events: auto;
        filter: brightness(0.72) saturate(0.85);
        cursor: pointer;
      }
      .fleet-slide.pos-right-1 {
        transform: translate(calc(-50% + 340px), -50%) scale(0.76);
        opacity: 0.72;
        z-index: 20;
        pointer-events: auto;
        filter: brightness(0.72) saturate(0.85);
        cursor: pointer;
      }

      .fleet-slide.pos-left-1:hover,
      .fleet-slide.pos-right-1:hover {
        opacity: 0.9;
        filter: brightness(0.9);
      }

      /* Segundo Plano (quando há 5+ veículos) */
      .fleet-slide.pos-left-2 {
        transform: translate(calc(-50% - 540px), -50%) scale(0.58);
        opacity: 0.32;
        z-index: 10;
        pointer-events: auto;
        filter: brightness(0.52) saturate(0.7);
        cursor: pointer;
      }
      .fleet-slide.pos-right-2 {
        transform: translate(calc(-50% + 540px), -50%) scale(0.58);
        opacity: 0.32;
        z-index: 10;
        pointer-events: auto;
        filter: brightness(0.52) saturate(0.7);
        cursor: pointer;
      }

      .fleet-slide.pos-hidden {
        transform: translate(-50%, -50%) scale(0.5);
        opacity: 0;
        z-index: 1;
        pointer-events: none;
      }

      /* Card Interno do Slide */
      .fleet-card {
        border-radius: 10px;
        overflow: hidden;
        background-color: #242424;
        border: 1px solid rgba(255,255,255,0.09);
        box-shadow: 0 22px 48px rgba(0, 0, 0, 0.58);
        transition: border-color 0.25s ease, box-shadow 0.25s ease;
      }

      .fleet-slide.pos-0 .fleet-card {
        border-color: rgba(8, 192, 104, 0.42);
        box-shadow: 0 26px 56px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(8, 192, 104, 0.14);
      }

      .fleet-card-stage {
        position: relative;
        height: 255px;
        padding: 14px 18px 10px 18px;
        display: flex;
        flex-direction: column;
        background: linear-gradient(180deg, #0d3322 0%, #162620 55%, #242424 100%);
      }

      .fleet-stage-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        z-index: 2;
      }

      .fleet-img-wrap {
        position: relative;
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 0;
        padding: 8px 6px 4px 6px;
      }

      .fleet-img-wrap::after {
        content: "";
        position: absolute;
        bottom: 2px;
        left: 50%;
        transform: translateX(-50%);
        width: 74%;
        height: 18px;
        background: radial-gradient(ellipse at center, rgba(0, 0, 0, 0.65) 0%, transparent 75%);
        filter: blur(4px);
        pointer-events: none;
      }

      .slide-vehicle-img {
        position: relative;
        z-index: 2;
        width: 100%;
        height: 100%;
        max-height: 195px;
        object-fit: contain;
        filter: drop-shadow(0 14px 16px rgba(0, 0, 0, 0.68));
      }

      .vehicle-empty-placeholder {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 6px;
        color: rgba(255, 255, 255, 0.22);
      }
      .vehicle-empty-placeholder i { font-size: 3.4rem; }
      .vehicle-empty-placeholder span { font-size: 0.72rem; font-weight: 600; }

      .fleet-card-body {
        padding: 16px 20px 18px 20px;
        background-color: #242424;
      }

      .fleet-brand-label {
        display: block;
        font-size: 0.68rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.8px;
        color: #08c068;
        line-height: 1.1;
        margin-bottom: 2px;
      }

      .fleet-model-title {
        font-size: 1.28rem;
        font-weight: 800;
        color: #ffffff;
        letter-spacing: -0.3px;
      }

      .fleet-mini-info {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px 14px;
        font-size: 0.75rem;
        color: rgba(255,255,255,0.68);
        padding: 10px 0 12px 0;
        border-bottom: 1px solid rgba(255,255,255,0.07);
        margin-bottom: 12px;
      }

      .fleet-card-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      /* Nos cards ao fundo, oculta os botões de ação para manter foco visual limpo */
      .fleet-slide:not(.pos-0) .fleet-card-actions {
        opacity: 0.25;
        pointer-events: none;
      }

      /* Botões Laterais de Navegação */
      .fleet-nav-btn {
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        z-index: 40;
        width: 44px;
        height: 44px;
        border-radius: 8px;
        border: 1px solid rgba(255,255,255,0.14);
        background-color: rgba(26, 26, 26, 0.9);
        color: #ffffff;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 1rem;
        cursor: pointer;
        box-shadow: 0 8px 20px rgba(0,0,0,0.45);
        transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;
      }
      .fleet-nav-btn:hover {
        background-color: #08c068;
        border-color: #08c068;
        color: #1f1f1f;
      }
      .fleet-nav-prev { left: 10px; }
      .fleet-nav-next { right: 10px; }

      /* Rodapé do Slider: Seleção Rápida + Contador */
      .fleet-controls-footer {
        margin-top: 12px;
        padding-top: 14px;
        border-top: 1px solid rgba(255,255,255,0.06);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .fleet-quick-pills {
        display: flex;
        align-items: center;
        justify-content: center;
        flex-wrap: wrap;
        gap: 8px;
      }

      .fleet-quick-pill {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 6px 12px;
        border-radius: 6px;
        border: 1px solid rgba(255,255,255,0.1);
        background-color: #202020;
        color: rgba(255,255,255,0.72);
        font-size: 0.74rem;
        font-weight: 600;
        cursor: pointer;
        transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease;
      }
      .fleet-quick-pill:hover {
        background-color: #2a2a2a;
        color: #ffffff;
      }
      .fleet-quick-pill.active {
        background-color: rgba(8, 192, 104, 0.14);
        border-color: #08c068;
        color: #ffffff;
      }

      .pill-placa {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.65rem;
        padding: 1px 5px;
        border-radius: 4px;
        background: rgba(255,255,255,0.08);
        color: rgba(255,255,255,0.65);
      }
      .fleet-quick-pill.active .pill-placa {
        background: rgba(8, 192, 104, 0.2);
        color: #7ef2b6;
      }

      .pill-status-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        flex-shrink: 0;
      }
      .dot-ok { background-color: #08c068; }
      .dot-warning { background-color: #ffc107; }
      .dot-danger { background-color: #dc3545; }
      .dot-neutral { background-color: rgba(255,255,255,0.3); }

      .fleet-counter-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
      }

      /* Mini Placa Mercosul */
      .placa-mercosul-mini {
        display: inline-flex;
        align-items: center;
        overflow: hidden;
        border-radius: 4px;
        border: 1px solid rgba(255,255,255,0.22);
        background: #f4f6f8;
        flex-shrink: 0;
        line-height: 1;
      }
      .placa-mercosul-mini .placa-faixa {
        background: #0038a8;
        color: #ffffff;
        font-size: 0.52rem;
        font-weight: 800;
        padding: 4px 5px;
        letter-spacing: 0.3px;
      }
      .placa-mercosul-mini .placa-codigo {
        color: #141414;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.72rem;
        font-weight: 800;
        letter-spacing: 0.8px;
        padding: 3px 7px;
      }

      /* Modais (bordas padrão e fundo sólido sem degradê) */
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

      /* Loading Overlay (Apple Spinner) */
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

      #loadingOverlayFrota {
        position: fixed;
        inset: 0;
        background: rgba(18, 18, 18, 0.55);
        backdrop-filter: blur(2px);
        z-index: 2000;
        display: none;
        align-items: center;
        justify-content: center;
      }

      .toast { transform: translateX(120%); transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1), opacity 0.4s ease !important; }
      .toast.showing, .toast.show { transform: translateX(0); }
      .modal.fade .modal-dialog { transform: scale(0.92) translateY(20px); transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1) !important; }
      .modal.show .modal-dialog { transform: scale(1) translateY(0); }
      .toast-timer { height: 4px; background: #08c068; width: 100%; position: absolute; bottom: 0; left: 0; transform-origin: left; }
      @keyframes shrinkToast { from { width: 100%; } to { width: 0%; } }

      /* Responsividade do Slider */
      @media (max-width: 1199.98px) {
        .fleet-slide { width: 450px; }
        .fleet-slide.pos-left-1 { transform: translate(calc(-50% - 260px), -50%) scale(0.75); }
        .fleet-slide.pos-right-1 { transform: translate(calc(-50% + 260px), -50%) scale(0.75); }
        .fleet-slide.pos-left-2,
        .fleet-slide.pos-right-2 { opacity: 0; pointer-events: none; }
      }

      @media (max-width: 767.98px) {
        body { flex-direction: column; }
        .sidebar { display: none; }
        .content { width: 100%; padding: 14px 12px 22px 12px; }
        .fleet-slider-area { min-height: 0; justify-content: flex-start; margin-top: 4px; }
        .fleet-showcase-viewport { height: 405px; }
        .fleet-slide { width: calc(100% - 36px); max-width: 380px; }
        .fleet-card-stage { height: 205px; padding: 12px 14px 8px 14px; }
        .slide-vehicle-img { max-height: 148px; }
        .fleet-card-body { padding: 14px 14px 15px 14px; }
        .fleet-model-title { font-size: 1.12rem; }
        .fleet-mini-info { gap: 8px 12px; font-size: 0.72rem; padding: 8px 0 10px 0; margin-bottom: 10px; }
        .fleet-slide.pos-left-1 { transform: translate(calc(-50% - 58%), -50%) scale(0.84); opacity: 0.28; }
        .fleet-slide.pos-right-1 { transform: translate(calc(-50% + 58%), -50%) scale(0.84); opacity: 0.28; }
        .fleet-nav-btn {
          top: 112px;
          transform: none;
          width: 34px;
          height: 34px;
          font-size: 0.85rem;
          background-color: rgba(20, 20, 20, 0.85);
        }
        .fleet-nav-prev { left: 2px; }
        .fleet-nav-next { right: 2px; }
        .fleet-controls-footer { margin-top: 8px; padding-top: 10px; border-top: none; }
        .fleet-quick-pills {
          flex-wrap: nowrap;
          justify-content: flex-start;
          overflow-x: auto;
          padding-bottom: 4px;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
        }
        .fleet-quick-pills::-webkit-scrollbar { display: none; }
        .fleet-quick-pill { flex-shrink: 0; padding: 5px 10px; font-size: 0.72rem; }
        .fleet-counter-row { justify-content: space-between; }
      }

      @media (max-width: 420px) {
        .fleet-showcase-viewport { height: 390px; }
        .fleet-slide { width: calc(100% - 22px); }
        .fleet-card-stage { height: 185px; }
        .slide-vehicle-img { max-height: 132px; }
        .fleet-nav-btn { top: 100px; width: 32px; height: 32px; }
        .fleet-card-actions .btn { font-size: 0.74rem; padding-left: 10px !important; padding-right: 10px !important; }
      }

      .offcanvas { background-color: #1f1f1f !important; }
    </style>
  </head>
  <body>

    <div id="loadingOverlayFrota">
      <div class="d-flex flex-column align-items-center bg-custom-darker p-4 rounded border border-custom shadow-lg">
        <div class="apple-spinner">
          <div></div><div></div><div></div><div></div><div></div><div></div>
          <div></div><div></div><div></div><div></div><div></div><div></div>
        </div>
        <span class="text-white-50 mt-2" style="font-size: 0.78rem;">Atualizando frota...</span>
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
      <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
        <div class="d-flex align-items-center gap-3">
          <button class="btn btn-sm btn-outline-secondary border-custom d-md-none" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebarMenu"><i class="fa-solid fa-bars text-white"></i></button>
          <div>
            <h5 class="mb-0 fw-bold text-white"><i class="fa-solid fa-car-side text-accent me-2"></i>Gestão de Frota</h5>
            <span class="text-muted d-none d-sm-block mt-1" style="font-size:0.72rem;">Selecione um veículo no slider para gerenciar manutenção e alertas de troca</span>
          </div>
        </div>

        <div class="d-flex align-items-center gap-2">
          <span class="badge bg-custom-darker border border-custom text-white-50 px-3 py-2" style="font-size: 0.74rem;">
            Frota: <strong class="text-white ms-1">${veiculos.length}</strong>
          </span>
          <button class="btn btn-sm btn-success px-3 py-2 shadow-sm fw-bold text-dark" style="font-size: 0.8rem;" data-bs-toggle="modal" data-bs-target="#novoVeiculoModal">
            <i class="fa-solid fa-plus me-1"></i> Novo Veículo
          </button>
        </div>
      </div>

      ${showcaseSectionHtml}
    </div>

    <!-- MODAL NOVO VEÍCULO -->
    <div class="modal fade" id="novoVeiculoModal" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <form method="POST" action="/veiculos/novo" enctype="multipart/form-data" class="modal-content erp-modal shadow-lg" onsubmit="prepararSubmissaoSimples(event, this, 'Veículo Cadastrado!')">
          <div class="modal-header erp-modal-header">
            <div class="d-flex align-items-center gap-3">
              <div class="modal-icon-box">
                <i class="fa-solid fa-car-side"></i>
              </div>
              <div>
                <h6 class="modal-title fw-bold text-white mb-0" style="font-size: 0.9rem;">Cadastrar Novo Veículo</h6>
                <span class="text-white-50" style="font-size: 0.72rem;">Adicione um veículo à frota da empresa</span>
              </div>
            </div>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4">
            <div class="modal-section-card mb-3">
              <div class="row g-3">
                <div class="col-12 col-md-6">
                  <label class="modal-field-label">Marca</label>
                  <input type="text" name="marca" class="form-control form-control-sm" required placeholder="Ex: Renault">
                </div>
                <div class="col-12 col-md-6">
                  <label class="modal-field-label">Modelo</label>
                  <input type="text" name="modelo" class="form-control form-control-sm" required placeholder="Ex: Master">
                </div>
                <div class="col-12 col-md-4">
                  <label class="modal-field-label">Placa</label>
                  <input type="text" name="placa" class="form-control form-control-sm text-uppercase fw-bold" oninput="maskPlaca(this)" maxlength="8" placeholder="ABC1D23">
                </div>
                <div class="col-6 col-md-4">
                  <label class="modal-field-label">Ano</label>
                  <input type="number" name="ano" class="form-control form-control-sm" required placeholder="2024">
                </div>
                <div class="col-6 col-md-4">
                  <label class="modal-field-label">Quilometragem</label>
                  <div class="input-group input-group-sm">
                    <input type="text" name="km" class="form-control form-control-sm mask-km" oninput="maskKM(this)" required placeholder="15.000">
                    <span class="input-group-text">km</span>
                  </div>
                </div>
              </div>
            </div>
            <div class="modal-section-card">
              <label class="modal-field-label">Imagem do Veículo (PNG sem fundo recomendado)</label>
              <input type="file" name="foto" class="form-control form-control-sm" accept="image/*">
            </div>
          </div>
          <div class="modal-footer erp-modal-footer d-flex gap-2">
            <button type="button" class="btn btn-sm btn-outline-secondary flex-grow-1 text-white py-2" data-bs-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-success fw-bold text-dark flex-grow-1 py-2 shadow-sm"><i class="fa-solid fa-check me-1"></i> Salvar Veículo</button>
          </div>
        </form>
      </div>
    </div>

    ${modaisVeiculos.join("")}

    <div class="toast-container position-fixed bottom-0 end-0 p-4" style="z-index: 2050;">
      <div id="sucessoToast" class="toast shadow-lg border-0 bg-custom-darker text-white overflow-hidden position-relative" style="border: 1px solid rgba(8,192,104,0.3) !important;" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="toast-header bg-transparent border-bottom-0 pb-0 pt-3 px-3 text-white d-flex justify-content-between">
          <div>
            <i class="fa-solid fa-circle-check fs-5 me-2 text-accent" id="sucessoIcon"></i>
            <strong class="fs-6" id="sucessoTitulo">Concluído!</strong>
          </div>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast" aria-label="Fechar"></button>
        </div>
        <div class="toast-body pt-1 pb-4 px-3 position-relative">
          <p class="text-white mb-0" style="font-size:0.8rem; opacity: 0.8;" id="sucessoSub">Operação realizada com sucesso.</p>
        </div>
        <div class="toast-timer position-absolute bottom-0 start-0" id="sucessoTimer" style="display: none; height: 4px; background: #08c068;"></div>
      </div>

      <div id="erroToast" class="toast shadow-lg border-0 bg-custom-darker text-white overflow-hidden position-relative" style="border: 1px solid rgba(220,53,69,0.3) !important;" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="toast-header bg-transparent border-bottom-0 pb-0 pt-3 px-3 text-white d-flex justify-content-between">
          <div>
            <i class="fa-solid fa-circle-xmark fs-5 me-2 text-danger"></i>
            <strong class="fs-6" id="erroTitulo">Erro!</strong>
          </div>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast" aria-label="Fechar"></button>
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
      // =======================================================================
      // SLIDER MANUAL SHOWCASE DE VEÍCULOS
      // =======================================================================
      let activeSlideIndex = 0;
      let touchStartX = 0;
      let touchEndX = 0;

      function atualizarPosicoesSlider() {
        const slides = Array.from(document.querySelectorAll('#fleetSlidesTrack .fleet-slide'));
        const pills = Array.from(document.querySelectorAll('#fleetQuickPills .fleet-quick-pill'));
        const counter = document.getElementById('fleetCounterBadge');
        const total = slides.length;

        if (total === 0) return;
        if (activeSlideIndex >= total) activeSlideIndex = total - 1;
        if (activeSlideIndex < 0) activeSlideIndex = 0;

        const maxVisibleSide = total >= 5 ? 2 : 1;

        slides.forEach(function(slide, i) {
          slide.classList.remove('pos-0', 'pos-left-1', 'pos-right-1', 'pos-left-2', 'pos-right-2', 'pos-hidden', 'is-active');

          let diff = i - activeSlideIndex;
          if (total >= 3) {
            const half = Math.floor(total / 2);
            if (diff > half) diff -= total;
            if (diff < -half) diff += total;
          }

          if (diff === 0) {
            slide.classList.add('pos-0', 'is-active');
          } else if (diff === -1) {
            slide.classList.add('pos-left-1');
          } else if (diff === 1) {
            slide.classList.add('pos-right-1');
          } else if (diff === -2 && maxVisibleSide >= 2) {
            slide.classList.add('pos-left-2');
          } else if (diff === 2 && maxVisibleSide >= 2) {
            slide.classList.add('pos-right-2');
          } else {
            slide.classList.add('pos-hidden');
          }
        });

        pills.forEach(function(pill, i) {
          pill.classList.toggle('active', i === activeSlideIndex);
        });

        if (counter) {
          counter.textContent = (activeSlideIndex + 1) + ' / ' + total;
        }
      }

      window.moverSlide = function(delta) {
        const slides = document.querySelectorAll('#fleetSlidesTrack .fleet-slide');
        const total = slides.length;
        if (total <= 1) return;
        activeSlideIndex = (activeSlideIndex + delta + total) % total;
        atualizarPosicoesSlider();
      };

      window.irParaSlide = function(idx) {
        const slides = document.querySelectorAll('#fleetSlidesTrack .fleet-slide');
        if (idx < 0 || idx >= slides.length) return;
        activeSlideIndex = idx;
        atualizarPosicoesSlider();
      };

      window.clicarSlideVeiculo = function(event, idx, href) {
        if (idx !== activeSlideIndex) {
          event.preventDefault();
          irParaSlide(idx);
          return;
        }
        window.location.href = href;
      };

      function initVehicleSlider() {
        atualizarPosicoesSlider();

        const viewport = document.getElementById('fleetSliderViewport');
        if (viewport && !viewport.dataset.swipeBound) {
          viewport.dataset.swipeBound = '1';

          viewport.addEventListener('touchstart', function(e) {
            touchStartX = e.changedTouches[0].screenX;
          }, { passive: true });

          viewport.addEventListener('touchend', function(e) {
            touchEndX = e.changedTouches[0].screenX;
            const delta = touchEndX - touchStartX;
            if (Math.abs(delta) > 45) {
              moverSlide(delta < 0 ? 1 : -1);
            }
          }, { passive: true });
        }
      }

      document.addEventListener('keydown', function(e) {
        if (document.querySelector('.modal.show')) return;
        const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          moverSlide(-1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          moverSlide(1);
        }
      });

      document.addEventListener('DOMContentLoaded', initVehicleSlider);

      // =======================================================================
      // TOASTS, MÁSCARAS E CRUD VIA AJAX
      // =======================================================================
      function mostrarToast(tipo, titulo, mensagem) {
        const toastEl = document.getElementById(tipo === 'sucesso' ? 'sucessoToast' : 'erroToast');
        if (toastEl) {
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
      }

      let isSubmitting = false;

      async function prepararSubmissaoSimples(event, formElement, titleMsg) {
        if (event) event.preventDefault();
        if (!formElement.checkValidity()) { formElement.reportValidity(); return; }
        if (isSubmitting) return;

        formElement.querySelectorAll('.mask-km').forEach(function(inp) {
          if (inp.value) inp.value = inp.value.replace(/\\./g, '');
        });

        const modalEl = formElement.closest('.modal');
        if (modalEl) {
          const modal = bootstrap.Modal.getInstance(modalEl) || bootstrap.Modal.getOrCreateInstance(modalEl);
          modal.hide();
        }
        document.querySelectorAll('.modal-backdrop').forEach(function(b) { b.remove(); });
        document.body.classList.remove('modal-open');
        document.body.style = '';

        const overlay = document.getElementById('loadingOverlayFrota');
        if (overlay) overlay.style.display = 'flex';
        isSubmitting = true;

        try {
          const formData = new FormData(formElement);
          const response = await fetch(formElement.action, { method: formElement.method || 'POST', body: formData });

          if (response.ok) {
            const html = await response.text();
            const doc = new DOMParser().parseFromString(html, 'text/html');

            const oldContent = document.querySelector('.content');
            const newContent = doc.querySelector('.content');
            if (oldContent && newContent) oldContent.innerHTML = newContent.innerHTML;

            const staticModals = ['novoVeiculoModal', 'sidebarMenu', 'modalFotoPerfil', 'modalMeuPerfil', 'modalTermos'];
            document.querySelectorAll('.modal').forEach(function(m) {
              if (!staticModals.includes(m.id)) m.remove();
            });
            doc.querySelectorAll('.modal').forEach(function(m) {
              if (!staticModals.includes(m.id)) document.body.appendChild(m.cloneNode(true));
            });

            if (formElement.action && formElement.action.indexOf('/veiculos/novo') !== -1) {
              activeSlideIndex = 0;
            }
            initVehicleSlider();

            formElement.reset();
            mostrarToast('sucesso', 'Concluído!', titleMsg);
          } else {
            mostrarToast('erro', 'Erro no Servidor', 'Os dados não puderam ser guardados.');
          }
        } catch (err) {
          console.error(err);
          mostrarToast('erro', 'Falha de Conexão', 'Verifique a internet e tente novamente.');
        } finally {
          isSubmitting = false;
          if (overlay) overlay.style.display = 'none';
        }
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
    </script>
    <script src="/script/checkLogin.js"></script>
  </body>
  </html>
  `;
}

module.exports = veiculosView;