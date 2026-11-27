// views/gabaritosView.js
const menuLateral = require("./menuLateral");
const termosComponent = require("./termosComponent");

module.exports = function renderGabaritos(usuario, gabaritos = []) {
    const user = usuario || { nome: "Usuário", tipo_usuario: "admin" };
    const menuHTML = menuLateral(user, "/admin/gabaritos");
    const termosHTML = termosComponent(usuario);

    // Função auxiliar para corrigir caracteres de upload quebrados (ex: alÃ§a -> alça)
    const fixEncoding = (str) => {
        if (!str) return '';
        try {
            return decodeURIComponent(escape(str));
        } catch (e) {
            return str;
        }
    };

    const escapeHtmlAttr = (str) => {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    };

    // Renderizar linhas da lista compacta de gabaritos
    const renderGabaritosLista = () => {
        if (gabaritos.length === 0) {
            return `
            <div class="text-center py-5">
                <i class="ph-fill ph-folder-open fs-1 text-muted opacity-25 mb-2 d-block"></i>
                <h6 class="fw-bold text-white mb-1" style="font-size: 0.9rem;">Nenhum gabarito encontrado</h6>
                <p class="text-muted small mb-0">Faça o upload do seu primeiro arquivo .cdr ou .ai acima.</p>
            </div>`;
        }

        const linhas = gabaritos.map((gab, index) => {
            const nomeCorreto = fixEncoding(gab.nome);
            const nomeAttr = escapeHtmlAttr(nomeCorreto);

            const isCorel = nomeCorreto.toLowerCase().endsWith('.cdr');
            const isAi = nomeCorreto.toLowerCase().endsWith('.ai');

            const nomeExibicao = escapeHtmlAttr(nomeCorreto.replace(/\.(cdr|ai)$/i, ''));

            const corTemaTexto = isCorel ? 'text-success' : (isAi ? 'text-warning' : 'text-info');
            const corBadge = isCorel
                ? 'bg-success bg-opacity-10 text-success border border-success border-opacity-50'
                : (isAi
                    ? 'bg-warning bg-opacity-10 text-warning border border-warning border-opacity-50'
                    : 'bg-info bg-opacity-10 text-info border border-info border-opacity-50');
            const bgTemaIco = isCorel
                ? 'bg-success bg-opacity-10 border border-success border-opacity-25'
                : (isAi
                    ? 'bg-warning bg-opacity-10 border border-warning border-opacity-25'
                    : 'bg-info bg-opacity-10 border border-info border-opacity-25');
            const icone = isCorel ? 'ph-pen-nib' : (isAi ? 'ph-bezier-curve' : 'ph-file-text');
            const labelTipo = isCorel ? 'CorelDraw' : (isAi ? 'Illustrator' : 'Arquivo');
            const borderLeftColor = isCorel ? '#08c068' : (isAi ? '#ffc107' : '#0dcaf0');

            const tourRowId = index === 0 ? 'id="tour-linha-gabarito"' : '';

            return `
            <tr class="align-middle table-hover-row gabarito-row" ${tourRowId} data-nome="${nomeAttr.toLowerCase()}" style="border-left: 3px solid ${borderLeftColor};">
                <td class="py-2 px-3">
                    <div class="d-flex align-items-center gap-3">
                        <div class="rounded ${bgTemaIco} d-flex align-items-center justify-content-center flex-shrink-0 shadow-sm" style="width: 36px; height: 36px;">
                            <i class="ph-fill ${icone} fs-5 ${corTemaTexto}"></i>
                        </div>
                        <div class="text-truncate" style="max-width: 340px;">
                            <strong class="text-white d-block text-truncate" style="font-size: 0.84rem;" title="${nomeAttr}">${nomeExibicao}</strong>
                            <span class="text-muted d-block text-truncate" style="font-size: 0.7rem;" title="Arquivo: ${nomeAttr}">${nomeAttr}</span>
                        </div>
                    </div>
                </td>
                <td class="py-2 px-3 text-nowrap">
                    <span class="badge ${corBadge}" style="font-size: 0.68rem;">
                        <i class="ph-bold ${icone} me-1"></i> ${labelTipo}
                    </span>
                </td>
                <td class="text-end py-2 px-3 text-nowrap">
                    <div class="btn-group">
                        <a href="${escapeHtmlAttr(gab.url)}" download="${nomeAttr}" class="btn btn-sm btn-primary fw-bold shadow-sm text-dark py-1 px-3 d-inline-flex align-items-center" style="font-size: 0.75rem;" title="Baixar Gabarito">
                            <i class="ph-bold ph-download-simple"></i>
                            <span class="d-none d-sm-inline ms-1">Baixar</span>
                        </a>
                        <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-danger shadow-sm py-1 px-2 ms-1" data-bs-toggle="modal" data-bs-target="#excluirModal${gab.id}" title="Excluir Gabarito">
                            <i class="ph-bold ph-trash" style="font-size: 0.8rem;"></i>
                        </button>
                    </div>
                </td>
            </tr>
            `;
        }).join('');

        return `
        <table class="table table-sm align-middle mb-0" id="tabelaGabaritos" style="font-size: 0.8rem;">
            <thead>
                <tr>
                    <th class="py-2 px-3">Arquivo / Gabarito</th>
                    <th class="py-2 px-3">Formato</th>
                    <th class="py-2 px-3 text-end">Ações</th>
                </tr>
            </thead>
            <tbody class="border-top-0">
                ${linhas}
            </tbody>
        </table>`;
    };

    // Modal de exclusão para cada gabarito
    const modaisExclusao = gabaritos.map(gab => `
        <div class="modal fade" id="excluirModal${gab.id}" tabindex="-1" data-bs-backdrop="static">
          <div class="modal-dialog modal-sm modal-dialog-centered">
            <div class="modal-content erp-modal border-0 shadow-lg bg-custom-darker">
              <form method="POST" action="/admin/gabaritos/delete/${gab.id}" onsubmit="prepararSubmissaoSimples(event, this, 'Gabarito Excluído!')">
                <div class="modal-body text-center p-4 position-relative" id="excluirModalBody${gab.id}">
                  <i class="ph-fill ph-warning-circle text-danger mb-3" style="font-size: 3rem;"></i>
                  <h6 class="mb-2 fw-bold text-white" style="font-size: 0.9rem;">Excluir Gabarito?</h6>
                  <p class="text-muted mb-0" style="font-size:0.8rem;">Tem certeza que deseja excluir permanentemente o arquivo <b>${escapeHtmlAttr(fixEncoding(gab.nome))}</b>?</p>
                </div>
                <div class="modal-footer justify-content-center bg-custom-darker border-0 d-flex flex-nowrap">
                  <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
                  <button type="submit" class="btn btn-sm btn-danger w-100 fw-bold shadow-sm">Sim, Excluir</button>
                </div>
              </form>
            </div>
          </div>
        </div>
    `).join('');

    return `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
        <title>Gabaritos | Ecoflow</title>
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

            body { display: flex; height: 100vh; margin: 0; background-color: #1f1f1f; color: #ffffff; font-family: 'Segoe UI', sans-serif; }
            .sidebar { width: 240px; background-color: #1f1f1f; border-right: 1px solid rgba(255,255,255,0.05); color: white; padding: 20px; display: flex; flex-direction: column; }

            .content { flex: 1; padding: 24px; overflow-y: auto; position: relative; background-color: #1f1f1f; }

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

            .erp-modal { border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); background-color: #2a2a2a; color: #fff; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }
            .erp-modal .modal-header { border-bottom: 1px solid rgba(255,255,255,0.08); background-color: #222 !important; }
            .erp-modal .modal-footer { border-top: 1px solid rgba(255,255,255,0.08); background-color: #222 !important; }

            /* Ajuste visual do Input de Arquivo (Dark Mode) */
            input[type=file]::file-selector-button {
                background: #08c068;
                color: #1f1f1f;
                border: none;
                padding: 0.375rem 0.75rem;
                border-radius: 0.25rem;
                margin-right: 10px;
                cursor: pointer;
                transition: background-color 0.2s;
                font-weight: bold;
                font-size: 0.75rem;
            }
            input[type=file]::file-selector-button:hover { background: #06a055; color: #ffffff; }

            /* ANIMAÇÃO DE ENTRADA E SAÍDA DO TOAST */
            .toast {
                transform: translateX(120%);
                transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1), opacity 0.4s ease !important;
            }
            .toast.showing, .toast.show {
                transform: translateX(0);
            }

            /* ANIMAÇÃO DE ENTRADA E SAÍDA DOS MODAIS */
            .modal.fade .modal-dialog {
                transform: scale(0.85) translateY(30px);
                transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1) !important;
            }
            .modal.show .modal-dialog {
                transform: scale(1) translateY(0);
            }

            /* CSS DAS BARRAS DE TEMPO ANIMADAS DOS TOASTS */
            .toast-timer {
                height: 4px;
                background: #08c068;
                width: 100%;
                position: absolute;
                bottom: 0;
                left: 0;
                transform-origin: left;
            }
            @keyframes shrinkToast {
                from { width: 100%; }
                to { width: 0%; }
            }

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
                background-color: #222222;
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
                body { flex-direction: column; } .sidebar { display: none; } .content { padding: 16px; }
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

            <div class="d-flex align-items-center justify-content-between mb-4">
                <div class="d-flex align-items-center gap-3">
                    <button class="btn btn-sm btn-outline-secondary border-custom d-md-none" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebarMenu" id="btn-tour-menu"><i class="ph-bold ph-list text-white"></i></button>
                    <div>
                        <div class="d-flex align-items-center">
                            <h5 class="mb-0 fw-bold text-white"><i class="ph-fill ph-folder-open text-muted me-2"></i>Gabaritos de Caixas</h5>
                            <button type="button" class="btn-ajuda-inline" id="btnAjudaTour" onclick="toggleTourMode()" title="Como funciona esta tela?">
                                <i class="ph-fill ph-question"></i>
                            </button>
                        </div>
                        <span class="text-muted d-none d-sm-block mt-1" style="font-size:0.7rem;">Gerencie os arquivos base (.cdr e .ai) para criação das artes.</span>
                    </div>
                </div>
            </div>

            <div class="bg-custom-darker p-4 rounded-3 shadow-sm border border-custom mb-4 position-relative" id="containerUpload">
                <h6 class="text-white fw-bold mb-3 border-bottom border-custom pb-2" style="font-size: 0.85rem;"><i class="ph-fill ph-cloud-arrow-up text-accent me-2"></i> Adicionar Novo Gabarito</h6>

                <form action="/admin/gabaritos/upload" method="POST" enctype="multipart/form-data" class="d-flex flex-column flex-md-row gap-3 align-items-md-center" onsubmit="prepararSubmissaoSimples(event, this, 'Gabarito Salvo com Sucesso!')">
                    <div class="flex-grow-1" id="tour-input-upload">
                        <input type="file" name="arquivo_gabarito" accept=".cdr, .ai" class="form-control form-control-sm shadow-sm" required>
                    </div>

                    <button type="submit" id="tour-btn-enviar" class="btn btn-sm btn-primary fw-bold shadow-sm px-4 py-2 text-dark text-nowrap d-inline-flex align-items-center justify-content-center">
                        <i class="ph-bold ph-upload-simple me-1"></i> Enviar Gabarito
                    </button>
                </form>
                <div class="text-muted mt-2" style="font-size: 0.7rem;"><i class="ph-fill ph-info me-1"></i> Formatos aceitos: <strong>.cdr</strong> (CorelDraw) e <strong>.ai</strong> (Adobe Illustrator).</div>
            </div>

            <div class="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center mb-3 gap-3 border-bottom border-custom pb-3">
                <div class="d-flex align-items-center gap-2">
                    <h6 class="fw-bold text-white mb-0" style="font-size: 0.85rem;"><i class="ph-fill ph-stack text-muted me-2"></i> Arquivos Disponíveis</h6>
                    <span class="badge bg-custom-darker border border-custom text-accent" id="countGabaritos" style="font-size: 0.7rem;">${gabaritos.length}</span>
                </div>

                ${gabaritos.length > 0 ? `
                <div class="input-group input-group-sm w-100 shadow-sm" style="max-width: 300px;" id="tour-busca-gabarito">
                    <span class="input-group-text bg-custom-darker border-custom border-end-0"><i class="ph-bold ph-magnifying-glass text-muted"></i></span>
                    <input type="text" id="buscaGabarito" onkeyup="filtrarGabaritos()" class="form-control border-start-0 border-custom bg-custom-darker text-white ps-0" placeholder="Buscar por nome...">
                    <button type="button" id="btnLimparBusca" class="btn btn-outline-secondary bg-custom-darker border-custom text-danger" style="display: none;" onclick="limparBuscaGabarito()" title="Limpar busca">
                        <i class="ph-bold ph-x"></i>
                    </button>
                </div>
                ` : ''}
            </div>

            <div class="table-responsive bg-custom-darker rounded-3 shadow-sm border border-custom mb-4 position-relative" id="tabelaGabaritosContainer" style="min-height: 160px;">
                ${renderGabaritosLista()}

                <div id="emptySearch" class="text-center py-5" style="display: none;">
                    <i class="ph-bold ph-magnifying-glass fs-1 text-muted opacity-25 mb-2 d-block"></i>
                    <h6 class="fw-bold text-white" style="font-size: 0.9rem;">Nenhum gabarito encontrado</h6>
                    <p class="text-muted small mb-0" style="font-size: 0.75rem;">Tente buscar com outras palavras-chave.</p>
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
                    <p class="text-white mb-0" style="font-size:0.8rem; opacity: 0.8;" id="sucessoSub">Operação realizada com sucesso.</p>
                </div>
                <div class="toast-timer position-absolute bottom-0 start-0" id="sucessoTimer" style="display: none; height: 4px; background: #08c068;"></div>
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
                    <p class="text-white mb-0" style="font-size:0.8rem; opacity: 0.8;" id="erroSub">Ocorreu um erro ao processar.</p>
                </div>
                <div class="toast-timer position-absolute bottom-0 start-0 bg-danger" id="erroTimer" style="display: none; height: 4px;"></div>
            </div>
        </div>

        ${modaisExclusao}
        ${termosHTML}

        <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
        <script>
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
                    { id: 'tour-input-upload', title: 'Selecionar Arquivo', content: 'Escolha o arquivo base do gabarito no formato CorelDraw (.cdr) ou Adobe Illustrator (.ai).', placement: 'bottom' },
                    { id: 'tour-btn-enviar', title: 'Enviar Gabarito', content: 'Clique aqui para salvar o arquivo no repositório e disponibilizá-lo para a equipe.', placement: 'bottom' }
                ];

                if (document.getElementById('tour-busca-gabarito')) {
                    steps.push({
                        id: 'tour-busca-gabarito',
                        title: 'Pesquisa Rápida',
                        content: 'Digite parte do nome da caixa ou do arquivo para filtrar instantaneamente a lista.',
                        placement: 'bottom'
                    });
                }

                if (document.getElementById('tour-linha-gabarito')) {
                    steps.push({
                        id: 'tour-linha-gabarito',
                        title: 'Lista de Gabaritos',
                        content: 'Consulte o formato do arquivo e utilize os botões à direita para baixar o gabarito ou removê-lo do sistema.',
                        placement: 'auto'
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

                const parentContainer = el.closest('#containerUpload, #tabelaGabaritosContainer');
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

            // =======================================================================
            // FUNÇÃO GENÉRICA DE TOASTS
            // =======================================================================
            window.mostrarToast = function(tipo, titulo, mensagem) {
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

                    const toast = new bootstrap.Toast(toastEl, {
                        autohide: true,
                        delay: 5000
                    });

                    toast.show();
                }
            };

            // =======================================================================
            // ACTIVITY INDICATOR (APPLE STYLE SPINNER) INDIVIDUAL POR CONTAINER E MODAL
            // =======================================================================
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
                mostrarSpinnerLocal('containerUpload', 1);
                mostrarSpinnerLocal('tabelaGabaritosContainer', 1.2);
            }

            function ocultarLoadersContainers() {
                ocultarSpinnerLocal('containerUpload');
                ocultarSpinnerLocal('tabelaGabaritosContainer');
            }

            mostrarLoadersContainers();

            if (document.readyState === 'complete') {
                setTimeout(ocultarLoadersContainers, 120);
            } else {
                window.addEventListener('load', ocultarLoadersContainers);
            }

            window.addEventListener('beforeunload', () => {
                mostrarLoadersContainers();
            });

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

            // =======================================================================
            // SUBMISSÃO AJAX (SEM RELOAD DE PÁGINA) COM SUPORTE A ARQUIVOS
            // =======================================================================
            let isSubmitting = false;

            window.prepararSubmissaoSimples = async function(event, form, titleMsg) {
                if (event) event.preventDefault();
                if (!form.checkValidity()) {
                    form.reportValidity();
                    return;
                }
                if (isSubmitting) return;

                const modalEl = form.closest('.modal');
                const modalBody = modalEl ? modalEl.querySelector('.modal-body') : null;

                if (modalBody) {
                    mostrarSpinnerLocal(modalBody, 1.1);
                } else {
                    mostrarSpinnerLocal('containerUpload', 1.1);
                }
                mostrarSpinnerLocal('tabelaGabaritosContainer', 1.2);

                isSubmitting = true;

                try {
                    const formData = new FormData(form);

                    const response = await fetch(form.action, {
                        method: form.method || 'POST',
                        body: formData
                    });

                    if (response.ok) {
                        const html = await response.text();
                        const parser = new DOMParser();
                        const doc = parser.parseFromString(html, 'text/html');

                        if (modalEl) {
                            const modal = bootstrap.Modal.getInstance(modalEl) || bootstrap.Modal.getOrCreateInstance(modalEl);
                            modal.hide();
                        }

                        document.querySelectorAll('.modal-backdrop').forEach(b => b.remove());
                        document.body.classList.remove('modal-open');
                        document.body.style = '';

                        // 1. Atualizar conteúdo principal
                        const oldContent = document.querySelector('.content');
                        const newContent = doc.querySelector('.content');
                        if (oldContent && newContent) {
                            oldContent.innerHTML = newContent.innerHTML;
                        }

                        // 2. Atualizar Modais de Exclusão
                        const staticModals = ['sidebarMenu'];
                        document.querySelectorAll('.modal').forEach(m => {
                            if (!staticModals.includes(m.id)) m.remove();
                        });
                        doc.querySelectorAll('.modal').forEach(m => {
                            if (!staticModals.includes(m.id)) document.body.appendChild(m.cloneNode(true));
                        });

                        form.reset();
                        window.mostrarToast('sucesso', 'Concluído!', titleMsg);
                    } else {
                        window.mostrarToast('erro', 'Erro', 'Não foi possível completar a ação no servidor.');
                    }
                } catch (err) {
                    console.error(err);
                    window.mostrarToast('erro', 'Falha de Conexão', 'Verifique a sua rede e tente novamente.');
                } finally {
                    if (modalBody) ocultarSpinnerLocal(modalBody);
                    ocultarLoadersContainers();
                    isSubmitting = false;
                }
            };

            // =======================================================================
            // FUNÇÃO PARA FILTRAR A LISTA (SEARCH)
            // =======================================================================
            window.filtrarGabaritos = function() {
                const inputEl = document.getElementById('buscaGabarito');
                if (!inputEl) return;

                const termo = inputEl.value.toLowerCase().trim();
                const btnLimpar = document.getElementById('btnLimparBusca');
                if (btnLimpar) btnLimpar.style.display = termo.length > 0 ? 'block' : 'none';

                const rows = document.querySelectorAll('.gabarito-row');
                const tabela = document.getElementById('tabelaGabaritos');
                const emptyState = document.getElementById('emptySearch');
                const countBadge = document.getElementById('countGabaritos');
                let visiveis = 0;

                rows.forEach(row => {
                    const nomeArquivo = row.getAttribute('data-nome') || '';
                    if (nomeArquivo.includes(termo)) {
                        row.style.display = '';
                        visiveis++;
                    } else {
                        row.style.display = 'none';
                    }
                });

                if (countBadge) countBadge.innerText = visiveis;
                if (tabela) tabela.style.display = visiveis === 0 ? 'none' : '';
                if (emptyState) emptyState.style.display = visiveis === 0 ? 'block' : 'none';
            };

            window.limparBuscaGabarito = function() {
                const inputEl = document.getElementById('buscaGabarito');
                if (inputEl) {
                    inputEl.value = '';
                    window.filtrarGabaritos();
                    inputEl.focus();
                }
            };
        </script>
        <script src="./script/checkLogin.js"></script>
    </body>
    </html>
    `;
};