// views/espacosDeTrabalhoView.js
const menuLateral = require("./menuLateral");
const termosComponent = require("./termosComponent");

function espacosDeTrabalhoView(usuario, espacos = [], usuarios = []) {
  const user = usuario || { nome: "Usuário", tipo_usuario: "admin", id: "0" };
  const menuHTML = menuLateral(user, "/espacos-trabalho");
  const termosHTML = termosComponent(usuario);

  const escapeAttr = (str) =>
    String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  const usuariosOnlineCacheJson = JSON.stringify(
    (usuarios || []).map(u => ({ id: u.id, nome: u.nome, foto: u.foto || null }))
  ).replace(/</g, "\\u003c");

  const espacosMapaJson = JSON.stringify(
    (espacos || []).map(e => ({ id: e.id, nome: e.nome }))
  ).replace(/</g, "\\u003c");

  // Papéis do sistema para as permissões
  const roles = [
      { id: 'admin', label: 'Administrador' },
      { id: 'financeiro', label: 'Financeiro' },
      { id: 'motorista', label: 'Motorista' },
      { id: 'design', label: 'Design' },
      { id: 'logistica', label: 'Logística' },
      { id: 'producao', label: 'Produção' },
      { id: 'comercial', label: 'Comercial' }
  ];

  // =========================================================================
  // MONTAGEM DAS IMAGENS DO HERO ANIMADO (LOOP INFINITO EM PERSPECTIVA)
  // Coloque prints retos em public/img/ws-hero-1.png, ws-hero-2.png, etc.
  // Se não existirem, usa automaticamente as thumbs/wallpapers dos workspaces
  // =========================================================================
  const thumbsFallback = espacos
      .map(e => (e.thumb ? `/uploads/${e.thumb}` : (e.wallpaper ? `/uploads/${e.wallpaper}` : null)))
      .filter(Boolean);

  const fallbackHeroPadrao = thumbsFallback[0] || "/img/capa-cadernos-ecocaixas.jpg";

  const slidesHeroBase = [
      { src: "/img/ws-hero-1.png", jpg: "/img/ws-hero-1.jpg", fallback: thumbsFallback[0] || fallbackHeroPadrao, alt: "Quadro Kanban 1" },
      { src: "/img/ws-hero-2.png", jpg: "/img/ws-hero-2.jpg", fallback: thumbsFallback[1] || fallbackHeroPadrao, alt: "Quadro Kanban 2" },
      { src: "/img/ws-hero-3.png", jpg: "/img/ws-hero-3.jpg", fallback: thumbsFallback[2] || thumbsFallback[0] || fallbackHeroPadrao, alt: "Quadro Kanban 3" },
      { src: "/img/ws-hero-4.png", jpg: "/img/ws-hero-4.jpg", fallback: thumbsFallback[3] || thumbsFallback[1] || fallbackHeroPadrao, alt: "Quadro Kanban 4" }
  ];

  const renderHeroSlide = (item) => `
      <div class="ws-marquee-card">
          <img src="${escapeAttr(item.src)}"
               alt="${escapeAttr(item.alt)}"
               draggable="false"
               onerror="if(!this.dataset.step){this.dataset.step='1';this.src='${escapeAttr(item.jpg)}';}else if(this.dataset.step==='1'){this.dataset.step='2';this.src='${escapeAttr(item.fallback)}';}else{this.style.opacity='0.15';}" />
      </div>
  `;

  const montarSequencia = (offset, total = 6) => {
      const seq = [];
      for (let i = 0; i < total; i++) {
          seq.push(slidesHeroBase[(i + offset) % slidesHeroBase.length]);
      }
      return seq.map(renderHeroSlide).join("");
  };

  const heroRow1Html = montarSequencia(0, 6);
  const heroRow2Html = montarSequencia(1, 6);
  const heroRow3Html = montarSequencia(2, 6);

  // =========================================================================
  // GERAÇÃO DOS CARDS E LISTA DE ESPAÇOS DE TRABALHO
  // =========================================================================
  let cardsHtml = '';
  let listHtml = '';
  let qtdComAcesso = 0;

  if (espacos.length > 0) {
      espacos.forEach(e => {
          const fallbackUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(e.nome)}&background=08c068&color=1f1f1f&size=250&font-size=0.33`;
          const imgUrl = e.thumb ? `/uploads/${e.thumb}` : fallbackUrl;

          // Tratamento das permissões atuais
          const permAtuais = e.permissoes ? (typeof e.permissoes === 'string' ? e.permissoes.split(',') : e.permissoes) : roles.map(r => r.id);

          // Validação de acesso do utilizador logado
          const userRole = user.tipo_usuario || 'admin';
          const isOwnerOrAdmin = userRole === 'admin' ||
                                 (e.criador && e.criador === user.nome) ||
                                 (e.criado_por && e.criado_por === user.nome) ||
                                 (e.usuario_id && e.usuario_id == user.id);

          const hasAccess = isOwnerOrAdmin || permAtuais.includes(userRole) || permAtuais.includes('usr_' + user.id);
          if (hasAccess) qtdComAcesso++;

         // Os avatares online de cada workspace são renderizados em tempo real via Socket.IO

          const permissoesHtml = roles.map(r => {
              let isRoleChecked = permAtuais.includes(r.id);
              let isChecked = isRoleChecked ? 'checked' : '';
              let isDisabled = '';

              if (r.id === 'admin' || r.id === userRole) {
                  isChecked = 'checked';
                  isDisabled = 'disabled';
                  isRoleChecked = true;
              }

              // Filtra os usuários que pertencem a esta hierarquia
              const roleUsers = usuarios.filter(u => u.tipo_usuario === r.id);
              let usersHtml = '';

              if (roleUsers.length > 0) {
                  usersHtml = `
                  <div class="collapse mt-2 mb-1 ps-3 ms-1 border-start border-secondary" id="collapse_${e.id}_${r.id}">
                      ${roleUsers.map(u => {
                          const userKey = 'usr_' + u.id;
                          let hasExplicitAccess = permAtuais.includes(userKey);
                          let isUserChecked = hasExplicitAccess || isRoleChecked ? 'checked' : '';
                          let isUserDisabled = (r.id === 'admin' || u.id === user.id || isRoleChecked) ? 'disabled' : '';

                          return `
                          <div class="form-check form-switch mb-1 d-flex align-items-center gap-2">
                              <input class="form-check-input cursor-pointer m-0 border-custom shadow-sm user-cb-${e.id}-${r.id}"
                                  type="checkbox"
                                  id="perm_${e.id}_${userKey}"
                                  data-explicit="${hasExplicitAccess}"
                                  onchange="salvarPermissaoEspaco('${e.id}', '${userKey}', this.checked)"
                                  ${isUserChecked} ${isUserDisabled}
                                  style="width: 24px; height: 12px;">
                              <label class="form-check-label text-muted cursor-pointer m-0 text-truncate" for="perm_${e.id}_${userKey}" style="font-size: 0.75rem; max-width: 130px;" title="${escapeAttr(u.nome)}">${u.nome}</label>
                          </div>`;
                      }).join('')}
                  </div>`;
              }

              return `
              <li class="px-2 py-1" onclick="event.stopPropagation();">
                  <div class="d-flex justify-content-between align-items-center">
                      <div class="form-check form-switch mb-0 d-flex align-items-center gap-2">
                          <input class="form-check-input cursor-pointer m-0 border-custom shadow-sm" type="checkbox" id="perm_${e.id}_${r.id}" onchange="salvarPermissaoEspaco('${e.id}', '${r.id}', this.checked)" ${isChecked} ${isDisabled} style="width: 28px; height: 14px;">
                          <label class="form-check-label text-white cursor-pointer fw-medium m-0" for="perm_${e.id}_${r.id}" style="font-size: 0.8rem;">${r.label}</label>
                      </div>
                      ${roleUsers.length > 0 ? `
                      <button class="btn btn-sm text-muted p-0 ms-2" type="button" data-bs-toggle="collapse" data-bs-target="#collapse_${e.id}_${r.id}" aria-expanded="false" onclick="event.stopPropagation();">
                          <i class="ph-bold ph-caret-down" style="font-size: 0.8rem;"></i>
                      </button>
                      ` : ''}
                  </div>
                  ${usersHtml}
              </li>`;
          }).join('');

          let dropdownPermissoes = '';
          if (isOwnerOrAdmin) {
              dropdownPermissoes = `
              <div class="dropdown" onclick="event.stopPropagation();">
                  <button class="btn btn-sm btn-outline-secondary border-custom text-light shadow-sm py-1 px-2 tour-card-config" type="button" data-bs-toggle="dropdown" aria-expanded="false" data-bs-auto-close="outside" data-bs-popper-config='{"placement":"bottom-start", "strategy":"fixed"}' title="Permissões de Acesso">
                      <i class="ph-bold ph-gear" style="font-size:1rem;"></i>
                  </button>
                  <ul class="dropdown-menu dropdown-menu-dark shadow-lg p-2 border-custom mt-1" style="background-color: #202020; min-width: 240px; max-height: 350px; overflow-y: auto; z-index: 1060; border-radius: 8px;">
                      <li class="px-2 pb-2 border-bottom border-custom mb-2">
                          <span class="text-white-50" style="font-size: 0.75rem; font-weight: bold;"><i class="ph-bold ph-eye me-1"></i> Visibilidade e Usuários</span>
                      </li>
                      ${permissoesHtml}
                  </ul>
              </div>
              `;
          }

          // === TEMPLATE: CARD GRID ===
          cardsHtml += `
          <div class="col espaco-card-item">
              <div class="card erp-card bg-custom-darker border-custom shadow-sm h-100 ${hasAccess ? 'transition-hover' : ''}"
                   style="${hasAccess ? 'cursor: pointer;' : 'cursor: not-allowed; opacity: 0.6;'} overflow: visible; position: relative;"
                   ${hasAccess ? `onclick="window.location.href='/kanban?espaco_id=${e.id}'"` : ''}
                   title="${hasAccess ? `Acessar o quadro Kanban: ${escapeAttr(e.nome)}` : 'Acesso Restrito'}">

                  <div class="position-relative tour-card-img" style="height: 105px; background-color: #262626; border-radius: 7px 7px 0 0; overflow: hidden;">
                      <img src="${imgUrl}" alt="${escapeAttr(e.nome)}" class="w-100 h-100 ws-card-thumb" style="object-fit: cover; filter: brightness(${hasAccess ? '0.84' : '0.4'});">

                      ${!hasAccess ? `
                      <div class="position-absolute top-0 start-0 w-100 h-100 d-flex justify-content-center align-items-center" style="background-color: rgba(0,0,0,0.5); z-index: 5;">
                          <i class="ph-fill ph-lock-key text-white-50" style="font-size: 2.2rem;"></i>
                      </div>
                      ` : ''}

                      <div class="position-absolute top-0 end-0 m-1" style="z-index: 10;">
                          <span class="badge bg-custom-darker border border-custom text-white-50 shadow-sm" style="font-size: 0.56rem; padding: 3px 6px;"><i class="ph-fill ph-kanban text-accent me-1"></i> Kanban</span>
                      </div>
                  </div>

                  <div class="card-body p-2 d-flex flex-column">
                      <h6 class="fw-bold text-white mb-1 text-truncate" style="font-size: 0.84rem;">${e.nome}</h6>
                      <p class="text-muted mb-2 text-truncate" style="font-size: 0.7rem;">${e.descricao || '<em class="opacity-50">Sem descrição detalhada</em>'}</p>

                      <div class="mt-auto pt-2 border-top border-custom d-flex justify-content-between align-items-center gap-1">
                          <div class="d-flex align-items-center gap-1 min-w-0">
                              ${dropdownPermissoes}
                              ${hasAccess ? `
                              <div class="d-flex align-items-center ms-1 ws-card-online-slot" data-ws-online-slot="${e.id}" data-ws-slot-mode="grid"></div>
                              ` : ''}
                          </div>

                          ${hasAccess ? `
                          <div class="btn-group tour-card-acoes bg-custom-darker rounded flex-shrink-0">
                              <button class="btn btn-sm btn-outline-secondary border-custom text-warning shadow-sm" onclick="event.stopPropagation(); abrirModalEditarEspaco('${e.id}')" title="Editar">
                                  <i class="ph-bold ph-pencil-simple"></i>
                              </button>
                              <button class="btn btn-sm btn-outline-secondary border-custom text-danger shadow-sm ms-1" onclick="event.stopPropagation(); abrirModalExcluirEspaco('${e.id}', '${e.nome.replace(/'/g, "\\'")}')" title="Excluir">
                                  <i class="ph-bold ph-trash"></i>
                              </button>
                          </div>
                          ` : ''}
                      </div>
                  </div>
              </div>
          </div>
          `;

          // === TEMPLATE: LISTA COMPACTA ===
          listHtml += `
          <div class="card erp-card bg-custom-darker border-custom shadow-sm mb-2 ${hasAccess ? 'transition-hover' : ''}"
               style="${hasAccess ? 'cursor: pointer;' : 'cursor: not-allowed; opacity: 0.6;'} overflow: visible;"
               ${hasAccess ? `onclick="window.location.href='/kanban?espaco_id=${e.id}'"` : ''}>

              <div class="card-body p-2 px-3 d-flex align-items-center flex-wrap flex-md-nowrap gap-3">

                  <div class="flex-shrink-0 position-relative" style="width: 52px; height: 52px; border-radius: 6px; overflow: hidden; border: 1px solid rgba(255,255,255,0.1);">
                      <img src="${imgUrl}" alt="${escapeAttr(e.nome)}" class="w-100 h-100" style="object-fit: cover; filter: brightness(${hasAccess ? '0.84' : '0.4'});">
                      ${!hasAccess ? `
                      <div class="position-absolute top-0 start-0 w-100 h-100 d-flex justify-content-center align-items-center" style="background-color: rgba(0,0,0,0.5);">
                          <i class="ph-fill ph-lock-key text-white-50" style="font-size: 1.2rem;"></i>
                      </div>
                      ` : ''}
                  </div>

                  <div class="flex-grow-1 overflow-hidden" style="min-width: 150px;">
                      <h6 class="fw-bold text-white mb-0 text-truncate" style="font-size: 0.9rem;">${e.nome}</h6>
                      <p class="text-muted mb-0 text-truncate" style="font-size: 0.75rem;">${e.descricao || '<em class="opacity-50">Sem descrição detalhada</em>'}</p>
                  </div>

                  ${hasAccess ? `
                  <div class="d-none align-items-center justify-content-center px-3 border-start border-end border-custom flex-shrink-0 ws-list-online-wrapper" data-ws-online-wrapper="${e.id}" style="min-width: 110px;">
                      <div class="d-flex align-items-center ws-card-online-slot" data-ws-online-slot="${e.id}" data-ws-slot-mode="list"></div>
                  </div>
                  ` : ''}

                  <div class="d-flex align-items-center gap-2 ms-auto flex-shrink-0">
                      ${dropdownPermissoes}

                      ${hasAccess ? `
                      <div class="btn-group">
                          <button class="btn btn-sm btn-outline-secondary border-custom text-warning shadow-sm py-1 px-2" onclick="event.stopPropagation(); abrirModalEditarEspaco('${e.id}')" title="Editar">
                              <i class="ph-bold ph-pencil-simple" style="font-size:1rem;"></i>
                          </button>
                          <button class="btn btn-sm btn-outline-secondary border-custom text-danger shadow-sm py-1 px-2 ms-1" onclick="event.stopPropagation(); abrirModalExcluirEspaco('${e.id}', '${e.nome.replace(/'/g, "\\'")}')" title="Excluir">
                              <i class="ph-bold ph-trash" style="font-size:1rem;"></i>
                          </button>
                      </div>
                      ` : ''}
                  </div>
              </div>
          </div>
          `;
      });
  } else {
      const emptyStateHtml = `
        <div class="col-12 text-center text-muted py-5 text-center-empty w-100" style="flex: 0 0 100%; width: 100%;">
            <i class="ph-fill ph-squares-four opacity-25 mb-3 d-block" style="font-size: 4rem;"></i>
            <span style="font-size: 0.85rem;">Nenhum Workspace criado.<br>Crie um novo Workspace para gerenciar os seus quadros Kanban.</span>
        </div>
      `;
      cardsHtml = emptyStateHtml;
      listHtml = emptyStateHtml;
  }

  // =========================================================================
  // GERAÇÃO DOS MODAIS DE EDIÇÃO
  // =========================================================================
  const modaisEdicao = espacos.map(e => {
      const fallbackUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(e.nome)}&background=08c068&color=1f1f1f&size=250&font-size=0.33`;
      const imgUrl = e.thumb ? `/uploads/${e.thumb}` : fallbackUrl;

      return `
      <div class="modal fade" id="editarEspacoModal${e.id}" tabindex="-1" data-bs-backdrop="static">
          <div class="modal-dialog modal-dialog-centered">
              <form method="POST" action="/espacos-trabalho/editar/${e.id}" enctype="multipart/form-data" class="modal-content erp-modal shadow-lg" onsubmit="prepararSubmissaoSimples(event, this, 'Espaço Atualizado!')">
                  <div class="modal-header">
                      <h6 class="modal-title fw-bold text-white" style="font-size: 0.85rem;"><i class="ph-fill ph-pencil-simple me-2 text-warning"></i> Editar Espaço de Trabalho</h6>
                      <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                  </div>
                  <div class="modal-body text-sm p-4 bg-custom-dark">
                      <div class="row g-3">
                          <div class="col-12 text-center mb-2">
                              <label class="form-label text-muted fw-bold d-block" style="font-size:0.75rem;">Capa (Thumb)</label>
                              <div class="image-upload-wrapper mx-auto shadow-sm border border-custom bg-custom-darker position-relative" style="width: 100%; max-width: 250px; height: 120px; border-radius: 6px; overflow: hidden; cursor: pointer;" onclick="document.getElementById('uploadThumbEdit${e.id}').click()">
                                  <img id="previewThumbEdit${e.id}" src="${imgUrl}" class="w-100 h-100" style="object-fit: cover; filter: brightness(0.8);">
                                  <div class="position-absolute top-50 start-50 translate-middle text-white bg-dark bg-opacity-75 px-3 py-1 rounded shadow-sm opacity-hover" style="font-size: 0.75rem; font-weight: bold;"><i class="ph-fill ph-camera me-1"></i> Alterar Capa</div>
                              </div>
                              <input type="file" name="thumb" id="uploadThumbEdit${e.id}" class="d-none" accept="image/*" onchange="previewImage(this, 'previewThumbEdit${e.id}')">
                          </div>

                          <div class="col-12">
                              <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Nome do Espaço *</label>
                              <input type="text" name="nome" class="form-control form-control-sm shadow-sm" value="${escapeAttr(e.nome)}" required>
                          </div>

                          <div class="col-12">
                              <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Descrição (Opcional)</label>
                              <textarea name="descricao" class="form-control form-control-sm shadow-sm" rows="3" placeholder="Breve descrição do projeto ou setor...">${e.descricao || ''}</textarea>
                          </div>
                      </div>
                  </div>
                  <div class="modal-footer d-flex flex-nowrap gap-2">
                      <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
                      <button type="submit" class="btn btn-sm btn-primary fw-bold text-dark w-100 shadow-sm"><i class="ph-bold ph-floppy-disk me-1"></i> Salvar Alterações</button>
                  </div>
              </form>
          </div>
      </div>
      `;
  }).join("");

  return `
  <!DOCTYPE html>
  <html lang="pt-br">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>Espaços de Trabalho | Ecoflow</title>
    <link rel="icon" type="image/x-icon" href="/img/favicon.ico">
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
    <script src="https://unpkg.com/@phosphor-icons/web"></script>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">

    <script>
      // =======================================================================
      // ANTI-FLICKER: Aplica a preferência de View antes da renderização da página
      // =======================================================================
      const VIEW_PREF_KEY = 'ecoflow_workspace_view_pref_${user.id}';
      const savedViewPref = localStorage.getItem(VIEW_PREF_KEY) || 'grid';
      document.documentElement.setAttribute('data-workspace-view', savedViewPref);
    </script>

    <style>
      /* Scrollbars Globais (Dark & Green) */
      ::-webkit-scrollbar { width: 5px; height: 5px; }
      ::-webkit-scrollbar-track { background: transparent; }
      ::-webkit-scrollbar-thumb { background: rgba(8, 192, 104, 0.3); border-radius: 10px; }
      ::-webkit-scrollbar-thumb:hover { background: rgba(8, 192, 104, 0.7); }
      html, body, .content, .modal-body, .offcanvas-body { scrollbar-width: thin; scrollbar-color: rgba(8, 192, 104, 0.3) transparent; }

      body {
          display: flex;
          height: 100vh;
          margin: 0;
          background-color: #1f1f1f;
          color: #ffffff;
          font-family: 'Segoe UI', sans-serif;
      }

      .sidebar { width: 240px; background-color: #1f1f1f; border-right: 1px solid rgba(255,255,255,0.05); color: white; padding: 20px; display: flex; flex-direction: column; }
      .content { flex: 1; padding: 0; overflow-y: auto; position: relative; background-color: #1f1f1f; }

      /* Tema Escuro Customizado */
      .bg-custom-dark { background-color: #262626 !important; }
      .bg-custom-darker { background-color: #202020 !important; }
      .border-custom { border-color: rgba(255,255,255,0.08) !important; border-width: 1px; }
      .text-accent { color: #08c068 !important; }

      /* Modificadores Bootstrap */
      .text-dark { color: #ffffff !important; }
      .text-muted { color: rgba(255,255,255,0.52) !important; }

      .btn-primary, .btn-success { background-color: #08c068; border-color: #08c068; color: #1f1f1f; }
      .btn-primary:hover, .btn-success:hover, .btn-primary:active, .btn-success:active { background-color: #06a055 !important; border-color: #06a055 !important; color: #ffffff !important; }
      .btn-outline-primary, .btn-outline-success { color: #08c068; border-color: #08c068; }
      .btn-outline-primary:hover, .btn-outline-success:hover { background-color: #08c068; color: #1f1f1f; border-color: #08c068; }

      .btn-outline-secondary { color: rgba(255,255,255,0.72); border-color: rgba(255,255,255,0.2); }
      .btn-outline-secondary:hover { background-color: rgba(255,255,255,0.1); color: #fff; border-color: rgba(255,255,255,0.35); }

      /* Inputs e Selects */
      .form-control, .form-select, .input-group-text { background-color: #1c1c1c; border: 1px solid rgba(255,255,255,0.11); color: #fff; font-size: 0.8rem; }
      .form-control:focus, .form-select:focus { background-color: #222222; border-color: #08c068; color: #fff; box-shadow: 0 0 0 0.2rem rgba(8, 192, 104, 0.22); }
      .form-control::placeholder { color: rgba(255,255,255,0.38); }

      /* =====================================================================
         HERO ANIMADO INFINITO EM PERSPECTIVA + PARALLAX + DEGRADÊ
      ===================================================================== */
      .workspaces-hero {
          position: sticky;
          top: 0;
          z-index: 1;
          min-height: 345px;
          overflow: hidden;
          padding: 22px 28px 66px 28px;
          display: flex;
          flex-direction: column;
          background: linear-gradient(
              180deg,
              #0b2b1d 0%,
              #10231b 38%,
              #17201c 72%,
              #1f1f1f 100%
          );
      }

      /* Camada do parallax das fileiras animadas */
      .workspaces-hero-bg {
          position: absolute;
          inset: 0;
          z-index: 1;
          overflow: hidden;
          pointer-events: none;
          will-change: transform;
      }

      /* Parede inclinada na mesma perspectiva dos quadros (deslizamento contínuo na diagonal) */
      .ws-marquee-wall {
          position: absolute;
          top: 50%;
          left: 50%;
          width: 170%;
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 16px;
          transform: translate(-50%, -50%) rotate(-10deg) skewX(24deg);
          transform-origin: center center;
          opacity: 0.72;
      }

      .ws-marquee-row {
          width: 100%;
          overflow: visible;
          display: flex;
      }

      .ws-marquee-track {
          display: flex;
          width: max-content;
          will-change: transform;
      }

      .ws-marquee-group {
          display: flex;
          gap: 16px;
          padding-right: 16px;
          flex-shrink: 0;
      }

      .ws-marquee-row.dir-left .ws-marquee-track {
          animation: wsMarqueeLeft 100s linear infinite;
      }

      .ws-marquee-row.dir-right .ws-marquee-track {
          animation: wsMarqueeRight 135s linear infinite;
      }

      .ws-marquee-row.dir-left-slow .ws-marquee-track {
          animation: wsMarqueeLeft 115s linear infinite;
      }

      @keyframes wsMarqueeLeft {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(-50%, 0, 0); }
      }

      @keyframes wsMarqueeRight {
          0% { transform: translate3d(-50%, 0, 0); }
          100% { transform: translate3d(0, 0, 0); }
      }

      .ws-marquee-card {
          width: 420px;
          aspect-ratio: 16 / 9;
          border-radius: 8px;
          overflow: hidden;
          background-color: #141414;
          border: 1px solid rgba(255, 255, 255, 0.14);
          box-shadow: 0 18px 36px rgba(0, 0, 0, 0.72);
          flex-shrink: 0;
      }

      .ws-marquee-card img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          filter: brightness(0.94) contrast(1.05);
      }

      /* Scrim de leitura + transição suave da animação para o fundo escuro */
      .workspaces-hero-scrim {
          position: absolute;
          inset: 0;
          z-index: 2;
          pointer-events: none;
          background:
              radial-gradient(circle at 82% 28%, rgba(8, 192, 104, 0.15) 0%, transparent 54%),
              linear-gradient(
                  90deg,
                  rgba(12, 18, 15, 0.92) 0%,
                  rgba(12, 18, 15, 0.64) 34%,
                  rgba(12, 18, 15, 0.14) 68%,
                  rgba(12, 18, 15, 0.42) 100%
              ),
              linear-gradient(
                  180deg,
                  rgba(10, 32, 22, 0.42) 0%,
                  rgba(15, 21, 18, 0.08) 42%,
                  rgba(31, 31, 31, 0.68) 82%,
                  #1f1f1f 100%
              );
      }

      .workspaces-hero-inner {
          position: relative;
          z-index: 3;
          width: 100%;
          flex: 1;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          will-change: transform, opacity;
      }

      .hero-title {
          font-size: clamp(1.75rem, 3vw, 2.5rem);
          font-weight: 800;
          letter-spacing: -0.6px;
          line-height: 1.1;
          color: #ffffff;
          text-shadow: 0 4px 18px rgba(0, 0, 0, 0.55);
      }

      .hero-subtitle {
          font-size: 0.82rem;
          color: rgba(255, 255, 255, 0.78);
          text-shadow: 0 2px 10px rgba(0, 0, 0, 0.6);
      }

      .hero-meta-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          margin-top: 14px;
      }

      .hero-pill {
          display: inline-flex;
          align-items: center;
          font-size: 0.74rem;
          font-weight: 600;
          padding: 5px 11px;
          border-radius: 6px;
          border: 1px solid rgba(255, 255, 255, 0.14);
          background: rgba(15, 19, 17, 0.62);
          color: #ffffff;
          backdrop-filter: blur(6px);
      }

      .hero-pill-accent {
          background: rgba(8, 192, 104, 0.18);
          border-color: rgba(8, 192, 104, 0.45);
          color: #7ef2b6;
      }

      /* Avatares de colaboradores online nos boards */
      .hero-online-wrap {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 3px 10px 3px 6px;
          border-radius: 999px;
          border: 1px solid rgba(8, 192, 104, 0.35);
          background: rgba(15, 19, 17, 0.68);
          backdrop-filter: blur(6px);
      }
      .hero-online-avatars {
          display: inline-flex;
          align-items: center;
      }
      .hero-online-item {
          position: relative;
          display: inline-flex;
          transition: transform 0.18s ease;
      }
      .hero-online-item:hover {
          transform: translateY(-2px);
          z-index: 20 !important;
      }
      .hero-online-avatar {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          object-fit: cover;
          border: 2px solid #18221e;
          background-color: #1f1f1f;
          display: block;
      }
      .hero-online-dot {
          position: absolute;
          bottom: 0;
          right: 0;
          width: 9px;
          height: 9px;
          border-radius: 50%;
          background-color: #08c068;
          border: 1.5px solid #151515;
          box-shadow: 0 0 6px rgba(8, 192, 104, 0.85);
      }
      .hero-online-extra {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          border: 2px solid #18221e;
          background-color: #222222;
          color: #7ef2b6;
          font-size: 0.65rem;
          font-weight: 700;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          margin-left: -8px;
      }
      .hero-online-label {
          font-size: 0.72rem;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.82);
          white-space: nowrap;
      }
      .ws-card-online-slot .hero-online-avatar,
      .ws-card-online-slot .hero-online-extra {
          border-color: #202020;
      }
      .ws-card-online-slot .hero-online-dot {
          border-color: #202020;
      }
      #espacosGrid .erp-card .btn-sm {
          padding: 3px 6px;
          line-height: 1;
      }
      #espacosGrid .erp-card .btn-sm i {
          font-size: 0.85rem !important;
      }
      #espacosGrid .ws-card-online-slot .hero-online-avatar,
      #espacosGrid .ws-card-online-slot .hero-online-extra {
          width: 24px;
          height: 24px;
          font-size: 0.6rem;
      }
      #espacosGrid .ws-card-online-slot .hero-online-dot {
          width: 7px;
          height: 7px;
      }

      /* Camada inferior que desliza por cima do Hero com degradê suave */
      .workspaces-body-sheet {
          position: relative;
          z-index: 10;
          background-color: #1f1f1f;
          margin-top: -26px;
          padding-top: 18px;
          min-height: calc(100vh - 300px);
      }

      .workspaces-body-sheet::before {
          content: "";
          position: absolute;
          left: 0;
          right: 0;
          bottom: 100%;
          height: 86px;
          background: linear-gradient(
              180deg,
              rgba(31, 31, 31, 0) 0%,
              rgba(31, 31, 31, 0.36) 38%,
              rgba(31, 31, 31, 0.82) 74%,
              #1f1f1f 100%
          );
          pointer-events: none;
          z-index: 10;
      }

      .workspaces-body-container {
          position: relative;
          z-index: 11;
          padding: 0 24px 32px 24px;
      }

      /* ERP Cards */
      .erp-card { border-radius: 8px; transition: border-color 0.2s ease, box-shadow 0.2s ease; overflow: visible !important; border: 1px solid rgba(255,255,255,0.06); background-color: #202020; }
      .transition-hover:hover { border-color: rgba(8, 192, 104, 0.38) !important; box-shadow: 0 8px 20px rgba(0,0,0,0.35) !important; }
      .ws-card-thumb { transition: filter 0.22s ease; }
      .transition-hover:hover .ws-card-thumb { filter: brightness(0.95) !important; }
      .opacity-hover { opacity: 0; transition: opacity 0.3s ease; }
      .image-upload-wrapper:hover .opacity-hover { opacity: 1; }

      /* Modals (Padrão sólido sem degradê + bordas 8px) */
      .erp-modal { border-radius: 8px; border: 1px solid rgba(255,255,255,0.1); background-color: #262626; color: #fff; box-shadow: 0 16px 40px rgba(0,0,0,0.6); overflow: hidden; }
      .erp-modal .modal-header { padding: 14px 20px; border-bottom: 1px solid rgba(255,255,255,0.08); background-color: #1f1f1f !important; }
      .erp-modal .modal-footer { padding: 12px 20px; border-top: 1px solid rgba(255,255,255,0.08); background-color: #1f1f1f !important; }

      /* LÓGICA DE VIEW ATIVA PELO CSS */
      html[data-workspace-view="list"] #espacosGrid { display: none !important; }
      html[data-workspace-view="list"] #espacosList { display: flex !important; }

      html[data-workspace-view="grid"] #espacosGrid { display: flex !important; }
      html[data-workspace-view="grid"] #espacosList { display: none !important; }

      /* ANIMAÇÕES GLOBAIS (TOASTS E MODAIS) */
      .toast { transform: translateX(120%); transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1), opacity 0.4s ease !important; }
      .toast.showing, .toast.show { transform: translateX(0); }
      .modal.fade .modal-dialog { transform: scale(0.92) translateY(20px); transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1) !important; }
      .modal.show .modal-dialog { transform: scale(1) translateY(0); }

      .toast-timer { height: 4px; background: #08c068; width: 100%; position: absolute; bottom: 0; left: 0; transform-origin: left; }
      @keyframes shrinkToast { from { width: 100%; } to { width: 0%; } }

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
          background-color: rgba(15, 19, 17, 0.58);
          color: rgba(255,255,255,0.78);
          border: 1px solid rgba(255,255,255,0.16);
          border-radius: 6px;
          padding: 4px 10px;
          font-size: 0.76rem;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          backdrop-filter: blur(6px);
          transition: color 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
      }
      .btn-ajuda-inline:hover { color: #08c068; border-color: rgba(8, 192, 104, 0.55); }
      .btn-ajuda-inline:active { transform: scale(0.96); }

      @media (max-width: 767.98px) {
          body { flex-direction: column; }
          .sidebar { display: none; }
          .content { width: 100%; padding: 0; }
          .workspaces-hero {
              position: relative;
              top: auto;
              min-height: 255px;
              padding: 16px 16px 44px 16px;
          }
          .ws-marquee-wall {
              width: 220%;
              gap: 12px;
              opacity: 0.52;
              transform: translate(-50%, -50%) rotate(-10deg) skewX(24deg);
          }
          .ws-marquee-card { width: 240px; }
          .ws-marquee-group { gap: 12px; padding-right: 12px; }
          .workspaces-hero-scrim {
              background:
                  linear-gradient(
                      180deg,
                      rgba(10, 30, 21, 0.65) 0%,
                      rgba(12, 18, 15, 0.45) 45%,
                      rgba(31, 31, 31, 0.88) 84%,
                      #1f1f1f 100%
                  );
          }
          .hero-title { font-size: 1.45rem; }
          .hero-pill { font-size: 0.7rem; padding: 4px 9px; }
          .workspaces-body-sheet { margin-top: -14px; padding-top: 12px; min-height: auto; }
          .workspaces-body-sheet::before { height: 48px; }
          .workspaces-body-container { padding: 0 14px 24px 14px; }
      }
      .offcanvas { background-color: #1f1f1f !important; }
    </style>
  </head>
  <body>

    <div class="sidebar d-none d-md-flex">
      <div class="text-center mb-4 mt-2">
        <img src="/img/logo-branca.png" alt="Logo Ecoflow" class="img-fluid" style="max-width:130px;">
      </div>
      <div class="flex-grow-1">
        ${menuHTML}
      </div>
    </div>

    <div class="offcanvas offcanvas-start text-white" tabindex="-1" id="sidebarMenu">
      <div class="offcanvas-header border-bottom border-custom">
        <h5 class="offcanvas-title ms-2" style="font-size: 0.9rem;"><i class="ph-bold ph-list text-muted me-2"></i> Menu</h5>
        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="offcanvas"></button>
      </div>
      <div class="offcanvas-body">
        <div class="text-center mb-4 mt-2"><img src="/img/logo.png" alt="Logo" class="img-fluid" style="max-width:140px;"></div>
        ${menuHTML}
        <hr class="border-custom mt-4">
        <a href="/logout" class="text-danger mt-2" style="font-size: 0.85rem;"><i class="ph-bold ph-sign-out me-2"></i>Sair do Sistema</a>
      </div>
    </div>

    <div class="content">
      <!-- HERO ANIMADO COM IMAGENS EM PERSPECTIVA + PARALLAX -->
      <section class="workspaces-hero">
        <div class="workspaces-hero-bg" aria-hidden="true">
          <div class="ws-marquee-wall">
            <div class="ws-marquee-row dir-left">
              <div class="ws-marquee-track">
                <div class="ws-marquee-group">${heroRow1Html}</div>
                <div class="ws-marquee-group">${heroRow1Html}</div>
              </div>
            </div>
            <div class="ws-marquee-row dir-right">
              <div class="ws-marquee-track">
                <div class="ws-marquee-group">${heroRow2Html}</div>
                <div class="ws-marquee-group">${heroRow2Html}</div>
              </div>
            </div>
            <div class="ws-marquee-row dir-left-slow">
              <div class="ws-marquee-track">
                <div class="ws-marquee-group">${heroRow3Html}</div>
                <div class="ws-marquee-group">${heroRow3Html}</div>
              </div>
            </div>
          </div>
        </div>
        <div class="workspaces-hero-scrim"></div>

        <div class="workspaces-hero-inner">
          <div class="d-flex align-items-center justify-content-between gap-2">
            <div>
              <button class="btn btn-sm btn-outline-secondary border-custom d-md-none" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebarMenu" id="btn-tour-menu" style="background: rgba(0,0,0,0.45);">
                <i class="ph-bold ph-list text-white"></i>
              </button>
            </div>
            <button type="button" class="btn-ajuda-inline" id="btnAjudaTour" onclick="toggleTourMode()" title="Como funciona esta tela?">
              <i class="ph-fill ph-question"></i> <span class="d-none d-sm-inline">Ajuda</span>
            </button>
          </div>

          <div class="mt-auto pt-4 pt-md-5">
            <h1 class="hero-title mb-1">Workspaces</h1>
            <p class="hero-subtitle mb-0">Organize os quadros Kanban por projetos ou setores</p>

            <div class="hero-meta-bar">
              <span class="hero-pill hero-pill-accent">
                <i class="ph-fill ph-squares-four me-1"></i> ${espacos.length} workspace(s)
              </span>
              <span class="hero-pill">
                <i class="ph-bold ph-lock-open me-1 text-accent"></i> ${qtdComAcesso} liberado(s) para você
              </span>
              <div id="boardsOnlineContainer" class="d-inline-flex align-items-center">
                <span class="hero-pill text-white-50">
                  <span class="rounded-circle me-2" style="width: 7px; height: 7px; background-color: rgba(255,255,255,0.3); display: inline-block;"></span>
                  Nenhum online nos boards
                </span>
              </div>
            </div>

            <div class="d-flex align-items-center flex-wrap gap-2 mt-3">
              <button class="btn btn-sm btn-success fw-bold shadow-sm text-dark px-3 py-2 d-inline-flex align-items-center" style="font-size: 0.8rem;" data-bs-toggle="modal" data-bs-target="#novoEspacoModal" id="btn-tour-criar">
                <i class="ph-bold ph-plus me-1"></i> Criar Workspace
              </button>

              <!-- BOTÕES DE ALTERNAR VIEW -->
              <div class="btn-group shadow-sm border border-custom rounded" role="group" id="btn-tour-view" style="background: rgba(15, 19, 17, 0.62); backdrop-filter: blur(6px);">
                <input type="radio" class="btn-check" name="btnradio_view_ws" id="view_grid" autocomplete="off" onchange="toggleWorkspaceView('grid')">
                <label class="btn btn-sm btn-outline-secondary text-white border-0 py-2 px-3" for="view_grid" title="Visualização em Grade"><i class="ph-fill ph-grid-four"></i></label>

                <input type="radio" class="btn-check" name="btnradio_view_ws" id="view_list" autocomplete="off" onchange="toggleWorkspaceView('list')">
                <label class="btn btn-sm btn-outline-secondary text-white border-0 py-2 px-3" for="view_list" title="Visualização em Lista"><i class="ph-bold ph-list-dashes"></i></label>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- CONTAINERS ABAIXO (SOBREPÕEM O HERO COM DEGRADÊ SUAVE) -->
      <div class="workspaces-body-sheet">
        <div class="workspaces-body-container">
          <!-- CONTAINER GRID -->
          <div class="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-4 row-cols-xl-5 g-3 view-container" id="espacosGrid">
            ${cardsHtml}
          </div>

          <!-- CONTAINER LISTA -->
          <div class="flex-column view-container" id="espacosList">
            ${listHtml}
          </div>
        </div>
      </div>
    </div>

    <div class="modal fade" id="novoEspacoModal" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered">
        <form method="POST" action="/espacos-trabalho/novo" enctype="multipart/form-data" class="modal-content erp-modal shadow-lg" onsubmit="prepararSubmissaoSimples(event, this, 'Espaço Criado com Sucesso!')">
          <div class="modal-header text-white">
            <h6 class="modal-title fw-bold" style="font-size: 0.85rem;"><i class="ph-fill ph-folder-plus text-accent me-2"></i> Criar Workspace</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body text-sm p-4 bg-custom-dark">
            <div class="row g-3">
                <div class="col-12 text-center mb-2">
                    <label class="form-label text-muted fw-bold d-block" style="font-size:0.75rem;">Capa (Thumb)</label>
                    <div class="image-upload-wrapper mx-auto shadow-sm border border-custom bg-custom-darker position-relative" style="width: 100%; max-width: 250px; height: 120px; border-radius: 6px; overflow: hidden; cursor: pointer;" onclick="document.getElementById('uploadThumbNovo').click()">
                        <img id="previewThumbNovo" src="https://ui-avatars.com/api/?name=Projeto&background=222&color=08c068&size=250&font-size=0.25" class="w-100 h-100" style="object-fit: cover; filter: brightness(0.8);">
                        <div class="position-absolute top-50 start-50 translate-middle text-white bg-dark bg-opacity-75 px-3 py-1 rounded shadow-sm opacity-hover" style="font-size: 0.75rem; font-weight: bold;"><i class="ph-bold ph-camera me-1"></i> Adicionar Capa</div>
                    </div>
                    <input type="file" name="thumb" id="uploadThumbNovo" class="d-none" accept="image/*" onchange="previewImage(this, 'previewThumbNovo')">
                </div>

                <div class="col-12">
                  <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Nome do Workspace *</label>
                  <input type="text" name="nome" class="form-control form-control-sm shadow-sm" required placeholder="Ex: Produção de Inverno">
                </div>

                <div class="col-12">
                  <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Descrição (Opcional)</label>
                  <textarea name="descricao" class="form-control form-control-sm shadow-sm" rows="3" placeholder="Breve descrição do projeto ou setor..."></textarea>
                </div>
            </div>
          </div>
          <div class="modal-footer d-flex flex-nowrap gap-2">
            <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-success fw-bold text-dark w-100 shadow-sm"><i class="ph-bold ph-check me-1"></i> Criar Workspace</button>
          </div>
        </form>
      </div>
    </div>

    ${modaisEdicao}

    <div class="modal fade" id="modalExcluirEspaco" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-sm modal-dialog-centered">
        <div class="modal-content erp-modal shadow-lg">
          <form id="formExcluirEspaco" method="POST" action="" onsubmit="prepararSubmissaoSimples(event, this, 'Workspace Excluído!')">
            <div class="modal-body text-center p-4 bg-custom-darker">
              <i class="ph-fill ph-warning-circle text-danger mb-3" style="font-size: 3.5rem;"></i>
              <h6 class="mb-2 fw-bold text-white">Excluir Workspace?</h6>
              <p class="text-muted mb-0" style="font-size:0.8rem;">Deseja excluir o Workspace <b id="nomeEspacoExcluir" class="text-white"></b>? <b>TODOS</b> os quadros Kanban, cartões e anexos vinculados a ele serão perdidos permanentemente.</p>
            </div>
            <div class="modal-footer justify-content-center border-0 d-flex flex-nowrap gap-2">
              <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
              <button type="submit" class="btn btn-sm btn-danger fw-bold w-100 shadow-sm">Sim, Excluir</button>
            </div>
          </form>
        </div>
      </div>
    </div>

    <div class="toast-container position-fixed bottom-0 end-0 p-4" style="z-index: 3000;">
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

    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
    <script src="/socket.io/socket.io.js"></script>
    ${termosHTML}

    <script>
      // =======================================================================
      // COLABORADORES ONLINE NOS BOARDS KANBAN (TEMPO REAL)
      // =======================================================================
      const usuariosFotosCache = ${usuariosOnlineCacheJson};
      const espacosMapaCache = ${espacosMapaJson};
      let ultimosOnlineBoards = [];
      let wsSocket = null;

      function escapeAttrFront(str) {
          return String(str || '')
              .replace(/&/g, '&amp;')
              .replace(/"/g, '&quot;')
              .replace(/'/g, '&#39;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;');
      }

      function obterFotoColaboradorBoard(nome, fotoDireta) {
          const fallback = 'https://ui-avatars.com/api/?name=' + encodeURIComponent(nome || 'U') + '&background=1f1f1f&color=08c068&bold=true&size=64';
          if (fotoDireta) {
              const srcDireta = fotoDireta.startsWith('http') || fotoDireta.startsWith('/') ? fotoDireta : '/uploads/' + fotoDireta;
              return { src: srcDireta, fallback };
          }
          const alvo = String(nome || '').trim().toLowerCase();
          const encontrado = usuariosFotosCache.find(u => u && u.nome && u.nome.trim().toLowerCase() === alvo);
          if (encontrado && encontrado.foto) {
              const src = encontrado.foto.startsWith('http') || encontrado.foto.startsWith('/') ? encontrado.foto : '/uploads/' + encontrado.foto;
              return { src, fallback };
          }
          return { src: fallback, fallback };
      }

      function obterNomeEspacoPorId(espacoId) {
          if (!espacoId) return '';
          const esp = espacosMapaCache.find(e => String(e.id) === String(espacoId));
          return esp ? esp.nome : '';
      }

      function montarHtmlAvataresOnline(listaUsuarios, maxShow, textoTooltipFn) {
          let html = '';
          listaUsuarios.slice(0, maxShow).forEach((u, index) => {
              const fotoObj = obterFotoColaboradorBoard(u.nome, u.foto);
              const titleText = escapeAttrFront(textoTooltipFn(u));

              html +=
                  '<div class="hero-online-item" style="margin-left: ' + (index === 0 ? '0' : '-8px') + '; z-index: ' + (maxShow - index) + ';" title="' + titleText + '">' +
                      '<img src="' + escapeAttrFront(fotoObj.src) + '" data-fallback="' + escapeAttrFront(fotoObj.fallback) + '" alt="' + escapeAttrFront(u.nome) + '" class="hero-online-avatar shadow-sm" onerror="this.onerror=null; this.src=this.dataset.fallback;">' +
                      '<span class="hero-online-dot"></span>' +
                  '</div>';
          });

          if (listaUsuarios.length > maxShow) {
              const extras = listaUsuarios.slice(maxShow).map(u => u.nome).join(', ');
              html +=
                  '<div class="hero-online-extra shadow-sm" title="' + escapeAttrFront('Também online: ' + extras) + '">+' + (listaUsuarios.length - maxShow) + '</div>';
          }
          return html;
      }

      function renderizarOnlineNosCards(listaBruta) {
          const mapaPorWorkspace = new Map();

          (listaBruta || []).forEach(u => {
              if (!u || !u.nome || u.online === false || !u.espaco_id) return;
              const wsId = String(u.espaco_id);
              const chaveUser = String(u.nome).trim().toLowerCase();

              if (!mapaPorWorkspace.has(wsId)) {
                  mapaPorWorkspace.set(wsId, new Map());
              }
              const mapaUsersWs = mapaPorWorkspace.get(wsId);
              if (!mapaUsersWs.has(chaveUser)) {
                  mapaUsersWs.set(chaveUser, { nome: u.nome, foto: u.foto || null });
              }
          });

          document.querySelectorAll('[data-ws-online-slot]').forEach(slot => {
              const wsId = String(slot.dataset.wsOnlineSlot || '');
              const modo = slot.dataset.wsSlotMode || 'grid';
              const usuariosWs = mapaPorWorkspace.has(wsId) ? Array.from(mapaPorWorkspace.get(wsId).values()) : [];

              if (usuariosWs.length === 0) {
                  slot.innerHTML = '';
                  if (modo === 'list') {
                      const wrapper = slot.closest('[data-ws-online-wrapper]');
                      if (wrapper) wrapper.classList.remove('d-lg-flex');
                  }
                  return;
              }

              slot.innerHTML = montarHtmlAvataresOnline(usuariosWs, 4, (u) => u.nome + ' • Online agora');

              if (modo === 'list') {
                  const wrapper = slot.closest('[data-ws-online-wrapper]');
                  if (wrapper) wrapper.classList.add('d-lg-flex');
              }
          });
      }

      function renderizarColaboradoresOnlineBoards(usersList) {
          ultimosOnlineBoards = Array.isArray(usersList) ? usersList : [];

          // 1. Atualiza o resumo geral no Hero
          const container = document.getElementById('boardsOnlineContainer');
          if (container) {
              const mapaUnicos = new Map();
              ultimosOnlineBoards.forEach(u => {
                  if (!u || !u.nome || u.online === false) return;
                  const chave = String(u.nome).trim().toLowerCase();
                  const nomeBoard = u.espaco_nome || obterNomeEspacoPorId(u.espaco_id);

                  if (!mapaUnicos.has(chave)) {
                      mapaUnicos.set(chave, {
                          nome: u.nome,
                          foto: u.foto || null,
                          boards: nomeBoard ? [nomeBoard] : []
                      });
                  } else {
                      const existente = mapaUnicos.get(chave);
                      if (nomeBoard && !existente.boards.includes(nomeBoard)) {
                          existente.boards.push(nomeBoard);
                      }
                  }
              });

              const listaOnline = Array.from(mapaUnicos.values());

              if (listaOnline.length === 0) {
                  container.innerHTML =
                      '<span class="hero-pill text-white-50">' +
                          '<span class="rounded-circle me-2" style="width: 7px; height: 7px; background-color: rgba(255,255,255,0.3); display: inline-block;"></span>' +
                          'Nenhum online nos boards' +
                      '</span>';
              } else {
                  const avatarsHtml = montarHtmlAvataresOnline(listaOnline, 5, (u) => {
                      const sufixoBoard = u.boards.length > 0 ? ' • Online em: ' + u.boards.join(', ') : ' • Online no board';
                      return u.nome + sufixoBoard;
                  });
                  const labelTexto = listaOnline.length === 1 ? '1 online nos boards' : listaOnline.length + ' online nos boards';

                  container.innerHTML =
                      '<div class="hero-online-wrap shadow-sm">' +
                          '<div class="hero-online-avatars">' + avatarsHtml + '</div>' +
                          '<span class="hero-online-label">' + labelTexto + '</span>' +
                      '</div>';
              }
          }

          // 2. Atualiza os avatares dentro de cada card/linha de workspace
          renderizarOnlineNosCards(ultimosOnlineBoards);
      }

      function initOnlineBoardsSocket() {
          if (typeof io !== 'function') return;
          if (!wsSocket) {
              wsSocket = io();
              wsSocket.on('kanban:all_online_users', (usersList) => {
                  renderizarColaboradoresOnlineBoards(usersList);
              });
              wsSocket.on('connect', () => {
                  wsSocket.emit('kanban:watch_all_workspaces');
              });
          }
          if (wsSocket.connected) {
              wsSocket.emit('kanban:watch_all_workspaces');
          }
      }

      // =======================================================================
      // ROLAGEM PARALLAX DO HERO
      // =======================================================================
      function initParallaxHero() {
          const contentEl = document.querySelector('.content');
          if (!contentEl) return;

          let ticking = false;
          const aplicarParallax = () => {
              ticking = false;
              const hero = contentEl.querySelector('.workspaces-hero');
              const heroInner = contentEl.querySelector('.workspaces-hero-inner');
              const heroBg = contentEl.querySelector('.workspaces-hero-bg');
              if (!hero || !heroInner) return;

              if (window.innerWidth < 768) {
                  heroInner.style.transform = '';
                  heroInner.style.opacity = '';
                  if (heroBg) heroBg.style.transform = '';
                  return;
              }

              const scrollTop = contentEl.scrollTop;
              const heroHeight = hero.offsetHeight || 345;
              const progress = Math.min(1, Math.max(0, scrollTop / heroHeight));

              heroInner.style.transform =
                  'translate3d(0, ' + Math.round(-scrollTop * 0.22) + 'px, 0) scale(' + (1 - progress * 0.04).toFixed(4) + ')';
              heroInner.style.opacity = Math.max(0.12, 1 - progress * 0.85).toFixed(3);

              if (heroBg) {
                  heroBg.style.transform =
                      'translate3d(0, ' + Math.round(scrollTop * 0.14) + 'px, 0) scale(' + (1 + progress * 0.05).toFixed(4) + ')';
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
              window.addEventListener('resize', aplicarParallax, { passive: true });
          }

          aplicarParallax();
      }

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
          if (contentEl) {
              contentEl.scrollTop = 0;
              initParallaxHero();
          }

          // Prepara IDs dos primeiros cards
          const primeiroCardConfig = document.querySelector('.tour-card-config');
          if (primeiroCardConfig) primeiroCardConfig.id = 'tour-primeiro-card';

          const primeiroCardAcoes = document.querySelector('.tour-card-acoes');
          if (primeiroCardAcoes) primeiroCardAcoes.id = 'tour-primeiro-card-acoes';

          const primeiroCardImg = document.querySelector('.tour-card-img');
          if (primeiroCardImg) primeiroCardImg.id = 'tour-primeiro-card-img';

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
              { id: 'btn-tour-menu', title: 'Menu Lateral', content: 'Aceda aos outros módulos de gestão do Ecoflow por aqui.', placement: 'bottom' },
              { id: 'btn-tour-criar', title: 'Criar Workspace', content: 'Clique aqui para adicionar um novo Espaço de Trabalho e organizar os quadros Kanban.', placement: 'bottom' },
              { id: 'btn-tour-view', title: 'Visualização', content: 'Alterne a sua preferência de visualização entre Grade (Cartões grandes) ou Lista (Compacto).', placement: 'bottom' }
          ];

          if (document.getElementById('tour-primeiro-card-img')) {
              steps.push({ id: 'tour-primeiro-card-img', title: 'Acessar o Kanban', content: 'Clique em qualquer parte da capa do cartão para entrar no Quadro Kanban e gerir as tarefas.', placement: 'top' });
          }
          if (document.getElementById('tour-primeiro-card')) {
              steps.push({ id: 'tour-primeiro-card', title: 'Acessos e Visibilidade', content: 'Clique na engrenagem para definir que papéis ou colaboradores têm permissão para ver ou modificar este quadro.', placement: 'top' });
          }
          if (document.getElementById('tour-primeiro-card-acoes')) {
              steps.push({ id: 'tour-primeiro-card-acoes', title: 'Editar ou Excluir', content: 'Utilize estes botões para renomear, mudar a foto de capa ou excluir completamente um Workspace.', placement: 'top' });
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

          const heroParent = el.closest('.workspaces-hero');
          const sheetParent = el.closest('.workspaces-body-sheet');
          const cardParent = el.closest('.card');
          const contentEl = document.querySelector('.content');

          if (heroParent) {
              heroParent.classList.add('tour-highlight-parent');
              if (contentEl) {
                  contentEl.scrollTop = 0;
                  initParallaxHero();
              }
          }
          if (sheetParent) sheetParent.classList.add('tour-highlight-parent');
          if (cardParent) cardParent.classList.add('tour-highlight-parent');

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
          if (!heroParent) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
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
      // ALTERNADOR DE VIEW (GRID / LISTA) E SKELETON
      // =======================================================================
      function toggleWorkspaceView(mode) {
          if (document.documentElement.getAttribute('data-workspace-view') === mode) return;
          mostrarSkeletonGlobais(mode);
          setTimeout(() => {
              document.documentElement.setAttribute('data-workspace-view', mode);
              localStorage.setItem(VIEW_PREF_KEY, mode);
              ocultarSkeletonGlobais();
          }, 350);
      }

      function sincronizarBotoesView() {
          const currentView = document.documentElement.getAttribute('data-workspace-view') || 'grid';
          const btnList = document.getElementById('view_list');
          const btnGrid = document.getElementById('view_grid');
          if (currentView === 'list' && btnList) btnList.checked = true;
          if (currentView === 'grid' && btnGrid) btnGrid.checked = true;
      }

      window.addEventListener('DOMContentLoaded', () => {
          sincronizarBotoesView();
          initParallaxHero();
          initOnlineBoardsSocket();
      });

      function getAppleSpinner(scale = 1) {
          return \`<div class="apple-spinner" style="transform: scale(\${scale});">
                    <div></div><div></div><div></div><div></div><div></div><div></div>
                    <div></div><div></div><div></div><div></div><div></div><div></div>
                  </div>\`;
      }

      function gerarSkeletonCards(quantidade = 5) {
          let html = '';
          for(let i=0; i<quantidade; i++) {
              html += \`
              <div class="col">
                <div class="card erp-card bg-custom-darker border-custom shadow-sm border-0 h-100 p-0 d-flex flex-column align-items-center justify-content-center" style="min-height: 195px;">
                  \${getAppleSpinner(1)}
                  <span class="text-white-50 mt-2" style="font-size: 0.72rem; font-weight: 500;">Carregando...</span>
                </div>
              </div>\`;
          }
          return html;
      }

      function gerarSkeletonLista(quantidade = 4) {
          let html = '';
          for(let i=0; i<quantidade; i++) {
              html += \`
              <div class="card erp-card bg-custom-darker border-custom shadow-sm mb-2">
                <div class="card-body p-2 px-3 d-flex align-items-center justify-content-center" style="min-height: 68px;">
                  \${getAppleSpinner(0.8)}
                </div>
              </div>\`;
          }
          return html;
      }

      function mostrarSkeletonGlobais(forcedMode) {
          const grid = document.getElementById('espacosGrid');
          const list = document.getElementById('espacosList');
          const targetMode = forcedMode || document.documentElement.getAttribute('data-workspace-view') || 'grid';
          const emptyState = document.querySelector('.text-center-empty');

          if (emptyState) emptyState.style.display = 'none';

          if (grid) {
              if (!grid.hasAttribute('data-original-content')) grid.setAttribute('data-original-content', grid.innerHTML);
              grid.innerHTML = gerarSkeletonCards(5);
              grid.style.display = targetMode === 'grid' ? 'flex' : 'none';
          }

          if (list) {
              if (!list.hasAttribute('data-original-content')) list.setAttribute('data-original-content', list.innerHTML);
              list.innerHTML = gerarSkeletonLista(4);
              list.style.display = targetMode === 'list' ? 'flex' : 'none';
          }
      }

      function ocultarSkeletonGlobais() {
          const grid = document.getElementById('espacosGrid');
          const list = document.getElementById('espacosList');
          const emptyState = document.querySelector('.text-center-empty');

          if (grid && grid.hasAttribute('data-original-content')) {
              grid.innerHTML = grid.getAttribute('data-original-content');
              grid.removeAttribute('data-original-content');
          }
          if (list && list.hasAttribute('data-original-content')) {
              list.innerHTML = list.getAttribute('data-original-content');
              list.removeAttribute('data-original-content');
          }
          if (emptyState) emptyState.style.display = 'block';

          const savedView = document.documentElement.getAttribute('data-workspace-view') || 'grid';

          if (grid) grid.style.display = savedView === 'grid' ? 'flex' : 'none';
          if (list) list.style.display = savedView === 'list' ? 'flex' : 'none';

          sincronizarBotoesView();
          renderizarOnlineNosCards(ultimosOnlineBoards);
      }

      mostrarSkeletonGlobais();

      if (document.readyState === 'complete') {
          setTimeout(ocultarSkeletonGlobais, 100);
      } else {
          window.addEventListener('load', () => {
              ocultarSkeletonGlobais();
              initParallaxHero();
          });
      }

      // =======================================================================
      // SALVAR PERMISSÕES DE ACESSO AO WORKSPACE
      // =======================================================================
      async function salvarPermissaoEspaco(espacoId, papel, isChecked) {
          try {
              const formData = new URLSearchParams();
              formData.append('papel', papel);
              formData.append('ativo', isChecked ? '1' : '0');

              const response = await fetch('/espacos-trabalho/permissoes/' + espacoId, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                  body: formData.toString()
              });

              if(response.ok) {
                  mostrarToast('sucesso', 'Acesso Atualizado', 'A visibilidade do workspace foi alterada.');

                  if (!papel.startsWith('usr_')) {
                      const userCheckboxes = document.querySelectorAll('.user-cb-' + espacoId + '-' + papel);
                      userCheckboxes.forEach(cb => {
                          if (isChecked) {
                              cb.checked = true;
                              cb.disabled = true;
                          } else {
                              cb.disabled = false;
                              cb.checked = cb.getAttribute('data-explicit') === 'true';
                          }
                      });
                  } else {
                      const cbList = document.querySelectorAll('input[id^="perm_' + espacoId + '_' + papel + '"]');
                      cbList.forEach(cb => {
                          cb.setAttribute('data-explicit', isChecked ? 'true' : 'false');
                          cb.checked = isChecked;
                      });
                  }

              } else {
                  throw new Error('Erro na resposta do servidor');
              }
          } catch (e) {
              console.warn("Falha de conexão.");
              mostrarToast('erro', 'Erro de Servidor', 'Falha ao salvar permissões. Verifique a conexão.');
          }
      }

      // =======================================================================
      // FUNÇÃO GENÉRICA DE TOASTS E AUXILIARES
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

              const toast = new bootstrap.Toast(toastEl, {
                  autohide: true,
                  delay: 5000
              });

              toast.show();
          }
      }

      function previewImage(inputElement, imgId) {
          if (inputElement.files && inputElement.files[0]) {
              const reader = new FileReader();
              reader.onload = function(e) {
                  document.getElementById(imgId).src = e.target.result;
              }
              reader.readAsDataURL(inputElement.files[0]);
          }
      }

      function abrirModalExcluirEspaco(id, nome) {
          document.getElementById('nomeEspacoExcluir').innerText = nome;
          document.getElementById('formExcluirEspaco').action = '/espacos-trabalho/excluir/' + id;
          bootstrap.Modal.getOrCreateInstance(document.getElementById('modalExcluirEspaco')).show();
      }

      function abrirModalEditarEspaco(id) {
          bootstrap.Modal.getOrCreateInstance(document.getElementById('editarEspacoModal' + id)).show();
      }

      // =======================================================================
      // SUBMISSÃO AJAX SEM RECARREGAR A PÁGINA
      // =======================================================================
      let isSubmitting = false;

      async function prepararSubmissaoSimples(event, formElement, titleMsg) {
          if (event) event.preventDefault();
          if (!formElement.checkValidity()) {
              formElement.reportValidity();
              return;
          }
          if (isSubmitting) return;

          const modalEl = formElement.closest('.modal');
          if (modalEl) {
              const modal = bootstrap.Modal.getInstance(modalEl) || bootstrap.Modal.getOrCreateInstance(modalEl);
              modal.hide();
          }

          document.querySelectorAll('.modal-backdrop').forEach(b => b.remove());
          document.body.classList.remove('modal-open');
          document.body.style = '';

          mostrarSkeletonGlobais();
          isSubmitting = true;

          try {
              const formData = new FormData(formElement);

              const response = await fetch(formElement.action, {
                  method: formElement.method || 'POST',
                  body: formData
              });

              if (response.ok) {
                  const html = await response.text();
                  const parser = new DOMParser();
                  const doc = parser.parseFromString(html, 'text/html');

                  const oldContent = document.querySelector('.content');
                  const newContent = doc.querySelector('.content');
                  if (oldContent && newContent) {
                      oldContent.innerHTML = newContent.innerHTML;
                  }

                  const staticModals = ['novoEspacoModal', 'modalExcluirEspaco', 'sidebarMenu', 'modalInstrucoes', 'modalFotoPerfil', 'modalMeuPerfil', 'modalTermos'];
                  document.querySelectorAll('.modal').forEach(m => {
                      if (!staticModals.includes(m.id)) m.remove();
                  });
                  doc.querySelectorAll('.modal').forEach(m => {
                      if (!staticModals.includes(m.id)) document.body.appendChild(m.cloneNode(true));
                  });

                  formElement.reset();
                  const imgPreview = document.getElementById('previewThumbNovo');
                  if (imgPreview) {
                      imgPreview.src = 'https://ui-avatars.com/api/?name=Projeto&background=222&color=08c068&size=250&font-size=0.25';
                  }

                  sincronizarBotoesView();
                  initParallaxHero();
                  renderizarColaboradoresOnlineBoards(ultimosOnlineBoards);
                  mostrarToast('sucesso', 'Concluído!', titleMsg);

              } else {
                  mostrarToast('erro', 'Erro no Servidor', 'Os dados não puderam ser guardados.');
              }
          } catch (err) {
              console.error(err);
              mostrarToast('erro', 'Falha de Conexão', 'Verifique a internet e tente novamente.');
          } finally {
              isSubmitting = false;
              ocultarSkeletonGlobais();
          }
      }
    </script>
  </body>
  </html>
  `;
}

module.exports = espacosDeTrabalhoView;