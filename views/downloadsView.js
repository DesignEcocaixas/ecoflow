// views/downloadsView.js
const menuLateral = require("./menuLateral");
const termosComponent = require("./termosComponent");

function downloadsView(req, arquivos = [], pastas = [], pastaAtual = null, breadcrumbs = [], paginacao = {}, usuarios = [], bloqueios = [], todasPastas = []) {
  const usuarioObj = req && req.session ? req.session.user : req;
  const termosHTML = termosComponent(usuarioObj);
  const user = usuarioObj || { nome: "Usuário", tipo_usuario: "admin", id: 0 };
  const page = paginacao.page || 1;
  const totalPages = paginacao.totalPages || 1;
  const totalArquivosPasta = Number(paginacao.total || arquivos.length || 0);
  const isUserAdmin = user.tipo_usuario === "admin";

  const escapeHtmlAttr = (str) => {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  };

  const fmtData = (d) => {
    try {
      if (!d) return "-";
      const dt = new Date(d);
      return dt.toLocaleDateString("pt-BR") + " " + dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    } catch {
      return d || "-";
    }
  };

  const formatarTamanho = (bytes) => {
    if (!bytes || bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const obterIconeEcor = (extensao) => {
    const ext = String(extensao || "").toLowerCase();
    if (["pdf"].includes(ext)) return { icone: "ph-fill ph-file-pdf", cor: "text-danger" };
    if (["doc", "docx"].includes(ext)) return { icone: "ph-fill ph-file-doc", cor: "text-primary" };
    if (["xls", "xlsx", "csv"].includes(ext)) return { icone: "ph-fill ph-file-xls", cor: "text-success" };
    if (["cdr", "ai", "eps", "svg"].includes(ext)) return { icone: "ph-fill ph-bezier-curve", cor: "text-warning" };
    if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) return { icone: "ph-fill ph-file-image", cor: "text-info" };
    if (["zip", "rar", "7z"].includes(ext)) return { icone: "ph-fill ph-file-zip", cor: "text-secondary" };
    return { icone: "ph-fill ph-file", cor: "text-white-50" };
  };

  const totalBytesPagina = arquivos.reduce((acc, a) => acc + Number(a.tamanho || 0), 0);
  const pastaAtualObj = breadcrumbs.length > 0 ? breadcrumbs[breadcrumbs.length - 1] : null;
  const nomePastaAtual = pastaAtualObj ? pastaAtualObj.nome : "Downloads";
  const canManageCurrentFolder = pastaAtualObj && (isUserAdmin || user.id === pastaAtualObj.criador_id);
  const totalRestricoesPasta = pastaAtualObj
    ? bloqueios.filter((b) => b.pasta_id === pastaAtualObj.id).length
    : 0;

  const pastaPaiId = breadcrumbs.length > 1 ? breadcrumbs[breadcrumbs.length - 2].id : "null";
  const pastaPaiUrl = pastaPaiId !== "null" ? `/downloads?pasta=${pastaPaiId}` : "/downloads";

  // =========================================================================
  // ÁRVORE LATERAL DE PASTAS (ESTILO WINDOWS EXPLORER)
  // =========================================================================
  const listaArvore = Array.isArray(todasPastas) && todasPastas.length > 0 ? todasPastas : pastas;
  const childrenMap = new Map();
  listaArvore.forEach((p) => {
    const key = p.pasta_id ? String(p.pasta_id) : "root";
    if (!childrenMap.has(key)) childrenMap.set(key, []);
    childrenMap.get(key).push(p);
  });

  const activeAncestorIds = new Set(breadcrumbs.map((b) => String(b.id)));
  const isFolderBlocked = (p) =>
    !isUserAdmin &&
    p.criador_id !== user.id &&
    bloqueios.some((b) => b.pasta_id === p.id && b.usuario_id === user.id);

  const renderTreeNodes = (parentKey, depth = 0, visited = new Set()) => {
    const filhos = childrenMap.get(parentKey) || [];
    if (filhos.length === 0) return "";

    return filhos
      .map((f) => {
        const fKey = String(f.id);
        if (visited.has(fKey)) return "";
        const nextVisited = new Set(visited);
        nextVisited.add(fKey);

        const blocked = isFolderBlocked(f);
        const subFilhos = blocked ? [] : childrenMap.get(fKey) || [];
        const hasKids = subFilhos.length > 0;
        const isActive = pastaAtual !== null && String(pastaAtual) === fKey;
        const isExpanded = activeAncestorIds.has(fKey);
        const padLeft = 10 + depth * 14;

        const chevronHtml = hasKids
          ? `<button type="button" class="exp-tree-caret ${isExpanded ? "is-open" : ""}" onclick="event.stopPropagation(); toggleTreeNode(this)" title="Expandir / Recolher">
               <i class="ph-bold ph-caret-right"></i>
             </button>`
          : `<span class="exp-tree-caret-spacer"></span>`;

        const iconePasta = blocked
          ? `<i class="ph-fill ph-lock-simple text-secondary flex-shrink-0"></i>`
          : isActive || isExpanded
          ? `<i class="ph-fill ph-folder-open text-warning flex-shrink-0"></i>`
          : `<i class="ph-fill ph-folder text-warning flex-shrink-0"></i>`;

        if (blocked) {
          return `
            <div class="exp-tree-branch">
              <div class="exp-tree-row is-blocked" style="padding-left: ${padLeft}px;" onclick="mostrarToast('erro', 'Acesso Restrito', 'Você não tem permissão para visualizar esta pasta.')" title="${escapeHtmlAttr(f.nome)} (Bloqueada)">
                ${chevronHtml}
                ${iconePasta}
                <span class="exp-tree-label">${escapeHtmlAttr(f.nome)}</span>
              </div>
            </div>`;
        }

        return `
          <div class="exp-tree-branch">
            <div class="exp-tree-row ${isActive ? "is-active" : ""}"
                 style="padding-left: ${padLeft}px;"
                 onclick="navegarPagina(event, '/downloads?pasta=${f.id}')"
                 ondragover="handleDragOver(event)"
                 ondragleave="handleDragLeave(event)"
                 ondrop="handleDrop(event, ${f.id})"
                 title="${escapeHtmlAttr(f.nome)}">
              ${chevronHtml}
              ${iconePasta}
              <span class="exp-tree-label">${escapeHtmlAttr(f.nome)}</span>
            </div>
            ${
              hasKids
                ? `<div class="exp-tree-children" style="display: ${isExpanded ? "block" : "none"};">
                     ${renderTreeNodes(fKey, depth + 1, nextVisited)}
                   </div>`
                : ""
            }
          </div>`;
      })
      .join("");
  };

  const arvorePastasHtml = `
    <div class="exp-tree-branch">
      <div class="exp-tree-row ${!pastaAtual ? "is-active" : ""}"
           style="padding-left: 8px;"
           onclick="navegarPagina(event, '/downloads')"
           ondragover="handleDragOver(event)"
           ondragleave="handleDragLeave(event)"
           ondrop="handleDrop(event, null)"
           title="Raiz (Downloads)">
        <span class="exp-tree-caret-spacer"></span>
        <i class="ph-fill ph-hard-drives text-accent flex-shrink-0"></i>
        <span class="exp-tree-label fw-semibold">Downloads (Raiz)</span>
      </div>
      <div class="exp-tree-children">
        ${renderTreeNodes("root", 1)}
      </div>
    </div>
  `;

  // =========================================================================
  // BREADCRUMBS NA BARRA DE ENDEREÇO (COM DRAG & DROP PARA VOLTAR)
  // =========================================================================
  let breadcrumbsHtml = `
    <a href="/downloads"
       class="exp-crumb ${!pastaAtual ? "is-current" : ""}"
       onclick="navegarPagina(event, this.href)"
       ondragover="handleDragOver(event)"
       ondragleave="handleDragLeave(event)"
       ondrop="handleDrop(event, null)">
      <i class="ph-fill ph-hard-drives text-accent"></i>
      <span>Downloads</span>
    </a>`;

  if (breadcrumbs.length > 0) {
    breadcrumbs.forEach((b, index) => {
      const isLast = index === breadcrumbs.length - 1;
      breadcrumbsHtml += `<i class="ph ph-caret-right exp-crumb-sep"></i>`;
      if (isLast) {
        breadcrumbsHtml += `<span class="exp-crumb is-current"><i class="ph-fill ph-folder-open text-warning"></i><span>${escapeHtmlAttr(b.nome)}</span></span>`;
      } else {
        breadcrumbsHtml += `
          <a href="/downloads?pasta=${b.id}"
             class="exp-crumb"
             onclick="navegarPagina(event, this.href)"
             ondragover="handleDragOver(event)"
             ondragleave="handleDragLeave(event)"
             ondrop="handleDrop(event, ${b.id})">
            <span>${escapeHtmlAttr(b.nome)}</span>
          </a>`;
      }
    });
  }

  // CONTROLE DE ACESSO DA PASTA ATUAL
  let gearHtml = "";
  if (canManageCurrentFolder) {
    gearHtml = `
      <div class="dropdown d-inline-block">
        <button class="btn btn-sm btn-outline-warning border-custom fw-semibold px-2 px-sm-3" type="button" data-bs-toggle="dropdown" data-bs-auto-close="outside" title="Permissões da Pasta">
          <i class="ph-fill ph-lock-key me-1"></i>
          <span class="d-none d-sm-inline">Acesso</span>
          ${totalRestricoesPasta > 0 ? `<span class="badge bg-warning text-dark ms-1" style="font-size: 0.62rem;">${totalRestricoesPasta}</span>` : ""}
        </button>
        <div class="dropdown-menu dropdown-menu-dark dropdown-menu-end shadow-lg border-custom p-3" style="width: 270px; max-height: 360px; overflow-y: auto; z-index: 1060;">
          <h6 class="dropdown-header px-0 text-white fw-bold border-bottom border-custom pb-2 mb-2" style="font-size: 0.78rem;">
            <i class="ph-fill ph-shield-warning text-warning me-2"></i> Restringir Usuários
          </h6>
          <div class="d-flex flex-column gap-2">
            ${
              usuarios
                .filter((u) => u.id !== user.id && u.tipo_usuario !== "admin")
                .map((u) => {
                  const isBlocked = bloqueios.some((b) => b.pasta_id === pastaAtualObj.id && b.usuario_id === u.id);
                  return `
                  <div class="form-check form-switch d-flex align-items-center justify-content-between ps-0 mb-0">
                    <label class="form-check-label text-white-50 small mb-0 text-truncate pe-2 cursor-pointer" for="blockAccess_${pastaAtualObj.id}_${u.id}">${escapeHtmlAttr(u.nome)}</label>
                    <input class="form-check-input m-0 float-none flex-shrink-0 cursor-pointer" type="checkbox" role="switch" id="blockAccess_${pastaAtualObj.id}_${u.id}" ${isBlocked ? "checked" : ""} onchange="toggleBloqueioPasta(${pastaAtualObj.id}, ${u.id}, this)">
                  </div>`;
                })
                .join("") || '<div class="text-muted small text-center mt-2">Nenhum usuário aplicável</div>'
            }
          </div>
        </div>
      </div>`;
  }

  // --- RENDERIZAÇÃO: MODO LISTA (DETALHES) ---
  let linhasTabela = "";
  if (pastaAtual) {
    linhasTabela += `
      <tr class="align-middle cursor-pointer table-hover-row"
          onclick="navegarPagina(event, '${pastaPaiUrl}')"
          ondragover="handleDragOver(event)" ondragleave="handleDragLeave(event)" ondrop="handleDrop(event, ${pastaPaiId})">
        <td class="text-center py-2 px-3" style="width: 44px;"><i class="ph-bold ph-arrow-elbow-left-up fs-5 text-accent"></i></td>
        <td class="py-2 px-3 fw-semibold text-accent" style="font-size: 0.8rem;">.. (Voltar para pasta anterior)</td>
        <td class="py-2 px-3"></td>
        <td class="py-2 px-3"></td>
        <td class="py-2 px-3"></td>
        <td class="py-2 px-3"></td>
      </tr>`;
  }

  pastas.forEach((p) => {
    const blocked = isFolderBlocked(p);

    if (blocked) {
      linhasTabela += `
        <tr class="align-middle" data-item-key="pasta_${p.id}" style="opacity: 0.5; cursor: not-allowed;" onclick="mostrarToast('erro', 'Acesso Restrito', 'Você não tem permissão para visualizar esta pasta.')">
          <td class="text-center py-2 px-3" style="width: 44px;"><i class="ph-fill ph-lock-simple fs-4 text-secondary"></i></td>
          <td class="py-2 px-3 text-white-50 fw-semibold item-title" style="font-size: 0.82rem;">${escapeHtmlAttr(p.nome)}</td>
          <td class="py-2 px-3"><span class="badge bg-danger bg-opacity-10 text-danger border border-danger border-opacity-50" style="font-size: 0.62rem;">BLOQUEADA</span></td>
          <td class="text-white-50 py-2 px-3">-</td>
          <td class="text-white-50 py-2 px-3 text-nowrap" style="font-size: 0.74rem;">${fmtData(p.data_criacao)}</td>
          <td class="py-2 px-3 text-end text-muted"><i class="ph ph-lock-simple"></i></td>
        </tr>`;
    } else {
      linhasTabela += `
        <tr class="align-middle cursor-pointer table-hover-row folder-row"
            data-item-key="pasta_${p.id}"
            draggable="true"
            ondragstart="handleDragStart(event, 'pasta', ${p.id})"
            ondragover="handleDragOver(event)"
            ondragleave="handleDragLeave(event)"
            ondrop="handleDrop(event, ${p.id})"
            oncontextmenu="abrirContextMenu(event, 'pasta', ${p.id})"
            onclick="navegarPagina(event, '/downloads?pasta=${p.id}')">
          <td class="text-center py-2 px-3" style="width: 44px;"><i class="ph-fill ph-folder fs-4 text-warning"></i></td>
          <td class="py-2 px-3">
            <div class="text-white fw-semibold item-title editable-title text-truncate" style="max-width: 340px; font-size: 0.82rem;" title="${escapeHtmlAttr(p.nome)}" ondblclick="event.stopPropagation(); editarNomeElemento(this, 'pasta', ${p.id})">${escapeHtmlAttr(p.nome)}</div>
          </td>
          <td class="py-2 px-3"><span class="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-25" style="font-size: 0.62rem;">Pasta de arquivos</span></td>
          <td class="text-white-50 py-2 px-3">-</td>
          <td class="text-white-50 py-2 px-3 text-nowrap" style="font-size: 0.74rem;">${fmtData(p.data_criacao)}</td>
          <td class="py-2 px-3 text-end text-nowrap" onclick="event.stopPropagation();">
            <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-warning py-1 px-2" style="font-size: 0.72rem;" onclick="renomearPeloBotao(this, 'pasta', ${p.id})" title="Renomear Pasta"><i class="ph ph-pencil-simple"></i></button>
            <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-danger py-1 px-2 ms-1" style="font-size: 0.72rem;" onclick="bootstrap.Modal.getOrCreateInstance(document.getElementById('excluirPastaModal${p.id}')).show();" title="Excluir Pasta"><i class="ph ph-trash"></i></button>
          </td>
        </tr>`;
    }
  });

  arquivos.forEach((arq) => {
    const infoFicheiro = obterIconeEcor(arq.extensao);
    linhasTabela += `
      <tr class="align-middle table-hover-row file-row"
          data-item-key="arq_${arq.id}"
          draggable="true"
          ondragstart="handleDragStart(event, 'arquivo', ${arq.id})"
          oncontextmenu="abrirContextMenu(event, 'arquivo', ${arq.id})">
        <td class="text-center py-2 px-3" style="width: 44px;"><i class="${infoFicheiro.icone} fs-4 ${infoFicheiro.cor}"></i></td>
        <td class="py-2 px-3">
          <div class="text-truncate text-white fw-medium item-title editable-title" style="max-width: 340px; font-size: 0.82rem; cursor: text;" title="${escapeHtmlAttr(arq.nome_original)}" ondblclick="event.stopPropagation(); editarNomeElemento(this, 'arquivo', ${arq.id})">${escapeHtmlAttr(arq.nome_original)}</div>
          <div class="text-muted" style="font-size: 0.67rem;"><i class="ph ph-user me-1"></i>${escapeHtmlAttr(arq.responsavel || "Sistema")}</div>
        </td>
        <td class="py-2 px-3"><span class="badge bg-custom-dark border border-custom text-white-50 text-uppercase" style="font-size: 0.62rem;">${escapeHtmlAttr(arq.extensao || "arq")}</span></td>
        <td class="text-white-50 py-2 px-3 text-nowrap tabular-nums" style="font-size: 0.74rem;">${formatarTamanho(arq.tamanho)}</td>
        <td class="text-white-50 py-2 px-3 text-nowrap" style="font-size: 0.74rem;">${fmtData(arq.data_upload)}</td>
        <td class="py-2 px-3 text-end text-nowrap" onclick="event.stopPropagation();">
          <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-accent py-1 px-2" style="font-size: 0.72rem;" onclick="baixarArquivo(${arq.id})" title="Baixar Arquivo"><i class="ph-bold ph-download-simple"></i></button>
          <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-warning py-1 px-2 ms-1" style="font-size: 0.72rem;" onclick="renomearPeloBotao(this, 'arquivo', ${arq.id})" title="Renomear Arquivo"><i class="ph ph-pencil-simple"></i></button>
          <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-danger py-1 px-2 ms-1" style="font-size: 0.72rem;" onclick="bootstrap.Modal.getOrCreateInstance(document.getElementById('excluirModal${arq.id}')).show();" title="Excluir Arquivo"><i class="ph ph-trash"></i></button>
        </td>
      </tr>`;
  });

  // --- RENDERIZAÇÃO: MODO GRADE (ÍCONES GRANDES) ---
  let gridItemsHtml = "";

  if (pastaAtual) {
    gridItemsHtml += `
      <div class="grid-item cursor-pointer" onclick="navegarPagina(event, '${pastaPaiUrl}')" ondragover="handleDragOver(event)" ondragleave="handleDragLeave(event)" ondrop="handleDrop(event, ${pastaPaiId})">
        <div class="grid-icon"><i class="ph-bold ph-arrow-elbow-left-up text-accent"></i></div>
        <div class="grid-title text-accent">Voltar</div>
        <div class="text-muted mt-1" style="font-size: 0.64rem;">Pasta anterior</div>
      </div>`;
  }

  pastas.forEach((p) => {
    const blocked = isFolderBlocked(p);

    if (blocked) {
      gridItemsHtml += `
        <div class="grid-item" data-item-key="pasta_${p.id}" style="opacity: 0.5; cursor: not-allowed;" onclick="mostrarToast('erro', 'Acesso Restrito', 'Você não tem permissão para visualizar esta pasta.')">
          <div class="grid-icon"><i class="ph-fill ph-lock-simple text-secondary"></i></div>
          <div class="grid-title text-white-50 item-title" title="${escapeHtmlAttr(p.nome)}">${escapeHtmlAttr(p.nome)}</div>
          <div class="text-danger mt-1" style="font-size: 0.63rem;">Bloqueada</div>
        </div>`;
    } else {
      gridItemsHtml += `
        <div class="grid-item folder-row cursor-pointer"
             data-item-key="pasta_${p.id}"
             draggable="true"
             ondragstart="handleDragStart(event, 'pasta', ${p.id})"
             ondragover="handleDragOver(event)"
             ondragleave="handleDragLeave(event)"
             ondrop="handleDrop(event, ${p.id})"
             oncontextmenu="abrirContextMenu(event, 'pasta', ${p.id})"
             onclick="navegarPagina(event, '/downloads?pasta=${p.id}')">
          <button type="button" class="grid-menu-btn" onclick="event.stopPropagation(); abrirContextMenuBotao(event, 'pasta', ${p.id})" title="Opções">
            <i class="ph-bold ph-dots-three-vertical"></i>
          </button>
          <div class="grid-icon"><i class="ph-fill ph-folder text-warning"></i></div>
          <div class="grid-title text-white item-title editable-title" title="${escapeHtmlAttr(p.nome)}" ondblclick="event.stopPropagation(); editarNomeElemento(this, 'pasta', ${p.id})">${escapeHtmlAttr(p.nome)}</div>
          <div class="text-muted mt-1" style="font-size: 0.63rem;">Pasta</div>
        </div>`;
    }
  });

  arquivos.forEach((arq) => {
    const infoFicheiro = obterIconeEcor(arq.extensao);
    gridItemsHtml += `
      <div class="grid-item file-row cursor-pointer"
           data-item-key="arq_${arq.id}"
           draggable="true"
           ondragstart="handleDragStart(event, 'arquivo', ${arq.id})"
           oncontextmenu="abrirContextMenu(event, 'arquivo', ${arq.id})"
           onclick="baixarArquivo(${arq.id})">
        <button type="button" class="grid-menu-btn" onclick="event.stopPropagation(); abrirContextMenuBotao(event, 'arquivo', ${arq.id})" title="Opções">
          <i class="ph-bold ph-dots-three-vertical"></i>
        </button>
        <div class="grid-icon"><i class="${infoFicheiro.icone} ${infoFicheiro.cor}"></i></div>
        <div class="grid-title text-white item-title editable-title" title="${escapeHtmlAttr(arq.nome_original)}" onclick="event.stopPropagation();" ondblclick="event.stopPropagation(); editarNomeElemento(this, 'arquivo', ${arq.id})">${escapeHtmlAttr(arq.nome_original)}</div>
        <div class="text-muted mt-1 tabular-nums" style="font-size: 0.63rem;">${formatarTamanho(arq.tamanho)} · ${(arq.extensao || "").toUpperCase()}</div>
      </div>`;
  });

  const vazioGlobal = pastas.length === 0 && arquivos.length === 0;

  // MODAIS DE EXCLUSÃO
  const modaisExclusaoArquivos = arquivos
    .map(
      (arq) => `
    <div class="modal fade" id="excluirModal${arq.id}" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-sm modal-dialog-centered">
        <div class="modal-content erp-modal border-0 shadow-lg">
          <form method="POST" action="/downloads/excluir/${arq.id}" onsubmit="desabilitarBotaoEnvio(this, 'Apagando...')">
            <input type="hidden" name="pasta_id" value="${pastaAtual || ""}">
            <div class="modal-body text-center p-4 bg-custom-darker">
              <i class="ph-fill ph-warning-circle text-danger mb-3" style="font-size: 3rem;"></i>
              <h6 class="fw-bold text-white mb-2" style="font-size: 0.92rem;">Excluir Arquivo?</h6>
              <p class="text-white-50 mb-0" style="font-size:0.78rem; word-break: break-all;">${escapeHtmlAttr(arq.nome_original)}</p>
              <p class="text-danger mt-2 mb-0 fw-semibold" style="font-size:0.72rem;">Esta ação não pode ser desfeita.</p>
            </div>
            <div class="modal-footer border-0 justify-content-center d-flex flex-nowrap pt-2">
              <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
              <button type="submit" class="btn btn-sm btn-danger w-100 fw-bold">Sim, Excluir</button>
            </div>
          </form>
        </div>
      </div>
    </div>`
    )
    .join("");

  const modaisExclusaoPastas = pastas
    .map(
      (p) => `
    <div class="modal fade" id="excluirPastaModal${p.id}" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-sm modal-dialog-centered">
        <div class="modal-content erp-modal border-0 shadow-lg">
          <form method="POST" action="/downloads/excluir-pasta/${p.id}" onsubmit="desabilitarBotaoEnvio(this, 'Apagando...')">
            <input type="hidden" name="pasta_pai" value="${pastaAtual || ""}">
            <div class="modal-body text-center p-4 bg-custom-darker">
              <i class="ph-fill ph-folder-minus text-danger mb-3" style="font-size: 3rem;"></i>
              <h6 class="fw-bold text-white mb-2" style="font-size: 0.92rem;">Excluir Pasta?</h6>
              <p class="text-white-50 mb-0" style="font-size:0.78rem; word-break: break-all;">${escapeHtmlAttr(p.nome)}</p>
              <p class="text-danger mt-2 mb-0 fw-semibold" style="font-size:0.72rem;">Todos os arquivos e subpastas dentro dela também serão removidos.</p>
            </div>
            <div class="modal-footer border-0 justify-content-center d-flex flex-nowrap pt-2">
              <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
              <button type="submit" class="btn btn-sm btn-danger w-100 fw-bold">Apagar Tudo</button>
            </div>
          </form>
        </div>
      </div>
    </div>`
    )
    .join("");

  const pageLinks = (() => {
    if (totalPages <= 1) return "";
    let html = "";
    for (let i = 1; i <= totalPages; i++) {
      html += `<li class="page-item ${i === page ? "active" : ""}"><a class="page-link" href="/downloads?page=${i}${pastaAtual ? "&pasta=" + pastaAtual : ""}" onclick="navegarPagina(event, this.href)">${i}</a></li>`;
    }
    return html;
  })();

  const paginacaoCompactaHtml =
    totalPages > 1
      ? `
    <nav class="pagnacao-container">
      <ul class="pagination pagination-sm mb-0">
        <li class="page-item ${page <= 1 ? "disabled" : ""}"><a class="page-link py-0 px-2" href="/downloads?page=${page - 1}${pastaAtual ? "&pasta=" + pastaAtual : ""}" onclick="navegarPagina(event, this.href)">«</a></li>
        ${pageLinks}
        <li class="page-item ${page >= totalPages ? "disabled" : ""}"><a class="page-link py-0 px-2" href="/downloads?page=${page + 1}${pastaAtual ? "&pasta=" + pastaAtual : ""}" onclick="navegarPagina(event, this.href)">»</a></li>
      </ul>
    </nav>`
      : "";

  const menuHTML = menuLateral(user, "/downloads");

  return `
  <!DOCTYPE html>
  <html lang="pt-br">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>Central de Downloads | Ecoflow</title>
    <link rel="icon" type="image/x-icon" href="/img/favicon.ico">
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
    <script src="https://unpkg.com/@phosphor-icons/web"></script>

    <style>
      :root {
        --bg-main: #151515;
        --surface-main: #1f1f1f;
        --surface-pane: #191919;
        --surface-bar: #1c1c1c;
        --surface-elevated: #262626;
        --accent: #08c068;
        --accent-hover: #06a055;
      }

      body { display: flex; height: 100vh; margin: 0; background-color: var(--bg-main); color: #ffffff; overflow: hidden; }
      .sidebar { width: 240px; background-color: var(--surface-main); border-right: 1px solid rgba(255,255,255,0.05); color: white; padding: 20px; display: flex; flex-direction: column; }
      .content {
        flex: 1;
        min-width: 0;
        min-height: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        position: relative;
        background-color: var(--surface-main);
      }

      .bg-custom-dark { background-color: #2a2a2a !important; }
      .bg-custom-darker { background-color: #202020 !important; }
      .border-custom { border-color: rgba(255,255,255,0.08) !important; border-width: 1px; }
      .text-accent { color: var(--accent) !important; }
      .text-dark { color: #151515 !important; }
      .text-muted { color: rgba(255,255,255,0.52) !important; }
      .cursor-pointer { cursor: pointer; }
      .tabular-nums { font-variant-numeric: tabular-nums; }

      .btn-primary, .btn-success { background-color: var(--accent); border-color: var(--accent); color: #151515; }
      .btn-primary:hover, .btn-success:hover, .btn-primary:active, .btn-success:active { background-color: var(--accent-hover) !important; border-color: var(--accent-hover) !important; color: #ffffff !important; }
      .btn-outline-secondary { color: rgba(255,255,255,0.72); border-color: rgba(255,255,255,0.14); }
      .btn-outline-secondary:hover { background-color: rgba(255,255,255,0.08); color: #fff; border-color: rgba(255,255,255,0.24); }
      .btn-outline-secondary.active { background-color: var(--accent); color: #151515; border-color: var(--accent); }
      .btn-outline-warning { color: #ffc107; border-color: rgba(255, 193, 7, 0.35); background: transparent; }
      .btn-outline-warning:hover { background-color: #ffc107; color: #151515; border-color: #ffc107; }

      .form-control, .form-select, .input-group-text { background-color: #161616; border: 1px solid rgba(255,255,255,0.1); color: #fff !important; font-size: 0.8rem; }
      .form-control:focus, .form-select:focus { background-color: #202020; border-color: var(--accent); color: #fff !important; box-shadow: 0 0 0 0.18rem rgba(8, 192, 104, 0.2); }
      .form-control::placeholder { color: rgba(255,255,255,0.4) !important; }
      .input-group-text { background-color: #1c1c1c; color: rgba(255,255,255,0.6) !important; }
      .form-control::file-selector-button { background-color: #151515; color: #fff; border: none; border-right: 1px solid rgba(255,255,255,0.1); padding: 0.375rem 0.75rem; margin-right: 1rem; transition: 0.2s; cursor: pointer; }
      .form-control::file-selector-button:hover { background-color: var(--accent); color: #151515; }

      /* =====================================================================
         WINDOWS EXPLORER LAYOUT (FULL-BLEED)
      ===================================================================== */

      /* 1. Faixa de Comandos (Topo) */
      .explorer-command-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        padding: 10px 16px;
        background-color: #181818;
        border-bottom: 1px solid rgba(255,255,255,0.07);
        position: relative;
        z-index: 35;
      }
      .explorer-title-badge {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-size: 0.88rem;
        font-weight: 700;
        color: #fff;
        padding-right: 10px;
        border-right: 1px solid rgba(255,255,255,0.08);
      }

      /* 2. Barra de Endereço + Pesquisa Dinâmica */
      .explorer-nav-bar {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 14px;
        background-color: #1c1c1c;
        border-bottom: 1px solid rgba(255,255,255,0.07);
        position: relative;
        z-index: 30;
      }
      .explorer-nav-btn {
        width: 32px;
        height: 32px;
        padding: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 5px;
        flex-shrink: 0;
      }
      .explorer-address-box {
        flex: 1 1 auto;
        min-width: 180px;
        height: 32px;
        background-color: #141414;
        border: 1px solid rgba(255,255,255,0.09);
        border-radius: 5px;
        padding: 0 10px;
        display: flex;
        align-items: center;
        gap: 2px;
        overflow-x: auto;
        white-space: nowrap;
        scrollbar-width: none;
      }
      .explorer-address-box::-webkit-scrollbar { display: none; }

      .exp-crumb {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 2px 6px;
        border-radius: 4px;
        font-size: 0.76rem;
        color: rgba(255,255,255,0.72);
        text-decoration: none;
        transition: background-color 0.14s ease, color 0.14s ease;
      }
      a.exp-crumb:hover {
        background-color: rgba(255,255,255,0.07);
        color: #fff;
      }
      .exp-crumb.is-current {
        color: #ffffff;
        font-weight: 600;
      }
      .exp-crumb-sep {
        font-size: 0.68rem;
        color: rgba(255,255,255,0.35);
        flex-shrink: 0;
      }

      /* Pesquisa Dinâmica integrada na barra do Explorer */
      .dl-search-wrapper {
        position: relative;
        width: 320px;
        max-width: 100%;
        flex-shrink: 0;
      }
      .dl-search-wrapper .input-group-sm > .form-control,
      .dl-search-wrapper .input-group-sm > .input-group-text,
      .dl-search-wrapper .input-group-sm > .btn {
        height: 32px;
      }
      .dl-search-dropdown {
        position: absolute;
        top: calc(100% + 6px);
        right: 0;
        width: min(520px, 92vw);
        z-index: 1080;
        background-color: #1c1c1c;
        border: 1px solid rgba(255,255,255,0.14);
        border-radius: 8px;
        box-shadow: 0 18px 44px rgba(0, 0, 0, 0.72);
        max-height: 390px;
        overflow-y: auto;
      }
      .dl-search-section-title {
        padding: 7px 12px 6px 12px;
        font-size: 0.65rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: rgba(255,255,255,0.48);
        background-color: #161616;
        border-bottom: 1px solid rgba(255,255,255,0.06);
        position: sticky;
        top: 0;
        z-index: 2;
      }
      .dl-search-item {
        padding: 9px 12px;
        border-bottom: 1px solid rgba(255,255,255,0.05);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        transition: background-color 0.14s ease;
      }
      .dl-search-item:last-child { border-bottom: none; }
      .dl-search-item:hover { background-color: rgba(255,255,255,0.04); }
      .dl-search-path {
        font-size: 0.67rem;
        color: rgba(255,255,255,0.48);
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .dl-search-mark {
        background: rgba(8, 192, 104, 0.25);
        color: #6ef7b2;
        padding: 0 2px;
        border-radius: 2px;
      }

      /* 3. Corpo Dividido: Árvore Lateral + Área de Arquivos */
      .explorer-body {
        flex: 1 1 auto;
        min-height: 0;
        display: flex;
        position: relative;
        overflow: hidden;
      }
      .explorer-tree-pane {
        width: 245px;
        flex-shrink: 0;
        background-color: #171717;
        border-right: 1px solid rgba(255,255,255,0.07);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .explorer-tree-header {
        padding: 9px 12px;
        font-size: 0.66rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: rgba(255,255,255,0.45);
        border-bottom: 1px solid rgba(255,255,255,0.05);
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .explorer-tree-scroll {
        flex: 1 1 auto;
        overflow-y: auto;
        padding: 8px 6px;
      }
      .exp-tree-row {
        display: flex;
        align-items: center;
        gap: 6px;
        padding-top: 5px;
        padding-bottom: 5px;
        padding-right: 8px;
        border-radius: 5px;
        font-size: 0.78rem;
        color: rgba(255,255,255,0.75);
        cursor: pointer;
        user-select: none;
        transition: background-color 0.14s ease, color 0.14s ease;
      }
      .exp-tree-row:hover {
        background-color: rgba(255,255,255,0.05);
        color: #ffffff;
      }
      .exp-tree-row.is-active {
        background-color: rgba(8, 192, 104, 0.14);
        color: #ffffff;
        box-shadow: inset 2px 0 0 #08c068;
      }
      .exp-tree-row.is-blocked {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .exp-tree-label {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
        flex: 1;
      }
      .exp-tree-caret {
        width: 18px;
        height: 18px;
        border: none;
        background: transparent;
        color: rgba(255,255,255,0.45);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        border-radius: 3px;
        flex-shrink: 0;
        font-size: 0.68rem;
        transition: transform 0.16s ease, color 0.14s ease;
      }
      .exp-tree-caret:hover {
        background: rgba(255,255,255,0.08);
        color: #fff;
      }
      .exp-tree-caret.is-open {
        transform: rotate(90deg);
        color: var(--accent);
      }
      .exp-tree-caret-spacer {
        width: 18px;
        flex-shrink: 0;
      }

      /* Área Principal de Arquivos */
      .explorer-main-pane {
        flex: 1 1 auto;
        min-width: 0;
        min-height: 0;
        overflow-y: auto;
        background-color: #1c1c1c;
        position: relative;
      }

      .table { --bs-table-bg: transparent; --bs-table-color: #fff; margin-bottom: 0; }
      .table thead th {
        position: sticky;
        top: 0;
        z-index: 5;
        background-color: #181818 !important;
        color: rgba(255,255,255,0.55) !important;
        border-bottom: 1px solid rgba(255,255,255,0.08) !important;
        font-weight: 600;
        font-size: 0.7rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .table tbody td {
        border-bottom: 1px solid rgba(255,255,255,0.04) !important;
        background-color: transparent !important;
        color: #fff !important;
      }
      .table-hover-row { transition: background-color 0.14s ease; }
      .table-hover-row:hover > td { background-color: rgba(255,255,255,0.045) !important; }

      /* Visualização Grade */
      .grid-container {
        display: none;
        grid-template-columns: repeat(auto-fill, minmax(146px, 1fr));
        gap: 10px;
        padding: 14px;
      }
      .grid-item {
        min-height: 132px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        background: #171717;
        border: 1px solid rgba(255,255,255,0.07);
        border-radius: 6px;
        transition: border-color 0.16s ease, background-color 0.16s ease;
        position: relative;
        padding: 14px 10px;
      }
      .grid-item:hover {
        border-color: rgba(8, 192, 104, 0.45);
        background-color: #212121;
      }
      .grid-icon { font-size: 2.3rem; line-height: 1; margin-bottom: 9px; }
      .grid-title { font-size: 0.75rem; font-weight: 600; width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; user-select: none; }
      .grid-menu-btn {
        position: absolute;
        top: 5px;
        right: 5px;
        width: 24px;
        height: 24px;
        border-radius: 4px;
        border: none;
        background: transparent;
        color: rgba(255,255,255,0.45);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }
      .grid-menu-btn:hover { background: rgba(255,255,255,0.08); color: #fff; }

      /* 4. Barra de Status (Rodapé do Explorer) */
      .explorer-status-bar {
        padding: 7px 16px;
        background-color: #161616;
        border-top: 1px solid rgba(255,255,255,0.07);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        font-size: 0.72rem;
        color: rgba(255,255,255,0.55);
      }

      /* Destaque ao navegar pelo botão "Acessar local" */
      @keyframes dlHighlightPulse {
        0% { background-color: rgba(8, 192, 104, 0.32); box-shadow: inset 0 0 0 1.5px #08c068; }
        70% { background-color: rgba(8, 192, 104, 0.16); box-shadow: inset 0 0 0 1.5px #08c068; }
        100% { background-color: transparent; box-shadow: none; }
      }
      .dl-item-destaque,
      .dl-item-destaque > td {
        animation: dlHighlightPulse 2.4s ease-out forwards !important;
      }

      /* Modais */
      .erp-modal { border-radius: 10px; border: 1px solid rgba(255,255,255,0.1); background-color: #242424; color: #fff; box-shadow: 0 12px 32px rgba(0,0,0,0.55); }
      .erp-modal .modal-header { border-bottom: 1px solid rgba(255,255,255,0.08); background-color: #1b1b1b !important; }
      .erp-modal .modal-footer { border-top: 1px solid rgba(255,255,255,0.08); background-color: #1b1b1b !important; }
      .dropdown-item:hover { background-color: rgba(255, 255, 255, 0.08); }

      /* Paginação */
      .pagination .page-link { background-color: #1f1f1f; border-color: rgba(255,255,255,0.1); color: rgba(255,255,255,0.7); cursor: pointer; font-size: 0.72rem; }
      .pagination .page-item.active .page-link { background-color: var(--accent); border-color: var(--accent); color: #151515 !important; font-weight: bold; }
      .pagination .page-link:hover { background-color: #2a2a2a; color: #fff; }
      .pagination .page-item.disabled .page-link { background-color: #171717; color: rgba(255,255,255,0.25); border-color: rgba(255,255,255,0.05); }

      /* Drag & Drop */
      .drag-over-folder { background-color: rgba(8, 192, 104, 0.18) !important; outline: 1.5px dashed #08c068 !important; outline-offset: -2px; }
      .folder-row[draggable="true"], .file-row[draggable="true"] { cursor: grab; }
      .folder-row[draggable="true"]:active, .file-row[draggable="true"]:active { cursor: grabbing; }

      /* Skeleton */
      .skeleton-dark { background: linear-gradient(90deg, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.08) 50%, rgba(255,255,255,0.04) 75%) !important; background-size: 200% 100% !important; animation: skeleton-loading-view 1.5s infinite linear !important; border-radius: 4px; color: transparent !important; border-color: transparent !important; box-shadow: none !important; pointer-events: none; }
      .skeleton-dark * { visibility: hidden !important; }
      .skeleton-text-view { height: 14px; width: 100%; margin-bottom: 8px; }
      .skeleton-btn-view { height: 22px; width: 26px; border-radius: 4px; display: inline-block; }
      @keyframes skeleton-loading-view { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }

      .toast-timer { height: 4px; background: var(--accent); width: 100%; position: absolute; bottom: 0; left: 0; transform-origin: left; }
      .offcanvas { background-color: #1f1f1f !important; }

      /* Responsividade do painel lateral da árvore em telas menores */
      @media (max-width: 991.98px) {
        .explorer-nav-bar { flex-wrap: wrap; }
        .dl-search-wrapper { width: 100%; order: 3; }
        .dl-search-dropdown { width: 100%; left: 0; right: 0; }
        .explorer-tree-pane {
          position: absolute;
          top: 0;
          bottom: 0;
          left: 0;
          z-index: 25;
          width: 260px;
          box-shadow: 12px 0 30px rgba(0, 0, 0, 0.65);
          transform: translateX(-105%);
          transition: transform 0.22s ease;
        }
        .explorer-tree-pane.is-open-mobile {
          transform: translateX(0);
        }
      }
      @media (max-width: 767.98px) {
        body { flex-direction: column; }
        .sidebar { display: none; }
        .content { width: 100%; padding: 0; height: 100dvh; }
        .explorer-title-badge { border-right: none; padding-right: 0; }
      }
    </style>
  </head>
  <body>

    <div class="sidebar d-none d-md-flex">
      <div class="text-center mb-4 mt-2"><img src="/img/logo-branca.png" class="img-fluid" style="max-width:130px;"></div>
      <div class="flex-grow-1">${menuHTML}</div>
    </div>

    <div class="offcanvas offcanvas-start text-white" tabindex="-1" id="sidebarMenu">
      <div class="offcanvas-header border-bottom border-custom">
        <h5 class="offcanvas-title ms-2" style="font-size: 0.9rem;"><i class="ph ph-list text-white-50 me-2"></i> Menu</h5>
        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="offcanvas"></button>
      </div>
      <div class="offcanvas-body">
        <div class="text-center mb-4 mt-2"><img src="/img/logo.png" class="img-fluid" style="max-width:140px;"></div>
        ${menuHTML}
      </div>
    </div>

    <div class="content">

        <!-- 1. FAIXA DE COMANDOS (WINDOWS EXPLORER) -->
        <div class="explorer-command-bar">
          <div class="d-flex align-items-center gap-2 flex-wrap">
            <button class="btn btn-sm btn-outline-secondary border-custom d-md-none" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebarMenu" title="Menu Principal">
              <i class="ph ph-list text-white"></i>
            </button>
            <button class="btn btn-sm btn-outline-secondary border-custom d-lg-none" type="button" onclick="toggleMobileTreePane()" title="Mostrar / Ocultar Árvore de Pastas">
              <i class="ph ph-sidebar-simple text-accent"></i>
            </button>

            <div class="explorer-title-badge">
              <i class="ph-fill ph-cloud-arrow-down text-accent fs-5"></i>
              <span>Downloads</span>
            </div>

            <button type="button" class="btn btn-sm btn-primary fw-bold px-2 px-sm-3" data-bs-toggle="modal" data-bs-target="#novoArquivoModal">
              <i class="ph-bold ph-cloud-arrow-up me-1"></i> <span class="d-none d-sm-inline">Enviar Arquivo</span>
            </button>
            <button type="button" class="btn btn-sm btn-outline-warning border-custom fw-semibold px-2 px-sm-3" data-bs-toggle="modal" data-bs-target="#novaPastaModal">
              <i class="ph-bold ph-folder-plus me-1"></i> <span class="d-none d-sm-inline">Nova Pasta</span>
            </button>
            ${gearHtml}
          </div>

          <div class="d-flex align-items-center gap-2">
            <div class="btn-group btn-group-sm" role="group">
              <button type="button" id="btnViewList" class="btn btn-outline-secondary border-custom active" onclick="setViewMode('list')" title="Detalhes (Lista)">
                <i class="ph-bold ph-list"></i>
              </button>
              <button type="button" id="btnViewGrid" class="btn btn-outline-secondary border-custom" onclick="setViewMode('grid')" title="Ícones (Grade)">
                <i class="ph-bold ph-squares-four"></i>
              </button>
            </div>
          </div>
        </div>

        <!-- 2. BARRA DE ENDEREÇO + PESQUISA DINÂMICA EM TEMPO REAL -->
        <div class="explorer-nav-bar">
          <div class="d-flex align-items-center gap-1 flex-shrink-0">
            <button type="button"
                    class="btn btn-sm btn-outline-secondary border-custom explorer-nav-btn text-white"
                    ${pastaAtual ? `onclick="navegarPagina(event, '${pastaPaiUrl}')"` : "disabled"}
                    title="Subir um nível">
              <i class="ph-bold ph-arrow-up"></i>
            </button>
            <button type="button"
                    class="btn btn-sm btn-outline-secondary border-custom explorer-nav-btn text-white"
                    onclick="navegarPagina(event, window.location.href)"
                    title="Atualizar diretório">
              <i class="ph-bold ph-arrows-clockwise"></i>
            </button>
          </div>

          <div class="explorer-address-box" title="Caminho atual">
            ${breadcrumbsHtml}
          </div>

          <div class="dl-search-wrapper" id="dlSearchWrapper">
            <div class="input-group input-group-sm">
              <span class="input-group-text border-custom border-end-0">
                <i class="ph-bold ph-magnifying-glass text-accent" id="dlSearchIcon"></i>
              </span>
              <input type="text" id="dlSearchInput" class="form-control border-start-0 border-end-0" placeholder="Pesquisar em ${escapeHtmlAttr(nomePastaAtual)} ou tudo..." autocomplete="off" oninput="pesquisarDownloadsAoVivo(this.value)" onfocus="reabrirResultadosPesquisa()">
              <button type="button" id="dlSearchClearBtn" class="btn btn-outline-secondary border-custom border-start-0 text-danger px-2" style="display: none;" onclick="limparPesquisaDownloads()" title="Limpar pesquisa">
                <i class="ph-bold ph-x"></i>
              </button>
            </div>
            <div id="dlSearchResults" class="dl-search-dropdown d-none"></div>
          </div>
        </div>

        <!-- 3. CORPO DO EXPLORER: ÁRVORE DE PASTAS + CONTEÚDO -->
        <div class="explorer-body">
          <aside class="explorer-tree-pane" id="explorerTreePane">
            <div class="explorer-tree-header">
              <span><i class="ph-fill ph-tree-structure text-accent me-1"></i> Navegação</span>
              <button type="button" class="btn btn-sm btn-link text-white-50 p-0 d-lg-none" onclick="toggleMobileTreePane()" title="Fechar árvore">
                <i class="ph-bold ph-x"></i>
              </button>
            </div>
            <div class="explorer-tree-scroll">
              ${arvorePastasHtml}
            </div>
          </aside>

          <main class="explorer-main-pane" id="explorerMainPane" onclick="fecharMobileTreeSeAberta()">
            ${
              !vazioGlobal
                ? `<div id="viewList" class="table-responsive">
                     <table class="table table-sm align-middle mb-0" style="font-size: 0.8rem;">
                       <thead>
                         <tr>
                           <th class="py-2 px-3 text-center" style="width: 44px;"></th>
                           <th class="py-2 px-3">Nome</th>
                           <th class="py-2 px-3">Tipo</th>
                           <th class="py-2 px-3">Tamanho</th>
                           <th class="py-2 px-3">Modificado em</th>
                           <th class="py-2 px-3 text-end">Ações</th>
                         </tr>
                       </thead>
                       <tbody class="border-top-0">
                         ${linhasTabela}
                       </tbody>
                     </table>
                   </div>

                   <div id="viewGrid" class="grid-container">
                     ${gridItemsHtml}
                   </div>`
                : `<div class="d-flex flex-column align-items-center justify-content-center text-center text-white-50 h-100 p-5 text-center-empty" ondragover="handleDragOver(event)" ondragleave="handleDragLeave(event)" ondrop="handleDrop(event, ${pastaAtual || "null"})">
                     <i class="ph ph-folder-open fs-1 opacity-25 mb-2"></i>
                     <p class="mb-3" style="font-size: 0.84rem;">Esta pasta está vazia.</p>
                     <div class="d-flex justify-content-center gap-2 flex-wrap">
                       ${pastaAtual ? `<a href="${pastaPaiUrl}" class="btn btn-sm btn-outline-secondary border-custom text-white px-3" onclick="navegarPagina(event, this.href)"><i class="ph-bold ph-arrow-elbow-left-up me-1"></i> Voltar</a>` : ""}
                       <button type="button" class="btn btn-sm btn-outline-warning border-custom fw-semibold px-3" data-bs-toggle="modal" data-bs-target="#novaPastaModal"><i class="ph-bold ph-folder-plus me-1"></i> Nova Pasta</button>
                       <button type="button" class="btn btn-sm btn-primary fw-bold px-3" data-bs-toggle="modal" data-bs-target="#novoArquivoModal"><i class="ph-bold ph-cloud-arrow-up me-1"></i> Enviar Arquivo</button>
                     </div>
                   </div>`
            }
          </main>
        </div>

        <!-- 4. BARRA DE STATUS -->
        <div class="explorer-status-bar">
          <div class="d-flex align-items-center gap-3 flex-wrap">
            <span><strong class="text-white">${pastas.length}</strong> pasta(s) · <strong class="text-white">${totalArquivosPasta}</strong> arquivo(s)</span>
            <span class="d-none sm-inline text-white-50">|</span>
            <span class="tabular-nums">Tamanho na página: <strong class="text-white">${formatarTamanho(totalBytesPagina)}</strong></span>
          </div>
          <div class="d-flex align-items-center gap-3">
            <span class="d-none d-xl-inline text-muted" style="font-size: 0.68rem;">Arraste para mover · Duplo clique para renomear · Clique direito para opções</span>
            ${paginacaoCompactaHtml}
          </div>
        </div>

    </div>

    <!-- MENU DE CONTEXTO PERSONALIZADO (CLIQUE DIREITO) -->
    <ul id="customContextMenu" class="dropdown-menu dropdown-menu-dark shadow-lg border-custom" style="display:none; position: fixed; z-index: 9999; min-width: 190px; font-size: 0.82rem; background-color: #202020;">
      <li><a class="dropdown-item text-white fw-semibold py-2" href="#" id="ctxBtnRenomear"><i class="ph-bold ph-pencil-simple text-warning me-2"></i> Renomear</a></li>
      <li id="ctxBtnBaixarLi"><a class="dropdown-item text-white fw-semibold py-2" href="#" id="ctxBtnBaixar"><i class="ph-bold ph-download-simple text-accent me-2"></i> Baixar Arquivo</a></li>
      <li><hr class="dropdown-divider border-custom my-1"></li>
      <li><a class="dropdown-item text-danger fw-semibold py-2" href="#" id="ctxBtnExcluir"><i class="ph-bold ph-trash me-2"></i> Excluir</a></li>
    </ul>

    <!-- MODAL NOVA PASTA -->
    <div class="modal fade" id="novaPastaModal" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-sm modal-dialog-centered">
        <form method="POST" action="/downloads/nova-pasta" class="modal-content erp-modal shadow-lg border-0">
          <input type="hidden" name="pasta_id" value="${pastaAtual || ""}">
          <div class="modal-header text-white border-custom">
            <h6 class="modal-title fw-bold" style="font-size: 0.88rem;"><i class="ph-fill ph-folder-plus text-warning me-2"></i> Criar Nova Pasta</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4 bg-custom-dark">
            <div class="mb-1">
              <label class="form-label text-white-50 fw-bold mb-2" style="font-size:0.75rem;">Nome da Pasta</label>
              <input type="text" name="nome_pasta" class="form-control form-control-sm" required placeholder="Ex: Manuais 2026">
            </div>
          </div>
          <div class="modal-footer border-custom d-flex flex-nowrap gap-2">
            <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-warning text-dark fw-bold w-100"><i class="ph-bold ph-check me-1"></i> Criar</button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL UPLOAD -->
    <div class="modal fade" id="novoArquivoModal" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered">
        <form method="POST" action="/downloads/novo" enctype="multipart/form-data" class="modal-content erp-modal shadow-lg border-0" onsubmit="handleUploadFormSubmit(this)">
          <input type="hidden" name="pasta_id" value="${pastaAtual || ""}">
          <div class="modal-header text-white border-custom">
            <h6 class="modal-title fw-bold" style="font-size: 0.88rem;"><i class="ph-fill ph-cloud-arrow-up text-accent me-2"></i> Enviar Arquivo</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4 bg-custom-dark">
            <div class="alert bg-custom-darker border border-custom text-white-50 mb-3" style="font-size:0.78rem;">
              <i class="ph-fill ph-info text-accent me-2"></i> Limite de 50MB. O arquivo será salvo na pasta atual.
            </div>
            <div>
              <label class="form-label text-white-50 fw-bold mb-2" style="font-size:0.75rem;">Selecione o arquivo do computador</label>
              <input type="file" name="arquivo" class="form-control p-2" required accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.cdr,.ai,.eps,.svg,.png,.jpg,.jpeg,.webp,.gif,.zip,.rar,.7z">
            </div>
          </div>
          <div class="modal-footer border-custom d-flex flex-nowrap gap-2">
            <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
            <button type="submit" id="btnSubmitUpload" class="btn btn-sm btn-primary text-dark fw-bold w-100"><i class="ph-bold ph-upload-simple me-1"></i> Fazer Upload</button>
          </div>
        </form>
      </div>
    </div>

    ${modaisExclusaoArquivos}
    ${modaisExclusaoPastas}

    <!-- TOASTS -->
    <div class="toast-container position-fixed bottom-0 end-0 p-4" style="z-index: 2050;">
      <div id="sucessoToast" class="toast shadow-lg border-0 bg-custom-darker text-white overflow-hidden position-relative" style="border: 1px solid rgba(8,192,104,0.3) !important;" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="toast-header bg-transparent border-bottom-0 pb-0 pt-3 px-3 text-white d-flex justify-content-between">
          <div><i class="ph-fill ph-check-circle fs-5 me-2 text-accent" id="sucessoIcon"></i><strong class="fs-6" id="sucessoTitulo">Concluído!</strong></div>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast"></button>
        </div>
        <div class="toast-body pt-1 pb-4 px-3"><p class="text-white mb-0" style="font-size:0.8rem; opacity: 0.8;" id="sucessoSub"></p></div>
        <div class="toast-timer position-absolute bottom-0 start-0" id="sucessoTimer" style="display: none; height: 4px; background: #08c068;"></div>
      </div>

      <div id="erroToast" class="toast shadow-lg border-0 bg-custom-darker text-white overflow-hidden position-relative" style="border: 1px solid rgba(220,53,69,0.3) !important;" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="toast-header bg-transparent border-bottom-0 pb-0 pt-3 px-3 text-white d-flex justify-content-between">
          <div><i class="ph-fill ph-x-circle fs-5 me-2 text-danger"></i><strong class="fs-6" id="erroTitulo">Erro!</strong></div>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast"></button>
        </div>
        <div class="toast-body pt-1 pb-4 px-3"><p class="text-white mb-0" style="font-size:0.8rem; opacity: 0.8;" id="erroSub"></p></div>
        <div class="toast-timer position-absolute bottom-0 start-0 bg-danger" id="erroTimer" style="display: none; height: 4px;"></div>
      </div>
    </div>

    ${termosHTML}

    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
    <script>
      window.escapeHtmlAttr = function(str) {
        if (!str) return '';
        return String(str)
          .replace(/&/g, '&amp;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
      };

      function formatarTamanhoJs(bytes) {
        if (!bytes || bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
      }

      function obterIconeArquivoJs(extensao) {
        const ext = String(extensao || '').toLowerCase();
        if (['pdf'].includes(ext)) return { icone: 'ph-fill ph-file-pdf', cor: 'text-danger' };
        if (['doc', 'docx'].includes(ext)) return { icone: 'ph-fill ph-file-doc', cor: 'text-primary' };
        if (['xls', 'xlsx', 'csv'].includes(ext)) return { icone: 'ph-fill ph-file-xls', cor: 'text-success' };
        if (['cdr', 'ai', 'eps', 'svg'].includes(ext)) return { icone: 'ph-fill ph-bezier-curve', cor: 'text-warning' };
        if (['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)) return { icone: 'ph-fill ph-file-image', cor: 'text-info' };
        if (['zip', 'rar', '7z'].includes(ext)) return { icone: 'ph-fill ph-file-zip', cor: 'text-secondary' };
        return { icone: 'ph-fill ph-file', cor: 'text-white-50' };
      }

      function desabilitarBotaoEnvio(form, texto) {
        const btn = form && form.querySelector('button[type="submit"]');
        if (btn) {
          btn.disabled = true;
          btn.innerHTML = '<i class="ph ph-spinner-gap ph-spin me-1"></i> ' + (texto || 'Aguarde...');
        }
      }

      function handleUploadFormSubmit(form) {
        mostrarToastCarregando('Enviando arquivo ao servidor...');
        desabilitarBotaoEnvio(form, 'Enviando...');
      }

      // ==========================================
      // ÁRVORE LATERAL (EXPANDIR / RECOLHER / MOBILE)
      // ==========================================
      function toggleTreeNode(btn) {
        const branch = btn.closest('.exp-tree-branch');
        const children = branch ? branch.querySelector(':scope > .exp-tree-children') : null;
        if (!children) return;
        const isOpen = children.style.display !== 'none';
        children.style.display = isOpen ? 'none' : 'block';
        btn.classList.toggle('is-open', !isOpen);
      }

      function toggleMobileTreePane() {
        const pane = document.getElementById('explorerTreePane');
        if (pane) pane.classList.toggle('is-open-mobile');
      }

      function fecharMobileTreeSeAberta() {
        const pane = document.getElementById('explorerTreePane');
        if (pane && pane.classList.contains('is-open-mobile')) {
          pane.classList.remove('is-open-mobile');
        }
      }

      // ==========================================
      // PESQUISA DINÂMICA EM TEMPO REAL
      // ==========================================
      let buscaDownloadsTimer = null;
      let buscaDownloadsController = null;

      function destacarTermoHtml(texto, termo) {
        const raw = String(texto || '');
        const alvo = String(termo || '').trim();
        if (!alvo) return window.escapeHtmlAttr(raw);

        const lowerRaw = raw.toLowerCase();
        const lowerAlvo = alvo.toLowerCase();
        let out = '';
        let pos = 0;

        while (pos < raw.length) {
          const idx = lowerRaw.indexOf(lowerAlvo, pos);
          if (idx === -1) {
            out += window.escapeHtmlAttr(raw.slice(pos));
            break;
          }
          if (idx > pos) out += window.escapeHtmlAttr(raw.slice(pos, idx));
          out += '<span class="dl-search-mark">' + window.escapeHtmlAttr(raw.slice(idx, idx + alvo.length)) + '</span>';
          pos = idx + alvo.length;
        }
        return out;
      }

      function pesquisarDownloadsAoVivo(valor) {
        const termo = String(valor || '').trim();
        const clearBtn = document.getElementById('dlSearchClearBtn');
        const resultsEl = document.getElementById('dlSearchResults');
        const iconEl = document.getElementById('dlSearchIcon');

        if (clearBtn) clearBtn.style.display = termo.length > 0 ? 'inline-flex' : 'none';
        if (buscaDownloadsTimer) clearTimeout(buscaDownloadsTimer);

        if (termo.length < 2) {
          if (resultsEl) {
            resultsEl.classList.add('d-none');
            resultsEl.innerHTML = '';
          }
          if (iconEl) iconEl.className = 'ph-bold ph-magnifying-glass text-accent';
          return;
        }

        if (iconEl) iconEl.className = 'ph ph-spinner-gap ph-spin text-accent';

        buscaDownloadsTimer = setTimeout(async () => {
          if (buscaDownloadsController) {
            try { buscaDownloadsController.abort(); } catch (e) {}
          }
          buscaDownloadsController = new AbortController();

          try {
            const resp = await fetch('/api/downloads/buscar?q=' + encodeURIComponent(termo), {
              signal: buscaDownloadsController.signal
            });
            if (!resp.ok) throw new Error('Falha na busca');
            const data = await resp.json();
            renderizarResultadosPesquisa(data, termo);
          } catch (err) {
            if (err && err.name === 'AbortError') return;
            if (resultsEl) {
              resultsEl.innerHTML = '<div class="p-3 text-center text-danger small"><i class="ph ph-warning-circle me-1"></i> Erro ao consultar arquivos.</div>';
              resultsEl.classList.remove('d-none');
            }
          } finally {
            const ic = document.getElementById('dlSearchIcon');
            if (ic) ic.className = 'ph-bold ph-magnifying-glass text-accent';
          }
        }, 200);
      }

      function renderizarResultadosPesquisa(data, termo) {
        const resultsEl = document.getElementById('dlSearchResults');
        if (!resultsEl) return;

        const pastasRes = Array.isArray(data.pastas) ? data.pastas : [];
        const arquivosRes = Array.isArray(data.arquivos) ? data.arquivos : [];

        if (pastasRes.length === 0 && arquivosRes.length === 0) {
          resultsEl.innerHTML =
            '<div class="p-4 text-center text-muted" style="font-size: 0.78rem;">' +
              '<i class="ph ph-magnifying-glass fs-3 opacity-25 d-block mb-1"></i>' +
              'Nenhum arquivo ou pasta encontrado para <strong>"' + window.escapeHtmlAttr(termo) + '"</strong>.' +
            '</div>';
          resultsEl.classList.remove('d-none');
          return;
        }

        let html = '';

        if (pastasRes.length > 0) {
          html += '<div class="dl-search-section-title"><i class="ph-fill ph-folder text-warning me-1"></i> Pastas (' + pastasRes.length + ')</div>';
          html += pastasRes.map(p =>
            '<div class="dl-search-item">' +
              '<div class="d-flex align-items-center gap-2 min-w-0">' +
                '<i class="ph-fill ph-folder text-warning fs-4 flex-shrink-0"></i>' +
                '<div class="min-w-0">' +
                  '<div class="fw-semibold text-white text-truncate" style="font-size: 0.8rem;">' + destacarTermoHtml(p.nome, termo) + '</div>' +
                  '<div class="dl-search-path text-truncate"><i class="ph ph-map-pin"></i> ' + window.escapeHtmlAttr(p.caminho) + '</div>' +
                '</div>' +
              '</div>' +
              '<div class="d-flex align-items-center gap-1 flex-shrink-0">' +
                '<button type="button" class="btn btn-sm btn-outline-secondary border-custom text-white py-1 px-2" style="font-size: 0.7rem;" data-url="' + window.escapeHtmlAttr(p.url_local) + '" onclick="acessarLocalResultado(this.dataset.url)" title="Ir para a pasta pai e destacar">' +
                  '<i class="ph ph-folder-open text-accent me-1"></i> Local' +
                '</button>' +
                '<button type="button" class="btn btn-sm btn-primary fw-bold py-1 px-2" style="font-size: 0.7rem;" data-url="' + window.escapeHtmlAttr(p.url_abrir) + '" onclick="acessarLocalResultado(this.dataset.url)" title="Abrir esta pasta">' +
                  'Abrir' +
                '</button>' +
              '</div>' +
            '</div>'
          ).join('');
        }

        if (arquivosRes.length > 0) {
          html += '<div class="dl-search-section-title"><i class="ph-fill ph-files text-accent me-1"></i> Arquivos (' + arquivosRes.length + ')</div>';
          html += arquivosRes.map(a => {
            const ic = obterIconeArquivoJs(a.extensao);
            return '<div class="dl-search-item">' +
              '<div class="d-flex align-items-center gap-2 min-w-0">' +
                '<i class="' + ic.icone + ' ' + ic.cor + ' fs-4 flex-shrink-0"></i>' +
                '<div class="min-w-0">' +
                  '<div class="fw-semibold text-white text-truncate" style="font-size: 0.8rem;" title="' + window.escapeHtmlAttr(a.nome_original) + '">' + destacarTermoHtml(a.nome_original, termo) + '</div>' +
                  '<div class="dl-search-path text-truncate">' +
                    '<i class="ph ph-folder-simple"></i> ' + window.escapeHtmlAttr(a.caminho) +
                    ' · ' + formatarTamanhoJs(a.tamanho) +
                  '</div>' +
                '</div>' +
              '</div>' +
              '<div class="d-flex align-items-center gap-1 flex-shrink-0">' +
                '<button type="button" class="btn btn-sm btn-outline-secondary border-custom text-white py-1 px-2" style="font-size: 0.7rem;" data-url="' + window.escapeHtmlAttr(a.url_local) + '" onclick="acessarLocalResultado(this.dataset.url)" title="Acessar pasta onde este arquivo está">' +
                  '<i class="ph-bold ph-folder-open text-accent me-1"></i> Acessar local' +
                '</button>' +
                '<button type="button" class="btn btn-sm btn-outline-secondary border-custom text-accent py-1 px-2" style="font-size: 0.74rem;" onclick="baixarArquivo(' + a.id + ')" title="Baixar arquivo">' +
                  '<i class="ph-bold ph-download-simple"></i>' +
                '</button>' +
              '</div>' +
            '</div>';
          }).join('');
        }

        resultsEl.innerHTML = html;
        resultsEl.classList.remove('d-none');
      }

      function reabrirResultadosPesquisa() {
        const input = document.getElementById('dlSearchInput');
        const resultsEl = document.getElementById('dlSearchResults');
        if (input && input.value.trim().length >= 2 && resultsEl && resultsEl.innerHTML.trim() !== '') {
          resultsEl.classList.remove('d-none');
        }
      }

      function limparPesquisaDownloads() {
        const input = document.getElementById('dlSearchInput');
        const clearBtn = document.getElementById('dlSearchClearBtn');
        const resultsEl = document.getElementById('dlSearchResults');
        if (input) { input.value = ''; input.focus(); }
        if (clearBtn) clearBtn.style.display = 'none';
        if (resultsEl) { resultsEl.classList.add('d-none'); resultsEl.innerHTML = ''; }
      }

      function acessarLocalResultado(url) {
        const resultsEl = document.getElementById('dlSearchResults');
        if (resultsEl) resultsEl.classList.add('d-none');
        navegarPagina(null, url);
      }

      function destacarItemUrl() {
        const params = new URLSearchParams(window.location.search);
        const key = params.get('destacar');
        if (!key) return;

        const mode = localStorage.getItem('ecoflow_downloads_view') || 'list';
        const containerId = mode === 'grid' ? '#viewGrid' : '#viewList';
        const alvo = document.querySelector(containerId + ' [data-item-key="' + key + '"]') ||
                     document.querySelector('[data-item-key="' + key + '"]');

        if (alvo) {
          alvo.classList.remove('dl-item-destaque');
          void alvo.offsetWidth;
          alvo.classList.add('dl-item-destaque');
          setTimeout(() => {
            alvo.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 120);
        }

        params.delete('destacar');
        const novaQuery = params.toString();
        const urlLimpa = window.location.pathname + (novaQuery ? '?' + novaQuery : '');
        window.history.replaceState({}, document.title, urlLimpa);
      }

      // ==========================================
      // DOWNLOAD SEM TRAVAR SKELETON DO MENU
      // ==========================================
      function baixarArquivo(id) {
        window.ignorarSkeletonMenu = true;
        mostrarToast('sucesso', 'Download Iniciado', 'A transferência do arquivo começou.');
        window.location.href = '/downloads/baixar/' + id;
      }

      // ==========================================
      // VIEW TOGGLE (LISTA / GRADE)
      // ==========================================
      function setViewMode(mode) {
        localStorage.setItem('ecoflow_downloads_view', mode);

        const btnList = document.getElementById('btnViewList');
        const btnGrid = document.getElementById('btnViewGrid');
        const viewList = document.getElementById('viewList');
        const viewGrid = document.getElementById('viewGrid');

        if (mode === 'grid') {
          if (btnList) btnList.classList.remove('active');
          if (btnGrid) btnGrid.classList.add('active');
          if (viewList) viewList.style.display = 'none';
          if (viewGrid) viewGrid.style.display = 'grid';
        } else {
          if (btnGrid) btnGrid.classList.remove('active');
          if (btnList) btnList.classList.add('active');
          if (viewGrid) viewGrid.style.display = 'none';
          if (viewList) viewList.style.display = 'block';
        }
      }

      function initViewMode() {
        const savedMode = localStorage.getItem('ecoflow_downloads_view') || 'list';
        setViewMode(savedMode);
      }

      // ==========================================
      // BLOQUEIO / LIBERAÇÃO DE PASTA
      // ==========================================
      async function toggleBloqueioPasta(pastaId, usuarioId, checkboxEl) {
        const isBlocked = Boolean(checkboxEl && checkboxEl.checked);
        try {
          const response = await fetch('/api/downloads/pasta/bloqueio', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pasta_id: pastaId, usuario_id: usuarioId, bloqueado: isBlocked })
          });
          const result = await response.json();

          if (response.ok && result.success) {
            mostrarToast(
              'sucesso',
              'Permissões Atualizadas',
              isBlocked ? 'O usuário foi bloqueado e não verá esta pasta.' : 'O acesso foi liberado para o usuário.'
            );
          } else {
            mostrarToast('erro', 'Falha na Operação', result.error || 'Não foi possível alterar as permissões.');
            if (checkboxEl) checkboxEl.checked = !isBlocked;
          }
        } catch (e) {
          mostrarToast('erro', 'Erro de Conexão', 'Falha ao comunicar com o servidor.');
          if (checkboxEl) checkboxEl.checked = !isBlocked;
        }
      }

      // ==========================================
      // RENOMEAR ELEMENTOS (INLINE EDIT)
      // ==========================================
      function renomearPeloBotao(btn, tipo, id) {
        const row = btn.closest('tr');
        const titleEl = row ? row.querySelector('.item-title') : null;
        if (titleEl) editarNomeElemento(titleEl, tipo, id);
      }

      function editarNomeElemento(el, tipo, id) {
        if (!el || el.querySelector('input')) return;

        const nomeAtual = el.textContent.trim();
        const input = document.createElement('input');
        input.type = 'text';
        input.value = nomeAtual;
        input.className = 'form-control form-control-sm border-warning shadow text-white bg-custom-darker';
        input.style.minWidth = '140px';
        input.onclick = (ev) => ev.stopPropagation();
        input.ondblclick = (ev) => ev.stopPropagation();

        let isSaved = false;

        const saveFunc = async () => {
          if (isSaved) return;
          isSaved = true;

          const novoNome = input.value.trim();
          if (!novoNome || novoNome === nomeAtual) {
            el.textContent = nomeAtual;
            return;
          }

          el.textContent = novoNome;
          if (el.hasAttribute('title')) el.setAttribute('title', novoNome);

          try {
            const endpoint = tipo === 'pasta' ? '/api/downloads/pasta/renomear' : '/api/downloads/arquivo/renomear';
            const res = await fetch(endpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id: id, novo_nome: novoNome })
            });
            if (res.ok) {
              mostrarToast('sucesso', 'Renomeado!', (tipo === 'pasta' ? 'A pasta' : 'O arquivo') + ' foi renomeado(a) com sucesso.');
              if (tipo === 'pasta') {
                navegarPagina(null, window.location.href);
              }
            } else {
              el.textContent = nomeAtual;
              if (el.hasAttribute('title')) el.setAttribute('title', nomeAtual);
              mostrarToast('erro', 'Erro', 'Falha ao renomear.');
            }
          } catch (err) {
            el.textContent = nomeAtual;
            if (el.hasAttribute('title')) el.setAttribute('title', nomeAtual);
            mostrarToast('erro', 'Conexão', 'Erro ao salvar o nome.');
          }
        };

        input.onblur = saveFunc;
        input.onkeydown = (ev) => {
          if (ev.key === 'Enter') { ev.preventDefault(); input.blur(); }
          if (ev.key === 'Escape') { isSaved = true; el.textContent = nomeAtual; }
        };

        el.textContent = '';
        el.appendChild(input);
        input.focus();
        input.select();
      }

      // ==========================================
      // DRAG AND DROP (MOVER PARA PASTAS, ÁRVORE OU BREADCRUMBS)
      // ==========================================
      function handleDragStart(e, tipo, id) {
        e.dataTransfer.setData('application/json', JSON.stringify({ tipo, id }));
        e.dataTransfer.effectAllowed = 'move';
        e.target.style.opacity = '0.5';
        e.target.addEventListener('dragend', function() { e.target.style.opacity = '1'; }, { once: true });
      }

      function handleDragOver(e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        e.currentTarget.classList.add('drag-over-folder');
      }

      function handleDragLeave(e) {
        e.currentTarget.classList.remove('drag-over-folder');
      }

      async function handleDrop(e, destinoId) {
        e.preventDefault();
        e.currentTarget.classList.remove('drag-over-folder');

        try {
          const rawData = e.dataTransfer.getData('application/json');
          if (!rawData) return;

          const data = JSON.parse(rawData);
          if (data.tipo === 'pasta' && String(data.id) === String(destinoId)) return;

          mostrarToastCarregando('Movendo ' + data.tipo + '...');

          const res = await fetch('/api/downloads/mover', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ item_id: data.id, tipo: data.tipo, destino_id: destinoId })
          });

          if (res.ok) {
            await navegarPagina(null, window.location.href);
            mostrarToast('sucesso', 'Movido!', 'Item movido com sucesso.');
          } else {
            const result = await res.json();
            mostrarToast('erro', 'Ação Inválida', result.error || 'Não foi possível mover o item.');
          }
        } catch (err) {
          mostrarToast('erro', 'Erro de Conexão', 'Falha ao processar o movimento.');
        }
      }

      // ==========================================
      // MENU DE CONTEXTO (CLIQUE DIREITO / BOTÃO GRADE)
      // ==========================================
      let ctxTarget = null;

      function posicionarContextMenu(x, y, tipo, id, titleEl) {
        const ctxMenu = document.getElementById('customContextMenu');
        if (!ctxMenu) return;

        ctxTarget = { tipo, id, el: titleEl };
        const baixarLi = document.getElementById('ctxBtnBaixarLi');
        if (baixarLi) baixarLi.style.display = tipo === 'pasta' ? 'none' : 'block';

        ctxMenu.style.display = 'block';
        const rect = ctxMenu.getBoundingClientRect();
        if (x + rect.width > window.innerWidth) x = window.innerWidth - rect.width - 8;
        if (y + rect.height > window.innerHeight) y = window.innerHeight - rect.height - 8;
        ctxMenu.style.left = Math.max(8, x) + 'px';
        ctxMenu.style.top = Math.max(8, y) + 'px';
      }

      function abrirContextMenu(e, tipo, id) {
        e.preventDefault();
        e.stopPropagation();
        const titleEl = e.currentTarget.querySelector('.item-title') || e.currentTarget;
        posicionarContextMenu(e.clientX, e.clientY, tipo, id, titleEl);
      }

      function abrirContextMenuBotao(e, tipo, id) {
        e.preventDefault();
        e.stopPropagation();
        const card = e.currentTarget.closest('.grid-item');
        const titleEl = card ? card.querySelector('.item-title') : null;
        const rect = e.currentTarget.getBoundingClientRect();
        posicionarContextMenu(rect.right - 180, rect.bottom + 4, tipo, id, titleEl);
      }

      document.addEventListener('click', (e) => {
        const ctxMenu = document.getElementById('customContextMenu');
        if (ctxMenu) ctxMenu.style.display = 'none';

        const searchWrap = document.getElementById('dlSearchWrapper');
        const resultsEl = document.getElementById('dlSearchResults');
        if (resultsEl && searchWrap && !searchWrap.contains(e.target)) {
          resultsEl.classList.add('d-none');
        }
      });

      document.getElementById('ctxBtnRenomear').addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('customContextMenu').style.display = 'none';
        if (ctxTarget) editarNomeElemento(ctxTarget.el, ctxTarget.tipo, ctxTarget.id);
      });

      document.getElementById('ctxBtnBaixar').addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('customContextMenu').style.display = 'none';
        if (ctxTarget && ctxTarget.tipo === 'arquivo') baixarArquivo(ctxTarget.id);
      });

      document.getElementById('ctxBtnExcluir').addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('customContextMenu').style.display = 'none';
        if (!ctxTarget) return;
        const modalId = (ctxTarget.tipo === 'pasta' ? 'excluirPastaModal' : 'excluirModal') + ctxTarget.id;
        const modalEl = document.getElementById(modalId);
        if (modalEl) bootstrap.Modal.getOrCreateInstance(modalEl).show();
      });

      // ==========================================
      // TOASTS
      // ==========================================
      function mostrarToast(tipo, titulo, mensagem) {
        const toastEl = document.getElementById(tipo === 'sucesso' ? 'sucessoToast' : 'erroToast');
        if (toastEl) {
          toastEl.setAttribute('data-bs-autohide', 'true');
          if (tipo === 'sucesso') {
            const ic = document.getElementById('sucessoIcon');
            if (ic) ic.className = 'ph-fill ph-check-circle fs-5 me-2 text-accent';
          }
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

      function mostrarToastCarregando(mensagem) {
        const successToastEl = document.getElementById('sucessoToast');
        if (!successToastEl) return;
        const ic = document.getElementById('sucessoIcon');
        if (ic) ic.className = 'ph ph-spinner-gap ph-spin fs-5 me-2 text-accent';
        document.getElementById('sucessoTitulo').innerText = 'Processando...';
        document.getElementById('sucessoSub').innerText = mensagem;

        successToastEl.setAttribute('data-bs-autohide', 'false');
        const timerEl = document.getElementById('sucessoTimer');
        if (timerEl) timerEl.style.display = 'none';

        const oldInstance = bootstrap.Toast.getInstance(successToastEl);
        if (oldInstance) oldInstance.dispose();
        new bootstrap.Toast(successToastEl, { autohide: false }).show();
      }

      // ==========================================
      // SKELETON LOADING NO PAINEL DE ARQUIVOS
      // ==========================================
      function mostrarSkeletonExplorer() {
        const mainPane = document.getElementById('explorerMainPane');
        if (!mainPane) return;

        const savedMode = localStorage.getItem('ecoflow_downloads_view') || 'list';
        if (savedMode === 'grid') {
          let items = '';
          for (let i = 0; i < 8; i++) {
            items += '<div class="grid-item">' +
              '<div class="skeleton-dark mb-2" style="width: 42px; height: 42px; border-radius: 6px;"></div>' +
              '<div class="skeleton-dark skeleton-text-view" style="width: 80%; margin: 0;"></div>' +
            '</div>';
          }
          mainPane.innerHTML = '<div class="grid-container" style="display: grid;">' + items + '</div>';
        } else {
          let rows = '';
          for (let i = 0; i < 7; i++) {
            rows += '<tr class="align-middle" style="height: 44px;">' +
              '<td class="text-center py-2 px-3"><div class="skeleton-dark skeleton-btn-view"></div></td>' +
              '<td class="py-2 px-3"><div class="skeleton-dark skeleton-text-view" style="width: 55%; height: 12px; margin: 0;"></div></td>' +
              '<td class="py-2 px-3"><div class="skeleton-dark skeleton-text-view" style="width: 60px; height: 12px; margin: 0;"></div></td>' +
              '<td class="py-2 px-3"><div class="skeleton-dark skeleton-text-view" style="width: 65px; height: 12px; margin: 0;"></div></td>' +
              '<td class="py-2 px-3"><div class="skeleton-dark skeleton-text-view" style="width: 95px; height: 12px; margin: 0;"></div></td>' +
              '<td class="py-2 px-3 text-end"><div class="skeleton-dark skeleton-btn-view" style="width: 68px;"></div></td>' +
            '</tr>';
          }
          mainPane.innerHTML = '<div class="table-responsive"><table class="table table-sm align-middle mb-0">' +
            '<thead><tr><th class="py-2 px-3"></th><th class="py-2 px-3">Nome</th><th class="py-2 px-3">Tipo</th><th class="py-2 px-3">Tamanho</th><th class="py-2 px-3">Modificado em</th><th class="py-2 px-3 text-end">Ações</th></tr></thead>' +
            '<tbody>' + rows + '</tbody></table></div>';
        }
      }

      // ==========================================
      // NAVEGAÇÃO AJAX (PASTAS, ÁRVORE, PAGINAÇÃO E IR AO LOCAL)
      // ==========================================
      async function navegarPagina(event, url) {
        if (event) event.preventDefault();
        mostrarSkeletonExplorer();
        try {
          const response = await fetch(url, { method: 'GET' });
          if (response.ok) {
            const html = await response.text();
            const parser = new DOMParser();
            const doc = parser.parseFromString(html, 'text/html');

            const oldContent = document.querySelector('.content');
            const newContent = doc.querySelector('.content');
            if (oldContent && newContent) {
              oldContent.innerHTML = newContent.innerHTML;
            }

            atualizarModaisDinamicos(doc);
            window.history.pushState({}, '', url);
            initViewMode();
            destacarItemUrl();
          } else {
            mostrarToast('erro', 'Erro', 'Falha ao carregar a pasta.');
          }
        } catch (err) {
          mostrarToast('erro', 'Erro de Conexão', 'Falha ao carregar os dados. Verifique a rede.');
        }
      }

      window.addEventListener('popstate', () => {
        navegarPagina(null, window.location.href);
      });

      function atualizarModaisDinamicos(doc) {
        const dynamicPrefixes = ['excluirModal', 'excluirPastaModal'];

        document.querySelectorAll('.modal').forEach(m => {
          if (dynamicPrefixes.some(prefix => m.id.startsWith(prefix))) m.remove();
        });

        doc.querySelectorAll('.modal').forEach(m => {
          if (dynamicPrefixes.some(prefix => m.id.startsWith(prefix))) {
            document.body.appendChild(m.cloneNode(true));
          }
        });

        const newUploadModal = doc.getElementById('novoArquivoModal');
        const oldUploadModal = document.getElementById('novoArquivoModal');
        if (newUploadModal && oldUploadModal) {
          oldUploadModal.querySelector('input[name="pasta_id"]').value = newUploadModal.querySelector('input[name="pasta_id"]').value;
        }

        const newFolderModal = doc.getElementById('novaPastaModal');
        const oldFolderModal = document.getElementById('novaPastaModal');
        if (newFolderModal && oldFolderModal) {
          oldFolderModal.querySelector('input[name="pasta_id"]').value = newFolderModal.querySelector('input[name="pasta_id"]').value;
        }
      }

      // ==========================================
      // INICIALIZAÇÃO E AVISOS DA URL
      // ==========================================
      document.addEventListener('DOMContentLoaded', () => {
        initViewMode();
        destacarItemUrl();

        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.has('sucesso')) {
          const acao = urlParams.get('sucesso');
          if (acao === 'upload') mostrarToast('sucesso', 'Upload Concluído!', 'O arquivo foi enviado com sucesso.');
          else if (acao === 'excluido') mostrarToast('sucesso', 'Arquivo Apagado', 'O arquivo foi removido permanentemente.');
          else if (acao === 'pasta_criada') mostrarToast('sucesso', 'Pasta Criada', 'A nova pasta foi criada com sucesso.');
          else if (acao === 'pasta_excluida') mostrarToast('sucesso', 'Pasta Excluída', 'A pasta e todo o seu conteúdo foram removidos.');

          const url = new URL(window.location.href);
          url.searchParams.delete('sucesso');
          window.history.replaceState({}, document.title, url.toString());
        }

        if (urlParams.has('erro')) {
          const erro = urlParams.get('erro');
          if (erro === 'nofile') mostrarToast('erro', 'Atenção', 'Não selecionou nenhum arquivo para envio.');
          else if (erro === 'acesso_negado') mostrarToast('erro', 'Acesso Restrito', 'Você não tem permissão para visualizar esta pasta.');
          else mostrarToast('erro', 'Falha na Operação', 'Ocorreu um erro no servidor ao processar o pedido.');

          const url = new URL(window.location.href);
          url.searchParams.delete('erro');
          window.history.replaceState({}, document.title, url.toString());
        }
      });
    </script>
    <script src="./script/checkLogin.js"></script>
  </body>
  </html>
  `;
}

module.exports = downloadsView;