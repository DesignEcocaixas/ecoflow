// views/diaristasView.js
const menuLateral = require("./menuLateral");
const termosComponent = require("./termosComponent");

function diaristasView(usuario, diaristas = [], pastas = [], filtros = {}, paginacao = {}, categoriasDiarias = []) {
  const user = usuario || { nome: "Usuário", tipo_usuario: "admin" };
  const termosHTML = termosComponent(usuario);
  const page = paginacao.page || 1;
  const totalPages = paginacao.totalPages || 1;

  const escapeHtmlAttr = (str) => {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  };

  const safeJsonScript = (obj) => JSON.stringify(obj).replace(/</g, "\\u003c");

  const fmtData = (d) => {
    try {
      if (!d) return "-";
      const dt = new Date(d);
      dt.setMinutes(dt.getMinutes() + dt.getTimezoneOffset());
      return dt.toLocaleDateString("pt-BR");
    } catch {
      return d || "-";
    }
  };

  const fmtMoeda = (n) =>
    Number(n || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const catsJsonStr = safeJsonScript(categoriasDiarias);

  const diaristasJson = safeJsonScript(
    diaristas.map((d) => ({
      id: d.id,
      nome: d.nome,
      tipo_usuario: d.tipo_usuario,
      cpf: d.cpf || "",
      telefone: d.telefone || "",
      pix: d.pix || "",
      banco: d.banco || "",
      foto: d.foto
        ? `/uploads/${d.foto}`
        : `https://ui-avatars.com/api/?name=${encodeURIComponent(d.nome)}&background=1f1f1f&color=08c068`,
      fotoRaw: d.foto || "",
    }))
  );

  const pastasJson = safeJsonScript(
    pastas.map((p) => {
      let dtStr = "";
      if (p.data_criacao) {
        const dt = new Date(p.data_criacao);
        dt.setMinutes(dt.getMinutes() + dt.getTimezoneOffset());
        dtStr = dt.toLocaleDateString("pt-BR");
      }
      return {
        id: p.id,
        colaborador_id: p.colaborador_id,
        nome_colaborador: p.nome_colaborador,
        pix: p.pix || "Não cadastrado",
        banco: p.banco || "",
        cpf: p.cpf || "Não cadastrado",
        data_abertura: dtStr,
        status: p.status,
        comprovante: p.comprovante,
        valor_total: p.valor_total,
        itens: p.itens || [],
      };
    })
  );

  // Métricas rápidas para o Hero e Modal de Equipe
  const totalEquipe = diaristas.length;
  const totalComPix = diaristas.filter((d) => d.pix && String(d.pix).trim() !== "").length;
  const totalSemPix = totalEquipe - totalComPix;

  const pastasAbertas = pastas.filter((p) => p.status !== "PAGO");
  const pastasPagas = pastas.filter((p) => p.status === "PAGO");
  const valorAbertoPagina = pastasAbertas.reduce((acc, p) => acc + Number(p.valor_total || 0), 0);
  const valorPagoPagina = pastasPagas.reduce((acc, p) => acc + Number(p.valor_total || 0), 0);

  const optionsFiltroColaboradores = diaristas
    .map(
      (d) =>
        `<option value="${d.id}" ${String(filtros.diarista_id || "") === String(d.id) ? "selected" : ""}>${escapeHtmlAttr(d.nome)}</option>`
    )
    .join("");

  const modaisDinamicosExcluir = [];
  const linhasPastas =
    pastas.length > 0
      ? pastas
          .map((p) => {
            const fotoUrl = p.foto_colab
              ? `/uploads/${p.foto_colab}`
              : `https://ui-avatars.com/api/?name=${encodeURIComponent(p.nome_colaborador || "C")}&background=1f1f1f&color=08c068`;

            const badgeStatus =
              p.status === "PAGO"
                ? '<span class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-50 px-2 py-1" style="font-size: 0.65rem;"><i class="ph-fill ph-check-circle me-1"></i> Paga</span>'
                : '<span class="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-50 px-2 py-1" style="font-size: 0.65rem;"><i class="ph-fill ph-folder-open me-1"></i> Aberta</span>';

            modaisDinamicosExcluir.push(`
              <div class="modal fade" id="excluirPastaModal${p.id}" tabindex="-1">
                  <div class="modal-dialog modal-sm modal-dialog-centered">
                      <form method="POST" action="/diaristas/pasta/excluir/${p.id}" class="modal-content border-0 shadow-lg erp-modal" onsubmit="prepararSubmissaoSimples(event, this, 'Pasta Excluída!')">
                          <div class="modal-body p-4 text-center bg-custom-darker">
                              <i class="ph-fill ph-warning-circle text-danger mb-3" style="font-size: 3rem;"></i>
                              <h6 class="fw-bold text-white mb-2" style="font-size:0.9rem;">Excluir Pasta?</h6>
                              <p class="text-muted mb-0" style="font-size:0.8rem;">Esta ação apagará <b>todas as diárias</b> dentro desta pasta de <b>${escapeHtmlAttr(p.nome_colaborador)}</b>!</p>
                          </div>
                          <div class="modal-footer bg-custom-darker border-0 justify-content-center d-flex flex-nowrap">
                              <button type="button" class="btn btn-sm btn-outline-secondary text-white w-100" data-bs-dismiss="modal" onclick="event.stopPropagation();">Cancelar</button>
                              <button type="submit" class="btn btn-sm btn-danger w-100 fw-bold" onclick="event.stopPropagation();">Excluir Tudo</button>
                          </div>
                      </form>
                  </div>
              </div>
            `);

            return `
              <tr class="align-middle table-hover-row" style="cursor: pointer; height: 50px;" onclick="abrirPastaFechamento('${p.id}')" title="Clique para gerenciar as diárias desta pasta">
                  <td class="py-2 px-3">
                      <div class="d-flex align-items-center">
                          <img src="${fotoUrl}" alt="Foto" class="rounded-circle me-2 border border-custom shadow-sm" style="width: 32px; height: 32px; object-fit: cover;">
                          <div style="line-height: 1.2;">
                              <strong class="text-white d-block" style="font-size:0.82rem;">${escapeHtmlAttr(p.nome_colaborador)}</strong>
                              <span class="text-muted" style="font-size:0.65rem;">Pasta #${p.id}</span>
                          </div>
                      </div>
                  </td>
                  <td class="text-muted py-2 px-3 fw-medium" style="font-size: 0.76rem;"><i class="ph ph-calendar-blank me-1"></i> ${fmtData(p.data_criacao)}</td>
                  <td class="py-2 px-3 text-center">
                      <span class="badge bg-custom-dark text-white border border-custom px-2 py-1" style="font-size:0.7rem;"><i class="ph-fill ph-calendar-check text-accent me-1"></i> ${p.qtd_diarias} reg(s)</span>
                  </td>
                  <td class="text-accent fw-bold py-2 px-3" style="font-size:0.86rem;">R$ ${fmtMoeda(p.valor_total)}</td>
                  <td class="py-2 px-3 text-center">${badgeStatus}</td>
                  <td class="text-end py-2 px-3 text-nowrap" onclick="event.stopPropagation();">
                      <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-white py-1 px-2" style="font-size: 0.72rem;" onclick="abrirPastaFechamento('${p.id}')" title="Abrir Pasta"><i class="ph ph-folder-open"></i></button>
                      <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-danger ms-1 py-1 px-2" style="font-size: 0.72rem;" onclick="bootstrap.Modal.getOrCreateInstance(document.getElementById('excluirPastaModal${p.id}')).show();" title="Excluir Pasta"><i class="ph ph-trash"></i></button>
                  </td>
              </tr>
            `;
          })
          .join("")
      : `<tr><td colspan="6" class="text-center text-muted py-5 text-center-empty"><i class="ph ph-folder-open fs-1 opacity-25 mb-2 d-block"></i><p class="mb-2" style="font-size:0.82rem;">Nenhuma pasta de diárias encontrada no período.</p><button type="button" class="btn btn-sm btn-primary fw-bold px-3" onclick="abrirModalCriarPasta()"><i class="ph-bold ph-folder-plus me-1"></i> Abrir Primeira Pasta</button></td></tr>`;

  const qsParams = [];
  if (filtros.data_inicio) qsParams.push(`data_inicio=${encodeURIComponent(filtros.data_inicio)}`);
  if (filtros.data_fim) qsParams.push(`data_fim=${encodeURIComponent(filtros.data_fim)}`);
  if (filtros.diarista_id) qsParams.push(`diarista_id=${encodeURIComponent(filtros.diarista_id)}`);
  const baseQueryString = qsParams.length > 0 ? "&" + qsParams.join("&") : "";

  const paginacaoHtml = (() => {
    if (totalPages <= 1) return "";
    let html = `<nav class="mt-3"><ul class="pagination pagination-sm justify-content-center mb-4">`;
    html += `<li class="page-item ${page <= 1 ? "disabled" : ""}"><a class="page-link" href="/diaristas?page=${page - 1}${baseQueryString}" onclick="navegarPagina(event, this.href)">«</a></li>`;

    let start = Math.max(1, page - 2);
    let end = Math.min(totalPages, page + 2);

    if (start > 1) {
      html += `<li class="page-item"><a class="page-link" href="/diaristas?page=1${baseQueryString}" onclick="navegarPagina(event, this.href)">1</a></li>`;
      if (start > 2) html += `<li class="page-item disabled"><span class="page-link text-muted">...</span></li>`;
    }
    for (let i = start; i <= end; i++) {
      html += `<li class="page-item ${i === page ? "active" : ""}"><a class="page-link ${i === page ? "fw-bold" : ""}" href="/diaristas?page=${i}${baseQueryString}" onclick="navegarPagina(event, this.href)">${i}</a></li>`;
    }
    if (end < totalPages) {
      if (end < totalPages - 1) html += `<li class="page-item disabled"><span class="page-link text-muted">...</span></li>`;
      html += `<li class="page-item"><a class="page-link" href="/diaristas?page=${totalPages}${baseQueryString}" onclick="navegarPagina(event, this.href)">${totalPages}</a></li>`;
    }

    html += `<li class="page-item ${page >= totalPages ? "disabled" : ""}"><a class="page-link" href="/diaristas?page=${page + 1}${baseQueryString}" onclick="navegarPagina(event, this.href)">»</a></li>`;
    html += `</ul></nav>`;
    return html;
  })();

  const menuHTML = menuLateral(user, "/diaristas");

  return `
  <!DOCTYPE html>
  <html lang="pt-br">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Controle de Diaristas | ERP Ecoflow</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <script src="https://unpkg.com/@phosphor-icons/web"></script>
    <link rel="icon" type="image/x-icon" href="/img/favicon.ico">
    <style>
      :root {
        --bg-main: #151515;
        --surface-main: #1f1f1f;
        --surface-card: #242424;
        --surface-elevated: #2a2a2a;
        --accent: #08c068;
        --accent-hover: #06a055;
      }

      body { display: flex; height: 100vh; margin: 0; background-color: var(--bg-main); color: #ffffff; overflow: hidden; }
      .sidebar { width: 240px; background-color: var(--surface-main); border-right: 1px solid rgba(255,255,255,0.05); color: white; padding: 20px; display: flex; flex-direction: column; }
      .content { flex: 1; padding: 20px 24px 80px 24px; overflow-y: auto; position: relative; background-color: var(--bg-main); }

      .bg-custom-dark { background-color: #2a2a2a !important; }
      .bg-custom-darker { background-color: #202020 !important; }
      .border-custom { border-color: rgba(255,255,255,0.08) !important; border-width: 1px; }
      .text-accent { color: var(--accent) !important; }
      .text-dark { color: #151515 !important; }
      .text-muted { color: rgba(255,255,255,0.52) !important; }

      .btn-primary, .btn-success { background-color: var(--accent); border-color: var(--accent); color: #151515; }
      .btn-primary:hover, .btn-success:hover, .btn-primary:active, .btn-success:active { background-color: var(--accent-hover) !important; border-color: var(--accent-hover) !important; color: #ffffff !important; }
      .btn-outline-primary, .btn-outline-success { color: var(--accent); border-color: var(--accent); }
      .btn-outline-primary:hover, .btn-outline-success:hover { background-color: var(--accent); color: #151515; border-color: var(--accent); }
      .btn-outline-secondary { color: rgba(255,255,255,0.72); border-color: rgba(255,255,255,0.14); }
      .btn-outline-secondary:hover { background-color: rgba(255,255,255,0.08); color: #fff; border-color: rgba(255,255,255,0.24); }

      .form-control, .form-select, .input-group-text { background-color: #1c1c1c; border: 1px solid rgba(255,255,255,0.1); color: #fff !important; font-size: 0.8rem; }
      .form-control:focus, .form-select:focus { background-color: #242424; border-color: var(--accent); color: #fff !important; box-shadow: 0 0 0 0.2rem rgba(8, 192, 104, 0.2); }
      .form-control::placeholder { color: rgba(255,255,255,0.38) !important; }
      .input-group-text { background-color: #242424; color: rgba(255,255,255,0.6) !important; }
      input[type="date"] { color-scheme: dark; }

      /* =====================================================================
         HERO SECTION + PARALLAX
      ===================================================================== */
      .diaristas-hero {
        position: relative;
        overflow: hidden;
        border-radius: 10px;
        border: 1px solid rgba(255,255,255,0.08);
        background-color: #1a1a1a;
        padding: 26px 26px 22px 26px;
        margin-bottom: 22px;
      }
      .hero-parallax-bg {
        position: absolute;
        top: -36px;
        left: 0;
        right: 0;
        bottom: -36px;
        z-index: 0;
        pointer-events: none;
        will-change: transform;
        transform: translate3d(0, 0, 0);
        background-color: #171717;
        background-image:
          radial-gradient(620px circle at 92% 12%, rgba(8, 192, 104, 0.22), transparent 62%),
          radial-gradient(460px circle at 8% 100%, rgba(8, 192, 104, 0.12), transparent 60%),
          linear-gradient(135deg, rgba(255,255,255,0.03) 0%, transparent 48%, rgba(8,192,104,0.05) 100%),
          radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px);
        background-size: auto, auto, auto, 22px 22px;
      }
      .hero-gradient-mask {
        position: absolute;
        inset: 0;
        z-index: 1;
        pointer-events: none;
        background: linear-gradient(180deg, rgba(16,16,16,0.22) 0%, rgba(16,16,16,0.82) 100%);
      }
      .diaristas-hero-inner {
        position: relative;
        z-index: 2;
      }
      .hero-eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 0.66rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--accent);
        background: rgba(8, 192, 104, 0.1);
        border: 1px solid rgba(8, 192, 104, 0.25);
        padding: 4px 10px;
        border-radius: 4px;
        margin-bottom: 10px;
      }
      .hero-title {
        font-size: 1.55rem;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: #fff;
        margin: 0 0 4px 0;
      }
      .hero-subtitle {
        font-size: 0.82rem;
        color: rgba(255,255,255,0.62);
        margin: 0;
      }
      .hero-kpi-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 10px;
        margin-top: 20px;
        padding-top: 16px;
        border-top: 1px solid rgba(255,255,255,0.08);
      }
      .hero-kpi-card {
        background: rgba(20, 20, 20, 0.68);
        border: 1px solid rgba(255,255,255,0.07);
        border-radius: 6px;
        padding: 12px 14px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        transition: border-color 0.2s ease, background-color 0.2s ease;
      }
      .hero-kpi-card:hover {
        border-color: rgba(8, 192, 104, 0.35);
        background: rgba(26, 26, 26, 0.85);
      }
      .hero-kpi-label {
        font-size: 0.68rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: rgba(255,255,255,0.5);
        display: block;
      }
      .hero-kpi-value {
        font-size: 1.05rem;
        font-weight: 700;
        color: #fff;
        line-height: 1.25;
      }
      .hero-kpi-sub {
        font-size: 0.68rem;
        color: rgba(255,255,255,0.48);
        display: block;
        margin-top: 2px;
      }
      .hero-kpi-icon {
        width: 34px;
        height: 34px;
        border-radius: 6px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 1.1rem;
        flex-shrink: 0;
        background: rgba(255,255,255,0.05);
        border: 1px solid rgba(255,255,255,0.06);
      }

      /* =====================================================================
         TABELA DE PASTAS & PAINEL PRINCIPAL
      ===================================================================== */
      .section-panel {
        background-color: var(--surface-main);
        border: 1px solid rgba(255,255,255,0.07);
        border-radius: 8px;
        overflow: hidden;
      }
      .section-toolbar {
        padding: 14px 18px;
        border-bottom: 1px solid rgba(255,255,255,0.07);
        background-color: #1c1c1c;
      }

      .table {
        --bs-table-bg: transparent;
        --bs-table-color: #fff;
        --bs-table-hover-bg: rgba(255,255,255,0.05);
        --bs-table-hover-color: #fff;
        color: #fff;
        margin-bottom: 0;
      }
      .table thead th {
        background-color: #1b1b1b !important;
        color: rgba(255,255,255,0.55) !important;
        border-bottom: 1px solid rgba(255,255,255,0.08) !important;
        font-weight: 600;
        font-size: 0.72rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .table tbody td {
        border-bottom: 1px solid rgba(255,255,255,0.05) !important;
        background-color: transparent !important;
        color: #fff !important;
      }
      .table-hover-row { transition: background-color 0.18s ease; }
      .table-hover-row:hover > td {
        background-color: rgba(255,255,255,0.04) !important;
      }

      /* =====================================================================
         MODAIS & GESTÃO DE EQUIPE
      ===================================================================== */
      .erp-modal { border-radius: 10px; border: 1px solid rgba(255,255,255,0.1); background-color: #242424; color: #fff; box-shadow: 0 12px 32px rgba(0,0,0,0.55); }
      .erp-modal .modal-header { border-bottom: 1px solid rgba(255,255,255,0.08); background-color: #1b1b1b !important; }
      .erp-modal .modal-footer { border-top: 1px solid rgba(255,255,255,0.08); background-color: #1b1b1b !important; }

      .equipe-stat-pill {
        background-color: #1c1c1c;
        border: 1px solid rgba(255,255,255,0.08);
        border-radius: 6px;
        padding: 10px 14px;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .equipe-filter-pill {
        background-color: #1c1c1c;
        border: 1px solid rgba(255,255,255,0.1);
        color: rgba(255,255,255,0.7);
        font-size: 0.72rem;
        font-weight: 600;
        padding: 4px 10px;
        border-radius: 4px;
        cursor: pointer;
        transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;
      }
      .equipe-filter-pill:hover {
        border-color: rgba(8,192,104,0.45);
        color: #fff;
      }
      .equipe-filter-pill.active {
        background-color: rgba(8,192,104,0.16);
        border-color: var(--accent);
        color: var(--accent);
      }
      .equipe-member-card {
        background-color: #1d1d1d;
        border: 1px solid rgba(255,255,255,0.08);
        border-radius: 6px;
        padding: 14px;
        height: 100%;
        display: flex;
        flex-direction: column;
        gap: 10px;
        transition: border-color 0.18s ease, background-color 0.18s ease;
      }
      .equipe-member-card:hover {
        border-color: rgba(8,192,104,0.4);
        background-color: #212121;
      }
      .equipe-info-box {
        background-color: #171717;
        border: 1px solid rgba(255,255,255,0.05);
        border-radius: 5px;
        padding: 8px 10px;
        font-size: 0.73rem;
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .equipe-info-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .equipe-info-label {
        color: rgba(255,255,255,0.45);
        display: inline-flex;
        align-items: center;
        gap: 5px;
        flex-shrink: 0;
      }
      .equipe-info-val {
        color: rgba(255,255,255,0.88);
        text-align: right;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .pagination .page-link { background-color: #1f1f1f; border-color: rgba(255,255,255,0.1); color: rgba(255,255,255,0.65); }
      .pagination .page-item.active .page-link { background-color: var(--accent); border-color: var(--accent); color: #151515 !important; }
      .pagination .page-link:hover { background-color: #2a2a2a; color: #fff; }
      .pagination .page-item.disabled .page-link { background-color: #171717; color: rgba(255,255,255,0.3); border-color: rgba(255,255,255,0.05); }

      .profile-upload-container {
        width: 96px;
        height: 96px;
        border-radius: 50%;
        overflow: hidden;
        background-color: #171717;
        border: 3px solid rgba(8,192,104,0.35);
        box-shadow: 0 4px 12px rgba(0,0,0,0.35);
        cursor: pointer;
      }
      .profile-upload-container img { width: 100%; height: 100%; object-fit: cover; }
      .profile-upload-overlay {
        position: absolute;
        bottom: 0; left: 0; right: 0; height: 36%;
        background: rgba(0,0,0,0.7);
        color: #fff; font-size: 0.65rem; font-weight: 600;
        opacity: 0; transition: opacity 0.2s ease;
      }
      .profile-upload-container:hover .profile-upload-overlay { opacity: 1; }

      .btn-flutuante {
        position: fixed; bottom: 24px; right: 24px; width: 42px; height: 42px; border-radius: 50%;
        background-color: var(--accent); color: #151515; border: none; box-shadow: 0 4px 14px rgba(8, 192, 104, 0.35);
        display: flex; align-items: center; justify-content: center; font-size: 1.15rem; z-index: 1040; transition: background-color 0.2s ease, box-shadow 0.2s ease;
      }
      .btn-flutuante:hover { background-color: var(--accent-hover); color: #fff; box-shadow: 0 6px 18px rgba(8, 192, 104, 0.5); }

      .skeleton-dark {
        background: linear-gradient(90deg, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.08) 50%, rgba(255,255,255,0.04) 75%) !important;
        background-size: 200% 100% !important;
        animation: skeleton-loading-view 1.5s infinite linear !important;
        border-radius: 4px; color: transparent !important; border-color: transparent !important; box-shadow: none !important; pointer-events: none;
      }
      .skeleton-dark * { visibility: hidden !important; }
      .skeleton-text-view { height: 14px; width: 100%; margin-bottom: 8px; }
      .skeleton-avatar-view { height: 32px; width: 32px; border-radius: 50%; }
      .skeleton-btn-view { height: 24px; width: 54px; border-radius: 4px; display: inline-block; }
      @keyframes skeleton-loading-view {
        0% { background-position: 200% 0; }
        100% { background-position: -200% 0; }
      }

      .toast-timer { height: 4px; background: var(--accent); width: 100%; position: absolute; bottom: 0; left: 0; transform-origin: left; }

      @media (max-width: 1199.98px) {
        .hero-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 767.98px) {
        body { flex-direction: column; }
        .sidebar { display: none; }
        .content { width: 100%; padding: 14px 14px 76px 14px; }
        .diaristas-hero { padding: 18px; }
        .hero-title { font-size: 1.25rem; }
        .hero-kpi-grid { grid-template-columns: 1fr; }
      }
      .offcanvas { background-color: #1f1f1f !important; }
    </style>
  </head>
  <body>

    <script id="diaristasData" type="application/json">${diaristasJson}</script>
    <script id="pastasData" type="application/json">${pastasJson}</script>
    <script id="catsData" type="application/json">${catsJsonStr}</script>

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
    </script>

    <div class="sidebar d-none d-md-flex">
      <div class="text-center mb-4 mt-2"><img src="/img/logo-branca.png" class="img-fluid" style="max-width:130px;"></div>
      <div class="flex-grow-1">${menuHTML}</div>
    </div>

    <div class="offcanvas offcanvas-start text-white" tabindex="-1" id="sidebarMenu">
      <div class="offcanvas-header border-bottom border-custom">
        <h5 class="offcanvas-title ms-2" style="font-size: 0.9rem;"><i class="ph ph-list text-muted me-2"></i> Menu</h5>
        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="offcanvas"></button>
      </div>
      <div class="offcanvas-body">
        <div class="text-center mb-4 mt-2"><img src="/img/logo.png" class="img-fluid" style="max-width:140px;"></div>
        ${menuHTML}
      </div>
    </div>

    <div class="content" id="mainScrollContent">

      <!-- HERO COM PARALLAX -->
      <section class="diaristas-hero shadow-sm">
        <div class="hero-parallax-bg" id="heroParallaxBg" aria-hidden="true"></div>
        <div class="hero-gradient-mask" aria-hidden="true"></div>

        <div class="diaristas-hero-inner">
          <div class="d-flex align-items-start justify-content-between flex-wrap gap-3">
            <div class="d-flex align-items-start gap-3">
              <button class="btn btn-sm btn-outline-secondary border-custom d-md-none mt-1" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebarMenu">
                <i class="ph ph-list text-white"></i>
              </button>
              <div>
                <span class="hero-eyebrow"><i class="ph-fill ph-users-three"></i> Financeiro · Operações</span>
                <h1 class="hero-title">Controle de Diaristas</h1>
                <p class="hero-subtitle">Gerencie pastas semanais, diárias por categoria e fechamentos da equipe avulsa.</p>
              </div>
            </div>

            <div class="d-flex align-items-center flex-wrap gap-2">
              <button type="button" class="btn btn-sm btn-primary fw-bold px-3 shadow-sm" onclick="abrirModalCriarPasta()">
                <i class="ph-bold ph-folder-plus me-1"></i> Nova Pasta
              </button>
              <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-white fw-semibold px-3" data-bs-toggle="modal" data-bs-target="#modalGerirColaboradores">
                <i class="ph-fill ph-users-three text-accent me-1"></i> Gestão de Equipe
                <span class="badge bg-custom-dark border border-custom text-accent ms-1" style="font-size: 0.65rem;">${totalEquipe}</span>
              </button>
              <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-white px-3" data-bs-toggle="modal" data-bs-target="#modalConfigTaxas" onclick="abrirModalCategorias()" title="Configurar Valores das Diárias">
                <i class="ph ph-sliders-horizontal me-1"></i> Valores
              </button>
            </div>
          </div>

          <div class="hero-kpi-grid">
            <div class="hero-kpi-card" style="cursor:pointer;" data-bs-toggle="modal" data-bs-target="#modalGerirColaboradores" title="Abrir Gestão de Equipe">
              <div>
                <span class="hero-kpi-label">Equipe Cadastrada</span>
                <span class="hero-kpi-value">${totalEquipe} colaborador(es)</span>
                <span class="hero-kpi-sub">${totalComPix} com PIX · ${totalSemPix} pendente(s)</span>
              </div>
              <span class="hero-kpi-icon text-accent"><i class="ph-fill ph-identification-badge"></i></span>
            </div>

            <div class="hero-kpi-card">
              <div>
                <span class="hero-kpi-label">Pastas Abertas</span>
                <span class="hero-kpi-value text-warning">${pastasAbertas.length}</span>
                <span class="hero-kpi-sub">R$ ${fmtMoeda(valorAbertoPagina)} na listagem</span>
              </div>
              <span class="hero-kpi-icon text-warning"><i class="ph-fill ph-folder-open"></i></span>
            </div>

            <div class="hero-kpi-card">
              <div>
                <span class="hero-kpi-label">Pastas Pagas</span>
                <span class="hero-kpi-value text-accent">${pastasPagas.length}</span>
                <span class="hero-kpi-sub">R$ ${fmtMoeda(valorPagoPagina)} na listagem</span>
              </div>
              <span class="hero-kpi-icon text-accent"><i class="ph-fill ph-check-circle"></i></span>
            </div>

            <div class="hero-kpi-card" style="cursor:pointer;" data-bs-toggle="modal" data-bs-target="#modalConfigTaxas" onclick="abrirModalCategorias()" title="Configurar Categorias">
              <div>
                <span class="hero-kpi-label">Categorias de Diária</span>
                <span class="hero-kpi-value">${categoriasDiarias.length} faixa(s)</span>
                <span class="hero-kpi-sub">Clique para ajustar valores</span>
              </div>
              <span class="hero-kpi-icon text-info"><i class="ph-fill ph-tag"></i></span>
            </div>
          </div>
        </div>
      </section>

      <!-- PAINEL DE HISTÓRICO DE PASTAS -->
      <section class="section-panel shadow-sm" id="tabelaContainer">
        <div class="section-toolbar d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div>
            <h6 class="fw-bold text-white mb-0" style="font-size: 0.9rem;">
              <i class="ph-fill ph-folders text-accent me-2"></i> Histórico de Pastas de Fechamento
            </h6>
            <span class="text-muted" style="font-size: 0.72rem;">Clique em uma pasta para lançar diárias, enviar resumo no WhatsApp ou registrar o pagamento.</span>
          </div>

          <form id="formFiltro" class="d-flex align-items-center gap-2 flex-wrap" method="GET" action="/diaristas" onsubmit="prepararBuscaSimples(event, this, 'Filtros Aplicados!')">
            <select name="diarista_id" class="form-select form-select-sm shadow-sm" style="width: auto; min-width: 175px;" onchange="prepararBuscaSimples(null, document.getElementById('formFiltro'), 'Filtro de colaborador aplicado!')">
              <option value="">Todos os colaboradores</option>
              ${optionsFiltroColaboradores}
            </select>

            <div class="input-group input-group-sm shadow-sm" style="flex-wrap: nowrap; width: auto;">
              <span class="input-group-text border-custom d-none d-sm-inline-flex"><i class="ph ph-calendar"></i></span>
              <input type="date" name="data_inicio" class="form-control" value="${filtros.data_inicio || ""}" title="Data Inicial">
              <span class="input-group-text border-custom">até</span>
              <input type="date" name="data_fim" class="form-control" value="${filtros.data_fim || ""}" title="Data Final">
              <button type="submit" class="btn btn-primary px-3" title="Filtrar"><i class="ph ph-funnel"></i></button>
              <button type="button" class="btn btn-outline-secondary border-custom px-2 text-danger bg-custom-darker" onclick="limparFiltros()" title="Limpar Filtros"><i class="ph ph-eraser"></i></button>
            </div>
          </form>
        </div>

        <div class="table-responsive">
          <table class="table table-sm align-middle mb-0" style="font-size: 0.8rem;">
            <thead>
              <tr>
                <th class="py-2 px-3">Colaborador / Pasta</th>
                <th class="py-2 px-3">Data Abertura</th>
                <th class="py-2 px-3 text-center">Registros Inseridos</th>
                <th class="py-2 px-3">Valor Total</th>
                <th class="py-2 px-3 text-center">Status da Pasta</th>
                <th class="py-2 px-3 text-end">Ações</th>
              </tr>
            </thead>
            <tbody class="border-top-0">
              ${linhasPastas}
            </tbody>
          </table>
        </div>
      </section>

      ${paginacaoHtml}

      <button type="button" class="btn-flutuante" data-bs-toggle="modal" data-bs-target="#modalInstrucoesDiaristas" title="Instruções de Uso">
        <i class="ph ph-question"></i>
      </button>
    </div>

    <!-- MODAL INSTRUÇÕES -->
    <div class="modal fade" id="modalInstrucoesDiaristas" tabindex="-1">
      <div class="modal-dialog modal-dialog-centered modal-lg modal-dialog-scrollable">
        <div class="modal-content erp-modal shadow-lg border-0">
          <div class="modal-header text-white border-0">
            <h6 class="modal-title fw-bold" style="font-size: 0.88rem;"><i class="ph-fill ph-info text-accent me-2"></i> Instruções de Uso - Diaristas</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4 bg-custom-dark text-sm">
            <h6 class="fw-bold text-white border-bottom border-custom pb-2" style="font-size: 0.82rem;"><i class="ph-fill ph-users-three text-accent me-2"></i> Como funciona este módulo?</h6>
            <p class="text-muted mb-4" style="font-size: 0.78rem;">Este módulo organiza os colaboradores avulsos (<strong>Diaristas e Ajudantes</strong>) e agrupa os lançamentos de diárias em <b>Pastas de Fechamento</b>.</p>

            <div class="row g-3">
              <div class="col-12 col-md-6">
                <div class="bg-custom-darker p-3 rounded border border-custom h-100">
                  <h6 class="fw-bold text-white mb-2" style="font-size:0.78rem;"><i class="ph-fill ph-folder-plus text-accent me-1"></i> Criação de Pastas</h6>
                  <p class="text-muted mb-0" style="font-size:0.74rem;">Clique em <strong>Nova Pasta</strong> no topo da tela ou abra a <strong>Gestão de Equipe</strong> e selecione um colaborador para iniciar um novo ciclo de diárias.</p>
                </div>
              </div>
              <div class="col-12 col-md-6">
                <div class="bg-custom-darker p-3 rounded border border-custom h-100">
                  <h6 class="fw-bold text-white mb-2" style="font-size:0.78rem;"><i class="ph-fill ph-list-checks text-warning me-1"></i> Inserção de Diárias</h6>
                  <p class="text-muted mb-0" style="font-size:0.74rem;">Clique em qualquer pasta aberta na tabela para lançar a data, a quantidade de dias e o tipo de diária configurada em <strong>Valores</strong>.</p>
                </div>
              </div>
              <div class="col-12 col-md-6">
                <div class="bg-custom-darker p-3 rounded border border-custom h-100">
                  <h6 class="fw-bold text-white mb-2" style="font-size:0.78rem;"><i class="ph-fill ph-whatsapp-logo text-accent me-1"></i> Relatório WhatsApp</h6>
                  <p class="text-muted mb-0" style="font-size:0.74rem;">Dentro da pasta aberta, use o ícone do WhatsApp para enviar o resumo detalhado das diárias, dados bancários e total a pagar.</p>
                </div>
              </div>
              <div class="col-12 col-md-6">
                <div class="bg-custom-darker p-3 rounded border border-custom h-100">
                  <h6 class="fw-bold text-white mb-2" style="font-size:0.78rem;"><i class="ph-fill ph-lock-key text-danger me-1"></i> Fechamento e Pagamento</h6>
                  <p class="text-muted mb-0" style="font-size:0.74rem;">Anexe o comprovante e clique em <strong>Pagar e Fechar Pasta</strong>. A pasta será travada contra novas edições e marcada como <strong>Paga</strong>.</p>
                </div>
              </div>
            </div>
          </div>
          <div class="modal-footer border-0">
            <button type="button" class="btn btn-sm btn-outline-secondary text-white px-4 fw-bold" data-bs-dismiss="modal">Entendi</button>
          </div>
        </div>
      </div>
    </div>

    <!-- GESTÃO DE EQUIPE (MODAL REFORMULADO) -->
    <div class="modal fade" id="modalGerirColaboradores" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable" style="max-width: 960px;">
        <div class="modal-content erp-modal shadow-lg border-0">
          <div class="modal-header text-white border-0 py-3 px-4">
            <div>
              <h6 class="modal-title fw-bold mb-0" style="font-size: 0.94rem;">
                <i class="ph-fill ph-users-three text-accent me-2"></i> Gestão de Equipe
              </h6>
              <span class="text-muted" style="font-size: 0.72rem;">Cadastro, documentos, dados bancários e abertura rápida de pastas</span>
            </div>
            <div class="d-flex align-items-center gap-2 ms-auto">
              <button type="button" class="btn btn-sm btn-primary fw-bold px-3 shadow-sm" onclick="abrirModalFormColaborador()">
                <i class="ph-bold ph-user-plus me-1"></i> Novo Colaborador
              </button>
              <button type="button" class="btn-close btn-close-white ms-1" data-bs-dismiss="modal"></button>
            </div>
          </div>

          <div class="modal-body p-4 bg-custom-dark">
            <!-- Resumo da Equipe -->
            <div class="row g-2 mb-3">
              <div class="col-12 col-sm-4">
                <div class="equipe-stat-pill">
                  <div>
                    <span class="text-muted d-block" style="font-size: 0.68rem; text-transform: uppercase;">Total na Equipe</span>
                    <strong class="text-white" style="font-size: 1.05rem;" id="statEquipeTotal">${totalEquipe}</strong>
                  </div>
                  <i class="ph-fill ph-users text-accent fs-4 opacity-75"></i>
                </div>
              </div>
              <div class="col-6 col-sm-4">
                <div class="equipe-stat-pill">
                  <div>
                    <span class="text-muted d-block" style="font-size: 0.68rem; text-transform: uppercase;">PIX Cadastrado</span>
                    <strong class="text-accent" style="font-size: 1.05rem;" id="statEquipeComPix">${totalComPix}</strong>
                  </div>
                  <i class="ph-fill ph-check-circle text-accent fs-4 opacity-75"></i>
                </div>
              </div>
              <div class="col-6 col-sm-4">
                <div class="equipe-stat-pill">
                  <div>
                    <span class="text-muted d-block" style="font-size: 0.68rem; text-transform: uppercase;">PIX Pendente</span>
                    <strong class="text-warning" style="font-size: 1.05rem;" id="statEquipeSemPix">${totalSemPix}</strong>
                  </div>
                  <i class="ph-fill ph-warning-circle text-warning fs-4 opacity-75"></i>
                </div>
              </div>
            </div>

            <!-- Barra de Busca, Filtros e Ordenação -->
            <div class="bg-custom-darker border border-custom rounded p-3 mb-3">
              <div class="row g-2 align-items-center">
                <div class="col-12 col-md-6">
                  <div class="input-group input-group-sm">
                    <span class="input-group-text border-custom border-end-0"><i class="ph ph-magnifying-glass text-muted"></i></span>
                    <input type="text" class="form-control border-start-0 border-end-0" id="buscaEquipe" placeholder="Buscar por nome, CPF, telefone, PIX ou banco..." oninput="renderizarGestaoEquipe()">
                    <button class="btn btn-outline-secondary border-custom border-start-0 text-danger" type="button" onclick="limparBuscaEquipe()" title="Limpar busca"><i class="ph ph-x"></i></button>
                  </div>
                </div>
                <div class="col-6 col-md-3">
                  <select id="filtroPixEquipe" class="form-select form-select-sm" onchange="renderizarGestaoEquipe()">
                    <option value="todos">PIX: Todos</option>
                    <option value="ok">PIX: Cadastrado</option>
                    <option value="pendente">PIX: Pendente</option>
                  </select>
                </div>
                <div class="col-6 col-md-3">
                  <select id="ordemEquipe" class="form-select form-select-sm" onchange="renderizarGestaoEquipe()">
                    <option value="az">Ordenar: Nome (A-Z)</option>
                    <option value="za">Ordenar: Nome (Z-A)</option>
                    <option value="recentes">Ordenar: Mais recentes</option>
                  </select>
                </div>
              </div>

              <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mt-2 pt-2 border-top border-custom">
                <div class="d-flex align-items-center flex-wrap gap-1" id="filtrosTipoEquipe">
                  <button type="button" class="equipe-filter-pill active" data-tipo="todos" onclick="setFiltroTipoEquipe('todos', this)">Todos</button>
                  <button type="button" class="equipe-filter-pill" data-tipo="diarista" onclick="setFiltroTipoEquipe('diarista', this)">Diaristas</button>
                  <button type="button" class="equipe-filter-pill" data-tipo="ajudante" onclick="setFiltroTipoEquipe('ajudante', this)">Ajudantes</button>
                  <button type="button" class="equipe-filter-pill" data-tipo="motorista_avulso" onclick="setFiltroTipoEquipe('motorista_avulso', this)">Mot. Avulso</button>
                </div>
                <span class="text-muted" style="font-size: 0.72rem;" id="contadorFiltradoEquipe">Exibindo ${totalEquipe} colaborador(es)</span>
              </div>
            </div>

            <!-- Grid de Colaboradores Organizado -->
            <div class="row g-3" id="gridGestaoEquipe">
              <!-- Renderizado dinamicamente via JS -->
            </div>
          </div>

          <div class="modal-footer border-0 py-2 px-4 d-flex justify-content-between">
            <span class="text-muted d-none d-sm-inline" style="font-size: 0.72rem;">Dica: clique no ícone de copiar ao lado do PIX para transferir para a área de transferência.</span>
            <button type="button" class="btn btn-sm btn-outline-secondary text-white px-4 fw-bold" data-bs-dismiss="modal">Fechar</button>
          </div>
        </div>
      </div>
    </div>

    <!-- MODAL DE FORMULÁRIO (NOVO/EDITAR COLABORADOR) -->
    <div class="modal fade" id="modalFormColaborador" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered">
        <form id="formColaborador" method="POST" action="/cadastros/usuarios/novo" enctype="multipart/form-data" class="modal-content erp-modal shadow-lg border-0" onsubmit="prepararSubmissaoSimples(event, this, 'Colaborador Salvo com Sucesso!')">
          <input type="hidden" name="redirect_to" value="/diaristas">
          <div class="modal-header text-white border-0">
            <h6 class="modal-title fw-bold" id="formColabMainTitle" style="font-size: 0.88rem;"><i class="ph-fill ph-user-plus text-accent me-2"></i> Formulário de Colaborador</h6>
            <button type="button" class="btn-close btn-close-white" onclick="voltarParaGestaoModal('modalFormColaborador')"></button>
          </div>
          <div class="modal-body p-4 bg-custom-dark">
            <div class="text-center mb-3">
              <div class="profile-upload-container position-relative mx-auto" onclick="document.getElementById('uploadFotoColab').click()" title="Clique para alterar a foto">
                <img id="previewFotoColab" src="https://ui-avatars.com/api/?name=Novo&background=1f1f1f&color=08c068" data-default-src="https://ui-avatars.com/api/?name=Novo&background=1f1f1f&color=08c068" alt="Foto">
                <div class="profile-upload-overlay d-flex align-items-center justify-content-center">
                  <span><i class="ph-fill ph-camera me-1"></i> Alterar</span>
                </div>
              </div>
              <input type="file" name="foto" id="uploadFotoColab" class="d-none" accept="image/*" onchange="previewImage(this, 'previewFotoColab')">
            </div>

            <div class="text-muted fw-bold text-uppercase mb-2" style="font-size: 0.66rem; letter-spacing: 0.06em;">Dados Pessoais & Contato</div>
            <div class="row g-2 mb-3">
              <div class="col-12">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.74rem;">Nome Completo</label>
                <input type="text" name="nome" class="form-control form-control-sm" required>
              </div>
              <div class="col-12">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.74rem;">Perfil / Tipo de Cadastro</label>
                <select name="tipo_usuario" class="form-select form-select-sm" required>
                  <option value="diarista">Diarista</option>
                  <option value="ajudante">Ajudante</option>
                  <option value="motorista_avulso">Motorista Avulso</option>
                </select>
              </div>
              <div class="col-12 col-md-6">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.74rem;">CPF</label>
                <input type="text" name="cpf" class="form-control form-control-sm" placeholder="000.000.000-00" oninput="this.value = maskCPF(this.value)">
              </div>
              <div class="col-12 col-md-6">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.74rem;">Celular / Telefone</label>
                <input type="text" name="telefone" class="form-control form-control-sm" placeholder="(00) 0 0000-0000" oninput="this.value = maskPhone(this.value)">
              </div>
            </div>

            <div class="text-muted fw-bold text-uppercase mb-2 pt-2 border-top border-custom" style="font-size: 0.66rem; letter-spacing: 0.06em;">Dados Bancários</div>
            <div class="row g-2">
              <div class="col-12 col-md-6">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.74rem;">Chave PIX</label>
                <input type="text" name="pix" class="form-control form-control-sm" placeholder="CPF, telefone, e-mail ou aleatória">
              </div>
              <div class="col-12 col-md-6">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.74rem;">Banco</label>
                <input type="text" name="banco" class="form-control form-control-sm" placeholder="Ex: Nubank, Caixa, Bradesco">
              </div>
            </div>
          </div>
          <div class="modal-footer border-0 d-flex flex-nowrap">
            <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" onclick="voltarParaGestaoModal('modalFormColaborador')">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-primary w-100 fw-bold"><i class="ph-fill ph-floppy-disk me-1"></i> Salvar</button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL DE EXCLUSÃO DE COLABORADOR -->
    <div class="modal fade" id="modalExcluirColaborador" tabindex="-1">
      <div class="modal-dialog modal-sm modal-dialog-centered">
        <form id="formExcluirColaborador" method="POST" action="" class="modal-content erp-modal shadow-lg border-0" onsubmit="prepararSubmissaoSimples(event, this, 'Colaborador Excluído!')">
          <input type="hidden" name="redirect_to" value="/diaristas">
          <div class="modal-body p-4 text-center bg-custom-darker">
            <i class="ph-fill ph-warning-circle text-danger mb-3" style="font-size: 3rem;"></i>
            <h6 class="fw-bold text-white mb-2" style="font-size: 0.9rem;">Excluir Colaborador?</h6>
            <p class="text-muted mb-0" style="font-size:0.76rem;">Esta ação removerá o perfil de <strong class="text-white" id="excluirColaboradorNome"></strong> do sistema!</p>
          </div>
          <div class="modal-footer justify-content-center border-0 d-flex flex-nowrap">
            <button type="button" class="btn btn-sm btn-outline-secondary text-white w-100" onclick="voltarParaGestaoModal('modalExcluirColaborador')">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-danger w-100 fw-bold">Excluir</button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL DE CATEGORIAS DE DIÁRIAS -->
    <div class="modal fade" id="modalConfigTaxas" tabindex="-1">
      <div class="modal-dialog modal-dialog-centered" style="max-width: 500px;">
        <div class="modal-content erp-modal shadow-lg border-0">
          <div class="modal-header text-white border-custom pb-3 pt-3">
            <h6 class="modal-title fw-bold text-white" style="font-size: 0.9rem;"><i class="ph-fill ph-sliders-horizontal text-accent me-2"></i> Categorias de Diárias</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-3 p-md-4 bg-custom-dark">
            <div class="d-flex justify-content-between align-items-center mb-3">
              <span class="text-muted" style="font-size: 0.75rem;">Defina os tipos de diária e o valor padrão.</span>
              <button type="button" class="btn btn-sm btn-success fw-bold px-3 py-1" onclick="adicionarLinhaCategoria()">
                <i class="ph-bold ph-plus me-1"></i> Nova Categoria
              </button>
            </div>

            <div class="table-responsive bg-custom-darker rounded border border-custom shadow-sm mb-2" style="max-height: 260px; overflow-y: auto;">
              <table class="table table-sm table-hover align-middle mb-0" style="font-size: 0.76rem;">
                <thead>
                  <tr>
                    <th class="py-2 px-3">Categoria</th>
                    <th class="py-2 px-3" style="width: 130px;">Valor (R$)</th>
                    <th class="py-2 px-2 text-center" style="width: 54px;">Ação</th>
                  </tr>
                </thead>
                <tbody id="tabelaCategorias" class="border-top-0"></tbody>
              </table>
            </div>
          </div>
          <div class="modal-footer border-0 p-3 pt-2">
            <button type="button" class="btn btn-sm btn-success w-100 fw-bold shadow-sm text-dark" onclick="salvarCategoriasAjax()">Salvar Alterações</button>
          </div>
        </div>
      </div>
    </div>

    <!-- MODAL CRIAR PASTA (COM SELETOR DE COLABORADOR) -->
    <div class="modal fade" id="modalCriarPasta" tabindex="-1">
      <div class="modal-dialog modal-dialog-centered" style="max-width: 390px;">
        <form method="POST" action="/diaristas/pasta/nova" class="modal-content erp-modal shadow-lg border-0" onsubmit="prepararSubmissaoSimples(event, this, 'Pasta de Diárias Aberta!')">
          <div class="modal-header text-white border-0 py-3">
            <h6 class="modal-title fw-bold" style="font-size: 0.88rem;"><i class="ph-fill ph-folder-plus text-accent me-2"></i> Abrir Nova Pasta</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4 bg-custom-dark">
            <p class="text-muted mb-3" style="font-size: 0.78rem;">Selecione o colaborador para iniciar um novo ciclo semanal de lançamentos.</p>

            <div class="mb-2">
              <label class="form-label text-muted fw-bold mb-1" style="font-size: 0.74rem;">Colaborador</label>
              <select name="colaborador_id" id="selectCriarPastaColab" class="form-select form-select-sm" required onchange="atualizarResumoCriarPasta()">
                <option value="">Selecione um colaborador...</option>
              </select>
            </div>

            <div id="resumoCriarPastaColab" class="equipe-info-box mt-3 d-none"></div>
          </div>
          <div class="modal-footer border-0 d-flex flex-nowrap p-3 pt-2">
            <button type="button" class="btn btn-sm btn-outline-secondary text-white w-100" data-bs-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-success text-dark w-100 fw-bold shadow-sm"><i class="ph-bold ph-folder-plus me-1"></i> Abrir Pasta</button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL GERENCIAR PASTA -->
    <div class="modal fade" id="modalGerenciarPasta" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content erp-modal shadow-lg border-0">
          <div class="modal-header text-white border-0">
            <h6 class="modal-title fw-bold" style="font-size: 0.88rem;"><i class="ph-fill ph-folder-open text-warning me-2"></i> Pasta de Diárias #<span id="visorPastaId"></span> - <span id="visorPastaNome"></span></h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-0 bg-custom-dark">
            <div class="row g-0 h-100">
              <div class="col-12 col-md-4 p-4 bg-custom-darker border-end border-custom d-flex flex-column" id="ladoEsquerdoPasta">
                <h6 class="fw-bold text-accent mb-3" style="font-size: 0.8rem;"><i class="ph-fill ph-plus-circle me-1"></i> Inserir Diária na Pasta</h6>
                <form id="formInserirItem" method="POST" action="/diaristas/pasta/item" onsubmit="prepararSubmissaoSimples(event, this, 'Registro Inserido!')">
                  <input type="hidden" name="pasta_id" id="formItemPastaId">
                  <input type="hidden" name="colaborador_id" id="formItemColabId">

                  <div class="mb-3">
                    <label class="form-label text-muted fw-bold mb-1" style="font-size:0.74rem;">Data da diária</label>
                    <input type="date" name="data_servico" id="itemData" class="form-control form-control-sm" required onchange="calcularDiariaPasta()">
                  </div>
                  <div class="mb-3">
                    <label class="form-label text-muted fw-bold mb-1" style="font-size:0.74rem;">Qtd. Dias</label>
                    <input type="number" name="qtd_entregas" id="itemQtd" class="form-control form-control-sm text-center fw-bold" min="1" value="1" required oninput="calcularDiariaPasta()">
                  </div>
                  <div class="mb-3">
                    <label class="form-label text-muted fw-bold mb-1" style="font-size:0.74rem;">Tipo de Serviço</label>
                    <select name="tipo_viagem" id="itemTipoDiaria" class="form-select form-select-sm fw-bold text-white" onchange="calcularDiariaPasta()"></select>
                  </div>
                  <div class="mb-3 text-center p-3 bg-custom-dark rounded border border-custom">
                    <span class="text-muted d-block mb-1" style="font-size:0.7rem;">Valor deste Registro</span>
                    <h4 class="fw-bold text-accent mb-0" id="itemValorVisor">R$ 0,00</h4>
                    <input type="hidden" name="valor_total" id="itemValorTotal" value="0.00">
                  </div>
                  <button type="submit" class="btn btn-sm btn-primary w-100 fw-bold shadow-sm"><i class="ph-bold ph-plus me-1"></i> Adicionar à Lista</button>
                </form>

                <div id="avisoPastaFechada" class="text-center mt-auto py-4" style="display:none;">
                  <i class="ph-fill ph-lock-key text-accent opacity-50 mb-3" style="font-size: 3rem;"></i>
                  <p class="text-accent fw-bold mb-1" style="font-size: 0.85rem;">Esta pasta já foi fechada e paga.</p>
                  <p class="text-muted small mb-0">Não é possível inserir novos registros. Abra uma nova pasta se necessário.</p>
                </div>
              </div>

              <div class="col-12 col-md-8 d-flex flex-column">
                <div class="p-4 flex-grow-1" style="overflow-y: auto; max-height: 50vh;">
                  <h6 class="fw-bold text-white mb-3 pb-2 border-bottom border-custom" style="font-size: 0.8rem;"><i class="ph-fill ph-list-checks text-warning me-2"></i> Lançamentos desta Pasta</h6>
                  <div class="table-responsive bg-custom-darker shadow-sm border border-custom rounded">
                    <table class="table table-hover align-middle mb-0" style="font-size: 0.76rem;">
                      <thead style="position: sticky; top: 0; z-index: 1;">
                        <tr>
                          <th class="py-2 px-3">Data</th>
                          <th class="py-2 px-3">Tipo</th>
                          <th class="py-2 px-3 text-center">Dias</th>
                          <th class="py-2 px-3 text-end">Valor R$</th>
                          <th class="py-2 px-3 text-center" id="colunaAcaoPasta">Excluir</th>
                        </tr>
                      </thead>
                      <tbody id="tabelaItensPasta" class="border-top-0"></tbody>
                    </table>
                  </div>
                </div>

                <div class="p-4 bg-custom-darker border-top border-custom shadow-sm d-flex flex-wrap align-items-center justify-content-between gap-3" id="rodapeFechamentoPasta">
                  <div>
                    <span class="text-muted d-block mb-1" style="font-size: 0.7rem; text-transform: uppercase;">Total</span>
                    <h4 class="fw-bold text-accent mb-0" id="visorSomaPasta">R$ 0,00</h4>
                    <div class="text-muted mt-1" style="font-size: 0.72rem;"><i class="ph ph-currency-circle-dollar text-accent"></i> <span id="visorPixPasta"></span></div>
                  </div>

                  <form id="formFecharPasta" method="POST" action="" enctype="multipart/form-data" class="d-flex flex-wrap align-items-center gap-2" onsubmit="prepararSubmissaoSimples(event, this, 'Pasta Fechada e Paga com Sucesso!')">
                    <div class="bg-custom-dark p-2 rounded border border-custom" style="min-width: 240px;">
                      <label class="form-label text-muted fw-bold mb-1" style="font-size:0.7rem;"><i class="ph ph-paperclip"></i> Anexar Comprovante</label>
                      <input type="file" name="comprovante" class="form-control form-control-sm" accept="image/*,.pdf" required>
                    </div>
                    <button type="button" id="btnWppPasta" class="btn btn-outline-secondary border-custom text-accent fw-bold px-3" title="Enviar Resumo por WhatsApp"><i class="ph ph-whatsapp-logo fs-5"></i></button>
                    <button type="submit" class="btn btn-success fw-bold text-dark px-3"><i class="ph-bold ph-check-square-offset me-1"></i> Pagar e Fechar Pasta</button>
                  </form>
                </div>

                <div class="p-4 bg-success bg-opacity-10 border-top border-success d-flex align-items-center justify-content-between" id="rodapePastaMorta" style="display:none !important;">
                  <div>
                    <span class="text-success fw-bold d-block" style="font-size: 0.8rem;"><i class="ph-fill ph-check-circle me-1"></i> Fechada</span>
                    <h4 class="fw-bold text-success mb-0" id="visorSomaFechada">R$ 0,00</h4>
                  </div>
                  <div class="d-flex gap-2">
                    <a href="#" id="linkComprovanteFechada" target="_blank" class="btn btn-sm btn-outline-secondary text-white fw-bold"><i class="ph-fill ph-receipt me-1"></i> Ver Comprovante</a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- TOASTS -->
    <div class="toast-container position-fixed bottom-0 end-0 p-4" style="z-index: 2050;">
      <div id="sucessoToast" class="toast shadow-lg border-0 bg-custom-darker text-white overflow-hidden position-relative" style="border: 1px solid rgba(8,192,104,0.3) !important;" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="toast-header bg-transparent border-bottom-0 pb-0 pt-3 px-3 text-white d-flex justify-content-between">
          <div>
            <i class="ph-fill ph-check-circle fs-5 me-2 text-accent" id="sucessoIcon"></i>
            <strong class="fs-6" id="sucessoTitulo">Concluído!</strong>
          </div>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast"></button>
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
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast"></button>
        </div>
        <div class="toast-body pt-1 pb-4 px-3 position-relative">
          <p class="text-white mb-0" style="font-size:0.8rem; opacity: 0.8;" id="erroSub">Ocorreu um erro ao processar.</p>
        </div>
        <div class="toast-timer position-absolute bottom-0 start-0 bg-danger" id="erroTimer" style="display: none; height: 4px;"></div>
      </div>
    </div>

    ${modaisDinamicosExcluir.join("")}
    ${termosHTML}
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
    <script src="./script/checkLogin.js"></script>

    <script>
      let listaDB = JSON.parse(document.getElementById('diaristasData').textContent || '[]');
      let pastasDB = JSON.parse(document.getElementById('pastasData').textContent || '[]');
      let categoriasDiarias = JSON.parse(document.getElementById('catsData').textContent || '[]');
      let filtroTipoEquipeAtual = 'todos';

      // =======================================================================
      // PARALLAX SUAVE NO HERO
      // =======================================================================
      const heroParallaxState = { targetY: 0, currentY: 0, rafId: null, bound: false };

      function atualizarParallaxHero(imediato = false) {
        const scroller = document.getElementById('mainScrollContent');
        const bg = document.getElementById('heroParallaxBg');
        if (!scroller || !bg) return;

        heroParallaxState.targetY = Math.min(34, scroller.scrollTop * 0.24);

        if (imediato) {
          heroParallaxState.currentY = heroParallaxState.targetY;
          bg.style.transform = 'translate3d(0, ' + heroParallaxState.currentY.toFixed(2) + 'px, 0)';
          return;
        }

        if (!heroParallaxState.rafId) {
          const animar = () => {
            const bgAtual = document.getElementById('heroParallaxBg');
            if (!bgAtual) { heroParallaxState.rafId = null; return; }
            const dy = heroParallaxState.targetY - heroParallaxState.currentY;
            heroParallaxState.currentY += dy * 0.16;
            bgAtual.style.transform = 'translate3d(0, ' + heroParallaxState.currentY.toFixed(2) + 'px, 0)';
            if (Math.abs(dy) > 0.15) {
              heroParallaxState.rafId = window.requestAnimationFrame(animar);
            } else {
              heroParallaxState.currentY = heroParallaxState.targetY;
              bgAtual.style.transform = 'translate3d(0, ' + heroParallaxState.currentY.toFixed(2) + 'px, 0)';
              heroParallaxState.rafId = null;
            }
          };
          heroParallaxState.rafId = window.requestAnimationFrame(animar);
        }
      }

      function iniciarParallaxHero() {
        const scroller = document.getElementById('mainScrollContent');
        if (!scroller || heroParallaxState.bound) return;
        heroParallaxState.bound = true;
        scroller.addEventListener('scroll', () => atualizarParallaxHero(false), { passive: true });
        atualizarParallaxHero(true);
      }

      // =======================================================================
      // MÁSCARAS DE INPUT E FORMATAÇÃO
      // =======================================================================
      function maskPhone(v) {
        v = String(v || '').replace(/\\D/g, '');
        if (v.length > 11) v = v.slice(0, 11);
        if (v.length > 10) return v.replace(/^(\\d{2})(\\d{1})(\\d{4})(\\d{4}).*/, '($1) $2 $3-$4');
        if (v.length > 6) return v.replace(/^(\\d{2})(\\d{4})(\\d{0,4}).*/, '($1) $2-$3');
        if (v.length > 2) return v.replace(/^(\\d{2})(\\d{0,5})/, '($1) $2');
        if (v.length > 0) return v.replace(/^(\\d*)/, '($1');
        return v;
      }

      function maskCPF(v) {
        v = String(v || '').replace(/\\D/g, '');
        if (v.length > 11) v = v.slice(0, 11);
        if (v.length > 9) return v.replace(/^(\\d{3})(\\d{3})(\\d{3})(\\d{2}).*/, '$1.$2.$3-$4');
        if (v.length > 6) return v.replace(/^(\\d{3})(\\d{3})(\\d{0,3}).*/, '$1.$2.$3');
        if (v.length > 3) return v.replace(/^(\\d{3})(\\d{0,3})/, '$1.$2');
        return v;
      }

      function previewImage(inputElement, imgId) {
        if (inputElement.files && inputElement.files[0]) {
          const reader = new FileReader();
          reader.onload = function(e) {
            document.getElementById(imgId).src = e.target.result;
          };
          reader.readAsDataURL(inputElement.files[0]);
        }
      }

      function getBadgeTipoEquipe(tipo) {
        if (tipo === 'ajudante') return '<span class="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-50" style="font-size:0.62rem;">AJUDANTE</span>';
        if (tipo === 'motorista_avulso') return '<span class="badge bg-danger bg-opacity-10 text-danger border border-danger border-opacity-50" style="font-size:0.62rem;">MOT. AVULSO</span>';
        if (tipo === 'motorista') return '<span class="badge bg-success bg-opacity-10 text-accent border border-success border-opacity-50" style="font-size:0.62rem;">MOTORISTA</span>';
        return '<span class="badge bg-info bg-opacity-10 text-info border border-info border-opacity-50" style="font-size:0.62rem;">DIARISTA</span>';
      }

      // =======================================================================
      // GESTÃO DE EQUIPE (MODAL REFORMULADO)
      // =======================================================================
      function setFiltroTipoEquipe(tipo, btn) {
        filtroTipoEquipeAtual = tipo;
        document.querySelectorAll('#filtrosTipoEquipe .equipe-filter-pill').forEach(el => el.classList.remove('active'));
        if (btn) btn.classList.add('active');
        renderizarGestaoEquipe();
      }

      function limparBuscaEquipe() {
        const input = document.getElementById('buscaEquipe');
        if (input) {
          input.value = '';
          input.focus();
        }
        renderizarGestaoEquipe();
      }

      function copiarTextoRapido(texto, rotulo) {
        if (!texto) return;
        navigator.clipboard.writeText(texto)
          .then(() => mostrarToast('sucesso', 'Copiado!', (rotulo || 'Informação') + ' copiado para a área de transferência.'))
          .catch(() => mostrarToast('erro', 'Aviso', 'Não foi possível copiar automaticamente.'));
      }

      function renderizarGestaoEquipe() {
        const grid = document.getElementById('gridGestaoEquipe');
        if (!grid) return;

        const termo = (document.getElementById('buscaEquipe')?.value || '').trim().toLowerCase();
        const filtroPix = document.getElementById('filtroPixEquipe')?.value || 'todos';
        const ordem = document.getElementById('ordemEquipe')?.value || 'az';

        // Atualiza contadores gerais do modal
        const total = listaDB.length;
        const comPix = listaDB.filter(c => c.pix && String(c.pix).trim() !== '').length;
        const statTotal = document.getElementById('statEquipeTotal');
        const statCom = document.getElementById('statEquipeComPix');
        const statSem = document.getElementById('statEquipeSemPix');
        if (statTotal) statTotal.textContent = String(total);
        if (statCom) statCom.textContent = String(comPix);
        if (statSem) statSem.textContent = String(total - comPix);

        let filtrados = listaDB.filter(c => {
          const temPix = Boolean(c.pix && String(c.pix).trim() !== '');
          if (filtroTipoEquipeAtual !== 'todos' && c.tipo_usuario !== filtroTipoEquipeAtual) return false;
          if (filtroPix === 'ok' && !temPix) return false;
          if (filtroPix === 'pendente' && temPix) return false;

          if (termo) {
            const alvo = [c.nome, c.cpf, c.telefone, c.pix, c.banco, c.tipo_usuario].join(' ').toLowerCase();
            if (!alvo.includes(termo)) return false;
          }
          return true;
        });

        filtrados.sort((a, b) => {
          if (ordem === 'za') return String(b.nome || '').localeCompare(String(a.nome || ''), 'pt-BR');
          if (ordem === 'recentes') return Number(b.id) - Number(a.id);
          return String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR');
        });

        const contador = document.getElementById('contadorFiltradoEquipe');
        if (contador) contador.textContent = 'Exibindo ' + filtrados.length + ' de ' + total + ' colaborador(es)';

        if (filtrados.length === 0) {
          grid.innerHTML =
            '<div class="col-12 text-center text-muted py-5">' +
              '<i class="ph ph-users-slash fs-1 opacity-25 d-block mb-2"></i>' +
              '<p class="mb-2" style="font-size:0.82rem;">Nenhum colaborador encontrado com os filtros atuais.</p>' +
            '</div>';
          return;
        }

        grid.innerHTML = filtrados.map(c => {
          const temPix = Boolean(c.pix && String(c.pix).trim() !== '');
          const pixBadge = temPix
            ? '<span class="badge bg-success bg-opacity-10 text-accent border border-success border-opacity-25" style="font-size:0.62rem;">PIX OK</span>'
            : '<span class="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-25" style="font-size:0.62rem;">PIX PENDENTE</span>';

          const cpfFmt = maskCPF(c.cpf) || 'Não informado';
          const telFmt = maskPhone(c.telefone) || 'Não informado';
          const telLimpo = String(c.telefone || '').replace(/\\D/g, '');
          const btnWppTel = telLimpo.length >= 10
            ? '<a href="https://wa.me/55' + telLimpo + '" target="_blank" class="btn btn-sm btn-link text-accent p-0 ms-1" title="Chamar no WhatsApp"><i class="ph-fill ph-whatsapp-logo"></i></a>'
            : '';

          const btnCopiarPix = temPix
            ? '<button type="button" class="btn btn-sm btn-link text-accent p-0 ms-1" data-pix="' + window.escapeHtmlAttr(c.pix) + '" onclick="copiarTextoRapido(this.dataset.pix, \\'PIX\\')" title="Copiar chave PIX"><i class="ph ph-copy"></i></button>'
            : '';

          return '<div class="col-12 col-md-6">' +
            '<div class="equipe-member-card">' +
              '<div class="d-flex align-items-center justify-content-between gap-2">' +
                '<div class="d-flex align-items-center gap-2 min-w-0">' +
                  '<img src="' + window.escapeHtmlAttr(c.foto) + '" alt="' + window.escapeHtmlAttr(c.nome) + '" class="rounded-circle border border-custom flex-shrink-0" style="width: 44px; height: 44px; object-fit: cover;">' +
                  '<div class="min-w-0">' +
                    '<div class="fw-bold text-white text-truncate" style="font-size: 0.86rem;" title="' + window.escapeHtmlAttr(c.nome) + '">' + window.escapeHtmlAttr(c.nome) + '</div>' +
                    '<div class="d-flex align-items-center gap-1 flex-wrap mt-1">' +
                      getBadgeTipoEquipe(c.tipo_usuario) +
                      pixBadge +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +

              '<div class="equipe-info-box">' +
                '<div class="equipe-info-row">' +
                  '<span class="equipe-info-label"><i class="ph ph-identification-card"></i> CPF</span>' +
                  '<span class="equipe-info-val">' + window.escapeHtmlAttr(cpfFmt) + '</span>' +
                '</div>' +
                '<div class="equipe-info-row">' +
                  '<span class="equipe-info-label"><i class="ph ph-phone"></i> Contato</span>' +
                  '<span class="equipe-info-val d-inline-flex align-items-center">' + window.escapeHtmlAttr(telFmt) + btnWppTel + '</span>' +
                '</div>' +
                '<div class="equipe-info-row">' +
                  '<span class="equipe-info-label"><i class="ph ph-currency-circle-dollar"></i> Chave PIX</span>' +
                  '<span class="equipe-info-val d-inline-flex align-items-center ' + (temPix ? 'text-accent fw-semibold' : 'text-muted') + '" title="' + window.escapeHtmlAttr(c.pix || '') + '">' +
                    '<span class="text-truncate" style="max-width: 170px;">' + window.escapeHtmlAttr(temPix ? c.pix : 'Não cadastrado') + '</span>' + btnCopiarPix +
                  '</span>' +
                '</div>' +
                '<div class="equipe-info-row">' +
                  '<span class="equipe-info-label"><i class="ph ph-bank"></i> Banco</span>' +
                  '<span class="equipe-info-val">' + window.escapeHtmlAttr(c.banco || 'Não informado') + '</span>' +
                '</div>' +
              '</div>' +

              '<div class="d-flex align-items-center gap-2 mt-auto pt-1">' +
                '<button type="button" class="btn btn-sm btn-primary fw-bold flex-grow-1" onclick="abrirModalCriarPasta(' + c.id + ', true)">' +
                  '<i class="ph-bold ph-folder-plus me-1"></i> Nova Pasta' +
                '</button>' +
                '<button type="button" class="btn btn-sm btn-outline-secondary border-custom text-white px-2" onclick="abrirModalFormColaborador(' + c.id + ')" title="Editar Colaborador">' +
                  '<i class="ph ph-pencil-simple"></i>' +
                '</button>' +
                '<button type="button" class="btn btn-sm btn-outline-secondary border-custom text-danger px-2" onclick="abrirModalExcluirColaborador(' + c.id + ')" title="Excluir Colaborador">' +
                  '<i class="ph ph-trash"></i>' +
                '</button>' +
              '</div>' +
            '</div>' +
          '</div>';
        }).join('');
      }

      function abrirModalFormColaborador(id = null) {
        const modalEl = document.getElementById('modalFormColaborador');
        const form = document.getElementById('formColaborador');
        const formTitle = modalEl.querySelector('.modal-title');
        const preview = document.getElementById('previewFotoColab');

        form.reset();
        preview.src = 'https://ui-avatars.com/api/?name=Novo&background=1f1f1f&color=08c068';
        document.getElementById('uploadFotoColab').value = '';

        if (id) {
          const c = listaDB.find(x => String(x.id) === String(id));
          if (!c) return;
          formTitle.innerHTML = '<i class="ph-fill ph-pencil-simple me-2 text-accent"></i> Editar Colaborador';
          form.action = '/cadastros/usuarios/editar/' + id;

          form.nome.value = c.nome || '';
          form.tipo_usuario.value = c.tipo_usuario || 'diarista';
          form.cpf.value = maskCPF(c.cpf || '');
          form.telefone.value = maskPhone(c.telefone || '');
          form.banco.value = c.banco || '';
          form.pix.value = c.pix || '';
          preview.src = c.fotoRaw
            ? c.foto
            : 'https://ui-avatars.com/api/?name=' + encodeURIComponent(c.nome) + '&background=1f1f1f&color=08c068';
        } else {
          formTitle.innerHTML = '<i class="ph-fill ph-user-plus me-2 text-accent"></i> Novo Colaborador';
          form.action = '/cadastros/usuarios/novo';
        }

        const gestaoEl = document.getElementById('modalGerirColaboradores');
        const gestaoInst = bootstrap.Modal.getInstance(gestaoEl);
        if (gestaoInst) gestaoInst.hide();

        setTimeout(() => {
          bootstrap.Modal.getOrCreateInstance(modalEl).show();
        }, 260);
      }

      function abrirModalExcluirColaborador(id) {
        const c = listaDB.find(x => String(x.id) === String(id));
        if (!c) return;
        document.getElementById('excluirColaboradorNome').innerText = c.nome;
        document.getElementById('formExcluirColaborador').action = '/cadastros/usuarios/excluir/' + id;

        const gestaoEl = document.getElementById('modalGerirColaboradores');
        const gestaoInst = bootstrap.Modal.getInstance(gestaoEl);
        if (gestaoInst) gestaoInst.hide();

        setTimeout(() => {
          bootstrap.Modal.getOrCreateInstance(document.getElementById('modalExcluirColaborador')).show();
        }, 260);
      }

      function voltarParaGestaoModal(idModalAtual) {
        const atual = bootstrap.Modal.getInstance(document.getElementById(idModalAtual));
        if (atual) atual.hide();
        setTimeout(() => {
          renderizarGestaoEquipe();
          bootstrap.Modal.getOrCreateInstance(document.getElementById('modalGerirColaboradores')).show();
        }, 260);
      }

      // =======================================================================
      // GESTÃO DE CATEGORIAS DINÂMICAS DE DIÁRIAS
      // =======================================================================
      function renderizarTabelaCategorias() {
        const tbody = document.getElementById('tabelaCategorias');
        if (!tbody) return;

        if (categoriasDiarias.length === 0) {
          tbody.innerHTML = '<tr><td colspan="3" class="text-center text-muted py-4 small">Nenhuma categoria cadastrada.</td></tr>';
          return;
        }

        tbody.innerHTML = categoriasDiarias.map(cat => \`
          <tr>
            <td class="py-2 px-3">
              <input type="text" class="form-control form-control-sm border-0 bg-transparent text-white fw-bold shadow-none p-0 cat-nome" value="\${window.escapeHtmlAttr(cat.nome)}" placeholder="Nome da Categoria">
            </td>
            <td class="py-2 px-3">
              <input type="number" step="0.01" class="form-control form-control-sm border-0 bg-transparent text-white fw-bold shadow-none p-0 cat-valor" value="\${parseFloat(cat.valor).toFixed(2)}" placeholder="0.00">
            </td>
            <td class="py-2 px-2 text-center">
              <button type="button" class="btn btn-sm text-danger p-0" onclick="removerLinhaCategoria(this)"><i class="ph-bold ph-trash"></i></button>
            </td>
          </tr>
        \`).join('');
      }

      function adicionarLinhaCategoria() {
        categoriasDiarias.push({ nome: 'Nova Categoria', valor: 0.0 });
        renderizarTabelaCategorias();
      }

      function removerLinhaCategoria(btnElement) {
        const tr = btnElement.closest('tr');
        if (tr) tr.remove();
      }

      function atualizarSelectCategoriasModal() {
        const select = document.getElementById('itemTipoDiaria');
        if (!select) return;

        if (categoriasDiarias.length === 0) {
          select.innerHTML = '<option value="" disabled>Sem categorias cadastradas</option>';
          return;
        }

        select.innerHTML = categoriasDiarias.map(cat =>
          \`<option value="\${window.escapeHtmlAttr(cat.nome)}" data-val="\${cat.valor}">\${window.escapeHtmlAttr(cat.nome)} (R$ \${parseFloat(cat.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })})</option>\`
        ).join('');
      }

      function abrirModalCategorias() {
        renderizarTabelaCategorias();
      }

      async function salvarCategoriasAjax() {
        const tbody = document.getElementById('tabelaCategorias');
        if (!tbody) return;

        const rows = tbody.querySelectorAll('tr');
        const novasCategorias = [];

        rows.forEach(tr => {
          const inputNome = tr.querySelector('.cat-nome');
          const inputValor = tr.querySelector('.cat-valor');
          if (inputNome && inputValor) {
            const n = inputNome.value.trim();
            const v = parseFloat(inputValor.value);
            if (n && !isNaN(v)) novasCategorias.push({ nome: n, valor: v });
          }
        });

        mostrarSkeletonGlobais();
        try {
          const response = await fetch('/diaristas/categorias', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ categorias: novasCategorias })
          });
          const result = await response.json();
          if (result.success) {
            categoriasDiarias = novasCategorias;
            atualizarSelectCategoriasModal();
            mostrarToast('sucesso', 'Concluído', result.message);
            bootstrap.Modal.getInstance(document.getElementById('modalConfigTaxas'))?.hide();
          } else {
            mostrarToast('erro', 'Erro', result.message);
          }
        } catch (e) {
          mostrarToast('erro', 'Erro de Conexão', 'Não foi possível salvar as categorias.');
        } finally {
          ocultarSkeletonGlobais();
        }
      }

      // =======================================================================
      // CRIAÇÃO E GERENCIAMENTO DE PASTAS + WHATSAPP
      // =======================================================================
      function atualizarResumoCriarPasta() {
        const select = document.getElementById('selectCriarPastaColab');
        const box = document.getElementById('resumoCriarPastaColab');
        if (!select || !box) return;

        const colab = listaDB.find(x => String(x.id) === String(select.value));
        if (!colab) {
          box.classList.add('d-none');
          box.innerHTML = '';
          return;
        }

        const temPix = Boolean(colab.pix && String(colab.pix).trim() !== '');
        box.innerHTML =
          '<div class="d-flex align-items-center gap-2 mb-1">' +
            '<img src="' + window.escapeHtmlAttr(colab.foto) + '" class="rounded-circle border border-custom" style="width: 34px; height: 34px; object-fit: cover;">' +
            '<div>' +
              '<div class="fw-bold text-white" style="font-size:0.8rem;">' + window.escapeHtmlAttr(colab.nome) + '</div>' +
              getBadgeTipoEquipe(colab.tipo_usuario) +
            '</div>' +
          '</div>' +
          '<div class="equipe-info-row"><span class="equipe-info-label">CPF</span><span class="equipe-info-val">' + window.escapeHtmlAttr(maskCPF(colab.cpf) || 'N/A') + '</span></div>' +
          '<div class="equipe-info-row"><span class="equipe-info-label">PIX</span><span class="equipe-info-val ' + (temPix ? 'text-accent' : 'text-warning') + '">' + window.escapeHtmlAttr(temPix ? colab.pix : 'Pendente') + '</span></div>';
        box.classList.remove('d-none');
      }

      function abrirModalCriarPasta(colabId = null, vindoDaGestao = false) {
        const select = document.getElementById('selectCriarPastaColab');
        if (!select) return;

        if (!listaDB || listaDB.length === 0) {
          mostrarToast('erro', 'Sem Colaboradores', 'Cadastre ao menos um colaborador na Gestão de Equipe antes de abrir uma pasta.');
          return;
        }

        const ordenados = [...listaDB].sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'));
        select.innerHTML = '<option value="">Selecione um colaborador...</option>' +
          ordenados.map(c => '<option value="' + c.id + '">' + window.escapeHtmlAttr(c.nome) + '</option>').join('');

        if (colabId) {
          select.value = String(colabId);
        }
        atualizarResumoCriarPasta();

        if (vindoDaGestao) {
          const gestaoInst = bootstrap.Modal.getInstance(document.getElementById('modalGerirColaboradores'));
          if (gestaoInst) gestaoInst.hide();
          setTimeout(() => {
            bootstrap.Modal.getOrCreateInstance(document.getElementById('modalCriarPasta')).show();
          }, 260);
        } else {
          bootstrap.Modal.getOrCreateInstance(document.getElementById('modalCriarPasta')).show();
        }
      }

      function fmtDataJs(dStr) {
        if (!dStr) return '-';
        try {
          const onlyDate = dStr.split('T')[0];
          const [ano, mes, dia] = onlyDate.split('-');
          return \`\${dia}/\${mes}/\${ano}\`;
        } catch (e) {
          return dStr;
        }
      }

      function enviarWppPasta(pastaId) {
        const p = pastasDB.find(x => String(x.id) === String(pastaId));
        if (!p) return;

        let msg = \`Relatório de Fechamento de Diárias - Ecoflow\\n\\n\`;
        msg += \`[Colaborador: \${p.nome_colaborador} ]\\n\`;
        msg += \`Pasta #\${p.id}  |  Início: \${p.data_abertura}\\n\\n\`;
        msg += \`Resumo de Registros:\\n\`;

        if (p.itens && p.itens.length > 0) {
          p.itens.forEach(item => {
            msg += \`> \${fmtDataJs(item.data_servico)} - \${item.tipo_viagem}: R$ \${parseFloat(item.valor_total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\\n\`;
          });
        }

        msg += \`\\n-------------------------------------------------\\n\\n\`;
        msg += \`Dados Bancários:\\n\`;
        msg += \`> PIX: \${p.pix}\\n\`;
        msg += \`> Banco: \${p.banco}\\n\`;
        msg += \`> CPF: \${p.cpf}\\n\`;
        msg += \`> TOTAL A PAGAR: R$ \${parseFloat(p.valor_total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\`;

        const url = \`https://wa.me/557196785385?text=\${encodeURIComponent(msg)}\`;
        window.open(url, '_blank');
      }

      function abrirPastaFechamento(pastaId) {
        const p = pastasDB.find(x => String(x.id) === String(pastaId));
        if (!p) return;

        document.getElementById('visorPastaId').innerText = p.id;
        document.getElementById('visorPastaNome').innerText = p.nome_colaborador;
        document.getElementById('visorPixPasta').innerText = p.pix + (p.banco ? ' (' + p.banco + ')' : '');

        document.getElementById('formItemPastaId').value = p.id;
        document.getElementById('formItemColabId').value = p.colaborador_id;
        document.getElementById('itemData').value = new Date().toISOString().split('T')[0];
        document.getElementById('itemQtd').value = 1;

        atualizarSelectCategoriasModal();
        calcularDiariaPasta();

        const tbody = document.getElementById('tabelaItensPasta');
        if (p.itens && p.itens.length > 0) {
          tbody.innerHTML = p.itens.map(item => {
            const btnExcluir = p.status !== 'PAGO'
              ? \`<form method="POST" action="/pagamentos/excluir/\${item.id}" onsubmit="prepararSubmissaoSimples(event, this, 'Item Excluído!');"><input type="hidden" name="redirect_to" value="/diaristas"><button type="submit" class="btn btn-sm btn-outline-secondary text-danger border-custom p-1"><i class="ph-bold ph-trash"></i></button></form>\`
              : '<i class="ph-fill ph-lock-key text-accent opacity-50"></i>';

            return \`<tr>
              <td class="text-white px-3">\${fmtDataJs(item.data_servico)}</td>
              <td>\${window.escapeHtmlAttr(item.tipo_viagem)}</td>
              <td class="text-center">\${item.qtd_entregas}</td>
              <td class="text-end fw-bold text-accent">R$ \${parseFloat(item.valor_total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
              <td class="text-center">\${btnExcluir}</td>
            </tr>\`;
          }).join('');
        } else {
          tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4"><i class="ph-fill ph-receipt fs-1 opacity-25 mb-2 d-block"></i>Pasta vazia.</td></tr>';
        }

        const colAcao = document.getElementById('colunaAcaoPasta');
        const areaEsq = document.getElementById('formInserirItem');
        const avisoEsq = document.getElementById('avisoPastaFechada');
        const rodapeAberto = document.getElementById('rodapeFechamentoPasta');
        const rodapeFechado = document.getElementById('rodapePastaMorta');

        if (p.status === 'PAGO') {
          colAcao.innerHTML = '<i class="ph-fill ph-lock-key"></i>';
          areaEsq.style.display = 'none';
          avisoEsq.style.display = 'block';

          rodapeAberto.classList.remove('d-flex');
          rodapeAberto.style.display = 'none';
          rodapeFechado.classList.add('d-flex');
          rodapeFechado.style.display = 'flex';

          document.getElementById('visorSomaFechada').innerText = 'R$ ' + parseFloat(p.valor_total).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
          if (p.comprovante) {
            document.getElementById('linkComprovanteFechada').href = '/uploads/' + p.comprovante;
            document.getElementById('linkComprovanteFechada').style.display = 'inline-block';
          } else {
            document.getElementById('linkComprovanteFechada').style.display = 'none';
          }
        } else {
          colAcao.innerHTML = 'Excluir';
          areaEsq.style.display = 'block';
          avisoEsq.style.display = 'none';

          rodapeFechado.classList.remove('d-flex');
          rodapeFechado.style.display = 'none';

          if (p.itens && p.itens.length > 0) {
            rodapeAberto.classList.add('d-flex');
            rodapeAberto.style.display = 'flex';
            document.getElementById('visorSomaPasta').innerText = 'R$ ' + parseFloat(p.valor_total).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
            document.getElementById('formFecharPasta').action = '/diaristas/pasta/fechar/' + p.id;
            document.getElementById('btnWppPasta').onclick = () => enviarWppPasta(p.id);
          } else {
            rodapeAberto.classList.remove('d-flex');
            rodapeAberto.style.display = 'none';
          }
        }

        bootstrap.Modal.getOrCreateInstance(document.getElementById('modalGerenciarPasta')).show();
      }

      function calcularDiariaPasta() {
        const select = document.getElementById('itemTipoDiaria');
        const option = select && select.options[select.selectedIndex];
        if (!option) return;

        const valorBase = parseFloat(option.getAttribute('data-val')) || 0;
        const qtd = parseInt(document.getElementById('itemQtd').value, 10) || 1;
        const total = valorBase * qtd;

        document.getElementById('itemValorVisor').innerText = 'R$ ' + total.toLocaleString('pt-BR', { minimumFractionDigits: 2 });
        document.getElementById('itemValorTotal').value = total.toFixed(2);
      }

      // =======================================================================
      // SKELETON LOADERS & AJAX
      // =======================================================================
      function gerarSkeletonTabela(quantidade = 5) {
        let html = '';
        for (let i = 0; i < quantidade; i++) {
          html += \`
          <tr class="align-middle" style="height: 50px;">
            <td class="py-2 px-3">
              <div class="d-flex align-items-center">
                <div class="skeleton-dark skeleton-avatar-view me-2 flex-shrink-0"></div>
                <div class="skeleton-dark skeleton-text-view" style="width: 140px; margin: 0; height: 12px;"></div>
              </div>
            </td>
            <td class="py-2 px-3"><div class="skeleton-dark skeleton-text-view" style="width: 90px; margin: 0; height: 12px;"></div></td>
            <td class="py-2 px-3 text-center"><div class="skeleton-dark skeleton-text-view" style="width: 70px; margin: 0 auto; height: 12px;"></div></td>
            <td class="py-2 px-3"><div class="skeleton-dark skeleton-text-view" style="width: 85px; margin: 0; height: 12px;"></div></td>
            <td class="py-2 px-3 text-center"><div class="skeleton-dark skeleton-text-view" style="width: 80px; margin: 0 auto; height: 12px;"></div></td>
            <td class="text-end py-2 px-3"><div class="skeleton-dark skeleton-btn-view"></div></td>
          </tr>\`;
        }
        return html;
      }

      function mostrarSkeletonGlobais() {
        const container = document.getElementById('tabelaContainer');
        if (!container || document.getElementById('skeleton-temp-container')) return;

        const skeletonHTML = \`
          <div id="skeleton-temp-container" class="section-panel shadow-sm mb-4">
            <div class="table-responsive">
              <table class="table table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th class="py-2 px-3">Colaborador / Pasta</th>
                    <th class="py-2 px-3">Data Abertura</th>
                    <th class="py-2 px-3 text-center">Registros Inseridos</th>
                    <th class="py-2 px-3">Valor Total</th>
                    <th class="py-2 px-3 text-center">Status da Pasta</th>
                    <th class="py-2 px-3 text-end">Ações</th>
                  </tr>
                </thead>
                <tbody>\${gerarSkeletonTabela(5)}</tbody>
              </table>
            </div>
          </div>\`;

        container.style.display = 'none';
        container.insertAdjacentHTML('beforebegin', skeletonHTML);
      }

      function ocultarSkeletonGlobais() {
        const tempSkeleton = document.getElementById('skeleton-temp-container');
        if (tempSkeleton) tempSkeleton.remove();
        const container = document.getElementById('tabelaContainer');
        if (container) container.style.display = '';
      }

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

      async function prepararBuscaSimples(event, form, titleMsg) {
        if (event) event.preventDefault();
        mostrarSkeletonGlobais();
        try {
          const url = form.action + '?' + new URLSearchParams(new FormData(form)).toString();
          const response = await fetch(url, { method: 'GET' });
          if (response.ok) {
            const html = await response.text();
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const oldContent = document.querySelector('.content');
            const newContent = doc.querySelector('.content');
            if (oldContent && newContent) oldContent.innerHTML = newContent.innerHTML;
            atualizarModaisDinamicos(doc);
            atualizarParallaxHero(true);
            renderizarGestaoEquipe();

            window.history.pushState({}, '', url);
            mostrarToast('sucesso', 'Busca Concluída!', titleMsg);
          } else {
            mostrarToast('erro', 'Erro', 'Não foi possível realizar a busca.');
          }
        } catch (err) {
          mostrarToast('erro', 'Falha', 'Verifique a sua rede.');
        } finally {
          ocultarSkeletonGlobais();
        }
      }

      function limparFiltros() {
        const form = document.getElementById('formFiltro');
        if (form) {
          form.querySelectorAll('input, select').forEach(el => { el.value = ''; });
          prepararBuscaSimples(null, form, 'Filtros limpos!');
        }
      }

      async function navegarPagina(event, url) {
        event.preventDefault();
        mostrarSkeletonGlobais();
        try {
          const response = await fetch(url, { method: 'GET' });
          if (response.ok) {
            const html = await response.text();
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const oldContent = document.querySelector('.content');
            const newContent = doc.querySelector('.content');
            if (oldContent && newContent) oldContent.innerHTML = newContent.innerHTML;
            atualizarModaisDinamicos(doc);
            atualizarParallaxHero(true);
            renderizarGestaoEquipe();
            window.history.pushState({}, '', url);
          }
        } catch (err) {
          mostrarToast('erro', 'Erro', 'Falha ao carregar.');
        } finally {
          ocultarSkeletonGlobais();
        }
      }

      async function prepararSubmissaoSimples(event, form, titleMsg) {
        event.preventDefault();
        if (!form.checkValidity()) { form.reportValidity(); return; }
        if (isSubmitting) return;

        let keepPastaIdOpen = null;
        let keepGestaoEquipeOpen = false;

        if (form.id === 'formInserirItem') {
          keepPastaIdOpen = document.getElementById('formItemPastaId').value;
        } else if (form.action.includes('/pagamentos/excluir/') && form.closest('#modalGerenciarPasta')) {
          keepPastaIdOpen = document.getElementById('visorPastaId').innerText;
        } else if (form.id === 'formColaborador' || form.id === 'formExcluirColaborador') {
          keepGestaoEquipeOpen = true;
        }

        const modalEl = form.closest('.modal');
        if (modalEl) bootstrap.Modal.getInstance(modalEl)?.hide();

        document.querySelectorAll('.modal-backdrop').forEach(b => b.remove());
        document.body.classList.remove('modal-open');
        document.body.style = '';

        mostrarSkeletonGlobais();
        isSubmitting = true;

        try {
          let fetchOptions = { method: form.method || 'POST' };
          if (form.enctype === 'multipart/form-data') {
            fetchOptions.body = new FormData(form);
          } else {
            const formData = new URLSearchParams();
            const fd = new FormData(form);
            for (const [key, value] of fd.entries()) formData.append(key, value);
            fetchOptions.headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
            fetchOptions.body = formData.toString();
          }

          const response = await fetch(form.action, fetchOptions);
          if (response.ok) {
            const freshResponse = await fetch(window.location.href);
            const html = await freshResponse.text();
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const oldContent = document.querySelector('.content');
            const newContent = doc.querySelector('.content');
            if (oldContent && newContent) oldContent.innerHTML = newContent.innerHTML;

            atualizarModaisDinamicos(doc);
            atualizarParallaxHero(true);
            renderizarGestaoEquipe();

            if (keepPastaIdOpen) {
              setTimeout(() => abrirPastaFechamento(keepPastaIdOpen), 200);
            } else if (keepGestaoEquipeOpen) {
              setTimeout(() => {
                renderizarGestaoEquipe();
                bootstrap.Modal.getOrCreateInstance(document.getElementById('modalGerirColaboradores')).show();
              }, 200);
            }

            mostrarToast('sucesso', 'Concluído!', titleMsg);
          } else {
            mostrarToast('erro', 'Erro', 'Falha ao salvar no banco de dados.');
          }
        } catch (err) {
          mostrarToast('erro', 'Conexão', 'Verifique a sua internet.');
        } finally {
          isSubmitting = false;
          ocultarSkeletonGlobais();
        }
      }

      function atualizarModaisDinamicos(doc) {
        const staticModals = ['sidebarMenu', 'modalFotoPerfil', 'modalMeuPerfil'];
        document.querySelectorAll('.modal').forEach(m => {
          if (!staticModals.includes(m.id)) m.remove();
        });
        doc.querySelectorAll('.modal').forEach(m => {
          if (!staticModals.includes(m.id)) document.body.appendChild(m.cloneNode(true));
        });

        const newDiaristasData = doc.getElementById('diaristasData');
        if (newDiaristasData) listaDB = JSON.parse(newDiaristasData.textContent || '[]');

        const newPastasData = doc.getElementById('pastasData');
        if (newPastasData) pastasDB = JSON.parse(newPastasData.textContent || '[]');

        const newCatsData = doc.getElementById('catsData');
        if (newCatsData) categoriasDiarias = JSON.parse(newCatsData.textContent || '[]');
      }

      document.addEventListener('DOMContentLoaded', () => {
        iniciarParallaxHero();
        renderizarGestaoEquipe();
      });

      document.addEventListener('show.bs.modal', (e) => {
        if (e.target && e.target.id === 'modalGerirColaboradores') {
          renderizarGestaoEquipe();
        }
      });
    </script>
  </body>
  </html>
  `;
}

module.exports = diaristasView;