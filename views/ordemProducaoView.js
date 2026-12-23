// views/ordemProducaoView.js
const menuLateral = require("./menuLateral");
const termosComponent = require("./termosComponent");

module.exports = function ordemProducaoView(usuario, rotativa = [], flexo = [], query = {}, rotativaNovas = 0, flexoNovas = 0, historico = [], paginacao = {}, exportPreferencias = {}) {
  const user = usuario || { nome: "Usuário", tipo_usuario: "admin" };
  const menuHTML = menuLateral(user, "/producao");
  const termosHTML = termosComponent(usuario);

  function formatarCor(cor) {
    if (!cor || cor === 'N/D') return 'Não definida';
    return cor.replace(/personalização/i, '').trim();
  }

  const badgeStatus = status =>
    status === 'concluido'
      ? '<span class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-50"><i class="ph-bold ph-check me-1"></i>Concluído</span>'
      : '<span class="badge bg-custom-darker border border-custom text-muted">Pendente</span>';

  // Métricas resumidas da produção atual
  const rotativaConcluidas = rotativa.filter(r => r.status_producao === 'concluido').length;
  const rotativaPendentes = rotativa.length - rotativaConcluidas;
  const flexoConcluidas = flexo.filter(f => f.status_producao === 'concluido').length;
  const flexoPendentes = flexo.length - flexoConcluidas;

  const totalOrdens = rotativa.length + flexo.length;
  const totalConcluidas = rotativaConcluidas + flexoConcluidas;
  const totalPendentes = totalOrdens - totalConcluidas;
  const totalNovas = Number(rotativaNovas || 0) + Number(flexoNovas || 0);

  // Lógica de Paginação Inteligente
  const page = paginacao.page || 1;
  const totalPages = paginacao.totalPages || 1;
  const pageLinks = (() => {
    const delta = 2;
    let paginas = [];
    let ultima;
    let html = '';

    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || (i >= page - delta && i <= page + delta)) {
        paginas.push(i);
      }
    }

    paginas.forEach(p => {
      if (ultima) {
        if (p - ultima === 2) {
          html += `<li class="page-item"><a class="page-link" href="/producao?page=${ultima + 1}">${ultima + 1}</a></li>`;
        } else if (p - ultima > 2) {
          html += `<li class="page-item disabled"><span class="page-link text-muted border-0 bg-transparent">...</span></li>`;
        }
      }
      html += `<li class="page-item ${p === page ? "active" : ""}"><a class="page-link ${p === page ? "fw-bold" : ""}" href="/producao?page=${p}">${p}</a></li>`;
      ultima = p;
    });

    return html;
  })();

  const paginacaoHtml = totalPages > 1 ? `
    <nav aria-label="Paginação" class="mt-4">
      <ul class="pagination pagination-sm justify-content-center mb-0">
        <li class="page-item ${page <= 1 ? "disabled" : ""}">
          <a class="page-link" href="/producao?page=${page - 1}">&laquo;</a>
        </li>
        ${pageLinks}
        <li class="page-item ${page >= totalPages ? "disabled" : ""}">
          <a class="page-link" href="/producao?page=${page + 1}">&raquo;</a>
        </li>
      </ul>
    </nav>
  ` : "";

  // =======================================================================
  // PRÉ-PROCESSAMENTO DOS DADOS PARA O CALENDÁRIO (DEDUPLICAÇÃO ATIVA)
  // =======================================================================
  const ordensCalendario = {};
  const chavesUnicasDia = {};

  const processarParaCalendario = (ordem, tipo) => {
      if (!ordem.previsao_faturamento) return;
      try {
          let d = new Date(ordem.previsao_faturamento);
          d = new Date(d.getTime() + d.getTimezoneOffset() * 60000);
          const dataStr = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

          if (!ordensCalendario[dataStr]) {
              ordensCalendario[dataStr] = { rotativa: [], flexo: [] };
              chavesUnicasDia[dataStr] = new Set();
          }

          const cliente = ordem.cliente || 'Cliente Indefinido';
          const modelo = ordem.modelo || '-';
          const quantidade = ordem.quantidade || 0;
          const status = ordem.status_producao || 'pendente';

          const chaveHash = `${tipo}|${cliente}|${modelo}|${quantidade}|${status}`;

          if (!chavesUnicasDia[dataStr].has(chaveHash)) {
              chavesUnicasDia[dataStr].add(chaveHash);

              ordensCalendario[dataStr][tipo].push({
                  id: ordem.id,
                  cliente: cliente,
                  modelo: modelo,
                  quantidade: quantidade,
                  status: status
              });
          }
      } catch(e) {}
  };

  rotativa.forEach(o => processarParaCalendario(o, 'rotativa'));
  flexo.forEach(o => processarParaCalendario(o, 'flexo'));

  const jsonCalendario = JSON.stringify(ordensCalendario).replace(/</g, '\\u003c');

  const prefsIniciais = {
      rotativa: {
          config_atual: exportPreferencias?.rotativa?.config_atual || null,
          slots: Array.isArray(exportPreferencias?.rotativa?.slots) ? [exportPreferencias.rotativa.slots[0] || null, exportPreferencias.rotativa.slots[1] || null] : [null, null]
      },
      flexo: {
          config_atual: exportPreferencias?.flexo?.config_atual || null,
          slots: Array.isArray(exportPreferencias?.flexo?.slots) ? [exportPreferencias.flexo.slots[0] || null, exportPreferencias.flexo.slots[1] || null] : [null, null]
      }
  };
  const jsonExportPreferencias = JSON.stringify(prefsIniciais).replace(/</g, '\\u003c');

  return `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Produção | Ecoflow</title>
  <link rel="icon" type="image/x-icon" href="/img/favicon.ico">
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
  <script src="https://unpkg.com/@phosphor-icons/web"></script>
  <script src="https://cdn.jsdelivr.net/npm/sortablejs@latest/Sortable.min.js"></script>
  <style>
    /* Scrollbars Globais (Dark & Green) */
    ::-webkit-scrollbar { width: 5px; height: 5px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: rgba(8, 192, 104, 0.3); border-radius: 10px; }
    ::-webkit-scrollbar-thumb:hover { background: rgba(8, 192, 104, 0.7); }
    html, body, .content, .table-responsive, .modal-body, .offcanvas-body, #sortableColunasExport { scrollbar-width: thin; scrollbar-color: rgba(8, 192, 104, 0.3) transparent; }

    body { display: flex; height: 100vh; margin: 0; background-color: #1f1f1f; color: #ffffff; font-family: 'Segoe UI', sans-serif; }
    .sidebar { width: 240px; background-color: #1f1f1f; border-right: 1px solid rgba(255,255,255,0.05); color: white; padding: 20px; display: flex; flex-direction: column; }
    .content { flex: 1; padding: 0; overflow-y: auto; position: relative; background-color: #1f1f1f; }

    /* Tema Escuro Customizado */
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
    .btn-outline-danger { color: #dc3545; border-color: #dc3545; }
    .btn-outline-danger:hover { background-color: #dc3545; color: #fff; }
    .btn-info { background-color: #17a2b8; border-color: #17a2b8; color: #fff; }
    .btn-info:hover { background-color: #138496; border-color: #117a8b; color: #fff; }

    /* Inputs e Selects */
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
       HERO ESTILO VEICULO DETALHES (PARALLAX POR TRÁS + VITRINE DE MÁQUINAS)
    ===================================================================== */
    .producao-hero {
      position: sticky;
      top: 0;
      z-index: 1;
      overflow: hidden;
      padding: 24px 32px 82px 32px;
      background: linear-gradient(
        180deg,
        #0c3322 0%,
        #122b20 30%,
        #18221e 62%,
        #1d201f 84%,
        #1f1f1f 100%
      );
      border-bottom: none;
    }

    .producao-hero::before {
      content: "";
      position: absolute;
      top: -120px;
      right: 6%;
      width: 660px;
      height: 460px;
      background: radial-gradient(circle, rgba(8, 192, 104, 0.28) 0%, rgba(8, 192, 104, 0.06) 45%, transparent 72%);
      pointer-events: none;
      z-index: 0;
    }

    .producao-hero-inner {
      position: relative;
      z-index: 2;
      max-width: 1320px;
      margin: 0 auto;
      will-change: transform, opacity;
    }

    .hero-title {
      font-size: clamp(1.75rem, 2.8vw, 2.45rem);
      font-weight: 800;
      letter-spacing: -0.6px;
      line-height: 1.1;
      color: #ffffff;
    }

    .hero-meta-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      margin-top: 14px;
    }

    .hero-pill {
      display: inline-flex;
      align-items: center;
      font-size: 0.75rem;
      font-weight: 600;
      padding: 5px 11px;
      border-radius: 6px;
      border: 1px solid rgba(255,255,255,0.12);
      background: rgba(0, 0, 0, 0.28);
      color: #ffffff;
      backdrop-filter: blur(6px);
    }

    .hero-pill-accent {
      background: rgba(8, 192, 104, 0.16);
      border-color: rgba(8, 192, 104, 0.45);
      color: #7ef2b6;
    }

    .hero-pill-danger {
      background: rgba(220, 53, 69, 0.18);
      border-color: rgba(220, 53, 69, 0.55);
      color: #ff6b7a;
    }

    /* Palco Aberto das Máquinas no Hero (Sem containers + Hover interativo) */
    .hero-machines-showcase {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 28px;
      align-items: end;
      position: relative;
      padding-top: 6px;
    }

    /* Ao passar o mouse em uma máquina, a outra recolhe sutilmente ao fundo */
    .hero-machines-showcase:has(.machine-hotspot:hover) .machine-hotspot:not(:hover) {
      opacity: 0.42;
      filter: saturate(0.55) brightness(0.75);
    }

    .machine-hotspot {
      position: relative;
      min-height: 325px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      padding: 6px 10px 14px 10px;
      cursor: pointer;
      background: transparent;
      border: none;
      transition: opacity 0.35s ease, filter 0.35s ease;
    }

    /* Luz ambiente atrás de cada máquina (intensifica no hover) */
    .machine-hotspot::before {
      content: "";
      position: absolute;
      top: 46%;
      left: 50%;
      transform: translate(-50%, -50%) scale(0.92);
      width: 82%;
      height: 250px;
      border-radius: 50%;
      pointer-events: none;
      opacity: 0.25;
      transition: opacity 0.35s ease, transform 0.4s cubic-bezier(0.22, 1, 0.36, 1);
      z-index: 0;
    }

    .machine-hotspot.is-rotativa::before {
      background: radial-gradient(circle, rgba(13, 110, 253, 0.36) 0%, rgba(8, 192, 104, 0.1) 48%, transparent 72%);
    }

    .machine-hotspot.is-flexo::before {
      background: radial-gradient(circle, rgba(8, 192, 104, 0.36) 0%, rgba(8, 192, 104, 0.08) 48%, transparent 72%);
    }

    .machine-hotspot:hover::before,
    .machine-hotspot.tour-force-visible::before {
      opacity: 1;
      transform: translate(-50%, -50%) scale(1.08);
    }

    /* Sombra no chão sob a máquina */
    .machine-hotspot::after {
      content: "";
      position: absolute;
      bottom: 24px;
      left: 50%;
      transform: translateX(-50%);
      width: 76%;
      height: 28px;
      background: radial-gradient(ellipse at center, rgba(0, 0, 0, 0.78) 0%, rgba(0, 0, 0, 0.22) 50%, transparent 76%);
      filter: blur(7px);
      pointer-events: none;
      z-index: 1;
      transition: width 0.35s ease, opacity 0.35s ease;
    }

    .machine-hotspot:hover::after {
      width: 82%;
      opacity: 0.95;
    }

    .machine-visual-layer {
      position: relative;
      z-index: 2;
      width: 100%;
      height: 290px;
      display: flex;
      align-items: center;
      justify-content: center;
      will-change: transform;
    }

    .hero-machine-img {
      width: 100%;
      max-width: 540px;
      height: 100%;
      max-height: 290px;
      object-fit: contain;
      filter: drop-shadow(0 22px 26px rgba(0, 0, 0, 0.82));
      transition: transform 0.4s cubic-bezier(0.22, 1, 0.36, 1), filter 0.35s ease;
      user-select: none;
    }

    .machine-hotspot:hover .hero-machine-img {
      transform: translateY(-8px) scale(1.03);
      filter: drop-shadow(0 30px 36px rgba(0, 0, 0, 0.92)) brightness(1.07);
    }

    /* Quando o fallback .jpg de fundo preto for usado, mescla o fundo escuro no degradê */
    .hero-machine-img.blend-dark-bg {
      mix-blend-mode: lighten;
      filter: contrast(1.06) brightness(1.02);
    }

    .machine-hotspot:hover .hero-machine-img.blend-dark-bg {
      transform: translateY(-8px) scale(1.03);
      filter: contrast(1.08) brightness(1.1);
    }

    .hero-machine-empty {
      position: relative;
      z-index: 2;
      width: 78%;
      height: 210px;
      border-radius: 8px;
      border: 1px dashed rgba(255,255,255,0.14);
      background: rgba(0, 0, 0, 0.22);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      color: rgba(255,255,255,0.3);
      font-size: 0.78rem;
    }

    .hero-machine-empty i {
      font-size: 2.8rem;
    }

    /* Etiqueta discreta em repouso (some quando o hover aparece) */
    .machine-resting-tag {
      position: relative;
      z-index: 4;
      margin-top: 6px;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 5px 12px;
      border-radius: 6px;
      background: rgba(0, 0, 0, 0.42);
      border: 1px solid rgba(255,255,255,0.1);
      backdrop-filter: blur(6px);
      font-size: 0.78rem;
      font-weight: 700;
      color: rgba(255,255,255,0.9);
      visibility: visible;
      transition: opacity 0.14s ease, transform 0.14s ease, visibility 0.14s ease;
    }

    .machine-hotspot:hover .machine-resting-tag,
    .machine-hotspot:focus-within .machine-resting-tag,
    .machine-hotspot.tour-force-visible .machine-resting-tag {
      opacity: 0;
      visibility: hidden;
      transform: translateY(8px);
      pointer-events: none;
    }

    /* Painel flutuante interativo que surge no hover sobre a máquina */
    .machine-hover-hud {
      position: absolute;
      left: 50%;
      bottom: 8px;
      transform: translateX(-50%) translateY(16px);
      width: min(350px, 94%);
      z-index: 6;
      padding: 13px 15px;
      border-radius: 8px;
      background: rgba(18, 22, 20, 0.86);
      border: 1px solid rgba(255,255,255,0.14);
      backdrop-filter: blur(12px);
      box-shadow: 0 18px 36px rgba(0, 0, 0, 0.68);
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.26s ease, transform 0.32s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.26s ease;
    }

    .machine-hotspot.is-rotativa:hover .machine-hover-hud,
    .machine-hotspot.is-rotativa:focus-within .machine-hover-hud,
    .machine-hotspot.is-rotativa.tour-force-visible .machine-hover-hud {
      border-color: rgba(13, 110, 253, 0.55);
    }

    .machine-hotspot.is-flexo:hover .machine-hover-hud,
    .machine-hotspot.is-flexo:focus-within .machine-hover-hud,
    .machine-hotspot.is-flexo.tour-force-visible .machine-hover-hud {
      border-color: rgba(8, 192, 104, 0.55);
    }

    .machine-hotspot:hover .machine-hover-hud,
    .machine-hotspot:focus-within .machine-hover-hud,
    .machine-hotspot.tour-force-visible .machine-hover-hud {
      opacity: 1;
      transform: translateX(-50%) translateY(0);
      pointer-events: auto;
    }

    .btn-machine-primary {
      background-color: #0d6efd;
      border: 1px solid #0d6efd;
      color: #ffffff;
    }
    .btn-machine-primary:hover {
      background-color: #0b5ed7;
      border-color: #0a58ca;
      color: #ffffff;
    }

    .btn-machine-success {
      background-color: #08c068;
      border: 1px solid #08c068;
      color: #1f1f1f;
    }
    .btn-machine-success:hover {
      background-color: #06a055;
      border-color: #06a055;
      color: #ffffff;
    }

    /* =====================================================================
       CORPO PRINCIPAL (SOBREPÕE O HERO COM DEGRADÊ SUAVE NO PARALLAX)
    ===================================================================== */
    .producao-body-sheet {
      position: relative;
      z-index: 10;
      background-color: #1f1f1f;
      margin-top: -24px;
      padding-top: 16px;
      border-top: none;
      box-shadow: none;
    }

    .producao-body-sheet::before {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      bottom: 100%;
      height: 76px;
      background: linear-gradient(
        180deg,
        rgba(31, 31, 31, 0) 0%,
        rgba(31, 31, 31, 0.28) 38%,
        rgba(31, 31, 31, 0.72) 72%,
        #1f1f1f 100%
      );
      pointer-events: none;
      z-index: 10;
    }

    .producao-body-container {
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

    /* ERP Cards (Ordens dentro dos Modais) */
    .erp-card { border-radius: 6px; transition: background-color 0.18s ease, border-color 0.18s ease; overflow: hidden; border: 1px solid rgba(255,255,255,0.06); cursor: pointer; background-color: #202020; color: #fff; }
    .erp-card:hover { background-color: #2b2b2b; border-color: rgba(8, 192, 104, 0.35); }
    .card-concluido { background-color: rgba(8, 192, 104, 0.06) !important; border-left: 3px solid #08c068 !important; }
    .card-pendente { background-color: #202020 !important; border-left: 3px solid #6c757d !important; }
    .info-sm { font-size: 0.75rem; }

    /* Tabelas */
    .table {
      --bs-table-bg: transparent;
      --bs-table-color: #fff;
      --bs-table-hover-bg: rgba(255,255,255,0.06);
      --bs-table-hover-color: #fff;
      color: #fff;
      margin-bottom: 0;
    }
    .table thead th {
      background-color: #1d1d1d !important;
      color: rgba(255,255,255,0.6) !important;
      border-bottom: 1px solid rgba(255,255,255,0.1) !important;
      font-weight: 600;
    }
    .table tbody td {
      border-bottom: 1px solid rgba(255,255,255,0.05) !important;
      background-color: transparent !important;
      color: #fff !important;
    }
    .table-hover-row { transition: background-color 0.2s ease; cursor: pointer; }
    .table-hover-row:hover > td,
    .table-hover > tbody > tr:hover > td,
    .table-hover > tbody > tr:hover > * {
      background-color: rgba(255,255,255,0.06) !important;
      color: #fff !important;
      box-shadow: inset 0 0 0 9999px rgba(255, 255, 255, 0.03);
    }

    /* Modais (Padrão sólido sem degradê + bordas 8px) */
    .erp-modal {
      border-radius: 8px;
      border: 1px solid rgba(255,255,255,0.1);
      background-color: #262626;
      color: #fff;
      box-shadow: 0 16px 40px rgba(0,0,0,0.6);
      overflow: hidden;
    }
    .erp-modal .modal-header {
      padding: 14px 20px;
      border-bottom: 1px solid rgba(255,255,255,0.08);
      background-color: #1f1f1f !important;
    }
    .erp-modal .modal-footer {
      padding: 12px 20px;
      border-top: 1px solid rgba(255,255,255,0.08);
      background-color: #1f1f1f !important;
    }

    .list-group-item { background-color: transparent !important; border-color: rgba(255,255,255,0.05); color: #fff; }

    /* Progress Bar */
    .progress { height: 10px; border-radius: 99px; background-color: #1a1a1a; overflow: hidden; border: 1px solid rgba(255,255,255,0.08); }
    .progress-bar { background-color: #08c068; transition: width 0.4s ease; color: #1f1f1f; }

    /* Pagination */
    .pagination .page-link { background-color: #202020; border-color: rgba(255,255,255,0.1); color: rgba(255,255,255,0.6); }
    .pagination .page-item.active .page-link { background-color: #08c068; border-color: #08c068; color: #1f1f1f !important; }
    .pagination .page-link:hover { background-color: #2a2a2a; color: #fff; }
    .pagination .page-item.disabled .page-link { background-color: #1f1f1f; color: rgba(255,255,255,0.3); border-color: rgba(255,255,255,0.05); }

    /* ANIMAÇÃO DE ENTRADA E SAÍDA DO TOAST */
    .toast { transform: translateX(120%); transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1), opacity 0.4s ease !important; }
    .toast.showing, .toast.show { transform: translateX(0); }
    .toast-timer { height: 4px; background: #08c068; width: 100%; position: absolute; bottom: 0; left: 0; transform-origin: left; }
    @keyframes shrinkToast { from { width: 100%; } to { width: 0%; } }

    /* ANIMAÇÃO DE ENTRADA E SAÍDA DOS MODAIS */
    .modal.fade .modal-dialog { transform: scale(0.92) translateY(20px); transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1) !important; }
    .modal.show .modal-dialog { transform: scale(1) translateY(0); }

    /* APPLE STYLE SPINNER LOADER (DARK THEME) E OVERLAY INDIVIDUAL */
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
      background-color: #202020;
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

    /* TOUR POPOVER STYLES */
    .tour-popover {
      border: 1px solid #08c068 !important;
      --bs-popover-bg: #2a2a2a;
      --bs-popover-header-bg: #222;
      --bs-popover-header-color: #fff;
      --bs-popover-body-color: rgba(255,255,255,0.8);
      z-index: 1070 !important;
    }
    .tour-popover .popover-header { font-size: 0.85rem; font-weight: bold; border-bottom: 1px solid rgba(255,255,255,0.1); }
    .tour-popover .popover-arrow::after { border-bottom-color: #222 !important; border-top-color: #2a2a2a !important; }

    .tour-highlight {
      position: relative !important;
      z-index: 1060 !important;
      pointer-events: none !important;
      box-shadow: 0 0 15px rgba(8, 192, 104, 0.4), 0 0 0 2px #08c068 !important;
      border-radius: inherit;
    }
    .tour-highlight-parent {
      z-index: 1056 !important;
    }

    /* Botão de ajuda inline no cabeçalho */
    .btn-ajuda-inline {
      background-color: rgba(0,0,0,0.25);
      color: rgba(255,255,255,0.72);
      border: 1px solid rgba(255,255,255,0.15);
      border-radius: 6px;
      padding: 4px 10px;
      font-size: 0.76rem;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: color 0.2s ease, border-color 0.2s ease, background-color 0.2s ease;
    }
    .btn-ajuda-inline:hover { color: #08c068; border-color: rgba(8, 192, 104, 0.5); }

    /* ESTILIZAÇÃO DO CALENDÁRIO */
    .hover-cell-calendar { transition: background-color 0.2s ease; }
    .hover-cell-calendar:hover { background-color: rgba(255,255,255,0.05) !important; }
    .cursor-pointer { cursor: pointer; }

    /* LISTA SORTABLE DE COLUNAS DE EXPORTAÇÃO */
    .sortable-col-item {
      transition: background-color 0.2s, opacity 0.2s, border-color 0.2s;
      user-select: none;
      cursor: grab;
    }
    .sortable-col-item:active { cursor: grabbing; }
    .sortable-col-item:hover { background-color: rgba(255,255,255,0.06) !important; border-color: rgba(255,255,255,0.16) !important; }
    .sortable-col-item.col-desmarcada { opacity: 0.45; }
    .sortable-col-item.col-desmarcada .col-label-text { text-decoration: line-through; color: rgba(255,255,255,0.5) !important; }
    .sortable-ghost { opacity: 0.5; border: 1px dashed #08c068 !important; background-color: rgba(8, 192, 104, 0.08) !important; }

    .col-export-check {
      background-color: #1f1f1f;
      border-color: rgba(255,255,255,0.25);
      cursor: pointer;
    }
    .col-export-check:checked {
      background-color: #08c068;
      border-color: #08c068;
    }
    .col-export-check:focus {
      box-shadow: 0 0 0 0.2rem rgba(8, 192, 104, 0.25);
      border-color: #08c068;
    }

    /* SLOTS DE PADRÕES SALVOS */
    .slot-preset-empty {
      border: 1px dashed rgba(255,255,255,0.18);
      transition: all 0.2s ease;
    }
    .slot-preset-empty:hover {
      border-color: #08c068;
      background-color: rgba(8, 192, 104, 0.06) !important;
    }
    .slot-preset-filled {
      transition: all 0.2s ease;
    }
    .slot-preset-filled:hover {
      border-color: rgba(8, 192, 104, 0.55) !important;
      background-color: rgba(255,255,255,0.04) !important;
    }
    .slot-preset-active {
      border-color: #08c068 !important;
      background-color: rgba(8, 192, 104, 0.1) !important;
    }
    .slot-action-btn {
      transition: color 0.15s ease;
      line-height: 1;
    }
    .slot-action-btn:hover { color: #08c068 !important; }
    .slot-action-btn.text-danger:hover { color: #ff5b69 !important; }

    /* Custom CSS para o scroll dentro da célula do calendário */
    .scroll-calendar-cell::-webkit-scrollbar { width: 3px; }
    .scroll-calendar-cell::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 10px; }
    .scroll-calendar-cell:hover::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.25); }

    @media (hover: none), (max-width: 991.98px) {
      .course-sticky-card { position: static; }
      .machine-resting-tag { display: none; }
      .machine-hover-hud {
        position: relative;
        left: auto;
        bottom: auto;
        transform: none;
        width: 100%;
        opacity: 1;
        pointer-events: auto;
        margin-top: 8px;
        padding: 11px 12px;
      }
      .machine-hotspot:hover .machine-hover-hud,
      .machine-hotspot:focus-within .machine-hover-hud {
        transform: none;
      }
      .machine-hotspot:hover .hero-machine-img,
      .machine-hotspot:hover .hero-machine-img.blend-dark-bg {
        transform: none;
      }
      .hero-machines-showcase:has(.machine-hotspot:hover) .machine-hotspot:not(:hover) {
        opacity: 1;
        filter: none;
      }
    }

    @media (max-width: 767.98px) {
      body { flex-direction: column; }
      .sidebar { display: none; }
      .content { width: 100%; }
      /* No mobile, evita que o hero sticky ocupe toda a altura da tela */
      .producao-hero {
        position: relative;
        top: auto;
        padding: 16px 14px 38px 14px;
      }
      .hero-title { font-size: 1.35rem; }
      .hero-meta-bar { gap: 6px; margin-top: 10px; }
      .hero-pill { font-size: 0.7rem; padding: 4px 9px; }
      .hero-machines-showcase {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
        padding-top: 4px;
      }
      .machine-hotspot {
        min-height: auto;
        padding: 4px 0;
      }
      .machine-hotspot::before { height: 150px; }
      .machine-hotspot::after { bottom: 92px; height: 18px; }
      .machine-visual-layer { height: 135px; }
      .hero-machine-img { max-height: 135px; }
      .machine-hover-hud { padding: 10px; }
      .machine-hover-hud strong { font-size: 0.8rem !important; }
      .machine-hover-hud .btn { font-size: 0.72rem !important; padding: 6px 8px !important; }
      .producao-body-sheet {
        margin-top: -12px;
        padding-top: 12px;
        box-shadow: none;
      }
      .producao-body-sheet::before {
        height: 44px;
      }
      .producao-body-container { padding: 0 14px 24px 14px; }
      .section-box, .course-sticky-card { padding: 16px; }
    }

    @media (max-width: 480px) {
      .hero-machines-showcase {
        grid-template-columns: 1fr;
        gap: 18px;
      }
      .machine-visual-layer { height: 165px; }
      .hero-machine-img { max-height: 165px; }
      .machine-hotspot::after { bottom: 96px; }
    }
    .offcanvas { background-color: #1f1f1f !important; }
  </style>
</head>
<body>

  <div class="sidebar d-none d-md-flex">
    <div class="text-center mb-4 mt-2"><img src="/img/logo-branca.png" class="img-fluid" style="max-width:130px;"></div>
    <div class="flex-grow-1">${menuHTML}</div>
  </div>

  <div class="offcanvas offcanvas-start text-white" tabindex="-1" id="sidebarMenu">
    <div class="offcanvas-header border-bottom border-custom">
      <h5 class="offcanvas-title ms-2" style="font-size: 0.9rem;"><i class="ph-bold ph-list text-muted me-2"></i> Menu</h5>
      <button type="button" class="btn-close btn-close-white" data-bs-dismiss="offcanvas"></button>
    </div>
    <div class="offcanvas-body">
      <div class="text-center mb-4 mt-2"><img src="/img/logo.png" class="img-fluid" style="max-width:140px;"></div>
      ${menuHTML}
    </div>
  </div>

  <div class="content">
    <!-- HERO SECTION COM DEGRADÊ VERTICAL + PARALLAX + MÁQUINAS EM DESTAQUE -->
    <section class="producao-hero">
      <div class="producao-hero-inner">
        <!-- Barra Superior + Título -->
        <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
          <div class="d-flex align-items-center gap-2">
            <button class="btn btn-sm btn-outline-secondary border-custom d-md-none" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebarMenu" id="btn-tour-menu">
              <i class="ph-bold ph-list text-white"></i>
            </button>
            <h1 class="hero-title mb-0">Ordens de Produção</h1>
          </div>

          <div class="d-flex align-items-center gap-2">
            <button type="button" id="tour-calendario" class="btn btn-sm btn-outline-info fw-bold px-3" style="font-size: 0.76rem; background: rgba(0,0,0,0.25);" data-bs-toggle="modal" data-bs-target="#modalCalendario">
              <i class="ph-bold ph-calendar-blank me-1"></i> Calendário
            </button>
            <button type="button" class="btn-ajuda-inline" id="btnAjudaTour" onclick="toggleTourMode()" title="Como funciona esta tela?">
              <i class="ph-fill ph-question"></i> <span class="d-none d-sm-inline">Ajuda</span>
            </button>
          </div>
        </div>

        <!-- Resumo Rápido -->
        <div class="hero-meta-bar mt-0 mb-3 mb-md-4">
          <span class="hero-pill">
            <i class="ph-bold ph-clipboard-text me-1 text-accent"></i> ${totalOrdens} ordem(ns) ativas
          </span>
          <span class="hero-pill hero-pill-accent">
            <i class="ph-bold ph-check-circle me-1"></i> ${totalConcluidas} concluída(s)
          </span>
          ${totalNovas > 0 ? `
          <span class="hero-pill hero-pill-danger">
            <i class="ph-fill ph-bell-ringing me-1"></i> ${totalNovas} nova(s) importada(s)
          </span>` : ''}
        </div>

        <!-- PALCO ABERTO DAS MÁQUINAS NO HERO (SEM CONTAINERS + HOVER INTERATIVO) -->
        <div class="hero-machines-showcase">
          <!-- Máquina 1: Rotativa / Plana -->
          <div class="machine-hotspot is-rotativa" onclick="document.getElementById('btn-rotativa').click()">
            <div class="machine-visual-layer">
              <img src="/img/rotativa.png"
                   alt="Máquina Rotativa / Plana"
                   class="hero-machine-img"
                   draggable="false"
                   onerror="if(!this.dataset.triedJpg){this.dataset.triedJpg='1'; this.classList.add('blend-dark-bg'); this.src='/img/rotativa.jpg';} else {this.style.display='none'; this.nextElementSibling.classList.remove('d-none');}" />
              <div class="hero-machine-empty d-none">
                <i class="ph-fill ph-gear"></i>
                <span>Imagem rotativa.png</span>
              </div>
            </div>

            <div class="machine-resting-tag">
              <i class="ph-fill ph-gear text-primary"></i>
              <span>Rotativa / Plana</span>
              <span class="badge ${rotativaNovas > 0 ? 'bg-danger' : 'bg-primary'} badge-notif-rotativa">${rotativa.length}</span>
            </div>

            <div class="machine-hover-hud" onclick="event.stopPropagation();">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <div>
                  <span class="text-uppercase fw-bold d-block" style="font-size: 0.62rem; letter-spacing: 0.7px; color: #5ea3ff;">Setor de Corte</span>
                  <strong class="text-white" style="font-size: 0.9rem;">Rotativa / Plana</strong>
                </div>
                <span class="text-white-50 text-end" style="font-size: 0.68rem;">
                  ${rotativaPendentes} pend. • ${rotativaConcluidas} concl.
                </span>
              </div>
              <button id="btn-rotativa"
                      type="button"
                      class="btn btn-sm btn-machine-primary w-100 py-2 fw-bold shadow-sm d-flex align-items-center justify-content-center"
                      data-bs-toggle="modal"
                      data-bs-target="#modalRotativa"
                      style="font-size: 0.8rem;"
                      onclick="event.stopPropagation(); marcarVisualizado('rotativa', this)">
                <i class="ph-fill ph-gear me-2"></i>
                <span>Abrir Rotativa / Plana</span>
                <span class="badge ${rotativaNovas > 0 ? 'bg-danger' : 'bg-dark bg-opacity-50'} ms-2">${rotativa.length}</span>
              </button>
            </div>
          </div>

          <!-- Máquina 2: Flexográfica -->
          <div class="machine-hotspot is-flexo" onclick="document.getElementById('btn-flexo').click()">
            <div class="machine-visual-layer">
              <img src="/img/flexografica.png"
                   alt="Máquina Flexográfica"
                   class="hero-machine-img"
                   draggable="false"
                   onerror="if(!this.dataset.triedJpg){this.dataset.triedJpg='1'; this.classList.add('blend-dark-bg'); this.src='/img/flexografica.jpg';} else {this.style.display='none'; this.nextElementSibling.classList.remove('d-none');}" />
              <div class="hero-machine-empty d-none">
                <i class="ph-fill ph-stack"></i>
                <span>Imagem flexografica.png</span>
              </div>
            </div>

            <div class="machine-resting-tag">
              <i class="ph-fill ph-stack text-accent"></i>
              <span>Flexográfica</span>
              <span class="badge ${flexoNovas > 0 ? 'bg-danger' : 'bg-success text-dark'} badge-notif-flexografica">${flexo.length}</span>
            </div>

            <div class="machine-hover-hud" onclick="event.stopPropagation();">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <div>
                  <span class="text-uppercase fw-bold d-block text-accent" style="font-size: 0.62rem; letter-spacing: 0.7px;">Setor de Impressão</span>
                  <strong class="text-white" style="font-size: 0.9rem;">Flexográfica</strong>
                </div>
                <span class="text-white-50 text-end" style="font-size: 0.68rem;">
                  ${flexoPendentes} pend. • ${flexoConcluidas} concl.
                </span>
              </div>
              <button id="btn-flexo"
                      type="button"
                      class="btn btn-sm btn-machine-success w-100 py-2 fw-bold shadow-sm d-flex align-items-center justify-content-center"
                      data-bs-toggle="modal"
                      data-bs-target="#modalFlexo"
                      style="font-size: 0.8rem;"
                      onclick="event.stopPropagation(); marcarVisualizado('flexografica', this)">
                <i class="ph-fill ph-stack me-2"></i>
                <span>Abrir Flexográfica</span>
                <span class="badge ${flexoNovas > 0 ? 'bg-danger text-white' : 'bg-dark bg-opacity-50 text-white'} ms-2">${flexo.length}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- CORPO PRINCIPAL (SOBREPÕE O HERO COM ROLAGEM PARALLAX) -->
    <div class="producao-body-sheet">
      <div class="producao-body-container">
        <div class="row g-4">

          <!-- COLUNA PRINCIPAL (IMPORTAÇÃO + HISTÓRICO) -->
          <div class="col-12 col-lg-8 d-flex flex-column gap-4">

            <!-- SEÇÃO 1: IMPORTAR PLANILHA EXCEL -->
            <div class="section-box position-relative" id="tour-importar">
              <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <div>
                  <h2 class="section-heading">
                    <i class="ph-fill ph-file-csv text-accent me-2"></i> Importar Planilha Excel
                  </h2>
                  <span class="text-muted" style="font-size: 0.74rem;">
                    Envie o arquivo .xlsx ou .xls para gerar e separar automaticamente as ordens da Rotativa e da Flexográfica
                  </span>
                </div>
                <button type="button" class="btn btn-sm btn-outline-danger px-3" data-bs-toggle="modal" data-bs-target="#modalLimpar" title="Limpar Tudo">
                  <i class="ph-bold ph-trash me-1"></i> Limpar Painel
                </button>
              </div>

              <div class="bg-custom-darker border border-custom rounded p-3">
                <form action="/importar" method="POST" enctype="multipart/form-data" class="row g-2 align-items-center" id="formImportacao">
                  <div class="col-12 col-md-8">
                    <input type="file" name="planilha" accept=".xlsx,.xls" class="form-control form-control-sm shadow-sm" required>
                  </div>
                  <div class="col-12 col-md-4 d-flex gap-2">
                    <button type="submit" class="btn btn-sm btn-primary flex-grow-1 shadow-sm fw-bold py-2">
                      <i class="ph-bold ph-play me-1"></i> Gerar Ordens
                    </button>
                  </div>
                </form>
              </div>
            </div>

            <!-- SEÇÃO 2: HISTÓRICO DE IMPORTAÇÕES GERADAS -->
            <div class="section-box position-relative">
              <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <div>
                  <h2 class="section-heading" id="tour-historico">
                    <i class="ph-bold ph-clock text-accent me-2"></i> Histórico de Importações Geradas
                  </h2>
                  <span class="text-muted" style="font-size: 0.74rem;">
                    Clique em qualquer linha para baixar a planilha referente àquela geração
                  </span>
                </div>
                <span class="badge bg-custom-darker border border-custom text-white-50 px-2 py-1" style="font-size: 0.7rem;">
                  Página ${page} de ${totalPages}
                </span>
              </div>

              <div class="table-responsive bg-custom-darker border border-custom rounded shadow-sm position-relative" id="tabelaContainer">
                <table class="table table-sm table-hover align-middle mb-0" style="font-size: 0.8rem;">
                  <thead>
                    <tr>
                      <th class="py-2 px-3">Data de Geração das Ordens</th>
                      <th class="py-2 px-3 text-center">Ordens Geradas Neste Dia</th>
                      <th class="py-2 px-3 text-end">Ação</th>
                    </tr>
                  </thead>
                  <tbody class="border-top-0">
                    ${historico.length === 0 ? '<tr><td colspan="3" class="text-center text-muted py-5"><i class="ph-bold ph-download-simple fs-1 d-block mb-3 opacity-25"></i><span style="font-size:0.8rem;">Nenhum histórico encontrado.</span></td></tr>' : historico.map(h => `
                      <tr class="table-hover-row" onclick="window.open('/exportar/historico?lote=${h.lote_id}', '_blank')" title="Clique para baixar esta geração específica">
                        <td class="fw-bold text-white py-2 px-3"><i class="ph-bold ph-clock text-muted me-2"></i> ${h.data_formatada}</td>
                        <td class="text-center text-muted py-2 px-3">${h.total_pedidos} registros nesta geração</td>
                        <td class="text-end py-2 px-3">
                          <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-accent fw-bold shadow-sm py-1 px-2" style="font-size: 0.75rem;"><i class="ph-bold ph-download-simple me-1"></i> Histórico</button>
                        </td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>

              ${paginacaoHtml}
            </div>

          </div>

          <!-- COLUNA LATERAL FIXA (RESUMO DE PRODUÇÃO + ATALHOS) -->
          <div class="col-12 col-lg-4">
            <div class="course-sticky-card">
              <div class="d-flex justify-content-between align-items-center mb-3">
                <div>
                  <span class="text-muted text-uppercase fw-bold d-block" style="font-size: 0.65rem; letter-spacing: 0.7px;">Resumo da Produção</span>
                  <div class="fw-bold text-white" style="font-size: 1.35rem; line-height: 1.2;">
                    ${totalOrdens} <span class="text-white-50 fw-normal" style="font-size: 0.85rem;">ordem(ns)</span>
                  </div>
                </div>
                <span class="badge bg-custom-darker border border-custom text-accent px-2 py-1" style="font-size: 0.68rem;">
                  <i class="ph-fill ph-factory me-1"></i> Painel Ativo
                </span>
              </div>

              <div class="row g-2 mb-3">
                <div class="col-6">
                  <div class="p-2 px-3 rounded bg-custom-darker border border-custom">
                    <span class="text-muted d-block" style="font-size: 0.64rem; text-transform: uppercase;">Pendentes</span>
                    <strong class="text-white" style="font-size: 1.15rem;">${totalPendentes}</strong>
                  </div>
                </div>
                <div class="col-6">
                  <div class="p-2 px-3 rounded bg-custom-darker border border-success border-opacity-25">
                    <span class="text-muted d-block" style="font-size: 0.64rem; text-transform: uppercase;">Concluídas</span>
                    <strong class="text-accent" style="font-size: 1.15rem;">${totalConcluidas}</strong>
                  </div>
                </div>
              </div>

              <div class="mb-3">
                <div class="spec-row">
                  <span class="text-muted"><i class="ph-fill ph-gear me-2 text-primary"></i>Rotativa / Plana</span>
                  <strong class="text-white">${rotativaConcluidas} / ${rotativa.length}</strong>
                </div>
                <div class="spec-row">
                  <span class="text-muted"><i class="ph-fill ph-stack me-2 text-accent"></i>Flexográfica</span>
                  <strong class="text-white">${flexoConcluidas} / ${flexo.length}</strong>
                </div>
                <div class="spec-row">
                  <span class="text-muted"><i class="ph-fill ph-bell-ringing me-2 text-warning"></i>Novas não vistas</span>
                  <strong class="${totalNovas > 0 ? 'text-danger' : 'text-white-50'}">${totalNovas}</strong>
                </div>
              </div>

              <div class="d-grid gap-2">
                <button type="button" class="btn btn-sm btn-success fw-bold text-dark py-2 shadow-sm" onclick="abrirConfigExportacao('rotativa')">
                  <i class="ph-bold ph-file-xls me-1"></i> Exportar Rotativa / Plana
                </button>
                <button type="button" class="btn btn-sm btn-outline-success fw-bold py-2" onclick="abrirConfigExportacao('flexo')">
                  <i class="ph-bold ph-file-xls me-1"></i> Exportar Flexográfica
                </button>
                <button type="button" class="btn btn-sm btn-outline-secondary text-white py-2" data-bs-toggle="modal" data-bs-target="#modalCalendario">
                  <i class="ph-bold ph-calendar-blank text-info me-1"></i> Abrir Calendário de Entregas
                </button>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  </div>

  <div class="toast-container position-fixed bottom-0 end-0 p-4" style="z-index: 2050;">
      <div id="sucessoToast" class="toast shadow-lg border-0 bg-custom-darker text-white overflow-hidden position-relative" style="border: 1px solid rgba(8,192,104,0.3) !important;" role="alert" aria-live="assertive" aria-atomic="true">
          <div class="toast-header bg-transparent border-bottom-0 pb-0 pt-3 px-3 text-white d-flex justify-content-between">
              <div>
                  <i class="ph-fill ph-check-circle fs-5 me-2 text-accent" id="sucessoIcon"></i>
                  <strong class="fs-6" id="sucessoTitulo">Concluído!</strong>
              </div>
              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast" aria-label="Fechar"></button>
          </div>
          <div class="toast-body pt-1 pb-4 px-3 position-relative">
              <p class="text-white mb-0" style="font-size:0.8rem; opacity: 0.8; white-space: pre-wrap;" id="sucessoSub">Operação realizada com sucesso.</p>
          </div>
          <div class="toast-timer position-absolute bottom-0 start-0" id="sucessoTimer" style="display: none;"></div>
      </div>

      <div id="erroToast" class="toast shadow-lg border-0 bg-custom-darker text-white overflow-hidden position-relative" style="border: 1px solid rgba(220,53,69,0.3) !important;" role="alert" aria-live="assertive" aria-atomic="true">
          <div class="toast-header bg-transparent border-bottom-0 pb-0 pt-3 px-3 text-white d-flex justify-content-between">
              <div>
                  <i class="ph-fill ph-x-circle fs-5 me-2 text-danger"></i>
                  <strong class="fs-6" id="erroTitulo">Erro!</strong>
              </div>
              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast" aria-label="Fechar"></button>
          </div>
          <div class="toast-body pt-1 pb-4 px-3 position-relative">
              <p class="text-white mb-0" style="font-size:0.8rem; opacity: 0.8; white-space: pre-wrap;" id="erroSub">Ocorreu um erro ao processar.</p>
          </div>
          <div class="toast-timer position-absolute bottom-0 start-0 bg-danger" id="erroTimer" style="display: none; height: 4px;"></div>
      </div>
  </div>

  <div class="modal fade" id="modalCalendario" tabindex="-1">
    <div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
      <div class="modal-content erp-modal shadow-lg">
        <div class="modal-header">
          <h6 class="modal-title fw-bold text-white"><i class="ph-fill ph-calendar-check text-info me-2"></i> Calendário de Produção e Faturamento</h6>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body p-3 p-md-4 bg-custom-dark">

          <div class="d-flex justify-content-between align-items-center mb-3 position-relative flex-wrap gap-2">
            <div class="d-flex align-items-center gap-2">
                <span class="d-flex align-items-center gap-1 text-white-50 fw-medium" style="font-size: 0.7rem;">
                    <span style="width:12px; height:12px; background-color:#0d6efd; border-radius:3px; display:inline-block;"></span> Rotativa / Plana
                </span>
                <span class="d-flex align-items-center gap-1 text-white-50 fw-medium ms-1" style="font-size: 0.7rem;">
                    <span style="width:12px; height:12px; background-color:#198754; border-radius:3px; display:inline-block;"></span> Flexográfica
                </span>
            </div>

            <h5 class="mb-0 text-white fw-bold d-none d-md-block position-absolute start-50 translate-middle-x" id="mesAnoCalendario" style="text-transform: capitalize;">Mês Ano</h5>
            <h5 class="mb-0 text-white fw-bold d-md-none w-100 text-center order-first" id="mesAnoCalendarioMobile" style="text-transform: capitalize;">Mês Ano</h5>

            <div class="d-flex gap-1 ms-auto ms-md-0">
                <button class="btn btn-sm btn-outline-secondary text-white border-custom shadow-sm px-3" onclick="mudarMesCalendario(-1)"><i class="ph-bold ph-caret-left"></i></button>
                <button class="btn btn-sm btn-outline-secondary text-white border-custom shadow-sm px-3" onclick="mudarMesCalendario(1)"><i class="ph-bold ph-caret-right"></i></button>
            </div>
          </div>

          <div class="table-responsive bg-custom-darker border border-custom rounded shadow-sm">
            <table class="table table-bordered table-sm align-middle mb-0" style="table-layout: fixed; min-width: 700px; border-color: rgba(255,255,255,0.05);">
              <thead style="background-color: #1f1f1f;">
                <tr>
                  <th class="py-2 px-1 text-white-50 text-center" style="width: 14.28%;">Dom</th>
                  <th class="py-2 px-1 text-white-50 text-center" style="width: 14.28%;">Seg</th>
                  <th class="py-2 px-1 text-white-50 text-center" style="width: 14.28%;">Ter</th>
                  <th class="py-2 px-1 text-white-50 text-center" style="width: 14.28%;">Qua</th>
                  <th class="py-2 px-1 text-white-50 text-center" style="width: 14.28%;">Qui</th>
                  <th class="py-2 px-1 text-white-50 text-center" style="width: 14.28%;">Sex</th>
                  <th class="py-2 px-1 text-white-50 text-center" style="width: 14.28%;">Sáb</th>
                </tr>
              </thead>
              <tbody id="corpoCalendario">
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="modal fade" id="modalDetalhesDia" tabindex="-1">
      <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content erp-modal shadow-lg">
          <div class="modal-header">
            <h6 class="modal-title fw-bold text-white"><i class="ph-fill ph-calendar-check text-accent me-2"></i> Pedidos do Dia: <span id="tituloModalDia"></span></h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4 bg-custom-dark text-sm">
             <div class="row g-4">
                 <div class="col-md-6 border-md-end pe-md-3">
                     <h6 class="fw-bold text-primary mb-3"><i class="ph-fill ph-gear me-1"></i> Rotativa / Plana</h6>
                     <div id="listaDiaRotativa" class="d-flex flex-column gap-2"></div>
                 </div>
                 <div class="col-md-6 ps-md-3 mt-4 mt-md-0">
                     <h6 class="fw-bold text-success mb-3"><i class="ph-fill ph-stack me-1"></i> Flexográfica</h6>
                     <div id="listaDiaFlexo" class="d-flex flex-column gap-2"></div>
                 </div>
             </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-sm btn-outline-secondary px-4 fw-bold shadow-sm text-white" data-bs-dismiss="modal">Fechar</button>
          </div>
        </div>
      </div>
  </div>

  <div class="modal fade" id="modalLimpar" tabindex="-1">
    <div class="modal-dialog modal-sm modal-dialog-centered">
      <div class="modal-content erp-modal shadow-lg">
        <div class="modal-body text-center p-4 bg-custom-darker">
          <i class="ph-bold ph-trash text-danger mb-3" style="font-size: 3rem;"></i>
          <h6 class="fw-bold text-white mb-2" style="font-size: 0.9rem;">Limpar tudo?</h6>
          <p class="text-muted mb-4" style="font-size: 0.75rem;">Esta ação arquivará as ordens atuais e limpará o painel. Continuar?</p>
          <div class="d-flex gap-2">
            <button class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Não</button>
            <form action="/limpar" method="POST" class="w-100 m-0"><button type="submit" class="btn btn-sm btn-danger w-100 fw-bold">Sim, Limpar</button></form>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="modal fade" id="modalProcessamento" tabindex="-1" data-bs-backdrop="static">
    <div class="modal-dialog modal-dialog-centered modal-sm">
      <div class="modal-content erp-modal shadow-lg">
        <div class="modal-body p-4 text-center bg-custom-darker">
          <i class="ph-bold ph-gear ph-spin text-accent mb-3" style="font-size: 3rem;"></i>
          <h6 class="fw-bold text-white mb-2" style="font-size: 0.9rem;">Processando Planilha</h6>
          <p id="textoEtapa" class="text-muted mb-4" style="font-size: 0.75rem;">Iniciando leitura dos dados...</p>
          <div class="progress shadow-sm" style="height: 10px;">
            <div id="barraProgresso" class="progress-bar progress-bar-striped progress-bar-animated text-dark" style="width: 0%; font-size: 0.6rem;"></div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="modal fade" id="modalSugestaoDownload" tabindex="-1" data-bs-backdrop="static">
    <div class="modal-dialog modal-dialog-centered modal-lg">
      <div class="modal-content erp-modal shadow-lg">
        <div class="modal-header">
          <h6 class="modal-title fw-bold text-white"><i class="ph-fill ph-check-circle text-success me-2"></i> Importação Concluída</h6>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Fechar"></button>
        </div>
        <div class="modal-body p-4 bg-custom-dark">
          <div class="d-flex align-items-center mb-4">
             <div class="d-flex align-items-center justify-content-center bg-custom-darker rounded shadow-sm border border-custom me-3" style="width: 56px; height: 56px;">
                 <i class="ph-fill ph-file-csv fs-1 text-accent"></i>
             </div>
             <div>
                 <h6 class="fw-bold text-white mb-1" style="font-size: 0.95rem;">Ordens Geradas com Sucesso</h6>
                 <p class="text-muted mb-0" style="font-size:0.8rem;">A planilha foi processada e as ordens separadas. O que deseja fazer a seguir?</p>
             </div>
          </div>

          <div class="row g-4">
             <div class="col-md-6">
                 <div class="p-3 bg-custom-darker border border-custom rounded h-100">
                     <h6 class="text-muted fw-bold mb-3" style="font-size: 0.75rem;"><i class="ph-bold ph-download-simple me-1"></i> EXPORTAR PLANILHAS</h6>
                     <div class="d-flex flex-column gap-2">
                         <button type="button" class="btn btn-sm btn-primary fw-bold shadow-sm text-dark text-start" onclick="bootstrap.Modal.getInstance(document.getElementById('modalSugestaoDownload')).hide(); abrirConfigExportacao('rotativa');">
                             <i class="ph-fill ph-gear me-2"></i> Baixar Rotativa / Plana
                         </button>
                         <button type="button" class="btn btn-sm btn-success fw-bold shadow-sm text-dark text-start" onclick="bootstrap.Modal.getInstance(document.getElementById('modalSugestaoDownload')).hide(); abrirConfigExportacao('flexo');">
                             <i class="ph-fill ph-stack me-2"></i> Baixar Flexográfica
                         </button>
                     </div>
                 </div>
             </div>

             <div class="col-md-6">
                 <div class="p-3 bg-custom-darker border border-custom rounded h-100">
                     <h6 class="text-muted fw-bold mb-3" style="font-size: 0.75rem;"><i class="ph-bold ph-share-network me-1"></i> INTEGRAÇÃO WORKSPACE</h6>
                     <div class="d-flex flex-column gap-2">
                         <button type="button" class="btn btn-sm btn-outline-info fw-bold shadow-sm text-white text-start" onclick="bootstrap.Modal.getInstance(document.getElementById('modalSugestaoDownload')).hide(); prepararEnvioKanban('modalRotativa');">
                             <i class="ph-bold ph-kanban me-2"></i> Gerar Cards Rotativa (Corte)
                         </button>
                         <button type="button" class="btn btn-sm btn-outline-info fw-bold shadow-sm text-white text-start" onclick="bootstrap.Modal.getInstance(document.getElementById('modalSugestaoDownload')).hide(); prepararEnvioKanban('modalFlexo');">
                             <i class="ph-bold ph-kanban me-2"></i> Gerar Cards Flexo (Pintura)
                         </button>
                     </div>
                 </div>
             </div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-white fw-bold px-4" data-bs-dismiss="modal">
               Fechar
           </button>
        </div>
      </div>
    </div>
  </div>

  <!-- MODAL: CONFIGURAÇÃO DO EXCEL -->
  <div class="modal fade" id="modalConfigExportacao" tabindex="-1" style="z-index: 2065;" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
          <form id="formExportacaoExcel" method="GET" action="" class="modal-content erp-modal shadow-lg" onsubmit="salvarOrdemColunas(event)">
              <div class="modal-header">
                  <h6 class="modal-title fw-bold text-white"><i class="ph-bold ph-file-xls text-success me-2"></i> Gerar Relatório Excel</h6>
                  <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
              </div>
              <div class="modal-body p-4 bg-custom-dark">

                  <!-- SLOTS DE FILTROS SALVOS NA CONTA -->
                  <div class="mb-3">
                      <div class="d-flex justify-content-between align-items-center mb-2">
                          <label class="form-label text-white-50 fw-bold mb-0" style="font-size: 0.75rem;">
                              <i class="ph-bold ph-bookmarks text-accent me-1"></i> Padrões Salvos na Conta
                          </label>
                          <span class="text-muted" style="font-size: 0.65rem;">2 slots disponíveis</span>
                      </div>
                      <div class="row g-2" id="containerSlotsExport">
                          <!-- Preenchido via JS -->
                      </div>
                      <div id="boxNomeSlotExport" class="mt-2 p-2 rounded bg-custom-darker border border-success border-opacity-50" style="display: none;">
                          <label class="form-label text-white-50 fw-bold mb-1" id="labelBoxNomeSlot" style="font-size: 0.7rem;">Salvar configuração atual no Slot 1:</label>
                          <div class="input-group input-group-sm">
                              <input type="text" id="inputNomeSlotExport" class="form-control bg-custom-dark border-custom text-white" placeholder="Ex: Corte Diário, Resumo..." maxlength="30" onkeydown="if(event.key === 'Enter'){ event.preventDefault(); confirmarSalvarSlot(); } else if(event.key === 'Escape'){ cancelarEdicaoSlot(); }">
                              <button type="button" id="btnConfirmarSalvarSlot" class="btn btn-success text-dark fw-bold px-3" onclick="confirmarSalvarSlot()">Salvar</button>
                              <button type="button" class="btn btn-outline-secondary border-custom text-white" onclick="cancelarEdicaoSlot()" title="Cancelar"><i class="ph-bold ph-x"></i></button>
                          </div>
                      </div>
                  </div>

                  <hr class="border-custom my-3">

                  <!-- MÚLTIPLOS FILTROS DE AGRUPAMENTO / ORDENAÇÃO (ATÉ 3) -->
                  <div class="mb-3">
                      <div class="d-flex justify-content-between align-items-center mb-2">
                          <label class="form-label text-white-50 fw-bold mb-0" style="font-size: 0.75rem;">
                              <i class="ph-bold ph-funnel me-1"></i> Agrupar e Ordenar linhas por:
                              <span class="badge bg-custom-darker border border-custom text-accent ms-1" id="badgeQtdFiltrosExport" style="font-size: 0.65rem;">1/3</span>
                          </label>
                          <button type="button" id="btnAddFiltroExport" class="btn btn-link btn-sm text-accent text-decoration-none p-0 fw-bold" style="font-size: 0.72rem;" onclick="adicionarFiltroExport()">
                              <i class="ph-bold ph-plus-circle me-1"></i> Adicionar filtro
                          </button>
                      </div>
                      <input type="hidden" name="agrupamento" id="hiddenAgrupamentoExport">
                      <div id="containerFiltrosExport" class="d-flex flex-column gap-2">
                          <!-- Preenchido via JS (até 3 selects) -->
                      </div>
                      <small class="text-muted mt-2 d-block" style="font-size: 0.65rem;">O 1º filtro separa os grupos com linha em branco no Excel; o 2º e 3º refinam a ordenação dentro de cada grupo.</small>
                  </div>

                  <hr class="border-custom my-3">

                  <div>
                      <div class="d-flex justify-content-between align-items-center mb-2">
                          <label class="form-label text-white-50 fw-bold mb-0" style="font-size: 0.75rem;"><i class="ph-bold ph-arrows-down-up me-1"></i> Colunas e Ordem na Planilha:</label>
                          <button type="button" class="btn btn-link btn-sm text-accent text-decoration-none p-0 fw-medium" style="font-size: 0.7rem;" onclick="restaurarPadraoExportacao()">
                              <i class="ph-bold ph-arrow-counter-clockwise me-1"></i> Restaurar padrão
                          </button>
                      </div>
                      <input type="hidden" name="colunas" id="hiddenColunasExport">
                      <div id="sortableColunasExport" class="d-flex flex-column gap-2" style="max-height: 220px; overflow-y: auto; padding-right: 4px;">
                          <!-- Preenchido via JS em formato de lista -->
                      </div>
                      <small class="text-muted mt-3 d-block" style="font-size: 0.65rem;">Arraste os itens para ordenar (de cima para baixo = esquerda para direita no Excel) e desmarque as colunas que não deseja incluir. As preferências ficam salvas na sua conta.</small>
                  </div>

              </div>
              <div class="modal-footer d-flex flex-nowrap gap-2">
                  <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white fw-bold" data-bs-dismiss="modal">Cancelar</button>
                  <button type="submit" class="btn btn-sm btn-success fw-bold text-dark w-100 shadow-sm"><i class="ph-bold ph-download-simple me-1"></i> Gerar Relatório</button>
              </div>
          </form>
      </div>
  </div>

  <div class="modal fade" id="modalConfirmarKanban" tabindex="-1">
    <div class="modal-dialog modal-sm modal-dialog-centered">
      <div class="modal-content erp-modal shadow-lg">
        <div class="modal-body text-center p-4 bg-custom-darker">
          <i class="ph-bold ph-share-network text-info mb-3" style="font-size: 3rem;"></i>
          <h6 class="fw-bold text-white mb-2" style="font-size: 0.9rem;">Integrar com Kanban?</h6>
          <p id="textoConfirmacaoKanban" class="text-muted mb-3" style="font-size: 0.75rem;">Deseja processar e enviar as ordens?</p>

          <div class="mb-4 text-start">
              <label class="form-label text-white-50 fw-bold mb-1" style="font-size: 0.7rem;">Agrupar cartões por:</label>
              <select id="selectAgrupamentoKanban" class="form-select form-select-sm bg-custom-dark border-custom text-white shadow-sm">
                  <option value="cliente" selected>Cliente</option>
                  <option value="data">Data de Previsão</option>
                  <option value="modelo">Modelo</option>
                  <option value="tamanho">Tamanho</option>
              </select>
          </div>

          <div class="d-flex gap-2">
            <button type="button" class="btn btn-sm btn-outline-secondary w-50 text-white" data-bs-dismiss="modal">Cancelar</button>
            <button type="button" class="btn btn-sm btn-info w-50 fw-bold text-white" onclick="executarEnvioKanban()">Sim, Enviar</button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="modal fade" id="modalRotativa" tabindex="-1">
    <div class="modal-dialog modal-lg modal-dialog-scrollable modal-dialog-centered">
      <div class="modal-content erp-modal shadow-lg">
        <div class="modal-header" style="z-index: 10;">
          <h6 class="modal-title fw-bold text-white"><i class="ph-fill ph-gear text-primary me-2"></i> Produção Rotativa / Plana</h6>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body p-3 p-md-4 bg-custom-dark">

          <div class="d-flex flex-column flex-sm-row gap-2 mb-4">
            <div class="input-group input-group-sm flex-fill shadow-sm">
              <span class="input-group-text border-custom border-end-0 bg-custom-darker"><i class="ph-bold ph-magnifying-glass text-muted"></i></span>
              <input type="text" class="form-control border-custom border-start-0 border-end-0 bg-custom-darker text-white" placeholder="Buscar por cliente, vendedor, modelo..." oninput="filtrarCards(this, 'rotativa')" id="buscaRotativa">
              <button class="btn btn-outline-secondary border-custom bg-custom-darker text-danger" type="button" onclick="limparBusca('rotativa')" title="Limpar busca"><i class="ph-bold ph-x"></i></button>
            </div>

            <button class="btn btn-sm btn-info fw-bold text-nowrap shadow-sm text-white d-flex align-items-center" onclick="prepararEnvioKanban('modalRotativa')" title="Enviar para a coluna Corte no Kanban">
              <i class="ph-bold ph-share-network me-1"></i> Enviar p/ Workspace
            </button>

            <button type="button" class="btn btn-sm btn-success fw-bold text-nowrap shadow-sm text-dark d-flex align-items-center" onclick="abrirConfigExportacao('rotativa')">
              <i class="ph-bold ph-download-simple me-1"></i> Baixar relatório
            </button>
          </div>

          <div style="padding-right: 5px;">
            ${rotativa.length === 0 ? '<div class="text-center py-5 text-muted small"><i class="ph-fill ph-tray fs-1 d-block mb-3 opacity-25"></i><span style="font-size:0.8rem;">Nenhuma ordem carregada</span></div>' : rotativa.map(r => `
              <div class="card erp-card shadow-sm mb-2 ${r.status_producao === 'concluido' ? 'card-concluido' : 'card-pendente'}"
                   data-id="${r.id}"
                   onclick="alterarStatus('rotativa', ${r.id}, this)"
                   data-search="${r.cliente} ${r.vendedor} ${r.modelo} ${r.tamanho} ${r.status_producao === 'concluido' ? 'concluído' : 'pendente'}">
                <div class="card-body p-3">
                  <div class="d-flex justify-content-between align-items-start">
                    <div>
                      <strong class="d-block text-white" style="font-size: 0.85rem;">${r.cliente}</strong>
                      <div class="info-sm text-muted mt-1">
                        Mod: <span class="text-light">${r.modelo}</span> | Tam: <span class="text-light">${r.tamanho}</span> | <b>Qtd: <span class="text-white">${r.quantidade}</span></b>
                      </div>
                    </div>
                    <div class="d-flex flex-column align-items-end">
                      ${badgeStatus(r.status_producao)}
                    </div>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="modal fade" id="modalFlexo" tabindex="-1">
    <div class="modal-dialog modal-lg modal-dialog-scrollable modal-dialog-centered">
      <div class="modal-content erp-modal shadow-lg">
        <div class="modal-header" style="z-index: 10;">
          <h6 class="modal-title fw-bold text-white"><i class="ph-fill ph-stack text-accent me-2"></i> Produção Flexográfica</h6>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body p-3 p-md-4 bg-custom-dark">

          <div class="d-flex flex-column flex-sm-row gap-2 mb-4">
            <div class="input-group input-group-sm flex-fill shadow-sm">
              <span class="input-group-text border-custom border-end-0 bg-custom-darker"><i class="ph-bold ph-magnifying-glass text-muted"></i></span>
              <input type="text" class="form-control border-custom border-start-0 border-end-0 bg-custom-darker text-white" placeholder="Buscar por cliente, modelo, cor..." oninput="filtrarCards(this, 'flexo')" id="buscaFlexo">
              <button class="btn btn-outline-secondary border-custom bg-custom-darker text-danger" type="button" onclick="limparBusca('flexo')" title="Limpar busca"><i class="ph-bold ph-x"></i></button>
            </div>

            <button class="btn btn-sm btn-info fw-bold text-nowrap shadow-sm text-white d-flex align-items-center" onclick="prepararEnvioKanban('modalFlexo')" title="Enviar para a coluna Pintura no Kanban">
              <i class="ph-bold ph-share-network me-1"></i> Enviar p/ Kanban
            </button>

            <button type="button" class="btn btn-sm btn-success fw-bold text-nowrap shadow-sm text-dark d-flex align-items-center" onclick="abrirConfigExportacao('flexo')">
              <i class="ph-bold ph-download-simple me-1"></i> Baixar Todas
            </button>
          </div>

          <div style="padding-right: 5px;">
            ${flexo.length === 0 ? '<div class="text-center py-5 text-muted small"><i class="ph-fill ph-tray fs-1 d-block mb-3 opacity-25"></i><span style="font-size:0.8rem;">Nenhuma ordem carregada</span></div>' : flexo.map(f => `
              <div class="card erp-card shadow-sm mb-2 ${f.status_producao === 'concluido' ? 'card-concluido' : 'card-pendente'}"
                   data-id="${f.id}"
                   onclick="alterarStatus('flexografica', ${f.id}, this)"
                   data-search="${f.cliente} ${f.vendedor} ${f.modelo} ${f.tamanho} ${f.material} ${f.cor_personalizacao} ${f.status_producao === 'concluido' ? 'concluído' : 'pendente'}">
                <div class="card-body p-3">
                  <div class="d-flex justify-content-between align-items-start">
                    <div>
                      <strong class="d-block text-white" style="font-size: 0.85rem;">${f.cliente}</strong>
                      <div class="info-sm text-muted mt-1">
                        Mat: <span class="text-light">${f.material}</span> | Cor: <span class="text-light">${formatarCor(f.cor_personalizacao)}</span> | <b>Qtd: <span class="text-white">${f.quantidade}</span></b>
                      </div>
                    </div>
                    <div class="d-flex flex-column align-items-end">
                      ${badgeStatus(f.status_producao)}
                    </div>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </div>
  </div>

  ${termosHTML}

  <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
  <script>
    // =======================================================================
    // ROLAGEM PARALLAX DO HERO (MESMO PADRÃO DA VIEW VEICULO DETALHES)
    // =======================================================================
    function initParallaxHero() {
      const contentEl = document.querySelector('.content');
      if (!contentEl) return;

      let ticking = false;
      const aplicarParallax = () => {
        ticking = false;
        const hero = contentEl.querySelector('.producao-hero');
        const heroInner = contentEl.querySelector('.producao-hero-inner');
        const machineStages = contentEl.querySelectorAll('.machine-visual-layer');
        if (!hero || !heroInner) return;

        if (window.innerWidth < 768) {
          heroInner.style.transform = '';
          heroInner.style.opacity = '';
          machineStages.forEach(stage => { stage.style.transform = ''; });
          return;
        }

        const scrollTop = contentEl.scrollTop;
        const heroHeight = hero.offsetHeight || 420;
        const progress = Math.min(1, Math.max(0, scrollTop / heroHeight));

        heroInner.style.transform =
          'translate3d(0, ' + Math.round(-scrollTop * 0.22) + 'px, 0) scale(' + (1 - progress * 0.04).toFixed(4) + ')';
        heroInner.style.opacity = Math.max(0.12, 1 - progress * 0.85).toFixed(3);

        machineStages.forEach(stage => {
          stage.style.transform = 'translate3d(0, ' + Math.round(scrollTop * 0.08) + 'px, 0)';
        });
      };

      if (!contentEl.dataset.parallaxBound) {
        contentEl.dataset.parallaxBound = '1';
        contentEl.addEventListener('scroll', () => {
          if (!ticking) {
            ticking = true;
            window.requestAnimationFrame(aplicarParallax);
          }
        }, { passive: true });
        window.addEventListener('resize', aplicarParallax, { passive: true });
      }

      aplicarParallax();
    }

    window.addEventListener('load', initParallaxHero);

    // =======================================================================
    // TOUR DE BOOTSTRAP POPOVERS (ONBOARDING)
    // =======================================================================
    let tourPopovers = [];
    let tourAtivo = false;

    window.toggleTourMode = function() {
        if (tourAtivo) {
            encerrarTour();
            return;
        }
        iniciarTour();
    };

    function iniciarTour() {
        tourAtivo = true;
        const btnAjuda = document.getElementById('btnAjudaTour');
        if (btnAjuda) btnAjuda.classList.add('text-accent');

        let backdrop = document.getElementById('tourBackdrop');
        if (!backdrop) {
            backdrop = document.createElement('div');
            backdrop.id = 'tourBackdrop';
            backdrop.style.cssText = 'position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.75); z-index: 1055; transition: opacity 0.3s;';
            document.body.appendChild(backdrop);
        }
        backdrop.style.display = 'block';

        const contentEl = document.querySelector('.content');
        if (contentEl) contentEl.scrollTo({ top: 0, behavior: 'smooth' });

        mostrarPassoTour(0);
    }

    window.mostrarPassoTour = function(stepIndex) {
        if (tourPopovers.length > 0) {
            tourPopovers.forEach(p => p.dispose());
            tourPopovers = [];
        }

        document.querySelectorAll('.tour-highlight').forEach(el => el.classList.remove('tour-highlight'));
        document.querySelectorAll('.tour-highlight-parent').forEach(el => el.classList.remove('tour-highlight-parent'));
        document.querySelectorAll('.tour-force-visible').forEach(el => el.classList.remove('tour-force-visible'));

        const steps = [
            { id: 'btn-tour-menu', title: 'Menu Lateral', content: 'Aceda aos outros módulos do sistema.', placement: 'bottom' },
            { id: 'btn-rotativa', title: '1. Produção Rotativa / Plana', content: 'Painel dedicado às ordens da Rotativa e Plana. Pode alterar os estados ou enviar as ordens para o Workspace.', placement: 'bottom' },
            { id: 'btn-flexo', title: '2. Produção Flexográfica', content: 'Painel para as ordens Flexográficas. Pode alterar estados e integrar com o Workspace de Pintura.', placement: 'bottom' },
            { id: 'tour-calendario', title: '3. Calendário de Agendamentos', content: 'Verifique visualmente todas as previsões de faturamento agrupadas por dia com blocos coloridos.', placement: 'bottom' },
            { id: 'tour-importar', title: '4. Importar Planilha', content: 'Selecione a sua planilha Excel de ordens e clique em "Gerar Ordens". O sistema analisa e separa tudo automaticamente em Rotativa e Flexo.', placement: 'bottom' },
            { id: 'tour-historico', title: '5. Histórico', content: 'Consulte ou baixe as planilhas das ordens importadas em dias anteriores.', placement: 'top' }
        ];

        if (stepIndex >= steps.length) {
            encerrarTour();
            return;
        }

        const step = steps[stepIndex];
        const el = document.getElementById(step.id);

        if (!el || window.getComputedStyle(el).display === 'none') {
            mostrarPassoTour(stepIndex + 1);
            return;
        }

        el.classList.add('tour-highlight');

        const heroParent = el.closest('.producao-hero');
        const sheetParent = el.closest('.producao-body-sheet');
        const hotspotParent = el.closest('.machine-hotspot');
        const boxParent = el.closest('.section-box');
        if (heroParent) heroParent.classList.add('tour-highlight-parent');
        if (sheetParent) sheetParent.classList.add('tour-highlight-parent');
        if (boxParent) boxParent.classList.add('tour-highlight-parent');
        if (hotspotParent) {
            hotspotParent.classList.add('tour-highlight-parent', 'tour-force-visible');
        }

        const isLast = stepIndex === steps.length - 1;
        const navHtml = \`
            <div class="d-flex justify-content-between mt-3 pt-2 border-top border-custom align-items-center">
                <span class="text-white-50 fw-bold" style="font-size: 0.7rem;">\${stepIndex + 1} de \${steps.length}</span>
                <div>
                    <button class="btn btn-sm btn-outline-secondary py-0 px-2 text-white shadow-sm" style="font-size: 0.7rem; pointer-events: auto;" onclick="encerrarTour()">Sair</button>
                    <button class="btn btn-sm btn-primary py-0 px-2 fw-bold text-dark ms-1 shadow-sm" style="font-size: 0.7rem; pointer-events: auto;" onclick="mostrarPassoTour(\${stepIndex + 1})">\${isLast ? 'Concluir' : 'Próximo'}</button>
                </div>
            </div>
        \`;

        const popover = new bootstrap.Popover(el, {
            title: '<i class="ph-fill ph-info text-accent me-2"></i>' + step.title,
            content: '<div style="font-size: 0.75rem;" class="text-white-50">' + step.content + '</div>' + navHtml,
            placement: step.id === 'tour-historico' ? 'auto' : step.placement,
            trigger: 'manual',
            html: true,
            sanitize: false,
            customClass: 'tour-popover shadow-lg'
        });

        popover.show();
        tourPopovers.push(popover);
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    window.encerrarTour = function() {
        if (tourPopovers.length > 0) {
            tourPopovers.forEach(p => p.dispose());
            tourPopovers = [];
        }
        document.querySelectorAll('.tour-highlight').forEach(el => el.classList.remove('tour-highlight'));
        document.querySelectorAll('.tour-highlight-parent').forEach(el => el.classList.remove('tour-highlight-parent'));
        const backdrop = document.getElementById('tourBackdrop');
        if (backdrop) backdrop.style.display = 'none';

        const btnAjuda = document.getElementById('btnAjudaTour');
        if (btnAjuda) btnAjuda.classList.remove('text-accent');
        tourAtivo = false;
    };

    // =======================================================================
    // CONFIGURAÇÃO DO RELATÓRIO EXCEL (SALVO NO DB POR USUÁRIO)
    // =======================================================================
    const MAX_FILTROS_EXPORT = 3;
    const preferenciasExportDB = ${jsonExportPreferencias};
    let debounceSalvarPrefsTimer = null;

    const colunasDisponiveis = {
        rotativa: [
            { key: 'cliente', label: 'Cliente' },
            { key: 'vendedor', label: 'Vendedor' },
            { key: 'modelo', label: 'Modelo' },
            { key: 'tamanho', label: 'Tamanho' },
            { key: 'quantidade', label: 'Quantidade' },
            { key: 'previsao_faturamento', label: 'Data Previsão' },
            { key: 'operador', label: 'Operador' }
        ],
        flexo: [
            { key: 'cliente', label: 'Cliente' },
            { key: 'vendedor', label: 'Vendedor' },
            { key: 'modelo', label: 'Modelo' },
            { key: 'tamanho', label: 'Tamanho' },
            { key: 'material', label: 'Material' },
            { key: 'qtd_cores', label: 'Qtd Cores' },
            { key: 'cor_personalizacao', label: 'Cor Personalização' },
            { key: 'quantidade', label: 'Quantidade' },
            { key: 'previsao_faturamento', label: 'Data Previsão' },
            { key: 'operador', label: 'Operador' }
        ]
    };

    const filtrosExportDisponiveis = {
        rotativa: [
            { key: 'cliente', label: 'Cliente', short: 'Cliente' },
            { key: 'data', label: 'Data de Faturamento', short: 'Data' },
            { key: 'modelo', label: 'Modelo', short: 'Modelo' },
            { key: 'tamanho', label: 'Tamanho', short: 'Tam.' },
            { key: 'vendedor', label: 'Vendedor', short: 'Vend.' }
        ],
        flexo: [
            { key: 'cliente', label: 'Cliente', short: 'Cliente' },
            { key: 'data', label: 'Data de Faturamento', short: 'Data' },
            { key: 'modelo', label: 'Modelo', short: 'Modelo' },
            { key: 'tamanho', label: 'Tamanho', short: 'Tam.' },
            { key: 'vendedor', label: 'Vendedor', short: 'Vend.' },
            { key: 'material', label: 'Material', short: 'Mat.' },
            { key: 'qtd_cores', label: 'Qtd Cores', short: 'Cores' }
        ]
    };

    let sortableExport = null;
    let tipoExportacaoAtual = null;
    let filtrosExportAtuais = ['cliente'];
    let slotEditandoIndex = null;
    let slotAtivoIndex = null;

    function escapeHtmlSafe(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function garantirEstruturaPrefsTipo(tipo) {
        if (!preferenciasExportDB[tipo]) {
            preferenciasExportDB[tipo] = { config_atual: null, slots: [null, null] };
        }
        if (!Array.isArray(preferenciasExportDB[tipo].slots)) {
            preferenciasExportDB[tipo].slots = [null, null];
        }
        return preferenciasExportDB[tipo];
    }

    function normalizarAgrupamentos(tipo, configObj) {
        const opcoesValidas = new Set((filtrosExportDisponiveis[tipo] || []).map(f => f.key));
        let lista = [];

        if (configObj && Array.isArray(configObj.agrupamentos)) {
            lista = configObj.agrupamentos;
        } else if (configObj && typeof configObj.agrupamento === 'string') {
            lista = configObj.agrupamento.split(',').map(s => s.trim());
        }

        const unicos = [...new Set(lista.filter(k => opcoesValidas.has(k)))].slice(0, MAX_FILTROS_EXPORT);
        return unicos.length > 0 ? unicos : ['cliente'];
    }

    function normalizarConfigExport(tipo, configObj) {
        const defaults = colunasDisponiveis[tipo] || [];
        const mapDefaults = new Map(defaults.map(c => [c.key, c]));
        const resultadoCols = [];
        const adicionadas = new Set();

        if (configObj && Array.isArray(configObj.colunas)) {
            configObj.colunas.forEach(item => {
                if (item && mapDefaults.has(item.key) && !adicionadas.has(item.key)) {
                    const def = mapDefaults.get(item.key);
                    resultadoCols.push({
                        key: def.key,
                        label: def.label,
                        checked: item.checked !== false
                    });
                    adicionadas.add(def.key);
                }
            });
        }

        defaults.forEach(def => {
            if (!adicionadas.has(def.key)) {
                resultadoCols.push({ key: def.key, label: def.label, checked: true });
            }
        });

        const agrupamentos = normalizarAgrupamentos(tipo, configObj);
        return {
            agrupamentos: agrupamentos,
            agrupamento: agrupamentos.join(','),
            colunas: resultadoCols
        };
    }

    function carregarPreferenciasExportacao(tipo) {
        const prefsTipo = garantirEstruturaPrefsTipo(tipo);
        return normalizarConfigExport(tipo, prefsTipo.config_atual);
    }

    function carregarSlotsExport(tipo) {
        const prefsTipo = garantirEstruturaPrefsTipo(tipo);
        return [prefsTipo.slots[0] || null, prefsTipo.slots[1] || null];
    }

    async function enviarPreferenciasParaDB(tipo) {
        const prefsTipo = garantirEstruturaPrefsTipo(tipo);
        const response = await fetch('/producao/export-preferencias', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                tipo: tipo,
                config_atual: prefsTipo.config_atual,
                slots: [prefsTipo.slots[0] || null, prefsTipo.slots[1] || null]
            })
        });
        const data = await response.json();
        if (!response.ok || !data.success) {
            throw new Error(data.message || 'Falha ao salvar no banco de dados.');
        }
        return data;
    }

    function agendarSalvarPreferenciasDB(tipo) {
        clearTimeout(debounceSalvarPrefsTimer);
        debounceSalvarPrefsTimer = setTimeout(() => {
            enviarPreferenciasParaDB(tipo).catch(err => {
                console.error('Erro ao sincronizar preferências:', err);
            });
        }, 300);
    }

    function coletarEstadoAtualExport() {
        const items = document.querySelectorAll('#sortableColunasExport .sortable-col-item');
        const colunasAtuais = Array.from(items).map(item => {
            const checkbox = item.querySelector('.col-export-check');
            return {
                key: item.getAttribute('data-key'),
                checked: checkbox ? checkbox.checked : true
            };
        });

        const agrupamentosAtuais = [...filtrosExportAtuais].slice(0, MAX_FILTROS_EXPORT);
        return {
            agrupamentos: agrupamentosAtuais,
            agrupamento: agrupamentosAtuais.join(','),
            colunas: colunasAtuais
        };
    }

    window.salvarPreferenciasExportacao = function(imediato = false) {
        if (!tipoExportacaoAtual) return;
        const prefsTipo = garantirEstruturaPrefsTipo(tipoExportacaoAtual);
        prefsTipo.config_atual = coletarEstadoAtualExport();

        if (imediato) {
            clearTimeout(debounceSalvarPrefsTimer);
            return enviarPreferenciasParaDB(tipoExportacaoAtual);
        }
        agendarSalvarPreferenciasDB(tipoExportacaoAtual);
    };

    window.onAlterarConfigExport = function() {
        slotAtivoIndex = null;
        window.salvarPreferenciasExportacao(false);
        if (tipoExportacaoAtual) renderizarSlotsExport(tipoExportacaoAtual);
    };

    window.alternarEstadoColunaExport = function(checkboxEl) {
        const item = checkboxEl.closest('.sortable-col-item');
        if (item) {
            item.classList.toggle('col-desmarcada', !checkboxEl.checked);
        }
        window.onAlterarConfigExport();
    };

    function renderizarFiltrosExport(tipo) {
        const container = document.getElementById('containerFiltrosExport');
        const badgeQtd = document.getElementById('badgeQtdFiltrosExport');
        const btnAdd = document.getElementById('btnAddFiltroExport');
        if (!container) return;

        const opcoes = filtrosExportDisponiveis[tipo] || [];
        const podeRemover = filtrosExportAtuais.length > 1;

        container.innerHTML = filtrosExportAtuais.map((chaveAtual, idx) => {
            const badgeClass = idx === 0
                ? 'bg-success bg-opacity-10 text-accent border border-success border-opacity-50'
                : 'bg-custom-dark text-white-50 border border-custom';

            const optionsHtml = opcoes.map(opt => {
                const usadoEmOutro = filtrosExportAtuais.includes(opt.key) && opt.key !== chaveAtual;
                return \`<option value="\${opt.key}" \${opt.key === chaveAtual ? 'selected' : ''} \${usadoEmOutro ? 'disabled' : ''}>\${opt.label}</option>\`;
            }).join('');

            return \`
            <div class="d-flex align-items-center gap-2">
                <span class="badge \${badgeClass} fw-bold flex-shrink-0" style="width: 30px; font-size: 0.68rem;">\${idx + 1}º</span>
                <select class="form-select form-select-sm bg-custom-darker border-custom text-white shadow-sm flex-grow-1" onchange="alterarFiltroExport(\${idx}, this.value)">
                    \${optionsHtml}
                </select>
                \${podeRemover ? \`
                <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-danger px-2 py-1 flex-shrink-0" onclick="removerFiltroExport(\${idx})" title="Remover \${idx + 1}º filtro">
                    <i class="ph-bold ph-x" style="font-size: 0.75rem;"></i>
                </button>
                \` : ''}
            </div>\`;
        }).join('');

        if (badgeQtd) {
            badgeQtd.innerText = \`\${filtrosExportAtuais.length}/\${MAX_FILTROS_EXPORT}\`;
        }
        if (btnAdd) {
            const atingiuLimite = filtrosExportAtuais.length >= MAX_FILTROS_EXPORT || filtrosExportAtuais.length >= opcoes.length;
            btnAdd.style.display = atingiuLimite ? 'none' : 'inline-block';
        }
    }

    window.adicionarFiltroExport = function() {
        if (!tipoExportacaoAtual || filtrosExportAtuais.length >= MAX_FILTROS_EXPORT) return;
        const opcoes = filtrosExportDisponiveis[tipoExportacaoAtual] || [];
        const proxima = opcoes.find(opt => !filtrosExportAtuais.includes(opt.key));
        if (!proxima) return;

        filtrosExportAtuais.push(proxima.key);
        renderizarFiltrosExport(tipoExportacaoAtual);
        window.onAlterarConfigExport();
    };

    window.removerFiltroExport = function(idx) {
        if (!tipoExportacaoAtual || filtrosExportAtuais.length <= 1) return;
        filtrosExportAtuais.splice(idx, 1);
        renderizarFiltrosExport(tipoExportacaoAtual);
        window.onAlterarConfigExport();
    };

    window.alterarFiltroExport = function(idx, novoValor) {
        if (!tipoExportacaoAtual) return;
        filtrosExportAtuais[idx] = novoValor;
        renderizarFiltrosExport(tipoExportacaoAtual);
        window.onAlterarConfigExport();
    };

    function formatarResumoFiltrosSlot(tipo, slot) {
        const lista = normalizarAgrupamentos(tipo, slot);
        const opcoes = filtrosExportDisponiveis[tipo] || [];
        const mapShort = new Map(opcoes.map(o => [o.key, o.short]));
        return lista.map(k => mapShort.get(k) || k).join(' → ');
    }

    function renderizarSlotsExport(tipo) {
        const container = document.getElementById('containerSlotsExport');
        if (!container) return;

        const slots = carregarSlotsExport(tipo);

        container.innerHTML = slots.map((slot, idx) => {
            if (!slot) {
                return \`
                <div class="col-6">
                    <button type="button" class="w-100 p-2 rounded bg-custom-darker slot-preset-empty d-flex align-items-center justify-content-between text-start" onclick="abrirEditorSlot(\${idx})">
                        <div class="overflow-hidden">
                            <span class="d-block text-white-50 fw-bold" style="font-size: 0.72rem;">Slot \${idx + 1}</span>
                            <span class="d-block text-muted text-truncate" style="font-size: 0.65rem;">Salvar padrão atual</span>
                        </div>
                        <i class="ph-bold ph-plus-circle text-accent fs-6 flex-shrink-0 ms-1"></i>
                    </button>
                </div>\`;
            }

            const isActive = slotAtivoIndex === idx;
            const nomeSeguro = escapeHtmlSafe(slot.nome);
            const qtdMarcadas = Array.isArray(slot.colunas) ? slot.colunas.filter(c => c.checked !== false).length : 0;
            const filtrosResumo = formatarResumoFiltrosSlot(tipo, slot);

            return \`
            <div class="col-6">
                <div class="p-2 rounded bg-custom-darker border slot-preset-filled \${isActive ? 'slot-preset-active' : 'border-custom'} d-flex align-items-center justify-content-between gap-1 cursor-pointer" onclick="aplicarSlotExport(\${idx})" title="\${nomeSeguro} (\${filtrosResumo})">
                    <div class="overflow-hidden">
                        <span class="d-block text-white fw-bold text-truncate" style="font-size: 0.74rem;">
                            <i class="ph-fill ph-bookmark-simple \${isActive ? 'text-accent' : 'text-white-50'} me-1"></i>\${nomeSeguro}
                        </span>
                        <span class="d-block text-muted text-truncate" style="font-size: 0.63rem;">\${qtdMarcadas} col. • \${filtrosResumo}</span>
                    </div>
                    <div class="d-flex align-items-center gap-1 flex-shrink-0" onclick="event.stopPropagation();">
                        <button type="button" class="btn btn-link p-0 text-white-50 slot-action-btn" onclick="abrirEditorSlot(\${idx})" title="Atualizar com filtro atual / Renomear">
                            <i class="ph-bold ph-floppy-disk" style="font-size: 0.85rem;"></i>
                        </button>
                        <button type="button" class="btn btn-link p-0 text-danger slot-action-btn" onclick="excluirSlotExport(\${idx})" title="Limpar Slot \${idx + 1}">
                            <i class="ph-bold ph-trash" style="font-size: 0.85rem;"></i>
                        </button>
                    </div>
                </div>
            </div>\`;
        }).join('');
    }

    window.abrirEditorSlot = function(idx) {
        if (!tipoExportacaoAtual) return;
        slotEditandoIndex = idx;

        const slots = carregarSlotsExport(tipoExportacaoAtual);
        const slotExistente = slots[idx];

        const box = document.getElementById('boxNomeSlotExport');
        const label = document.getElementById('labelBoxNomeSlot');
        const input = document.getElementById('inputNomeSlotExport');

        label.innerText = slotExistente
            ? \`Atualizar Slot \${idx + 1} com a configuração atual:\`
            : \`Salvar configuração atual no Slot \${idx + 1}:\`;
        input.value = slotExistente ? slotExistente.nome : '';

        box.style.display = 'block';
        setTimeout(() => {
            input.focus();
            input.select();
        }, 50);
    };

    window.cancelarEdicaoSlot = function() {
        slotEditandoIndex = null;
        const box = document.getElementById('boxNomeSlotExport');
        const input = document.getElementById('inputNomeSlotExport');
        if (box) box.style.display = 'none';
        if (input) input.value = '';
    };

    window.confirmarSalvarSlot = async function() {
        if (!tipoExportacaoAtual || slotEditandoIndex === null) return;

        const input = document.getElementById('inputNomeSlotExport');
        const btnSalvar = document.getElementById('btnConfirmarSalvarSlot');
        const nome = input.value.trim();

        if (!nome) {
            mostrarToast('erro', 'Nome Obrigatório', 'Informe um nome para identificar este padrão.');
            input.focus();
            return;
        }

        const estadoAtual = coletarEstadoAtualExport();
        const temColunaMarcada = estadoAtual.colunas.some(c => c.checked);
        if (!temColunaMarcada) {
            mostrarToast('erro', 'Atenção', 'Marque pelo menos uma coluna antes de salvar o padrão.');
            return;
        }

        const prefsTipo = garantirEstruturaPrefsTipo(tipoExportacaoAtual);
        const backupSlot = prefsTipo.slots[slotEditandoIndex];
        const backupConfig = prefsTipo.config_atual;
        const numSlot = slotEditandoIndex + 1;

        prefsTipo.slots[slotEditandoIndex] = {
            nome: nome,
            agrupamentos: estadoAtual.agrupamentos,
            agrupamento: estadoAtual.agrupamento,
            colunas: estadoAtual.colunas
        };
        prefsTipo.config_atual = estadoAtual;

        if (btnSalvar) btnSalvar.disabled = true;
        clearTimeout(debounceSalvarPrefsTimer);

        try {
            await enviarPreferenciasParaDB(tipoExportacaoAtual);
            slotAtivoIndex = slotEditandoIndex;
            window.cancelarEdicaoSlot();
            renderizarSlotsExport(tipoExportacaoAtual);
            mostrarToast('sucesso', 'Padrão Salvo na Conta', \`"\${nome}" foi salvo no Slot \${numSlot}.\`);
        } catch (err) {
            prefsTipo.slots[slotEditandoIndex] = backupSlot;
            prefsTipo.config_atual = backupConfig;
            mostrarToast('erro', 'Erro ao Salvar', err.message || 'Não foi possível salvar no servidor.');
        } finally {
            if (btnSalvar) btnSalvar.disabled = false;
        }
    };

    window.aplicarSlotExport = function(idx) {
        if (!tipoExportacaoAtual) return;
        const slots = carregarSlotsExport(tipoExportacaoAtual);
        const slot = slots[idx];
        if (!slot) return;

        const configNormalizada = normalizarConfigExport(tipoExportacaoAtual, slot);
        filtrosExportAtuais = [...configNormalizada.agrupamentos];
        slotAtivoIndex = idx;

        window.cancelarEdicaoSlot();
        renderizarListaColunasExport(tipoExportacaoAtual, configNormalizada);
        window.salvarPreferenciasExportacao(true).catch(err => console.error(err));
        renderizarSlotsExport(tipoExportacaoAtual);

        mostrarToast('sucesso', 'Padrão Aplicado', \`Configuração "\${slot.nome}" carregada.\`);
    };

    window.excluirSlotExport = async function(idx) {
        if (!tipoExportacaoAtual) return;
        const prefsTipo = garantirEstruturaPrefsTipo(tipoExportacaoAtual);
        const backupSlot = prefsTipo.slots[idx];
        const nomeAntigo = backupSlot ? backupSlot.nome : \`Slot \${idx + 1}\`;

        prefsTipo.slots[idx] = null;
        clearTimeout(debounceSalvarPrefsTimer);

        try {
            await enviarPreferenciasParaDB(tipoExportacaoAtual);
            if (slotAtivoIndex === idx) slotAtivoIndex = null;
            if (slotEditandoIndex === idx) window.cancelarEdicaoSlot();

            renderizarSlotsExport(tipoExportacaoAtual);
            mostrarToast('sucesso', 'Slot Limpo', \`O padrão "\${nomeAntigo}" foi removido da sua conta.\`);
        } catch (err) {
            prefsTipo.slots[idx] = backupSlot;
            mostrarToast('erro', 'Erro', 'Não foi possível remover o slot no servidor.');
        }
    };

    function renderizarListaColunasExport(tipo, configCustom = null) {
        const prefs = configCustom || carregarPreferenciasExportacao(tipo);
        filtrosExportAtuais = [...prefs.agrupamentos];
        renderizarFiltrosExport(tipo);

        const container = document.getElementById('sortableColunasExport');
        container.innerHTML = prefs.colunas.map((c, idx) => \`
            <div class="px-3 py-2 bg-custom-darker border border-custom rounded shadow-sm d-flex align-items-center justify-content-between sortable-col-item \${c.checked ? '' : 'col-desmarcada'}" data-key="\${c.key}">
                <div class="d-flex align-items-center gap-2 overflow-hidden">
                    <i class="ph-bold ph-dots-six-vertical text-muted flex-shrink-0"></i>
                    <span class="text-white fw-medium text-truncate col-label-text" style="font-size: 0.78rem;" title="\${c.label}">\${c.label}</span>
                </div>
                <div class="form-check form-switch m-0 ms-2 flex-shrink-0">
                    <input class="form-check-input col-export-check m-0" type="checkbox" id="chkCol_\${tipo}_\${idx}" \${c.checked ? 'checked' : ''} onchange="alternarEstadoColunaExport(this)" title="Incluir ou ocultar coluna no relatório">
                </div>
            </div>
        \`).join('');

        if (sortableExport) sortableExport.destroy();
        sortableExport = new Sortable(container, {
            animation: 150,
            ghostClass: 'sortable-ghost',
            filter: 'input, .form-check, .form-check-input',
            preventOnFilter: false,
            onEnd: function() {
                window.onAlterarConfigExport();
            }
        });
    }

    window.restaurarPadraoExportacao = async function() {
        if (!tipoExportacaoAtual) return;
        const prefsTipo = garantirEstruturaPrefsTipo(tipoExportacaoAtual);
        const backupConfig = prefsTipo.config_atual;

        prefsTipo.config_atual = null;
        slotAtivoIndex = null;
        window.cancelarEdicaoSlot();
        clearTimeout(debounceSalvarPrefsTimer);

        try {
            await enviarPreferenciasParaDB(tipoExportacaoAtual);
            renderizarListaColunasExport(tipoExportacaoAtual);
            renderizarSlotsExport(tipoExportacaoAtual);
            mostrarToast('sucesso', 'Padrão Restaurado', 'Os filtros, a ordem e a seleção de colunas foram redefinidos.');
        } catch (err) {
            prefsTipo.config_atual = backupConfig;
            mostrarToast('erro', 'Erro', 'Não foi possível restaurar as configurações no servidor.');
        }
    };

    window.abrirConfigExportacao = function(tipo) {
        tipoExportacaoAtual = tipo;
        slotAtivoIndex = null;
        window.cancelarEdicaoSlot();

        const form = document.getElementById('formExportacaoExcel');
        form.action = '/exportar/' + (tipo === 'rotativa' ? 'rotativa' : 'flexografica');

        renderizarListaColunasExport(tipo);
        renderizarSlotsExport(tipo);

        const modalSugestao = bootstrap.Modal.getInstance(document.getElementById('modalSugestaoDownload'));
        if(modalSugestao) modalSugestao.hide();

        const modalRot = bootstrap.Modal.getInstance(document.getElementById('modalRotativa'));
        if(modalRot) modalRot.hide();

        const modalFlex = bootstrap.Modal.getInstance(document.getElementById('modalFlexo'));
        if(modalFlex) modalFlex.hide();

        const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('modalConfigExportacao'));
        modal.show();
    };

    window.salvarOrdemColunas = function(e) {
        e.preventDefault();

        const form = e.target;
        const items = document.querySelectorAll('#sortableColunasExport .sortable-col-item');
        const keysMarcadas = Array.from(items)
            .filter(item => {
                const chk = item.querySelector('.col-export-check');
                return chk && chk.checked;
            })
            .map(item => item.getAttribute('data-key'));

        if (keysMarcadas.length === 0) {
            mostrarToast('erro', 'Atenção', 'Selecione pelo menos uma coluna para gerar o relatório.');
            return;
        }

        window.salvarPreferenciasExportacao(true).catch(err => console.error(err));
        document.getElementById('hiddenAgrupamentoExport').value = filtrosExportAtuais.join(',');
        document.getElementById('hiddenColunasExport').value = keysMarcadas.join(',');

        const formData = new FormData(form);
        const queryString = new URLSearchParams(formData).toString();
        const url = form.action + '?' + queryString;

        const modalEl = document.getElementById('modalConfigExportacao');
        const m = bootstrap.Modal.getInstance(modalEl);
        if (m) m.hide();

        mostrarToast('sucesso', 'Relatório Gerado', 'O download foi iniciado com as suas configurações.');

        const a = document.createElement('a');
        a.href = url;
        a.target = '_blank';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };

    // =======================================================================
    // LÓGICA DO CALENDÁRIO COM QUADRADINHOS COLORIDOS (AVATAR INICIAIS)
    // =======================================================================
    const dadosCalendario = ${jsonCalendario};
    let dataCalendarioAtual = new Date();

    const getIniciais = (nome) => {
        if(!nome) return '?';
        const ignoradas = ['de','da','do','e','das','dos'];
        const partes = nome.trim().split(' ').filter(p => p.length > 0 && !ignoradas.includes(p.toLowerCase()));
        if(partes.length === 1) return partes[0].substring(0, 2).toUpperCase();
        return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
    };

    window.renderizarCalendario = function() {
        const corpo = document.getElementById('corpoCalendario');
        const mesAno = document.getElementById('mesAnoCalendario');
        const mesAnoMobile = document.getElementById('mesAnoCalendarioMobile');

        if(!corpo) return;

        const ano = dataCalendarioAtual.getFullYear();
        const mes = dataCalendarioAtual.getMonth();

        const nomesMeses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
        mesAno.innerText = nomesMeses[mes] + ' ' + ano;
        mesAnoMobile.innerText = nomesMeses[mes] + ' ' + ano;

        const primeiroDiaMes = new Date(ano, mes, 1).getDay();
        const diasNoMes = new Date(ano, mes + 1, 0).getDate();

        let dataDia = 1;
        let html = '';

        for (let i = 0; i < 6; i++) {
            let row = '<tr>';
            for (let j = 0; j < 7; j++) {
                if (i === 0 && j < primeiroDiaMes) {
                    row += '<td class="bg-custom-darker border-custom"></td>';
                } else if (dataDia > diasNoMes) {
                    row += '<td class="bg-custom-darker border-custom"></td>';
                } else {
                    const dataAtualStr = ano + '-' + String(mes + 1).padStart(2, '0') + '-' + String(dataDia).padStart(2, '0');
                    const dadosDia = dadosCalendario[dataAtualStr];

                    let avataresHtml = '';
                    let classesCursor = '';
                    let onclickEvent = '';

                    if (dadosDia && (dadosDia.rotativa.length > 0 || dadosDia.flexo.length > 0)) {
                        classesCursor = 'cursor-pointer hover-cell-calendar';
                        onclickEvent = \`onclick="abrirModalDia('\${dataAtualStr}')"\`;

                        const todosAvatares = [];

                        const clientesRotativa = [...new Set(dadosDia.rotativa.map(i => i.cliente))];
                        clientesRotativa.forEach(cli => todosAvatares.push({ cli, cor: 'primary' }));

                        const clientesFlexo = [...new Set(dadosDia.flexo.map(i => i.cliente))];
                        clientesFlexo.forEach(cli => todosAvatares.push({ cli, cor: 'success' }));

                        const maxDisplay = 8;

                        todosAvatares.slice(0, maxDisplay).forEach(item => {
                            const iniciais = getIniciais(item.cli);
                            avataresHtml += \`<div class="d-flex align-items-center justify-content-center bg-\${item.cor} text-white fw-bold shadow-sm" style="width: 22px; height: 22px; border-radius: 4px; font-size: 0.55rem;" title="\${item.cli}">\${iniciais}</div>\`;
                        });

                        if(todosAvatares.length > maxDisplay) {
                            avataresHtml += \`<div class="d-flex align-items-center justify-content-center bg-secondary text-white fw-bold shadow-sm" style="width: 22px; height: 22px; border-radius: 4px; font-size: 0.55rem;" title="Mais \${todosAvatares.length - maxDisplay} pedidos">+\${todosAvatares.length - maxDisplay}</div>\`;
                        }

                        avataresHtml = \`<div class="d-flex flex-wrap gap-1 justify-content-start px-1 mb-1">\${avataresHtml}</div>\`;
                    }

                    const isHoje = new Date().toISOString().split('T')[0] === dataAtualStr;
                    const styleHoje = isHoje ? 'border: 1px solid #08c068 !important; background-color: rgba(8, 192, 104, 0.05);' : '';

                    row += \`<td class="border-custom align-top p-1 \${classesCursor}" style="height: 80px; \${styleHoje}" \${onclickEvent}>
                        <div class="text-end text-white-50 fw-bold mb-1 pe-1" style="font-size: 0.75rem;">\${dataDia}</div>
                        <div class="d-flex flex-column overflow-hidden scroll-calendar-cell" style="max-height: 52px; overflow-y: auto;">
                            \${avataresHtml}
                        </div>
                    </td>\`;
                    dataDia++;
                }
            }
            row += '</tr>';
            html += row;
            if (dataDia > diasNoMes) break;
        }
        corpo.innerHTML = html;
    }

    window.mudarMesCalendario = function(delta) {
        dataCalendarioAtual.setMonth(dataCalendarioAtual.getMonth() + delta);
        window.renderizarCalendario();
    }

    // =======================================================================
    // ABRE O MODAL COM A LISTAGEM COMPLETA DO DIA CLICADO (DEDUPLICADA)
    // =======================================================================
    window.abrirModalDia = function(dataStr) {
        const dados = dadosCalendario[dataStr];
        if (!dados) return;

        const partesData = dataStr.split('-');
        const dataFormatada = partesData[2] + '/' + partesData[1] + '/' + partesData[0];
        document.getElementById('tituloModalDia').innerText = dataFormatada;

        const containerRotativa = document.getElementById('listaDiaRotativa');
        const containerFlexo = document.getElementById('listaDiaFlexo');

        const gerarCardDetalhe = (ordem, isRotativa) => {
            const badgeCor = ordem.status === 'concluido' ? 'success' : 'secondary';
            const badgeTexto = ordem.status === 'concluido' ? 'Concluído' : 'Pendente';
            const bgHover = isRotativa ? 'border-primary' : 'border-success';

            return \`
            <div class="p-2 rounded bg-custom-darker border border-custom shadow-sm mb-2" style="font-size: 0.75rem; border-left: 3px solid var(--bs-\${bgHover.replace('border-', '')}) !important;">
                <div class="d-flex justify-content-between mb-1 gap-2">
                    <strong class="text-white text-truncate" style="max-width: 75%;" title="\${ordem.cliente}">\${ordem.cliente}</strong>
                    <span class="badge bg-\${badgeCor} bg-opacity-10 text-\${badgeCor} border border-\${badgeCor} border-opacity-50" style="font-size: 0.6rem; height: fit-content;">\${badgeTexto}</span>
                </div>
                <div class="text-white-50">Mod: \${ordem.modelo} | Qtd: <span class="text-white fw-bold">\${ordem.quantidade}</span></div>
            </div>\`;
        };

        if (dados.rotativa && dados.rotativa.length > 0) {
            containerRotativa.innerHTML = dados.rotativa.map(o => gerarCardDetalhe(o, true)).join('');
        } else {
            containerRotativa.innerHTML = '<div class="text-muted small py-3 text-center"><i class="ph-fill ph-tray opacity-25 d-block mb-2 fs-1"></i>Nenhum pedido</div>';
        }

        if (dados.flexo && dados.flexo.length > 0) {
            containerFlexo.innerHTML = dados.flexo.map(o => gerarCardDetalhe(o, false)).join('');
        } else {
            containerFlexo.innerHTML = '<div class="text-muted small py-3 text-center"><i class="ph-fill ph-tray opacity-25 d-block mb-2 fs-1"></i>Nenhum pedido</div>';
        }

        const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('modalDetalhesDia'));
        modal.show();
    }

    document.addEventListener('DOMContentLoaded', function () {
        const modalCalEl = document.getElementById('modalCalendario');
        if (modalCalEl) {
            modalCalEl.addEventListener('shown.bs.modal', function () {
                window.renderizarCalendario();
            });
        }
    });

    // =======================================================================
    // INTEGRAÇÃO KANBAN (ENVIO EM MASSA INTELIGENTE C/ MODAL)
    // =======================================================================
    let kanbanEnvioState = { ids: [], tipo: '', modalOrigem: '' };

    window.prepararEnvioKanban = function(modalId) {
        const modal = document.getElementById(modalId);
        if(!modal) return;

        const cards = modal.querySelectorAll('.card');
        const idsVisiveis = [];

        const tipoSetor = modalId === 'modalRotativa' ? 'rotativa' : 'flexo';
        const nomeColuna = tipoSetor === 'rotativa' ? 'Corte' : 'Pintura';

        cards.forEach(card => {
            if (card.style.display !== 'none' && card.dataset.id) {
                idsVisiveis.push(parseInt(card.dataset.id));
            }
        });

        if (idsVisiveis.length === 0) {
            return mostrarToast('erro', 'Aviso', 'Nenhuma ordem visível para enviar.');
        }

        kanbanEnvioState = { ids: idsVisiveis, tipo: tipoSetor, modalOrigem: modalId };

        document.getElementById('textoConfirmacaoKanban').innerHTML =
            \`Deseja integrar as <b>\${idsVisiveis.length}</b> ordem(ns) atual(is) para o Kanban na coluna <b>\${nomeColuna}</b>?\`;

        const confirmModal = new bootstrap.Modal(document.getElementById('modalConfirmarKanban'));
        confirmModal.show();
    }

    window.executarEnvioKanban = async function() {
        const confirmModalEl = document.getElementById('modalConfirmarKanban');
        const confirmModal = bootstrap.Modal.getInstance(confirmModalEl);
        if(confirmModal) confirmModal.hide();

        const { ids, tipo } = kanbanEnvioState;
        if (!ids || ids.length === 0) return;

        const agrupamento = document.getElementById('selectAgrupamentoKanban').value || 'cliente';

        mostrarToast('sucesso', 'Aguarde', 'Agrupando e enviando para o Kanban...');

        try {
            const response = await fetch("/producao/integrar-kanban", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ordens_ids: ids,
                    tipo: tipo,
                    agrupamento: agrupamento
                })
            });

            const data = await response.json();

            if (data.success) {
                mostrarToast('sucesso', 'Sucesso!', data.message);
                setTimeout(() => window.location.reload(), 1500);
            } else {
                mostrarToast('erro', 'Erro', data.message);
            }
        } catch (error) {
            console.error(error);
            mostrarToast('erro', 'Falha', 'Verifique sua conexão e tente novamente.');
        }
    }

    // =======================================================================
    // SKELETON LOADING (APPLE SPINNER) E FUNÇÕES AUXILIARES DA VIEW
    // =======================================================================
    function getAppleSpinner(scale = 1) {
        return \`<div class="apple-spinner" style="transform: scale(\${scale});">
                  <div></div><div></div><div></div><div></div><div></div><div></div>
                  <div></div><div></div><div></div><div></div><div></div><div></div>
                </div>\`;
    }

    function mostrarSpinnerLocal(elementId, texto = '', scale = 1) {
        const el = document.getElementById(elementId);
        if (!el) return;
        if (el.querySelector('.local-spinner-overlay')) return;

        const overlay = document.createElement('div');
        overlay.className = 'local-spinner-overlay text-white-50';
        overlay.innerHTML = getAppleSpinner(scale) + (texto ? \`<span class="mt-3 fw-medium" style="font-size: 0.8rem;">\${texto}</span>\` : '');
        el.appendChild(overlay);
    }

    function ocultarSpinnerLocal(elementId) {
        const el = document.getElementById(elementId);
        if (!el) return;
        const overlay = el.querySelector('.local-spinner-overlay');
        if (overlay) overlay.remove();
    }

    function mostrarSkeletonGlobais() {
        mostrarSpinnerLocal('tour-importar', '', 1);
        mostrarSpinnerLocal('tabelaContainer', 'Carregando histórico...', 1.2);
    }

    function ocultarSkeletonGlobais() {
        ocultarSpinnerLocal('tour-importar');
        ocultarSpinnerLocal('tabelaContainer');
    }

    mostrarSkeletonGlobais();
    if (document.readyState === 'complete') {
        setTimeout(ocultarSkeletonGlobais, 100);
    } else {
        window.addEventListener('load', ocultarSkeletonGlobais);
    }

    window.addEventListener('beforeunload', () => mostrarSkeletonGlobais());

    window.mostrarToast = function(tipo, titulo, mensagem) {
        const toastEl = document.getElementById(tipo === 'sucesso' ? 'sucessoToast' : 'erroToast');
        if (toastEl) {
            document.getElementById(tipo === 'sucesso' ? 'sucessoTitulo' : 'erroTitulo').innerText = titulo;
            document.getElementById(tipo === 'sucesso' ? 'sucessoSub' : 'erroSub').innerText = mensagem;

            toastEl.setAttribute('data-bs-autohide', 'true');
            toastEl.setAttribute('data-bs-delay', '5000');

            const timerEl = document.getElementById(tipo === 'sucesso' ? 'sucessoTimer' : 'erroTimer');
            if (timerEl) {
                timerEl.style.display = 'block';
                timerEl.style.animation = 'none';
                timerEl.offsetHeight;
                timerEl.style.animation = 'shrinkToast 5s linear forwards';
            }

            const toast = new bootstrap.Toast(toastEl);
            toast.show();
        }
    }

    window.addEventListener('load', () => {
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.has('sucesso')) {
            mostrarToast('sucesso', 'Importação Concluída', 'As ordens foram geradas com sucesso.');
            bootstrap.Modal.getOrCreateInstance(document.getElementById('modalSugestaoDownload')).show();
        } else if (urlParams.has('limpo')) {
            mostrarToast('sucesso', 'Painel Limpo', 'Todos os dados foram removidos.');
        } else if (urlParams.has('erro')) {
            mostrarToast('erro', 'Erro na Planilha', 'O arquivo enviado é incompatível ou está corrompido.');
        }

        if (window.history.replaceState) {
            const url = new URL(window.location.href);
            url.searchParams.delete('sucesso');
            url.searchParams.delete('limpo');
            url.searchParams.delete('erro');
            window.history.replaceState({}, document.title, url.toString());
        }
    });

    const formImportar = document.getElementById('formImportacao');
    if (formImportar) {
        formImportar.addEventListener('submit', () => {
            new bootstrap.Modal(document.getElementById('modalProcessamento')).show();
            const barra = document.getElementById('barraProgresso');
            const texto = document.getElementById('textoEtapa');
            barra.style.width = '0%';
            barra.innerText = '0%';

            const etapas = [
                { v: 30, t: "Limpando registros antigos..." },
                { v: 60, t: "Executando script de processamento Python..." },
                { v: 90, t: "Separando flexo e rotativa/plana..." },
                { v: 98, t: "Finalizando importação..." }
            ];

            let i = 0;
            const interval = setInterval(() => {
                if (i >= etapas.length) { clearInterval(interval); return; }
                barra.style.width = etapas[i].v + "%";
                barra.innerText = etapas[i].v + "%";
                texto.innerText = etapas[i].t;
                i++;
            }, 1200);
        });
    }

    window.alterarStatus = function(tipo, id, card) {
      fetch(\`/status/\${tipo}/\${id}\`, { method: 'POST' })
        .then(res => res.json())
        .then(data => {
          if (!data.success) return;
          const badge = card.querySelector('.badge');
          if (data.status === 'concluido') {
            badge.className = 'badge bg-success bg-opacity-10 text-success border border-success border-opacity-50';
            badge.innerHTML = '<i class="ph-bold ph-check me-1"></i>Concluído';
            card.classList.add('card-concluido');
            card.classList.remove('card-pendente');
          } else {
            badge.className = 'badge bg-custom-darker border border-custom text-muted';
            badge.innerText = 'Pendente';
            card.classList.remove('card-concluido');
            card.classList.add('card-pendente');
          }

          let search = card.dataset.search || '';
          search = search.replace(/pendente|concluido|concluído/gi, '').trim();
          const novoStatus = data.status === 'concluido' ? 'concluído' : 'pendente';
          card.dataset.search = \`\${search} \${novoStatus}\`;
        });
    }

    window.marcarVisualizado = function(tipo, botao) {
      const badge = botao.querySelector('.bg-danger');
      const restingBadge = document.querySelector('.badge-notif-' + tipo);
      if (!badge && (!restingBadge || !restingBadge.classList.contains('bg-danger'))) return;
      fetch(\`/notificacao/\${tipo}\`, { method: 'POST' })
        .then(res => res.json())
        .then(data => {
          if (data.success) {
              if (badge) {
                  badge.classList.remove('bg-danger');
                  badge.classList.add('bg-dark', 'bg-opacity-50');
              }
              if (restingBadge) {
                  restingBadge.classList.remove('bg-danger');
                  if (tipo === 'rotativa') {
                      restingBadge.classList.add('bg-primary');
                  } else {
                      restingBadge.classList.add('bg-success', 'text-dark');
                  }
              }
          }
        });
    }

    function normalizarTexto(texto) {
      return texto.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '');
    }

    window.filtrarCards = function(input, tipo) {
      const termo = normalizarTexto(input.value);
      const modalId = tipo === 'rotativa' ? 'modalRotativa' : 'modalFlexo';
      const modal = document.getElementById(modalId);
      const cards = modal.querySelectorAll('.card');

      cards.forEach(card => {
        const texto = normalizarTexto(card.dataset.search || '');
        card.style.display = texto.includes(termo) ? '' : 'none';
      });
    }

    window.limparBusca = function(tipo) {
      const inputId = tipo === 'rotativa' ? 'buscaRotativa' : 'buscaFlexo';
      const input = document.getElementById(inputId);
      input.value = '';
      filtrarCards(input, tipo);
    }
  </script>
</body>
</html>
`;
};