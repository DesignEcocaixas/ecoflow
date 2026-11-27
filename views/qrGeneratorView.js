// views/qrGeneratorView.js
const menuLateral = require("./menuLateral");
const termosComponent = require("./termosComponent");

function qrGeneratorView(usuario, qrCodes = []) {
  const user = usuario || { nome: "Usuário", tipo_usuario: "admin" };
  const menuHTML = menuLateral(user, "/qr-generator");
  const termosHTML = termosComponent(usuario);

  const escapeHtmlAttr = (str) => {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  };

  const qrCodesJsonStr = escapeHtmlAttr(JSON.stringify(qrCodes));

  return `
  <!DOCTYPE html>
  <html lang="pt-br">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>Gerador de QR Codes | ERP Ecoflow</title>
    <link rel="icon" type="image/x-icon" href="/img/favicon.ico">
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
    <script src="https://unpkg.com/@phosphor-icons/web"></script>
    <style>
      /* Scrollbars Globais (Dark & Green) */
      ::-webkit-scrollbar { width: 5px; height: 5px; }
      ::-webkit-scrollbar-track { background: transparent; }
      ::-webkit-scrollbar-thumb { background: rgba(8, 192, 104, 0.3); border-radius: 10px; }
      ::-webkit-scrollbar-thumb:hover { background: rgba(8, 192, 104, 0.7); }
      html, body, .content, .table-responsive, .modal-body, .offcanvas-body { scrollbar-width: thin; scrollbar-color: rgba(8, 192, 104, 0.3) transparent; }

      body { display: flex; height: 100vh; margin: 0; background-color: #1f1f1f; color: #ffffff; font-family: 'Segoe UI', sans-serif; overflow: hidden; }
      .sidebar { width: 240px; background-color: #1f1f1f; border-right: 1px solid rgba(255,255,255,0.05); color: white; padding: 20px; display: flex; flex-direction: column; }
      .content { flex: 1; padding: 24px; overflow-y: auto; position: relative; background-color: #1f1f1f; display: flex; flex-direction: column; }

      /* Tema Escuro Customizado */
      .bg-custom-dark { background-color: #2a2a2a !important; }
      .bg-custom-darker { background-color: #222222 !important; }
      .border-custom { border-color: rgba(255,255,255,0.08) !important; border-width: 1px; }
      .text-accent { color: #08c068 !important; }

      /* Modificadores Bootstrap */
      .text-dark { color: #ffffff !important; }
      .text-muted { color: rgba(255,255,255,0.5) !important; }

      .btn-primary, .btn-success { background-color: #08c068; border-color: #08c068; color: #1f1f1f; }
      .btn-primary:hover, .btn-success:hover, .btn-primary:active, .btn-success:active { background-color: #06a055 !important; border-color: #06a055 !important; color: #ffffff !important; }
      .btn-outline-primary, .btn-outline-success { color: #08c068; border-color: #08c068; }
      .btn-outline-primary:hover, .btn-outline-success:hover { background-color: #08c068; color: #1f1f1f; border-color: #08c068; }

      .btn-outline-secondary { color: rgba(255,255,255,0.6); border-color: rgba(255,255,255,0.2); }
      .btn-outline-secondary:hover { background-color: rgba(255,255,255,0.1); color: #fff; border-color: rgba(255,255,255,0.3); }

      /* Inputs e Selects */
      .form-control, .form-select, .input-group-text { background-color: #222; border: 1px solid rgba(255,255,255,0.1); color: #fff; font-size: 0.8rem; }
      .form-control:focus, .form-select:focus { background-color: #2a2a2a; border-color: #08c068; color: #fff; box-shadow: 0 0 0 0.2rem rgba(8, 192, 104, 0.25); }
      .input-group-text { background-color: #2a2a2a; color: rgba(255,255,255,0.6); }
      .form-control::placeholder { color: rgba(255, 255, 255, 0.38) !important; opacity: 1; }

      /* Tabela / Lista */
      .table {
          --bs-table-bg: transparent;
          --bs-table-color: #fff;
          --bs-table-hover-bg: rgba(255,255,255,0.06);
          --bs-table-hover-color: #fff;
          color: #fff;
          margin-bottom: 0;
      }
      .table thead th {
          background-color: #222 !important;
          color: rgba(255,255,255,0.6) !important;
          border-bottom: 1px solid rgba(255,255,255,0.1) !important;
          font-weight: 600;
      }
      .table tbody td {
          border-bottom: 1px solid rgba(255,255,255,0.05) !important;
          background-color: transparent !important;
          color: #fff !important;
      }
      .table-hover-row { transition: background-color 0.2s ease; }
      .table-hover-row:hover > td,
      .table-hover > tbody > tr:hover > td,
      .table-hover > tbody > tr:hover > * {
          background-color: rgba(255,255,255,0.06) !important;
          color: #fff !important;
          box-shadow: inset 0 0 0 9999px rgba(255, 255, 255, 0.03);
      }

      /* Modals */
      .erp-modal { border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); background-color: #2a2a2a; color: #fff; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }
      .erp-modal .modal-header { border-bottom: 1px solid rgba(255,255,255,0.08); background-color: #222 !important; }
      .erp-modal .modal-footer { border-top: 1px solid rgba(255,255,255,0.08); background-color: #222 !important; }

      /* QR Code Box Preview e Miniatura da Lista */
      .qr-preview-box { background: #ffffff; padding: 8px; border-radius: 6px; display: inline-flex; align-items: center; justify-content: center; box-shadow: 0 2px 6px rgba(0,0,0,0.25); }
      .qr-preview-box img { max-width: 140px; height: auto !important; }

      .qr-thumb-list { background: #ffffff; padding: 3px; border-radius: 6px; width: 44px; height: 44px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; box-shadow: 0 2px 5px rgba(0,0,0,0.3); }
      .qr-thumb-list img { width: 100%; height: 100%; object-fit: contain; }

      /* Paginação Centralizada */
      .pagination .page-link { background-color: #222; border-color: rgba(255,255,255,0.08); color: rgba(255,255,255,0.7); font-size: 0.8rem; cursor: pointer; }
      .pagination .page-link:hover { background-color: #2a2a2a; color: #fff; border-color: rgba(255,255,255,0.2); }
      .pagination .page-item.active .page-link { background-color: #08c068; border-color: #08c068; color: #1f1f1f; font-weight: bold; }
      .pagination .page-item.disabled .page-link { background-color: #1a1a1a; color: rgba(255,255,255,0.2); border-color: rgba(255,255,255,0.05); }

      /* ANIMAÇÕES GLOBAIS */
      .toast { transform: translateX(120%); transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1), opacity 0.4s ease !important; }
      .toast.showing, .toast.show { transform: translateX(0); }
      .toast-timer { height: 4px; background: #08c068; width: 100%; position: absolute; bottom: 0; left: 0; transform-origin: left; }
      @keyframes shrinkToast { from { width: 100%; } to { width: 0%; } }

      .modal.fade .modal-dialog { transform: scale(0.85) translateY(30px); transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1) !important; }
      .modal.show .modal-dialog { transform: scale(1) translateY(0); }

      /* APPLE STYLE SPINNER LOADER (ACTIVITY INDICATOR) */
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

      /* OVERLAY SÓLIDO (SEM BLUR E SEM TEXTO) */
      .local-spinner-overlay {
          position: absolute;
          top: 0; left: 0; right: 0; bottom: 0;
          background-color: #222222;
          z-index: 50;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: inherit;
          opacity: 0;
          animation: fadeInOverlay 0.15s forwards;
      }
      .modal-body > .local-spinner-overlay {
          background-color: #2a2a2a;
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
          position: relative !important;
          z-index: 1056 !important;
      }

      /* Botão de ajuda inline no cabeçalho */
      .btn-ajuda-inline {
          background-color: transparent;
          color: rgba(255,255,255,0.4);
          border: none;
          padding: 0 5px;
          margin-left: 8px;
          font-size: 1.1rem;
          transition: color 0.2s ease, transform 0.2s ease;
      }
      .btn-ajuda-inline:hover { color: #08c068; }
      .btn-ajuda-inline:active { transform: scale(0.9); }

      @media (max-width: 767.98px) {
        body { flex-direction: column; }
        .sidebar { display: none; }
        .content { width: 100%; padding: 16px; }
      }
      .offcanvas { background-color: #1f1f1f !important; }
    </style>
  </head>
  <body>
    <input type="hidden" id="qrcodes-data-input" value="${qrCodesJsonStr}">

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

      <div class="d-flex align-items-center justify-content-between mb-4 flex-wrap gap-3">
        <div class="d-flex align-items-center gap-3">
            <button class="btn btn-sm btn-outline-secondary border-custom d-md-none" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebarMenu" id="btn-tour-menu"><i class="ph-bold ph-list text-white"></i></button>
            <div>
              <div class="d-flex align-items-center">
                <h5 class="mb-0 fw-bold text-white"><i class="ph-fill ph-qr-code text-accent me-2"></i>Gerador de QR Codes</h5>
                <button type="button" class="btn-ajuda-inline" id="btnAjudaTour" onclick="toggleTourMode()" title="Como funciona esta tela?">
                  <i class="ph-fill ph-question"></i>
                </button>
              </div>
              <span class="text-muted d-none d-sm-block mt-1" style="font-size:0.75rem;">Crie, gerencie e baixe QR Codes vetoriais (SVG) para os seus links</span>
            </div>
        </div>
        <button id="tour-btn-criar" class="btn btn-sm btn-success px-3 shadow-sm fw-bold text-dark d-flex align-items-center" style="font-size: 0.8rem;" data-bs-toggle="modal" data-bs-target="#modalCriarQRCode">
            <i class="ph-bold ph-plus me-1"></i> Criar QR Code
        </button>
      </div>

      <div class="card bg-custom-darker p-3 rounded-3 shadow-sm border border-custom mb-4 position-relative" id="containerBuscaQR">
        <div class="row g-2 align-items-center justify-content-between">
          <div class="col-12 col-md-6 col-lg-5" id="tour-busca-qr">
            <div class="input-group input-group-sm shadow-sm">
              <span class="input-group-text bg-custom-dark border-custom text-accent"><i class="ph-bold ph-magnifying-glass"></i></span>
              <input type="text" id="searchInputQR" class="form-control border-custom bg-custom-dark text-white" placeholder="Pesquisar por título ou link..." oninput="filtrarQRCodes()">
              <button class="btn btn-outline-secondary border-custom bg-custom-dark text-danger" type="button" id="clearSearchBtn" onclick="limparPesquisaQR()" style="display: none;" title="Limpar pesquisa"><i class="ph-bold ph-x"></i></button>
            </div>
          </div>
          <div class="col-12 col-md-auto text-md-end mt-2 mt-md-0" id="tour-contador-qr">
            <span class="text-muted" style="font-size:0.8rem;">Exibindo <strong class="text-white" id="countExibidos">0</strong> de <strong class="text-white" id="countTotal">0</strong> QR Codes</span>
          </div>
        </div>
      </div>

      <div class="flex-grow-1 d-flex flex-column">
        <div class="table-responsive bg-custom-darker rounded-3 shadow-sm border border-custom position-relative" id="tabelaQRContainer" style="min-height: 200px;">
          <table class="table table-sm align-middle mb-0" id="tabelaQRCodes" style="font-size: 0.8rem;">
            <thead>
              <tr>
                <th class="py-2 px-3" style="width: 70px;">QR</th>
                <th class="py-2 px-3">Título</th>
                <th class="py-2 px-3">Link / URL</th>
                <th class="py-2 px-3 d-none d-md-table-cell text-nowrap">Criado em</th>
                <th class="py-2 px-3 text-end">Ações</th>
              </tr>
            </thead>
            <tbody id="tbodyQRCodes" class="border-top-0">
            </tbody>
          </table>

          <div id="emptyStateQR" class="text-center text-muted py-5 d-none">
            <i class="ph-fill ph-qr-code fs-1 opacity-25 mb-2 d-block"></i>
            <span style="font-size: 0.85rem;">Nenhum QR Code encontrado.</span>
            <p class="text-muted small mt-1 mb-0">Clique em "Criar QR Code" para gerar o seu primeiro link.</p>
          </div>
        </div>
      </div>

      <nav class="mt-4 d-flex flex-column align-items-center justify-content-center gap-2 border-top border-custom pt-3" id="paginationContainer">
        <ul class="pagination pagination-sm mb-0 shadow-sm" id="paginationList"></ul>
        <div class="text-muted" style="font-size: 0.72rem;" id="paginationInfo">Página 1 de 1</div>
      </nav>

    </div>

    <div class="modal fade" id="modalCriarQRCode" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered">
        <form method="POST" action="/qr-generator/novo" class="modal-content erp-modal shadow-lg border-0 bg-custom-darker" id="formNovoQRCode" onsubmit="salvarQRCodeSistema(event, this)">
          <div class="modal-header bg-custom-darker border-custom">
            <h6 class="modal-title fw-bold text-white" style="font-size: 0.85rem;"><i class="ph-fill ph-magic-wand text-accent me-2"></i> Criar Novo QR Code</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" onclick="resetFormQR()"></button>
          </div>
          <div class="modal-body p-4 bg-custom-dark position-relative" id="modalCriarQRBody">

            <div class="mb-3">
              <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Título</label>
              <input type="text" name="titulo" id="inputTituloQR" class="form-control form-control-sm shadow-sm" placeholder="Ex: Catálogo de Produtos 2026" required maxlength="100">
            </div>

            <div class="mb-3">
              <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Link/URL</label>
              <div class="input-group input-group-sm shadow-sm">
                <span class="input-group-text bg-custom-darker border-custom text-muted"><i class="ph-bold ph-link"></i></span>
                <input type="url" name="link" id="inputLinkQR" class="form-control border-custom bg-custom-darker text-white" placeholder="https://seudominio.com.br/pagina" required oninput="gerarPreviewInstantaneo()">
              </div>
            </div>

            <div class="row g-2 mb-4">
              <div class="col-6">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Cor</label>
                <input type="color" id="inputCorQR" class="form-control form-control-sm form-control-color w-100 bg-custom-darker border-custom" value="#000000" onchange="gerarPreviewInstantaneo()">
              </div>
              <div class="col-6">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Qualidade</label>
                <select id="inputCorrecaoQR" class="form-select form-select-sm bg-custom-darker border-custom text-white" onchange="gerarPreviewInstantaneo()">
                  <option value="H">Alto (Melhor p/ impressão)</option>
                  <option value="M" selected>Médio (Padrão)</option>
                  <option value="L">Baixo (Mais compacto)</option>
                </select>
              </div>
            </div>

            <div class="text-center p-3 border border-custom rounded bg-custom-darker position-relative" id="previewWrapper" style="min-height: 150px;">
              <span class="text-muted d-block fw-bold mb-2" style="font-size:0.7rem;"><i class="ph-bold ph-eye text-accent me-1"></i> PRÉ-VISUALIZAÇÃO</span>

              <div id="previewQRBox" class="qr-preview-box my-2" style="display: none;">
                <div id="qrcodePreview"></div>
              </div>

              <div id="placeholderPreview" class="text-muted py-4 small">
                Digite um link acima para gerar o SVG
              </div>

              <div class="mt-3 justify-content-center gap-2" id="boxDownloadPreview" style="display: none !important;">
                <button type="button" class="btn btn-sm btn-outline-success fw-bold px-3 shadow-sm d-inline-flex align-items-center" onclick="baixarSVGPreview()">
                  <i class="ph-bold ph-download-simple me-1"></i> Baixar SVG
                </button>
              </div>
            </div>

          </div>
          <div class="modal-footer bg-custom-darker border-custom d-flex flex-nowrap">
            <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal" onclick="resetFormQR()">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-primary fw-bold text-dark w-100 shadow-sm d-flex align-items-center justify-content-center" id="btnSalvarQR"><i class="ph-bold ph-floppy-disk me-1"></i> Salvar</button>
          </div>
        </form>
      </div>
    </div>

    <div class="modal fade" id="modalExcluirQR" tabindex="-1">
      <div class="modal-dialog modal-sm modal-dialog-centered">
        <form method="POST" action="" id="formExcluirQR" class="modal-content erp-modal border-0 shadow-lg bg-custom-darker" onsubmit="prepararExclusaoQR(event, this)">
          <div class="modal-body text-center p-4 position-relative" id="modalExcluirQRBody">
            <i class="ph-fill ph-warning-circle text-danger mb-3" style="font-size: 3rem;"></i>
            <h6 class="mb-2 fw-bold text-white" style="font-size: 0.9rem;">Excluir QR Code?</h6>
            <p class="text-muted mb-0" style="font-size:0.8rem;">Tem certeza que deseja remover o item <b id="nomeExcluirQR"></b>?</p>
          </div>
          <div class="modal-footer justify-content-center bg-custom-darker border-0 d-flex flex-nowrap">
            <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-danger fw-bold w-100 shadow-sm">Excluir</button>
          </div>
        </form>
      </div>
    </div>

    <div class="toast-container position-fixed bottom-0 end-0 p-4" style="z-index: 3000;">
      <div id="sucessoToast" class="toast shadow-lg border-0 bg-custom-darker text-white overflow-hidden position-relative" style="border: 1px solid rgba(8,192,104,0.3) !important;" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="toast-header bg-transparent border-bottom-0 pb-0 pt-3 px-3 text-white d-flex justify-content-between">
          <div><i class="ph-fill ph-check-circle fs-5 me-2 text-accent"></i><strong class="fs-6" id="sucessoTitulo">Concluído!</strong></div>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast"></button>
        </div>
        <div class="toast-body pt-1 pb-4 px-3"><p class="text-white mb-0" style="font-size:0.8rem; opacity: 0.8;" id="sucessoSub">Operação realizada com sucesso.</p></div>
        <div class="toast-timer position-absolute bottom-0 start-0" id="sucessoTimer" style="display: none;"></div>
      </div>

      <div id="erroToast" class="toast shadow-lg border-0 bg-custom-darker text-white overflow-hidden position-relative" style="border: 1px solid rgba(220,53,69,0.3) !important;" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="toast-header bg-transparent border-bottom-0 pb-0 pt-3 px-3 text-white d-flex justify-content-between">
          <div><i class="ph-fill ph-x-circle fs-5 me-2 text-danger"></i><strong class="fs-6" id="erroTitulo">Erro!</strong></div>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast"></button>
        </div>
        <div class="toast-body pt-1 pb-4 px-3"><p class="text-white mb-0" style="font-size:0.8rem; opacity: 0.8;" id="erroSub">Ocorreu um erro ao processar.</p></div>
        <div class="toast-timer position-absolute bottom-0 start-0 bg-danger" id="erroTimer" style="display: none; height: 4px;"></div>
      </div>
    </div>

    ${termosHTML}
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
    <script src="./script/checkLogin.js"></script>

    <script>
      // ==========================================
      // ESCAPE CLIENT-SIDE
      // ==========================================
      window.escapeHtmlAttr = function(str) {
        return String(str || '')
          .replace(/&/g, '&amp;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
      };

      let listaQRCodes = JSON.parse(document.getElementById('qrcodes-data-input').value || '[]');
      let listaFiltrada = [...listaQRCodes];
      let paginaAtual = 1;
      const itensPorPagina = 8;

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

        mostrarPassoTour(0);
      }

      window.mostrarPassoTour = function(stepIndex) {
        if (tourPopovers.length > 0) {
          tourPopovers.forEach(p => p.dispose());
          tourPopovers = [];
        }

        document.querySelectorAll('.tour-highlight').forEach(el => el.classList.remove('tour-highlight'));
        document.querySelectorAll('.tour-highlight-parent').forEach(el => el.classList.remove('tour-highlight-parent'));

        const steps = [
          { id: 'btn-tour-menu', title: 'Menu Lateral', content: 'Acesse os outros módulos de gestão do Ecoflow por aqui.', placement: 'bottom' },
          { id: 'tour-btn-criar', title: 'Criar QR Code', content: 'Gere um novo QR Code vetorial (SVG) escolhendo título, link, cor e nível de qualidade para impressão.', placement: 'bottom' },
          { id: 'tour-busca-qr', title: 'Pesquisa Rápida', content: 'Filtre instantaneamente os QR Codes cadastrados pelo título ou pelo endereço do link.', placement: 'bottom' },
          { id: 'tour-contador-qr', title: 'Resumo de Registros', content: 'Acompanhe quantos QR Codes estão sendo exibidos em relação ao total salvo no sistema.', placement: 'bottom' }
        ];

        if (document.getElementById('tour-linha-qr')) {
          steps.push({
            id: 'tour-linha-qr',
            title: 'Lista de QR Codes',
            content: 'Visualize a miniatura, acesse o link original ou utilize os botões à direita para baixar o arquivo vetorial SVG ou excluir o registro.',
            placement: 'auto'
          });
        }

        const pagEl = document.getElementById('paginationContainer');
        if (pagEl && !pagEl.classList.contains('d-none')) {
          steps.push({
            id: 'paginationContainer',
            title: 'Paginação',
            content: 'Navegue entre as páginas da sua lista de QR Codes por aqui.',
            placement: 'top'
          });
        }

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

        const parentContainer = el.closest('#containerBuscaQR, #tabelaQRContainer');
        if (parentContainer) parentContainer.classList.add('tour-highlight-parent');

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
          placement: step.placement,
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

      // ==========================================
      // TOAST E ACTIVITY INDICATOR (APPLE SPINNER)
      // ==========================================
      window.mostrarToast = function(tipo, titulo, mensagem) {
        const toastEl = document.getElementById(tipo === 'sucesso' ? 'sucessoToast' : 'erroToast');
        if (toastEl) {
          document.getElementById(tipo === 'sucesso' ? 'sucessoTitulo' : 'erroTitulo').innerText = titulo;
          document.getElementById(tipo === 'sucesso' ? 'sucessoSub' : 'erroSub').innerText = mensagem;
          const timerEl = document.getElementById(tipo === 'sucesso' ? 'sucessoTimer' : 'erroTimer');
          if (timerEl) { timerEl.style.display = 'block'; timerEl.style.animation = 'none'; void timerEl.offsetWidth; timerEl.style.animation = 'shrinkToast 5s linear forwards'; }
          const oldInstance = bootstrap.Toast.getInstance(toastEl);
          if (oldInstance) oldInstance.dispose();
          new bootstrap.Toast(toastEl, { autohide: true, delay: 5000 }).show();
        }
      };

      function getAppleSpinner(scale = 1) {
        return \`<div class="apple-spinner" style="transform: scale(\${scale});">
                  <div></div><div></div><div></div><div></div><div></div><div></div>
                  <div></div><div></div><div></div><div></div><div></div><div></div>
                </div>\`;
      }

      function mostrarSpinnerLocal(elOrId, scale = 1.1) {
        const el = typeof elOrId === 'string' ? document.getElementById(elOrId) : elOrId;
        if (!el) return;
        if (el.querySelector(':scope > .local-spinner-overlay')) return;

        const overlay = document.createElement('div');
        overlay.className = 'local-spinner-overlay';
        overlay.innerHTML = getAppleSpinner(scale);
        el.appendChild(overlay);
      }

      function ocultarSpinnerLocal(elOrId) {
        const el = typeof elOrId === 'string' ? document.getElementById(elOrId) : elOrId;
        if (!el) return;
        const overlay = el.querySelector(':scope > .local-spinner-overlay');
        if (overlay) overlay.remove();
      }

      function mostrarLoadersContainers() {
        mostrarSpinnerLocal('containerBuscaQR', 0.9);
        mostrarSpinnerLocal('tabelaQRContainer', 1.2);
      }

      function ocultarLoadersContainers() {
        ocultarSpinnerLocal('containerBuscaQR');
        ocultarSpinnerLocal('tabelaQRContainer');
      }

      // Activity indicator breve ao abrir cada modal
      document.addEventListener('show.bs.modal', function (event) {
        const modalBody = event.target.querySelector('.modal-body');
        if (modalBody) {
          mostrarSpinnerLocal(modalBody, 1.1);
        }
      });

      document.addEventListener('shown.bs.modal', function (event) {
        const modalBody = event.target.querySelector('.modal-body');
        if (modalBody) {
          setTimeout(() => ocultarSpinnerLocal(modalBody), 150);
        }
      });

      // ==========================================
      // PREVIEW VIA NODE.JS (SVG)
      // ==========================================
      let previewTimeout = null;

      window.gerarPreviewInstantaneo = function() {
        const link = document.getElementById('inputLinkQR').value.trim();
        const cor = document.getElementById('inputCorQR').value || '#000000';
        const correcao = document.getElementById('inputCorrecaoQR').value || 'H';
        const boxDownload = document.getElementById('boxDownloadPreview');
        const placeholder = document.getElementById('placeholderPreview');
        const previewBox = document.getElementById('previewQRBox');
        const previewContainer = document.getElementById('qrcodePreview');

        if (!link) {
          previewContainer.innerHTML = '';
          previewBox.style.display = 'none';
          placeholder.style.display = 'block';
          boxDownload.style.setProperty('display', 'none', 'important');
          ocultarSpinnerLocal('previewWrapper');
          return;
        }

        clearTimeout(previewTimeout);
        previewTimeout = setTimeout(async () => {
          mostrarSpinnerLocal('previewWrapper', 1);
          try {
            const resp = await fetch('/qr-generator/preview', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ link, cor, correcao })
            });
            const data = await resp.json();

            if (data.success && data.image) {
              placeholder.style.display = 'none';
              previewBox.style.display = 'inline-flex';
              boxDownload.style.setProperty('display', 'flex', 'important');
              previewContainer.innerHTML = \`<img id="previewImgElement" src="\${data.image}" class="img-fluid rounded" style="max-width: 140px;">\`;
            }
          } catch (err) {
            console.error("Erro na busca do preview:", err);
          } finally {
            ocultarSpinnerLocal('previewWrapper');
          }
        }, 300);
      };

      window.baixarSVGPreview = function() {
        const img = document.getElementById('previewImgElement');
        const titulo = document.getElementById('inputTituloQR').value.trim() || 'sem-titulo';
        const tituloLimpo = titulo.replace(/[^a-zA-Z0-9À-ÿ_-]/g, '-').replace(/-+/g, '-').toLowerCase();
        const nomeArquivo = \`qr-code-\${tituloLimpo}.svg\`;

        if (img && img.src) {
          const link = document.createElement('a');
          link.download = nomeArquivo;
          link.href = img.src;
          link.click();
          window.mostrarToast('sucesso', 'Download Concluído', 'O vetor SVG foi salvo.');
        }
      };

      window.resetFormQR = function() {
        document.getElementById('formNovoQRCode').reset();
        document.getElementById('qrcodePreview').innerHTML = '';
        document.getElementById('previewQRBox').style.display = 'none';
        document.getElementById('placeholderPreview').style.display = 'block';
        document.getElementById('boxDownloadPreview').style.setProperty('display', 'none', 'important');
        ocultarSpinnerLocal('previewWrapper');
      };

      // ==========================================
      // RENDERIZAÇÃO EM LISTA COMPACTA
      // ==========================================
      function renderizarLista() {
        const tbody = document.getElementById('tbodyQRCodes');
        const tabela = document.getElementById('tabelaQRCodes');
        const emptyState = document.getElementById('emptyStateQR');
        const paginationContainer = document.getElementById('paginationContainer');

        document.getElementById('countTotal').innerText = listaQRCodes.length;
        document.getElementById('countExibidos').innerText = listaFiltrada.length;

        if (listaFiltrada.length === 0) {
          tbody.innerHTML = '';
          tabela.classList.add('d-none');
          emptyState.classList.remove('d-none');
          paginationContainer.classList.add('d-none');
          return;
        }

        tabela.classList.remove('d-none');
        emptyState.classList.add('d-none');
        paginationContainer.classList.remove('d-none');

        const totalPaginas = Math.ceil(listaFiltrada.length / itensPorPagina) || 1;
        if (paginaAtual > totalPaginas) paginaAtual = totalPaginas;

        const inicio = (paginaAtual - 1) * itensPorPagina;
        const itensPagina = listaFiltrada.slice(inicio, inicio + itensPorPagina);

        tbody.innerHTML = itensPagina.map((item, idx) => {
          const dataCriacao = item.criado_em ? new Date(item.criado_em).toLocaleDateString('pt-BR') : 'Hoje';
          const imgHtml = item.imagemBase64
            ? \`<img src="\${item.imagemBase64}" alt="QR Code">\`
            : \`<i class="ph-fill ph-qr-code text-dark fs-4"></i>\`;
          const tourRowId = idx === 0 ? 'id="tour-linha-qr"' : '';

          return \`
            <tr class="align-middle table-hover-row" \${tourRowId}>
              <td class="py-2 px-3">
                <div class="qr-thumb-list">
                  \${imgHtml}
                </div>
              </td>
              <td class="py-2 px-3">
                <strong class="text-white d-block text-truncate" style="max-width: 240px; font-size: 0.82rem;" title="\${window.escapeHtmlAttr(item.titulo)}">\${window.escapeHtmlAttr(item.titulo)}</strong>
                <span class="text-muted d-md-none d-block" style="font-size: 0.68rem;"><i class="ph-bold ph-calendar-blank me-1"></i>\${dataCriacao}</span>
              </td>
              <td class="py-2 px-3">
                <a href="\${window.escapeHtmlAttr(item.link)}" target="_blank" class="text-accent text-truncate d-inline-flex align-items-center text-decoration-none" style="max-width: 320px; font-size: 0.75rem;" title="Abrir link no navegador">
                  <i class="ph-bold ph-arrow-square-out me-1 flex-shrink-0"></i>
                  <span class="text-truncate">\${window.escapeHtmlAttr(item.link)}</span>
                </a>
              </td>
              <td class="text-muted py-2 px-3 d-none d-md-table-cell text-nowrap" style="font-size: 0.75rem;">
                <i class="ph-bold ph-calendar-blank me-1 opacity-75"></i> \${dataCriacao}
              </td>
              <td class="text-end py-2 px-3 text-nowrap">
                <div class="btn-group">
                  <button type="button" class="btn btn-sm btn-primary fw-bold text-dark shadow-sm py-1 px-2 d-inline-flex align-items-center" style="font-size: 0.75rem;" onclick="baixarQRCodePorId(\${item.id})" title="Baixar SVG">
                    <i class="ph-bold ph-download-simple"></i>
                    <span class="d-none d-lg-inline ms-1">Baixar SVG</span>
                  </button>
                  <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-danger px-2 py-1 ms-1 shadow-sm" style="font-size: 0.75rem;" onclick="abrirModalExcluir(\${item.id}, '\${window.escapeHtmlAttr(item.titulo)}')" title="Excluir QR Code">
                    <i class="ph-bold ph-trash"></i>
                  </button>
                </div>
              </td>
            </tr>\`;
        }).join('');

        renderizarControlesPaginacao(totalPaginas);
      }

      window.baixarQRCodePorId = function(id) {
        const item = listaQRCodes.find(q => Number(q.id) === Number(id));
        if (!item) return;
        window.baixarQRCodeCard(item.imagemBase64, item.titulo);
      };

      window.baixarQRCodeCard = function(base64, titulo) {
        if (!base64 || base64 === 'undefined') return;
        const tituloLimpo = (titulo || 'sem-titulo').replace(/[^a-zA-Z0-9À-ÿ_-]/g, '-').replace(/-+/g, '-').toLowerCase();
        const nomeArquivo = \`qr-code-\${tituloLimpo}.svg\`;

        const link = document.createElement('a');
        link.download = nomeArquivo;
        link.href = base64;
        link.click();
        window.mostrarToast('sucesso', 'Download Concluído', 'O arquivo ' + nomeArquivo + ' foi salvo.');
      };

      function renderizarControlesPaginacao(totalPaginas) {
        const ul = document.getElementById('paginationList');
        document.getElementById('paginationInfo').innerText = \`Página \${paginaAtual} de \${totalPaginas}\`;

        let botoes = '';
        botoes += \`<li class="page-item \${paginaAtual === 1 ? 'disabled' : ''}"><a class="page-link" onclick="mudarPagina(\${paginaAtual - 1})"><i class="ph-bold ph-caret-left"></i></a></li>\`;

        let inicioPag = Math.max(1, paginaAtual - 2);
        let fimPag = Math.min(totalPaginas, inicioPag + 4);
        if (fimPag - inicioPag < 4) inicioPag = Math.max(1, fimPag - 4);

        for (let p = inicioPag; p <= fimPag; p++) {
          botoes += \`<li class="page-item \${p === paginaAtual ? 'active' : ''}"><a class="page-link" onclick="mudarPagina(\${p})">\${p}</a></li>\`;
        }

        botoes += \`<li class="page-item \${paginaAtual === totalPaginas ? 'disabled' : ''}"><a class="page-link" onclick="mudarPagina(\${paginaAtual + 1})"><i class="ph-bold ph-caret-right"></i></a></li>\`;
        ul.innerHTML = botoes;
      }

      window.mudarPagina = function(novaPagina) {
        const totalPaginas = Math.ceil(listaFiltrada.length / itensPorPagina) || 1;
        if (novaPagina < 1 || novaPagina > totalPaginas || novaPagina === paginaAtual) return;
        paginaAtual = novaPagina;
        mostrarSpinnerLocal('tabelaQRContainer', 1.2);
        setTimeout(() => {
          renderizarLista();
          ocultarSpinnerLocal('tabelaQRContainer');
          document.querySelector('.content').scrollTo({ top: 0, behavior: 'smooth' });
        }, 120);
      };

      // ==========================================
      // PESQUISA E FILTROS
      // ==========================================
      window.filtrarQRCodes = function() {
        const termo = document.getElementById('searchInputQR').value.toLowerCase().trim();
        const clearBtn = document.getElementById('clearSearchBtn');

        clearBtn.style.display = termo.length > 0 ? 'block' : 'none';

        if (!termo) {
          listaFiltrada = [...listaQRCodes];
        } else {
          listaFiltrada = listaQRCodes.filter(item =>
            (item.titulo && item.titulo.toLowerCase().includes(termo)) ||
            (item.link && item.link.toLowerCase().includes(termo))
          );
        }

        paginaAtual = 1;
        renderizarLista();
      };

      window.limparPesquisaQR = function() {
        document.getElementById('searchInputQR').value = '';
        window.filtrarQRCodes();
      };

      // ==========================================
      // AÇÕES AJAX (SALVAR E EXCLUIR)
      // ==========================================
      window.salvarQRCodeSistema = async function(e, form) {
        e.preventDefault();
        const titulo = document.getElementById('inputTituloQR').value.trim();
        const link = document.getElementById('inputLinkQR').value.trim();
        const cor = document.getElementById('inputCorQR').value;

        if (!titulo || !link) return;

        mostrarSpinnerLocal('modalCriarQRBody', 1.2);

        try {
          const resp = await fetch('/qr-generator/novo', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ titulo, link, cor })
          });

          if (resp.ok) {
            const novoItem = await resp.json();
            if (novoItem.success && novoItem.qrCode) {
              listaQRCodes.unshift(novoItem.qrCode);
            } else {
              window.location.reload();
              return;
            }
          } else {
            window.mostrarToast('erro', 'Erro', 'Não foi possível salvar o QR Code.');
            return;
          }
        } catch (err) {
          console.error("Erro ao salvar:", err);
          window.mostrarToast('erro', 'Falha de Conexão', 'Verifique a sua rede e tente novamente.');
          return;
        } finally {
          ocultarSpinnerLocal('modalCriarQRBody');
        }

        bootstrap.Modal.getInstance(document.getElementById('modalCriarQRCode')).hide();
        window.resetFormQR();
        window.limparPesquisaQR();
        window.mostrarToast('sucesso', 'QR Code Gerado!', 'O novo link foi adicionado em formato SVG.');
      };

      window.abrirModalExcluir = function(id, titulo) {
        document.getElementById('nomeExcluirQR').innerText = titulo;
        document.getElementById('formExcluirQR').action = '/qr-generator/excluir/' + id;
        document.getElementById('formExcluirQR').dataset.deleteId = id;
        bootstrap.Modal.getOrCreateInstance(document.getElementById('modalExcluirQR')).show();
      };

      window.prepararExclusaoQR = async function(e, form) {
        e.preventDefault();
        const id = Number(form.dataset.deleteId);

        mostrarSpinnerLocal('modalExcluirQRBody', 1.1);

        try {
          await fetch(form.action, { method: 'POST' });
        } catch (err) {
          console.error("Erro na exclusão:", err);
        } finally {
          ocultarSpinnerLocal('modalExcluirQRBody');
        }

        listaQRCodes = listaQRCodes.filter(item => Number(item.id) !== id);
        bootstrap.Modal.getInstance(document.getElementById('modalExcluirQR')).hide();
        window.filtrarQRCodes();
        window.mostrarToast('sucesso', 'Item Removido', 'O QR Code foi excluído da lista.');
      };

      // Inicialização
      mostrarLoadersContainers();

      document.addEventListener('DOMContentLoaded', () => {
        renderizarLista();
        setTimeout(ocultarLoadersContainers, 180);
      });

      window.addEventListener('beforeunload', () => {
        mostrarLoadersContainers();
      });
    </script>
  </body>
  </html>
  `;
}

module.exports = qrGeneratorView;