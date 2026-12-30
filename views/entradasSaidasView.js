// views/entradasSaidasView.js
const menuLateral = require("./menuLateral");
const termosComponent = require("./termosComponent");

function entradasSaidasView(usuario, movimentacoes = [], paginacao = {}, filtros = {}) {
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

  const fmtMoeda = (n) =>
    Number(n || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const fmtData = (d) => {
    try {
      if (!d) return "-";
      const dt = new Date(d);
      const userTimezoneOffset = dt.getTimezoneOffset() * 60000;
      return new Date(dt.getTime() + userTimezoneOffset).toLocaleDateString("pt-BR");
    } catch {
      return d || "-";
    }
  };

  const meses = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ];
  const dataAtual = new Date();
  const mesAtualStr = meses[dataAtual.getMonth()] + " de " + dataAtual.getFullYear();
  const hojeIso = dataAtual.toISOString().split("T")[0];

  const totalEntradas = Number(paginacao.totalEntradas || 0);
  const totalSaidas = Number(paginacao.totalSaidas || 0);
  const totalCaixaCalc = Number(paginacao.totalCaixa || 0);

  const displayTotalCaixa = totalCaixaCalc < 0 ? 0 : totalCaixaCalc;
  const corTotal = displayTotalCaixa > 0 ? "accent" : "secondary";
  const sinalTotal = displayTotalCaixa > 0 ? "+" : "";

  const volumeTotal = totalEntradas + totalSaidas;
  const pctEntradas = volumeTotal > 0 ? Math.round((totalEntradas / volumeTotal) * 100) : 50;
  const pctSaidas = volumeTotal > 0 ? 100 - pctEntradas : 50;
  const resultadoFluxo = totalEntradas - totalSaidas;
  const corResultado = resultadoFluxo > 0 ? "accent" : (resultadoFluxo < 0 ? "danger" : "white-50");
  const sinalResultado = resultadoFluxo > 0 ? "+ " : (resultadoFluxo < 0 ? "- " : "");

  const linhasTabela = movimentacoes
    .map((m) => {
      const isEntrada = m.tipo === "entrada";
      const corClass = isEntrada ? "success" : "danger";
      const sinal = isEntrada ? "+" : "-";
      const icone = isEntrada ? "ph-arrow-down-left" : "ph-arrow-up-right";

      return `
      <tr style="cursor: pointer; height: 50px;" class="align-middle table-hover-row" onclick="bootstrap.Modal.getOrCreateInstance(document.getElementById('detalheModal${m.id}')).show();" title="Clique para ver detalhes, saldo e assinatura">
        <td class="text-white-50 fw-medium py-2 px-3 text-nowrap" style="font-size: 0.76rem;">
          <i class="ph ph-calendar-blank me-1"></i> ${fmtData(m.data)}
        </td>
        <td class="py-2 px-3">
          <span class="badge bg-${corClass} bg-opacity-10 text-${corClass} border border-${corClass} border-opacity-50 px-2 py-1" style="min-width: 88px; font-size: 0.66rem;">
            <i class="ph-bold ${icone} me-1"></i> ${isEntrada ? "Entrada" : "Saída"}
          </span>
        </td>
        <td class="py-2 px-3">
          <div class="text-truncate text-white fw-medium" style="max-width: 280px; font-size: 0.82rem;" title="${escapeHtmlAttr(m.descricao || "Sem descrição")}">
            ${escapeHtmlAttr(m.descricao || "Sem descrição")}
          </div>
          ${m.observacao ? `<div class="text-truncate text-muted" style="max-width: 280px; font-size: 0.68rem;">${escapeHtmlAttr(m.observacao)}</div>` : ""}
        </td>
        <td class="py-2 px-3">
          <div class="text-truncate text-white-50" style="max-width: 200px; font-size: 0.76rem;" title="Assinante: ${escapeHtmlAttr(m.nome_assinante || "Não informado")}">
            <i class="ph ph-pen-nib text-accent me-1"></i> ${escapeHtmlAttr(m.nome_assinante || "Não informado")}
          </div>
        </td>
        <td class="text-end fw-bold text-${corClass} py-2 px-3 text-nowrap tabular-nums" style="font-size: 0.86rem;">
          ${sinal} R$ ${fmtMoeda(m.valor)}
        </td>
        <td class="text-end py-2 px-3 text-nowrap" onclick="event.stopPropagation();">
          ${!isEntrada ? `
            <a href="/movimentacoes/comprovante/${m.id}" target="_blank" class="btn btn-sm btn-outline-secondary border-custom text-info py-1 px-2" style="font-size: 0.74rem;" title="Comprovante PDF">
              <i class="ph ph-file-pdf"></i>
            </a>
          ` : ""}
          <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-warning py-1 px-2 ms-1" style="font-size: 0.74rem;"
                  onclick="bootstrap.Modal.getOrCreateInstance(document.getElementById('editarModal${m.id}')).show();" title="Editar">
            <i class="ph ph-pencil-simple"></i>
          </button>
          <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-danger py-1 px-2 ms-1" style="font-size: 0.74rem;"
                  onclick="bootstrap.Modal.getOrCreateInstance(document.getElementById('excluirModal${m.id}')).show();" title="Excluir">
            <i class="ph ph-trash"></i>
          </button>
        </td>
      </tr>
      `;
    })
    .join("");

  const modais = movimentacoes
    .map((m) => {
      const isEntrada = m.tipo === "entrada";
      const corClass = isEntrada ? "success" : "danger";
      const sinal = isEntrada ? "+" : "-";

      const saldoAnt = Number(m.saldo_anterior) || 0;
      const saldoNov = Number(m.saldo_novo) || 0;

      return `
      <div class="modal fade" id="detalheModal${m.id}" tabindex="-1">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content erp-modal shadow-lg border-0">
            <div class="modal-header border-custom">
              <h6 class="modal-title fw-bold text-white" style="font-size: 0.9rem;">
                <i class="ph-fill ph-receipt text-accent me-2"></i> Detalhes da Movimentação
              </h6>
              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
            </div>
            <div class="modal-body p-4 bg-custom-dark">
              <div class="row g-2 mb-3">
                <div class="col-12 col-sm-5 d-flex flex-column">
                  <div class="bg-custom-darker p-3 rounded border border-custom h-100 d-flex flex-column justify-content-center align-items-center text-center">
                    <span class="badge bg-${corClass} bg-opacity-10 text-${corClass} border border-${corClass} border-opacity-50 mb-2 px-2 py-1" style="font-size:0.66rem; letter-spacing: 0.06em;">
                      ${isEntrada ? "ENTRADA" : "SAÍDA"}
                    </span>
                    <h4 class="fw-bold text-${corClass} mb-1 tabular-nums">${sinal} R$ ${fmtMoeda(m.valor)}</h4>
                    <p class="text-white-50 mb-0" style="font-size:0.74rem;"><i class="ph ph-calendar-blank me-1"></i> ${fmtData(m.data)}</p>
                  </div>
                </div>

                <div class="col-12 col-sm-7 d-flex flex-column">
                  <div class="bg-custom-darker p-3 rounded border border-custom h-100 d-flex flex-column justify-content-center">
                    <h6 class="text-white-50 fw-bold mb-2 text-center border-bottom border-custom pb-2" style="font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.05em;">
                      <i class="ph ph-clock-counter-clockwise me-1"></i> Rastreio de Saldo
                    </h6>
                    <div class="d-flex align-items-center justify-content-around px-1">
                      <div class="text-center">
                        <span class="d-block text-muted fw-bold mb-1" style="font-size: 0.6rem; text-transform: uppercase;">Anterior</span>
                        <span class="badge bg-custom-dark border border-custom text-white-50 px-2 py-1 tabular-nums" style="font-size: 0.74rem;">
                          R$ ${fmtMoeda(saldoAnt)}
                        </span>
                      </div>
                      <div class="text-center px-1">
                        <i class="ph-bold ph-arrow-right text-${corClass}"></i>
                      </div>
                      <div class="text-center">
                        <span class="d-block text-muted fw-bold mb-1" style="font-size: 0.6rem; text-transform: uppercase;">Novo</span>
                        <span class="badge bg-${corClass} ${isEntrada ? "text-dark" : "text-white"} fw-bold px-2 py-1 tabular-nums" style="font-size: 0.74rem;">
                          R$ ${fmtMoeda(saldoNov)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div class="bg-custom-darker p-3 rounded mb-3 border border-custom d-flex flex-column gap-2">
                <div>
                  <span class="text-muted fw-bold text-uppercase d-block" style="font-size: 0.64rem; letter-spacing: 0.05em;">Descrição</span>
                  <p class="mb-0 text-white" style="font-size:0.82rem; word-break: break-word;">${escapeHtmlAttr(m.descricao || "Sem descrição")}</p>
                </div>
                <div class="pt-2 border-top border-custom">
                  <span class="text-muted fw-bold text-uppercase d-block" style="font-size: 0.64rem; letter-spacing: 0.05em;">Observações</span>
                  <p class="mb-0 text-white-50" style="font-size:0.76rem; word-break: break-word;">${escapeHtmlAttr(m.observacao || "Nenhuma observação registrada.")}</p>
                </div>
                <div class="pt-2 border-top border-custom d-flex align-items-center justify-content-between">
                  <span class="text-muted fw-bold text-uppercase" style="font-size: 0.64rem; letter-spacing: 0.05em;">Registrado por</span>
                  <span class="text-white-50" style="font-size:0.76rem;"><i class="ph ph-desktop text-accent me-1"></i> ${escapeHtmlAttr(m.responsavel || "Sistema")}</span>
                </div>
              </div>

              <div class="border border-custom rounded p-3 text-center bg-custom-darker">
                <h6 class="fw-bold text-white mb-2" style="font-size:0.78rem;">Assinatura · ${escapeHtmlAttr(m.nome_assinante || "Não informado")}</h6>
                ${
                  m.assinatura_base64
                    ? `<img src="${m.assinatura_base64}" alt="Assinatura" style="max-width: 100%; height: auto; max-height: 110px; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 5px; filter: invert(1) brightness(2);">`
                    : `<div class="text-muted py-2" style="font-size:0.75rem;"><i class="ph ph-signature fs-2 opacity-25 d-block mb-1"></i>Nenhuma assinatura capturada.</div>`
                }
              </div>
            </div>
            <div class="modal-footer border-custom d-flex flex-nowrap gap-2">
              ${!isEntrada ? `<a href="/movimentacoes/comprovante/${m.id}" target="_blank" class="btn btn-sm btn-outline-danger w-100 fw-bold"><i class="ph-bold ph-file-pdf me-1"></i> Comprovante PDF</a>` : ""}
              <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Fechar</button>
            </div>
          </div>
        </div>
      </div>

      <div class="modal fade" id="editarModal${m.id}" tabindex="-1" data-bs-backdrop="static">
        <div class="modal-dialog modal-dialog-centered">
          <form method="POST" action="/movimentacoes/editar/${m.id}" class="modal-content erp-modal shadow-lg border-0" onsubmit="prepararSubmissaoSimples(event, this, 'Registro Atualizado!')">
            <div class="modal-header border-custom">
              <h6 class="modal-title fw-bold text-white" style="font-size: 0.88rem;"><i class="ph-fill ph-pencil-simple text-warning me-2"></i> Editar Movimentação</h6>
              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
            </div>
            <div class="modal-body p-4 bg-custom-dark">
              <div class="row g-3">
                <div class="col-12 col-md-6">
                  <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.76rem;">Data</label>
                  <input type="date" name="data" class="form-control form-control-sm" value="${String(m.data).slice(0, 10)}" required>
                </div>
                <div class="col-12 col-md-6">
                  <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.76rem;">Valor (R$)</label>
                  <input type="text" name="valor" class="form-control form-control-sm mask-moeda tabular-nums fw-bold text-${corClass}" oninput="maskMoeda(this)" value="${fmtMoeda(m.valor)}" required>
                </div>
                <div class="col-12">
                  <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.76rem;">Nome de quem ${isEntrada ? "entregou" : "retirou"}</label>
                  <input type="text" name="nome_assinante" class="form-control form-control-sm" value="${escapeHtmlAttr(m.nome_assinante || "")}" required placeholder="Nome do assinante">
                </div>
                <div class="col-12">
                  <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.76rem;">Descrição</label>
                  <input type="text" name="descricao" class="form-control form-control-sm" value="${escapeHtmlAttr(m.descricao || "")}" required>
                </div>
                <div class="col-12">
                  <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.76rem;">Observações</label>
                  <textarea name="observacao" class="form-control form-control-sm" rows="2">${escapeHtmlAttr(m.observacao || "")}</textarea>
                </div>
              </div>
            </div>
            <div class="modal-footer border-custom d-flex flex-nowrap">
              <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
              <button type="submit" class="btn btn-sm btn-primary w-100 fw-bold text-dark"><i class="ph-bold ph-floppy-disk me-1"></i> Salvar</button>
            </div>
          </form>
        </div>
      </div>

      <div class="modal fade" id="excluirModal${m.id}" tabindex="-1" data-bs-backdrop="static">
        <div class="modal-dialog modal-sm modal-dialog-centered">
          <div class="modal-content erp-modal border-0 shadow-lg">
            <form method="POST" action="/movimentacoes/excluir/${m.id}" onsubmit="prepararSubmissaoSimples(event, this, 'Registro Excluído!')">
              <div class="modal-body text-center p-4 bg-custom-darker">
                <i class="ph-fill ph-warning-circle text-danger mb-3" style="font-size: 3rem;"></i>
                <h6 class="fw-bold text-white mb-2" style="font-size: 0.9rem;">Excluir este registro?</h6>
                <p class="text-muted mb-0" style="font-size:0.78rem;">Esta ação é irreversível e recalculará o saldo do caixa.</p>
              </div>
              <div class="modal-footer border-0 justify-content-center d-flex flex-nowrap">
                <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Não</button>
                <button type="submit" class="btn btn-sm btn-danger w-100 fw-bold">Sim, Excluir</button>
              </div>
            </form>
          </div>
        </div>
      </div>
      `;
    })
    .join("");

  const qsParams = [];
  if (filtros.data_inicio) qsParams.push(`data_inicio=${encodeURIComponent(filtros.data_inicio)}`);
  if (filtros.data_fim) qsParams.push(`data_fim=${encodeURIComponent(filtros.data_fim)}`);
  if (filtros.tipo) qsParams.push(`tipo=${encodeURIComponent(filtros.tipo)}`);
  const baseQueryString = qsParams.length > 0 ? "&" + qsParams.join("&") : "";

  const pageLinks = (() => {
    const delta = 2;
    const paginas = [];
    let ultima;
    let html = "";

    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || (i >= page - delta && i <= page + delta)) {
        paginas.push(i);
      }
    }

    paginas.forEach((p) => {
      if (ultima) {
        if (p - ultima === 2) {
          html += `<li class="page-item"><a class="page-link" href="/entradas-saidas?page=${ultima + 1}${baseQueryString}" onclick="navegarPagina(event, this.href)">${ultima + 1}</a></li>`;
        } else if (p - ultima > 2) {
          html += `<li class="page-item disabled"><span class="page-link border-0">...</span></li>`;
        }
      }
      html += `<li class="page-item ${p === page ? "active" : ""}"><a class="page-link ${p === page ? "fw-bold" : ""}" href="/entradas-saidas?page=${p}${baseQueryString}" onclick="navegarPagina(event, this.href)">${p}</a></li>`;
      ultima = p;
    });

    return html;
  })();

  const paginacaoHtml =
    totalPages > 1
      ? `
      <nav aria-label="Paginação" class="mt-3">
        <ul class="pagination pagination-sm justify-content-center mb-4">
          <li class="page-item ${page <= 1 ? "disabled" : ""}">
            <a class="page-link" href="/entradas-saidas?page=${page - 1}${baseQueryString}" onclick="navegarPagina(event, this.href)">&laquo;</a>
          </li>
          ${pageLinks}
          <li class="page-item ${page >= totalPages ? "disabled" : ""}">
            <a class="page-link" href="/entradas-saidas?page=${page + 1}${baseQueryString}" onclick="navegarPagina(event, this.href)">&raquo;</a>
          </li>
        </ul>
      </nav>
      `
      : "";

  const menuHTML = menuLateral(user, "/entradas-saidas");

  const modalImprimirComprovanteHtml = `
  <div class="modal fade" id="modalImprimirComprovante" tabindex="-1" data-bs-backdrop="static">
    <div class="modal-dialog modal-dialog-centered modal-sm">
      <div class="modal-content erp-modal border-0 shadow-lg">
        <div class="modal-header border-0 pb-0 pt-3 px-3">
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Fechar"></button>
        </div>
        <div class="modal-body text-center p-4 pt-2 bg-custom-darker">
          <div class="mb-3">
            <div class="d-inline-flex align-items-center justify-content-center bg-danger bg-opacity-10 rounded-circle" style="width: 72px; height: 72px; border: 1px solid rgba(220,53,69,0.35);">
              <i class="ph-fill ph-file-pdf text-danger" style="font-size: 2rem;"></i>
            </div>
          </div>
          <h6 class="fw-bold text-white mb-2">Retirada Registrada</h6>
          <p class="text-white-50 mb-4" style="font-size:0.8rem; line-height: 1.45;">Deseja gerar o comprovante em PDF com a assinatura do recebedor agora?</p>
          <div class="d-flex flex-column gap-2">
            <a href="#" target="_blank" id="btnImprimirComprovanteModal" class="btn btn-sm btn-danger fw-bold" onclick="bootstrap.Modal.getInstance(document.getElementById('modalImprimirComprovante')).hide();">
              <i class="ph-bold ph-file-pdf me-1"></i> Gerar Comprovante PDF
            </a>
            <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-white-50 fw-bold" data-bs-dismiss="modal">
              Agora Não
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
  `;

  return `
  <!DOCTYPE html>
  <html lang="pt-br">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>Entradas / Saídas | Ecoflow</title>
    <link rel="icon" type="image/x-icon" href="/img/favicon.ico">
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
    <script src="https://unpkg.com/@phosphor-icons/web"></script>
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
      .content { flex: 1; padding: 20px 24px 60px 24px; overflow-y: auto; position: relative; background-color: var(--bg-main); }

      .bg-custom-dark { background-color: #2a2a2a !important; }
      .bg-custom-darker { background-color: #202020 !important; }
      .border-custom { border-color: rgba(255,255,255,0.08) !important; border-width: 1px; }
      .text-accent { color: var(--accent) !important; }
      .text-dark { color: #151515 !important; }
      .text-muted { color: rgba(255,255,255,0.52) !important; }
      .tabular-nums { font-variant-numeric: tabular-nums; }

      .btn-primary, .btn-success { background-color: var(--accent); border-color: var(--accent); color: #151515; }
      .btn-primary:hover, .btn-success:hover, .btn-primary:active, .btn-success:active { background-color: var(--accent-hover) !important; border-color: var(--accent-hover) !important; color: #ffffff !important; }
      .btn-outline-secondary { color: rgba(255,255,255,0.72); border-color: rgba(255,255,255,0.14); }
      .btn-outline-secondary:hover { background-color: rgba(255,255,255,0.08); color: #fff; border-color: rgba(255,255,255,0.24); }

      .form-control, .form-select, .input-group-text { background-color: #1c1c1c; border: 1px solid rgba(255,255,255,0.1); color: #fff !important; font-size: 0.8rem; }
      .form-control:focus, .form-select:focus { background-color: #242424; border-color: var(--accent); color: #fff !important; box-shadow: 0 0 0 0.2rem rgba(8, 192, 104, 0.2); }
      .form-control::placeholder { color: rgba(255,255,255,0.38) !important; }
      .input-group-text { background-color: #242424; color: rgba(255,255,255,0.6) !important; }
      input[type="date"] { color-scheme: dark; }

      /* =====================================================================
         HERO FINANCEIRO + PARALLAX
      ===================================================================== */
      .financeiro-hero {
        position: relative;
        overflow: hidden;
        border-radius: 10px;
        border: 1px solid rgba(255,255,255,0.08);
        background-color: #1a1a1a;
        padding: 26px 26px 22px 26px;
        margin-bottom: 20px;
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
          radial-gradient(640px circle at 92% 10%, rgba(8, 192, 104, 0.22), transparent 62%),
          radial-gradient(460px circle at 8% 100%, rgba(220, 53, 69, 0.1), transparent 58%),
          linear-gradient(135deg, rgba(255,255,255,0.03) 0%, transparent 48%, rgba(8,192,104,0.05) 100%),
          radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px);
        background-size: auto, auto, auto, 22px 22px;
      }
      .hero-gradient-mask {
        position: absolute;
        inset: 0;
        z-index: 1;
        pointer-events: none;
        background: linear-gradient(180deg, rgba(16,16,16,0.22) 0%, rgba(16,16,16,0.84) 100%);
      }
      .financeiro-hero-inner {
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
      }
      .hero-month-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 0.68rem;
        font-weight: 600;
        color: rgba(255,255,255,0.75);
        background: rgba(255,255,255,0.05);
        border: 1px solid rgba(255,255,255,0.08);
        padding: 4px 10px;
        border-radius: 4px;
      }
      .hero-title {
        font-size: 1.55rem;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: #fff;
        margin: 0;
      }
      .hero-subtitle {
        font-size: 0.82rem;
        color: rgba(255,255,255,0.62);
        margin: 4px 0 0 0;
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
        background: rgba(20, 20, 20, 0.72);
        border: 1px solid rgba(255,255,255,0.07);
        border-radius: 6px;
        padding: 13px 15px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 8px;
        transition: border-color 0.2s ease, background-color 0.2s ease;
      }
      .hero-kpi-card:hover {
        border-color: rgba(8, 192, 104, 0.35);
        background: rgba(26, 26, 26, 0.88);
      }
      .hero-kpi-card.kpi-caixa {
        border-left: 3px solid var(--accent);
        background: rgba(8, 192, 104, 0.06);
      }
      .hero-kpi-card.kpi-saidas {
        border-left: 3px solid rgba(220, 53, 69, 0.75);
      }
      .hero-kpi-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .hero-kpi-label {
        font-size: 0.68rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: rgba(255,255,255,0.52);
        font-weight: 600;
      }
      .hero-kpi-value {
        font-size: 1.2rem;
        font-weight: 700;
        color: #fff;
        line-height: 1.2;
      }
      .hero-kpi-sub {
        font-size: 0.68rem;
        color: rgba(255,255,255,0.48);
      }
      .hero-kpi-icon {
        width: 30px;
        height: 30px;
        border-radius: 6px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 1rem;
        flex-shrink: 0;
        background: rgba(255,255,255,0.05);
        border: 1px solid rgba(255,255,255,0.06);
      }
      .fluxo-ratio-bar {
        display: flex;
        height: 5px;
        border-radius: 99px;
        overflow: hidden;
        background: rgba(255,255,255,0.08);
        gap: 2px;
      }
      .fluxo-ratio-in { background-color: var(--accent); height: 100%; }
      .fluxo-ratio-out { background-color: #dc3545; height: 100%; }

      /* =====================================================================
         PAINÉIS FINANCEIROS (GRÁFICO E EXTRATO)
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
      .table-hover-row:hover > td { background-color: rgba(255,255,255,0.04) !important; }

      .erp-modal { border-radius: 10px; border: 1px solid rgba(255,255,255,0.1); background-color: #242424; color: #fff; box-shadow: 0 12px 32px rgba(0,0,0,0.55); }
      .erp-modal .modal-header { border-bottom: 1px solid rgba(255,255,255,0.08); background-color: #1b1b1b !important; }
      .erp-modal .modal-footer { border-top: 1px solid rgba(255,255,255,0.08); background-color: #1b1b1b !important; }

      .sig-pad-wrap {
        position: relative;
        border: 1.5px dashed rgba(255,255,255,0.22);
        border-radius: 6px;
        background-color: #efefef;
        overflow: hidden;
      }
      .signature-pad {
        background-color: transparent;
        cursor: crosshair;
        width: 100%;
        height: 170px;
        touch-action: none;
        display: block;
        position: relative;
        z-index: 2;
      }
      .sig-guide-line {
        position: absolute;
        left: 18px;
        right: 18px;
        bottom: 34px;
        border-bottom: 1px dashed rgba(25, 25, 25, 0.22);
        pointer-events: none;
        z-index: 1;
      }
      .sig-guide-label {
        position: absolute;
        left: 18px;
        bottom: 12px;
        font-size: 0.64rem;
        font-weight: 600;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: rgba(25, 25, 25, 0.36);
        pointer-events: none;
        user-select: none;
        z-index: 1;
      }
      .sig-smooth-toggle {
        font-size: 0.7rem;
        color: rgba(255,255,255,0.72);
        background: rgba(255,255,255,0.05);
        border: 1px solid rgba(255,255,255,0.12);
        border-radius: 4px;
        padding: 2px 8px;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        cursor: pointer;
        transition: border-color 0.16s ease, color 0.16s ease, background-color 0.16s ease;
      }
      .sig-smooth-toggle.is-active {
        color: var(--accent);
        background: rgba(8, 192, 104, 0.12);
        border-color: rgba(8, 192, 104, 0.45);
      }

      /* Overlay de Assinatura em Tela Expandida */
      .sig-expand-overlay {
        position: fixed;
        inset: 0;
        z-index: 2040;
        background-color: rgba(10, 10, 10, 0.86);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 18px;
      }
      .sig-expand-overlay.d-none {
        display: none !important;
      }
      .sig-expand-panel {
        width: min(1040px, 96vw);
        height: min(620px, 88vh);
        background-color: #1f1f1f;
        border: 1px solid rgba(255,255,255,0.12);
        border-radius: 10px;
        box-shadow: 0 20px 50px rgba(0,0,0,0.65);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .sig-expand-header {
        padding: 12px 16px;
        background-color: #171717;
        border-bottom: 1px solid rgba(255,255,255,0.08);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
      }
      .sig-expand-body {
        flex: 1 1 auto;
        min-height: 0;
        padding: 14px;
        background-color: #242424;
        display: flex;
        flex-direction: column;
      }
      .sig-expand-wrap {
        flex: 1 1 auto;
        min-height: 0;
        position: relative;
        border: 1.5px dashed rgba(255,255,255,0.22);
        border-radius: 8px;
        background-color: #f2f2f2;
        overflow: hidden;
      }
      .sig-expand-canvas {
        width: 100%;
        height: 100%;
        display: block;
        cursor: crosshair;
        touch-action: none;
        position: relative;
        z-index: 2;
      }
      .sig-expand-wrap .sig-guide-line {
        left: 32px;
        right: 32px;
        bottom: 24%;
      }
      .sig-expand-wrap .sig-guide-label {
        left: 32px;
        bottom: calc(24% - 20px);
        font-size: 0.7rem;
      }
      .sig-expand-footer {
        padding: 12px 16px;
        background-color: #171717;
        border-top: 1px solid rgba(255,255,255,0.08);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
      }
      @media (max-width: 767.98px) {
        .sig-expand-overlay { padding: 0; }
        .sig-expand-panel {
          width: 100vw;
          height: 100dvh;
          border-radius: 0;
          border: none;
        }
      }

      .pagination .page-link { background-color: #1f1f1f; border-color: rgba(255,255,255,0.1); color: rgba(255,255,255,0.65); }
      .pagination .page-item.active .page-link { background-color: var(--accent); border-color: var(--accent); color: #151515 !important; }
      .pagination .page-link:hover { background-color: #2a2a2a; color: #fff; }
      .pagination .page-item.disabled .page-link { background-color: #171717; color: rgba(255,255,255,0.3); border-color: rgba(255,255,255,0.05); }

      .btn-ajuda-inline {
        background-color: transparent;
        color: rgba(255,255,255,0.45);
        border: none;
        padding: 0 4px;
        font-size: 1.1rem;
        line-height: 1;
        transition: color 0.2s ease;
      }
      .btn-ajuda-inline:hover { color: var(--accent); }

      /* APPLE SPINNER LOCAL */
      .apple-spinner { display: inline-block; width: 24px; height: 24px; position: relative; }
      .apple-spinner div { transform-origin: 12px 12px; animation: apple-spinner 1.2s linear infinite; }
      .apple-spinner div:after { content: " "; display: block; position: absolute; top: 0; left: 11px; width: 2.5px; height: 6px; border-radius: 20%; background: #08c068; }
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

      .local-spinner-overlay {
        position: absolute;
        inset: 0;
        background-color: rgba(24, 24, 24, 0.88);
        z-index: 30;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        border-radius: inherit;
      }

      /* TOUR POPOVER */
      .tour-popover { border: 1px solid #08c068 !important; --bs-popover-bg: #2a2a2a; --bs-popover-header-bg: #1f1f1f; --bs-popover-header-color: #fff; --bs-popover-body-color: rgba(255,255,255,0.82); z-index: 1070 !important; }
      .tour-popover .popover-header { font-size: 0.85rem; font-weight: bold; border-bottom: 1px solid rgba(255,255,255,0.1); }
      .tour-popover .popover-arrow::after { border-bottom-color: #1f1f1f !important; border-top-color: #2a2a2a !important; }
      .tour-highlight { position: relative !important; z-index: 1060 !important; pointer-events: none !important; box-shadow: 0 0 15px rgba(8, 192, 104, 0.4), 0 0 0 2px #08c068 !important; border-radius: inherit; }
      .tour-highlight-parent { position: relative !important; z-index: 1056 !important; }

      .toast-timer { height: 4px; background: var(--accent); width: 100%; position: absolute; bottom: 0; left: 0; transform-origin: left; }
      .offcanvas { background-color: #1f1f1f !important; }

      /* Calendário financeiro do mês atual */
      .cal-weekdays,
      .cal-days-grid {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 4px;
      }
      .cal-weekdays span {
        text-align: center;
        font-size: 0.62rem;
        font-weight: 700;
        text-transform: uppercase;
        color: rgba(255, 255, 255, 0.42);
        padding-bottom: 2px;
      }
      .cal-day-empty {
        height: 24px;
      }
      .cal-day {
        height: 24px;
        border-radius: 4px;
        border: 1px solid rgba(255, 255, 255, 0.06);
        background-color: #181818;
        color: rgba(255, 255, 255, 0.62);
        font-size: 0.7rem;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        cursor: pointer;
        transition: border-color 0.16s ease, background-color 0.16s ease, color 0.16s ease;
      }
      .cal-day:hover {
        border-color: rgba(255, 255, 255, 0.35);
        color: #ffffff;
      }
      .cal-day.is-entrada {
        background-color: rgba(8, 192, 104, 0.24);
        border-color: rgba(8, 192, 104, 0.6);
        color: #5ef2a6;
      }
      .cal-day.is-saida {
        background-color: rgba(220, 53, 69, 0.24);
        border-color: rgba(220, 53, 69, 0.6);
        color: #ff8a95;
      }
      .cal-day.is-ambos {
        background: linear-gradient(135deg, rgba(8, 192, 104, 0.36) 49%, rgba(220, 53, 69, 0.36) 51%);
        border-color: rgba(255, 255, 255, 0.25);
        color: #ffffff;
      }
      .cal-day.is-hoje {
        box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.78);
        color: #ffffff;
      }
      .cal-day.is-selecionado {
        box-shadow: 0 0 0 2px #08c068;
        color: #ffffff;
      }
      .cal-legend-dot {
        width: 10px;
        height: 10px;
        border-radius: 2px;
        display: inline-block;
        flex-shrink: 0;
      }

      @media (max-width: 1199.98px) {
        .hero-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 767.98px) {
        body { flex-direction: column; }
        .sidebar { display: none; }
        .content { width: 100%; padding: 14px 14px 60px 14px; }
        .financeiro-hero { padding: 18px; }
        .hero-title { font-size: 1.25rem; }
        .hero-kpi-grid { grid-template-columns: 1fr; }
      }
    </style>
  </head>
  <body>

    <div class="sidebar d-none d-md-flex">
      <div class="text-center mb-4 mt-2"><img src="/img/logo-branca.png" class="img-fluid" style="max-width:130px;"></div>
      <div class="flex-grow-1">${menuHTML}</div>
    </div>

    <div class="offcanvas offcanvas-start text-white" tabindex="-1" id="sidebarMenu" style="background-color: #1f1f1f; border-right: 1px solid rgba(255,255,255,0.05);">
      <div class="offcanvas-header border-bottom border-custom">
        <h5 class="offcanvas-title ms-2" style="font-size: 0.9rem;"><i class="ph-bold ph-list text-muted me-2"></i> Menu</h5>
        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="offcanvas"></button>
      </div>
      <div class="offcanvas-body">
        <div class="text-center mb-4 mt-2"><img src="/img/logo.png" class="img-fluid" style="max-width:140px;"></div>
        ${menuHTML}
      </div>
    </div>

    <div class="content" id="mainScrollContent">

      <!-- HERO FINANCEIRO COM PARALLAX -->
      <section class="financeiro-hero shadow-sm position-relative" id="painel-resumo-container">
        <div class="hero-parallax-bg" id="heroParallaxBg" aria-hidden="true"></div>
        <div class="hero-gradient-mask" aria-hidden="true"></div>

        <div class="financeiro-hero-inner">
          <div class="d-flex align-items-start justify-content-between flex-wrap gap-3">
            <div class="d-flex align-items-start gap-3">
              <button class="btn btn-sm btn-outline-secondary border-custom d-md-none mt-1" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebarMenu" id="btn-tour-menu">
                <i class="ph-bold ph-list text-white"></i>
              </button>
              <div>
                <div class="d-flex align-items-center flex-wrap gap-2 mb-2">
                  <span class="hero-eyebrow"><i class="ph-fill ph-wallet"></i> Financeiro · Fluxo de Caixa</span>
                  <span class="hero-month-pill"><i class="ph ph-calendar-blank text-accent"></i> ${mesAtualStr}</span>
                </div>
                <div class="d-flex align-items-center gap-1">
                  <h1 class="hero-title">Entradas e Saídas</h1>
                  <button type="button" class="btn-ajuda-inline" id="btnAjudaTour" onclick="toggleTourMode()" title="Como funciona esta tela?">
                    <i class="ph-fill ph-question"></i>
                  </button>
                </div>
                <p class="hero-subtitle">Acompanhe o saldo em caixa, fluxo diário/mensal e recibos com assinatura digital.</p>
              </div>
            </div>

            <div class="d-flex align-items-center flex-wrap gap-2">
              <button type="button" id="btnToggleVisibilidade" class="btn btn-sm btn-outline-secondary border-custom text-white px-2" onclick="toggleVisibilidadeFinanceira()" title="Mostrar / Ocultar Valores">
                <i class="ph-bold ph-eye-slash" id="iconeVisibilidade"></i>
              </button>
              <button type="button" class="btn btn-sm btn-primary fw-bold px-3 shadow-sm" data-bs-toggle="modal" data-bs-target="#novaEntradaModal" id="tour-entrada">
                <i class="ph-bold ph-arrow-down-left me-1"></i> Entrada
              </button>
              <button type="button" class="btn btn-sm btn-danger fw-bold px-3 shadow-sm" data-bs-toggle="modal" data-bs-target="#novaSaidaModal" id="tour-saida">
                <i class="ph-bold ph-arrow-up-right me-1"></i> Retirada
              </button>
              <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-white px-3" data-bs-toggle="modal" data-bs-target="#modalRelatorio" title="Exportar para Excel" id="tour-relatorio">
                <i class="ph ph-file-xls text-accent me-1"></i> Relatório
              </button>
            </div>
          </div>

          <!-- KPIs FINANCEIROS -->
          <div class="hero-kpi-grid" id="tour-resumo">
            <div class="hero-kpi-card kpi-caixa">
              <div class="hero-kpi-top">
                <span class="hero-kpi-label">Total em Caixa</span>
                <span class="hero-kpi-icon text-accent"><i class="ph-fill ph-vault"></i></span>
              </div>
              <div>
                <div class="hero-kpi-value text-${corTotal} valor-financeiro tabular-nums" data-valor="${sinalTotal ? sinalTotal + " " : ""}R$ ${fmtMoeda(displayTotalCaixa)}">R$ ****</div>
                <span class="hero-kpi-sub">Saldo disponível atualizado</span>
              </div>
            </div>

            <div class="hero-kpi-card">
              <div class="hero-kpi-top">
                <span class="hero-kpi-label">Entradas</span>
                <span class="hero-kpi-icon text-accent"><i class="ph-bold ph-arrow-down-left"></i></span>
              </div>
              <div>
                <div class="hero-kpi-value text-accent valor-financeiro tabular-nums" data-valor="+ R$ ${fmtMoeda(totalEntradas)}">R$ ****</div>
                <span class="hero-kpi-sub">${pctEntradas}% do volume movimentado</span>
              </div>
            </div>

            <div class="hero-kpi-card kpi-saidas">
              <div class="hero-kpi-top">
                <span class="hero-kpi-label">Saídas</span>
                <span class="hero-kpi-icon text-danger"><i class="ph-bold ph-arrow-up-right"></i></span>
              </div>
              <div>
                <div class="hero-kpi-value text-danger valor-financeiro tabular-nums" data-valor="- R$ ${fmtMoeda(totalSaidas)}">R$ ****</div>
                <span class="hero-kpi-sub">${pctSaidas}% do volume movimentado</span>
              </div>
            </div>

            <div class="hero-kpi-card">
              <div class="hero-kpi-top">
                <span class="hero-kpi-label">Balanço do Fluxo</span>
                <span class="hero-kpi-icon text-info"><i class="ph-fill ph-scales"></i></span>
              </div>
              <div>
                <div class="hero-kpi-value text-${corResultado} valor-financeiro tabular-nums" data-valor="${sinalResultado}R$ ${fmtMoeda(Math.abs(resultadoFluxo))}">R$ ****</div>
                <div class="fluxo-ratio-bar mt-2" title="Entradas ${pctEntradas}% / Saídas ${pctSaidas}%">
                  <div class="fluxo-ratio-in" style="width: ${pctEntradas}%;"></div>
                  <div class="fluxo-ratio-out" style="width: ${pctSaidas}%;"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- GRÁFICO DE FLUXO + CALENDÁRIO DO MÊS ATUAL -->
      <div class="row g-3 mb-4">
        <div class="col-12 col-xl-8">
          <section class="section-panel shadow-sm h-100 d-flex flex-column position-relative" id="containerGrafico">
            <div class="section-toolbar d-flex justify-content-between align-items-center flex-wrap gap-2" id="tour-grafico">
              <div>
                <h6 class="mb-0 fw-bold text-white" style="font-size: 0.88rem;">
                  <i class="ph-fill ph-chart-line-up text-accent me-2"></i> Fluxo Financeiro
                </h6>
                <span class="text-muted" style="font-size: 0.72rem;">Comparativo visual de entradas e saídas por período</span>
              </div>
              <div class="d-flex gap-2 align-items-center flex-wrap">
                <select id="selectFiltroGrafico" class="form-select form-select-sm text-white fw-medium" style="width: auto; min-width: 145px;" onchange="buscarDadosGrafico()">
                  <option value="">Carregando...</option>
                </select>
                <button type="button" id="btnToggleVisaoGrafico" class="btn btn-sm btn-outline-secondary border-custom text-white fw-medium text-nowrap" onclick="alternarVisaoGrafico()">
                  <i class="ph ph-calendar-blank me-1 text-accent"></i> Ver por Mês
                </button>
              </div>
            </div>
            <div class="p-2 px-3 bg-custom-darker flex-grow-1" style="position: relative; width: 100%; height: 195px;">
              <canvas id="graficoFluxo"></canvas>
            </div>
          </section>
        </div>

        <div class="col-12 col-xl-4">
          <section class="section-panel shadow-sm h-100 d-flex flex-column position-relative" id="containerCalendario">
            <div class="section-toolbar d-flex justify-content-between align-items-center gap-2">
              <div class="min-w-0">
                <h6 class="mb-0 fw-bold text-white" style="font-size: 0.88rem;">
                  <i class="ph-fill ph-calendar-dots text-accent me-2"></i> Calendário
                </h6>
                <span class="text-muted text-truncate d-block" id="calendarioMesTitulo" style="font-size: 0.74rem;">${mesAtualStr}</span>
              </div>
              <div class="d-flex align-items-center gap-1 flex-shrink-0">
                <button type="button" id="btnCalendarioHoje" class="btn btn-sm btn-outline-secondary border-custom text-accent px-2 py-1" style="font-size: 0.68rem; display: none;" onclick="irParaMesAtualCalendario()" title="Voltar ao mês atual">
                  Atual
                </button>
                <div class="btn-group btn-group-sm" role="group">
                  <button type="button" class="btn btn-outline-secondary border-custom text-white px-2" onclick="mudarMesCalendario(-1)" title="Mês anterior">
                    <i class="ph-bold ph-caret-left"></i>
                  </button>
                  <button type="button" class="btn btn-outline-secondary border-custom text-white px-2" onclick="mudarMesCalendario(1)" title="Próximo mês">
                    <i class="ph-bold ph-caret-right"></i>
                  </button>
                </div>
              </div>
            </div>

            <div class="p-2 px-3 bg-custom-darker flex-grow-1 d-flex flex-column justify-content-between">
              <div>
                <div class="cal-weekdays mb-1">
                  <span>Dom</span><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span>
                </div>
                <div class="cal-days-grid" id="calendarioDiasGrid"></div>
              </div>

              <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 pt-2 mt-2 border-top border-custom" style="font-size: 0.66rem; color: rgba(255,255,255,0.6);">
                <span class="d-inline-flex align-items-center gap-1">
                  <span class="cal-legend-dot" style="background-color: rgba(8,192,104,0.45); border: 1px solid #08c068;"></span> Entradas
                </span>
                <span class="d-inline-flex align-items-center gap-1">
                  <span class="cal-legend-dot" style="background-color: rgba(220,53,69,0.45); border: 1px solid #dc3545;"></span> Saídas
                </span>
                <span class="d-inline-flex align-items-center gap-1">
                  <span class="cal-legend-dot" style="background: linear-gradient(135deg, #08c068 50%, #dc3545 50%);"></span> Ambos
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>

      <!-- PAINEL DO EXTRATO DE MOVIMENTAÇÕES -->
      <section class="section-panel shadow-sm mb-4 position-relative" id="containerTabela">
        <div class="section-toolbar d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div>
            <h6 class="mb-0 fw-bold text-white" style="font-size: 0.9rem;">
              <i class="ph-fill ph-list-bullets text-accent me-2"></i> Extrato de Movimentações
            </h6>
            <span class="text-muted" style="font-size: 0.72rem;">Clique em qualquer linha para abrir o rastreio de saldo e a assinatura digital.</span>
          </div>

          <form id="formFiltro" class="d-flex align-items-center gap-2 flex-wrap" method="GET" action="/entradas-saidas" onsubmit="prepararBuscaSimples(event, this, 'Filtros Aplicados!')">
            <select name="tipo" class="form-select form-select-sm" style="width: auto; min-width: 165px;" onchange="prepararBuscaSimples(null, document.getElementById('formFiltro'), 'Filtro aplicado!')">
              <option value="">Todos os tipos</option>
              <option value="entrada" ${filtros.tipo === "entrada" ? "selected" : ""}>Apenas Entradas</option>
              <option value="saida" ${filtros.tipo === "saida" ? "selected" : ""}>Apenas Saídas</option>
            </select>

            <div class="input-group input-group-sm" style="flex-wrap: nowrap; width: auto;" id="tour-filtro">
              <span class="input-group-text border-custom d-none d-sm-inline-flex"><i class="ph ph-calendar"></i></span>
              <input type="date" name="data_inicio" class="form-control" value="${filtros.data_inicio || ""}" title="Data Inicial">
              <span class="input-group-text border-custom">até</span>
              <input type="date" name="data_fim" class="form-control" value="${filtros.data_fim || ""}" title="Data Final">
              <button type="submit" class="btn btn-primary px-3" title="Filtrar"><i class="ph ph-funnel"></i></button>
              <button type="button" class="btn btn-outline-secondary border-custom px-2 text-danger bg-custom-darker" onclick="limparFiltros()" title="Limpar Filtros"><i class="ph ph-eraser"></i></button>
            </div>
          </form>
        </div>

        ${
          movimentacoes.length > 0
            ? `<div class="table-responsive" id="tour-tabela">
                 <table class="table table-sm align-middle mb-0" style="font-size: 0.82rem;">
                   <thead>
                     <tr>
                       <th class="py-2 px-3">Data</th>
                       <th class="py-2 px-3">Tipo</th>
                       <th class="py-2 px-3">Descrição</th>
                       <th class="py-2 px-3">Assinante</th>
                       <th class="py-2 px-3 text-end">Valor (R$)</th>
                       <th class="py-2 px-3 text-end">Ações</th>
                     </tr>
                   </thead>
                   <tbody class="border-top-0">
                     ${linhasTabela}
                   </tbody>
                 </table>
               </div>`
            : `<div class="text-center text-white-50 py-5 text-center-empty">
                 <i class="ph ph-wallet fs-1 opacity-25 mb-2 d-block"></i>
                 <p class="mb-3" style="font-size:0.84rem;">Nenhuma movimentação registrada para este filtro.</p>
                 <div class="d-flex justify-content-center gap-2">
                   <button type="button" class="btn btn-sm btn-primary fw-bold px-3" data-bs-toggle="modal" data-bs-target="#novaEntradaModal"><i class="ph-bold ph-arrow-down-left me-1"></i> Nova Entrada</button>
                   <button type="button" class="btn btn-sm btn-danger fw-bold px-3" data-bs-toggle="modal" data-bs-target="#novaSaidaModal"><i class="ph-bold ph-arrow-up-right me-1"></i> Nova Retirada</button>
                 </div>
               </div>`
        }
      </section>

      ${paginacaoHtml}
    </div>

    <!-- MODAL RELATÓRIO EXCEL -->
    <div class="modal fade" id="modalRelatorio" tabindex="-1">
      <div class="modal-dialog modal-md modal-dialog-centered">
        <div class="modal-content erp-modal border-0 shadow-lg">
          <div class="modal-header border-custom">
            <h6 class="modal-title fw-bold text-white" style="font-size: 0.88rem;"><i class="ph-fill ph-file-xls text-accent me-2"></i> Exportar Relatório Excel</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4 bg-custom-dark">
            <div class="mb-3">
              <label class="form-label text-white fw-bold mb-2" style="font-size: 0.78rem;"><i class="ph ph-calendar-blank text-accent me-1"></i> Período do Relatório</label>
              <div class="row g-2">
                <div class="col-6">
                  <label class="form-label text-white-50 small mb-1" for="relatorioDataInicio">De:</label>
                  <input type="date" id="relatorioDataInicio" class="form-control form-control-sm" value="${filtros.data_inicio || ""}">
                </div>
                <div class="col-6">
                  <label class="form-label text-white-50 small mb-1" for="relatorioDataFim">Até:</label>
                  <input type="date" id="relatorioDataFim" class="form-control form-control-sm" value="${filtros.data_fim || ""}">
                </div>
              </div>
            </div>

            <div class="mb-4 pt-3 border-top border-custom">
              <label class="form-label text-white fw-bold mb-2" style="font-size: 0.78rem;"><i class="ph ph-columns text-accent me-1"></i> Selecione as Colunas</label>
              <div class="row g-2">
                <div class="col-6"><div class="form-check form-switch"><input class="form-check-input chk-coluna border-secondary" type="checkbox" value="data" id="chkData" checked><label class="form-check-label text-white-50 small" for="chkData">Data</label></div></div>
                <div class="col-6"><div class="form-check form-switch"><input class="form-check-input chk-coluna border-secondary" type="checkbox" value="tipo" id="chkTipo" checked><label class="form-check-label text-white-50 small" for="chkTipo">Tipo (Entrada/Saída)</label></div></div>
                <div class="col-6"><div class="form-check form-switch"><input class="form-check-input chk-coluna border-secondary" type="checkbox" value="valor" id="chkValor" checked><label class="form-check-label text-white-50 small" for="chkValor">Valor Movimentado</label></div></div>
                <div class="col-6"><div class="form-check form-switch"><input class="form-check-input chk-coluna border-secondary" type="checkbox" value="rastreio" id="chkRastreio" checked><label class="form-check-label text-white-50 small" for="chkRastreio">Rastreio (Saldos)</label></div></div>
                <div class="col-6"><div class="form-check form-switch"><input class="form-check-input chk-coluna border-secondary" type="checkbox" value="descricao" id="chkDesc" checked><label class="form-check-label text-white-50 small" for="chkDesc">Descrição</label></div></div>
                <div class="col-6"><div class="form-check form-switch"><input class="form-check-input chk-coluna border-secondary" type="checkbox" value="observacao" id="chkObs" checked><label class="form-check-label text-white-50 small" for="chkObs">Observações</label></div></div>
                <div class="col-6"><div class="form-check form-switch"><input class="form-check-input chk-coluna border-secondary" type="checkbox" value="assinante" id="chkAssinante" checked><label class="form-check-label text-white-50 small" for="chkAssinante">Assinante</label></div></div>
                <div class="col-6"><div class="form-check form-switch"><input class="form-check-input chk-coluna border-secondary" type="checkbox" value="responsavel" id="chkResp" checked><label class="form-check-label text-white-50 small" for="chkResp">Usuário do Sistema</label></div></div>
              </div>
            </div>

            <button type="button" onclick="baixarRelatorioExcel()" class="btn btn-sm btn-primary w-100 fw-bold text-dark border-0">
              <i class="ph-bold ph-download-simple me-1"></i> Gerar Relatório
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- MODAL NOVA ENTRADA -->
    <div class="modal fade" id="novaEntradaModal" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <form id="formEntrada" method="POST" action="/movimentacoes/novo" class="modal-content erp-modal shadow-lg border-0" onsubmit="prepararEnvio(event, this, 'Entrada Registrada!')">
          <input type="hidden" name="tipo" value="entrada">
          <input type="hidden" name="assinatura_base64" id="assinaturaEntradaHidden">

          <div class="modal-header text-white border-custom">
            <h6 class="modal-title fw-bold" style="font-size: 0.88rem;"><i class="ph-bold ph-arrow-down-left text-accent me-2"></i> Nova Entrada no Caixa</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>

          <div class="modal-body p-4 bg-custom-dark">
            <div class="row g-3">
              <div class="col-12 col-md-6">
                <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Data</label>
                <input type="date" name="data" class="form-control form-control-sm" value="${hojeIso}" required>
              </div>
              <div class="col-12 col-md-6">
                <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Valor de Entrada (R$)</label>
                <input type="text" name="valor" class="form-control form-control-sm mask-moeda tabular-nums text-accent fw-bold" oninput="maskMoeda(this)" required placeholder="0,00">
              </div>
              <div class="col-12">
                <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Quem entregou o valor</label>
                <input type="text" name="nome_assinante" class="form-control form-control-sm" required placeholder="Ex: João Silva">
              </div>
              <div class="col-12">
                <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Descrição</label>
                <input type="text" name="descricao" class="form-control form-control-sm" required placeholder="Ex: Pagamento de serviço">
              </div>
              <div class="col-12">
                <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Observações</label>
                <textarea name="observacao" class="form-control form-control-sm" rows="2" placeholder="Opcional..."></textarea>
              </div>
              <div class="col-12 mt-2 pt-3 border-top border-custom">
                <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                  <label class="form-label text-white fw-bold mb-0" style="font-size:0.75rem;">Assinatura na Tela</label>
                  <div class="d-flex align-items-center gap-2">
                    <button type="button" class="sig-smooth-toggle is-active" onclick="alternarSuavizacaoTraco()" title="Aprimorar traço para ficar semelhante à caneta">
                      <i class="ph-fill ph-sparkle"></i> <span>Caneta</span>
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-white py-0 px-2" style="font-size: 0.72rem;" onclick="abrirAssinaturaExpandida('canvasEntrada')" title="Expandir área de assinatura">
                      <i class="ph-bold ph-arrows-out me-1"></i> Expandir
                    </button>
                    <button type="button" class="btn btn-sm btn-link text-white-50 text-decoration-none p-0" style="font-size: 0.76rem;" onclick="desfazerTracoAssinatura('canvasEntrada')" title="Desfazer último traço">
                      <i class="ph-bold ph-arrow-u-up-left"></i>
                    </button>
                    <button type="button" class="btn btn-sm btn-link text-danger text-decoration-none p-0 fw-medium" style="font-size: 0.74rem;" onclick="limparAssinatura('canvasEntrada')" title="Limpar assinatura">
                      <i class="ph ph-eraser me-1"></i> Limpar
                    </button>
                  </div>
                </div>
                <div class="sig-pad-wrap">
                  <div class="sig-guide-line"></div>
                  <span class="sig-guide-label">Assine aqui</span>
                  <canvas id="canvasEntrada" class="signature-pad"></canvas>
                </div>
              </div>
            </div>
          </div>
          <div class="modal-footer border-custom d-flex flex-nowrap">
            <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-primary text-dark fw-bold w-100 border-0"><i class="ph-bold ph-floppy-disk me-1"></i> Salvar Entrada</button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL NOVA RETIRADA -->
    <div class="modal fade" id="novaSaidaModal" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <form id="formSaida" method="POST" action="/movimentacoes/novo" class="modal-content erp-modal shadow-lg border-0" onsubmit="prepararEnvio(event, this, 'Retirada Registrada!')">
          <input type="hidden" name="tipo" value="saida">
          <input type="hidden" name="assinatura_base64" id="assinaturaSaidaHidden">

          <div class="modal-header text-white border-custom">
            <h6 class="modal-title fw-bold" style="font-size: 0.88rem;"><i class="ph-bold ph-arrow-up-right text-danger me-2"></i> Nova Retirada do Caixa</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>

          <div class="modal-body p-4 bg-custom-dark">
            <div class="row g-3">
              <div class="col-12 col-md-6">
                <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Data</label>
                <input type="date" name="data" class="form-control form-control-sm" value="${hojeIso}" required>
              </div>
              <div class="col-12 col-md-6">
                <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Valor da Retirada (R$)</label>
                <input type="text" name="valor" class="form-control form-control-sm mask-moeda tabular-nums text-danger fw-bold" oninput="maskMoeda(this)" required placeholder="0,00">
              </div>
              <div class="col-12">
                <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Nome de quem retirou o valor</label>
                <input type="text" name="nome_assinante" class="form-control form-control-sm" required placeholder="Ex: Maria Santos">
              </div>
              <div class="col-12">
                <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Descrição</label>
                <input type="text" name="descricao" class="form-control form-control-sm" required placeholder="Ex: Compra de materiais">
              </div>
              <div class="col-12">
                <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Observações</label>
                <textarea name="observacao" class="form-control form-control-sm" rows="2" placeholder="Opcional..."></textarea>
              </div>
              <div class="col-12 mt-2 pt-3 border-top border-custom">
                <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                  <label class="form-label text-white fw-bold mb-0" style="font-size:0.75rem;">Assinatura na Tela</label>
                  <div class="d-flex align-items-center gap-2">
                    <button type="button" class="sig-smooth-toggle is-active" onclick="alternarSuavizacaoTraco()" title="Aprimorar traço para ficar semelhante à caneta">
                      <i class="ph-fill ph-sparkle"></i> <span>Caneta</span>
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-white py-0 px-2" style="font-size: 0.72rem;" onclick="abrirAssinaturaExpandida('canvasSaida')" title="Expandir área de assinatura">
                      <i class="ph-bold ph-arrows-out me-1"></i> Expandir
                    </button>
                    <button type="button" class="btn btn-sm btn-link text-white-50 text-decoration-none p-0" style="font-size: 0.76rem;" onclick="desfazerTracoAssinatura('canvasSaida')" title="Desfazer último traço">
                      <i class="ph-bold ph-arrow-u-up-left"></i>
                    </button>
                    <button type="button" class="btn btn-sm btn-link text-danger text-decoration-none p-0 fw-medium" style="font-size: 0.74rem;" onclick="limparAssinatura('canvasSaida')" title="Limpar assinatura">
                      <i class="ph ph-eraser me-1"></i> Limpar
                    </button>
                  </div>
                </div>
                <div class="sig-pad-wrap">
                  <div class="sig-guide-line"></div>
                  <span class="sig-guide-label">Assine aqui</span>
                  <canvas id="canvasSaida" class="signature-pad"></canvas>
                </div>
              </div>
            </div>
          </div>
          <div class="modal-footer border-custom d-flex flex-nowrap">
            <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-danger w-100 fw-bold border-0"><i class="ph-bold ph-floppy-disk me-1"></i> Salvar Retirada</button>
          </div>
        </form>
      </div>
    </div>

    ${modalImprimirComprovanteHtml}

    <!-- OVERLAY DE ASSINATURA EM TELA EXPANDIDA -->
    <div id="overlayAssinaturaExpandida" class="sig-expand-overlay d-none" role="dialog" aria-modal="true" aria-label="Assinatura em Tela Expandida">
      <div class="sig-expand-panel">
        <div class="sig-expand-header">
          <div class="d-flex align-items-center gap-2">
            <i class="ph-fill ph-pen-nib text-accent fs-5"></i>
            <div>
              <h6 class="mb-0 fw-bold text-white" id="tituloAssinaturaExpandida" style="font-size: 0.9rem;">Assinatura em Tela Cheia</h6>
              <span class="text-muted" style="font-size: 0.7rem;">Assine sobre a linha guia com mouse, dedo ou caneta</span>
            </div>
          </div>
          <div class="d-flex align-items-center gap-2">
            <button type="button" class="sig-smooth-toggle is-active" onclick="alternarSuavizacaoTraco()" title="Aprimorar traço para ficar semelhante à caneta">
              <i class="ph-fill ph-sparkle"></i> <span>Traço Caneta: Ativo</span>
            </button>
            <button type="button" class="btn-close btn-close-white" onclick="fecharAssinaturaExpandida(false)" aria-label="Fechar"></button>
          </div>
        </div>

        <div class="sig-expand-body">
          <div class="sig-expand-wrap">
            <div class="sig-guide-line"></div>
            <span class="sig-guide-label">Assine sobre a linha</span>
            <canvas id="canvasExpandido" class="sig-expand-canvas"></canvas>
          </div>
        </div>

        <div class="sig-expand-footer">
          <div class="d-flex align-items-center gap-2">
            <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-white px-3" onclick="desfazerTracoAssinatura('canvasExpandido')">
              <i class="ph-bold ph-arrow-u-up-left me-1"></i> Desfazer
            </button>
            <button type="button" class="btn btn-sm btn-outline-danger px-3" onclick="limparAssinatura('canvasExpandido')">
              <i class="ph ph-eraser me-1"></i> Limpar
            </button>
          </div>
          <div class="d-flex align-items-center gap-2">
            <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-white px-3" onclick="fecharAssinaturaExpandida(false)">
              Cancelar
            </button>
            <button type="button" class="btn btn-sm btn-primary text-dark fw-bold px-4" onclick="fecharAssinaturaExpandida(true)">
              <i class="ph-bold ph-check me-1"></i> Concluir Assinatura
            </button>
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
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast" aria-label="Fechar"></button>
        </div>
        <div class="toast-body pt-1 pb-4 px-3 position-relative">
          <p class="text-white-50 mb-0" style="font-size:0.8rem; opacity: 0.9;" id="sucessoSub">A processar...</p>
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
          <p class="text-white-50 mb-0" style="font-size:0.8rem; opacity: 0.9;" id="erroSub">Ocorreu um erro ao processar.</p>
        </div>
        <div class="toast-timer position-absolute bottom-0 start-0 bg-danger" id="erroTimer" style="display: none; height: 4px;"></div>
      </div>
    </div>

    ${modais}
    ${termosHTML}

    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>

    <script>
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
        document.getElementById('btnAjudaTour')?.classList.add('text-accent');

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
          { id: 'btn-tour-menu', title: 'Menu Lateral', content: 'Aceda aos outros módulos de gestão do sistema.', placement: 'bottom' },
          { id: 'tour-resumo', title: 'Resumo Financeiro', content: 'Acompanhe o saldo em caixa, entradas, saídas e o balanço do fluxo. Use o ícone de olho para mostrar ou ocultar os valores.', placement: 'auto' },
          { id: 'tour-entrada', title: 'Registrar Entrada', content: 'Adicione um novo valor recebido preenchendo os dados e a assinatura na tela.', placement: 'bottom' },
          { id: 'tour-saida', title: 'Registrar Retirada', content: 'Registre uma saída de caixa com assinatura digital e geração opcional de comprovante em PDF.', placement: 'bottom' },
          { id: 'tour-relatorio', title: 'Exportar Relatório', content: 'Baixe o histórico financeiro filtrado em planilha Excel com as colunas escolhidas.', placement: 'bottom' },
          { id: 'tour-grafico', title: 'Gráfico Interativo', content: 'Compare receitas e despesas organizadas por dia ou por mês.', placement: 'bottom' },
          { id: 'tour-filtro', title: 'Filtro por Período', content: 'Filtre o extrato por intervalo de datas e tipo de movimentação.', placement: 'bottom' }
        ];

        const primeiraLinha = document.querySelector('.table-hover-row');
        if (primeiraLinha) {
          primeiraLinha.id = 'tour-tabela-linha';
          steps.push({ id: 'tour-tabela-linha', title: 'Extrato e Rastreio', content: 'Clique em uma linha para ver o rastreio de saldo e a assinatura, ou use os botões laterais para PDF, editar ou excluir.', placement: 'top' });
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
        const parentSec = el.closest('.financeiro-hero, .section-panel, tr');
        if (parentSec) parentSec.classList.add('tour-highlight-parent');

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
        document.getElementById('btnAjudaTour')?.classList.remove('text-accent');
        tourAtivo = false;
      };

      // =======================================================================
      // VISIBILIDADE FINANCEIRA (OLHO) - PADRÃO OCULTO
      // =======================================================================
      window.toggleVisibilidadeFinanceira = function() {
        const isOculto = localStorage.getItem('ocultar_valores_financeiros') !== 'false';
        localStorage.setItem('ocultar_valores_financeiros', !isOculto);
        aplicarVisibilidadeFinanceira();
      };

      window.aplicarVisibilidadeFinanceira = function() {
        const isOculto = localStorage.getItem('ocultar_valores_financeiros') !== 'false';
        const icone = document.getElementById('iconeVisibilidade');
        if (icone) {
          icone.className = isOculto ? 'ph-bold ph-eye-slash' : 'ph-bold ph-eye';
        }
        document.querySelectorAll('.valor-financeiro').forEach(el => {
          el.innerText = isOculto ? 'R$ ****' : el.getAttribute('data-valor');
        });
      };

      // =======================================================================
      // TOASTS
      // =======================================================================
      function mostrarToast(tipo, titulo, mensagem) {
        const toastEl = document.getElementById(tipo === 'sucesso' ? 'sucessoToast' : 'erroToast');
        if (toastEl) {
          toastEl.setAttribute('data-bs-autohide', 'true');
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
        document.getElementById('sucessoTitulo').innerText = 'Processando';
        document.getElementById('sucessoSub').innerText = mensagem;
        successToastEl.setAttribute('data-bs-autohide', 'false');

        const timerEl = document.getElementById('sucessoTimer');
        if (timerEl) timerEl.style.display = 'none';

        const oldInstance = bootstrap.Toast.getInstance(successToastEl);
        if (oldInstance) oldInstance.dispose();
        new bootstrap.Toast(successToastEl, { autohide: false }).show();
      }

      // =======================================================================
      // GRÁFICO CHART.JS & SPINNER LOCAL
      // =======================================================================
      let chartFluxo = null;
      let visaoGraficoAtual = 'dia';
      let periodosDisponiveisGrafico = [];

      function getAppleSpinner(scale = 1) {
        return \`<div class="apple-spinner" style="transform: scale(\${scale});">
          <div></div><div></div><div></div><div></div><div></div><div></div>
          <div></div><div></div><div></div><div></div><div></div><div></div>
        </div>\`;
      }

      function mostrarSpinnerLocal(elementId, texto = '') {
        const el = document.getElementById(elementId);
        if (!el || el.querySelector('.local-spinner-overlay')) return;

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

      async function carregarFiltrosGrafico() {
        try {
          const res = await fetch('/api/movimentacoes/periodos');
          if (res.ok) {
            periodosDisponiveisGrafico = await res.json();
          }
        } catch (e) {
          console.error('Erro ao buscar períodos:', e);
        }

        if (!periodosDisponiveisGrafico || periodosDisponiveisGrafico.length === 0) {
          const d = new Date();
          periodosDisponiveisGrafico = [{ mes: d.getMonth() + 1, ano: d.getFullYear() }];
        }

        atualizarDropdownGrafico();
        carregarCalendarioMesAtual();
      }

      function atualizarDropdownGrafico() {
        const select = document.getElementById('selectFiltroGrafico');
        if (!select) return;
        select.innerHTML = '';

        if (visaoGraficoAtual === 'dia') {
          const mesesNomes = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
          const periodosUnicos = [];
          periodosDisponiveisGrafico.forEach(p => {
            if (!periodosUnicos.find(u => u.mes === p.mes && u.ano === p.ano)) {
              periodosUnicos.push(p);
            }
          });
          periodosUnicos.forEach(p => {
            const opt = document.createElement('option');
            opt.value = \`\${p.mes}-\${p.ano}\`;
            opt.text = \`\${mesesNomes[p.mes - 1]} / \${p.ano}\`;
            select.appendChild(opt);
          });
        } else {
          const anosUnicos = [...new Set(periodosDisponiveisGrafico.map(p => p.ano))];
          anosUnicos.forEach(a => {
            const opt = document.createElement('option');
            opt.value = \`\${a}\`;
            opt.text = \`Ano Base: \${a}\`;
            select.appendChild(opt);
          });
        }

        buscarDadosGrafico();
      }

      function alternarVisaoGrafico() {
        visaoGraficoAtual = visaoGraficoAtual === 'dia' ? 'mes' : 'dia';
        const btn = document.getElementById('btnToggleVisaoGrafico');
        if (btn) {
          btn.innerHTML = visaoGraficoAtual === 'dia'
            ? '<i class="ph ph-calendar-blank me-1 text-accent"></i> Ver por Mês'
            : '<i class="ph ph-calendar-blank me-1 text-accent"></i> Ver por Dia';
        }
        atualizarDropdownGrafico();
      }

      async function buscarDadosGrafico() {
        const select = document.getElementById('selectFiltroGrafico');
        const val = select ? select.value : '';
        if (!val) return;

        let url = \`/api/movimentacoes/grafico?visao=\${visaoGraficoAtual}\`;
        if (visaoGraficoAtual === 'dia') {
          const [m, a] = val.split('-');
          url += \`&mes=\${m}&ano=\${a}\`;
        } else {
          url += \`&ano=\${val}\`;
        }

        mostrarSpinnerLocal('containerGrafico', 'Atualizando Gráfico...');
        try {
          const res = await fetch(url);
          if (res.ok) {
            const dados = await res.json();
            renderizarGrafico(dados.labels, dados.entradas, dados.saidas);
          } else {
            renderizarMockGrafico();
          }
        } catch (e) {
          renderizarMockGrafico();
        } finally {
          ocultarSpinnerLocal('containerGrafico');
        }
      }

      function renderizarMockGrafico() {
        let labels = [];
        if (visaoGraficoAtual === 'dia') {
          let ano = new Date().getFullYear();
          let mes = new Date().getMonth() + 1;
          const val = document.getElementById('selectFiltroGrafico')?.value || '';
          if (val.includes('-')) {
            const partes = val.split('-');
            mes = parseInt(partes[0], 10);
            ano = parseInt(partes[1], 10);
          }
          const diasNoMes = new Date(ano, mes, 0).getDate();
          labels = Array.from({ length: diasNoMes }, (_, i) => i + 1);
        } else {
          labels = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        }
        renderizarGrafico(labels, labels.map(() => 0), labels.map(() => 0));
      }

      const crosshairVerticalPlugin = {
        id: 'crosshairVertical',
        afterDatasetsDraw(chart) {
          const active = chart.tooltip && chart.tooltip.getActiveElements();
          if (!active || active.length === 0) return;

          const ctx = chart.ctx;
          const x = active[0].element.x;
          const topY = chart.chartArea.top;
          const bottomY = chart.chartArea.bottom;

          ctx.save();
          ctx.beginPath();
          ctx.setLineDash([4, 4]);
          ctx.moveTo(x, topY);
          ctx.lineTo(x, bottomY);
          ctx.lineWidth = 1;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
          ctx.stroke();
          ctx.restore();
        }
      };

      function criarGradienteArea(chart, corTopo, corBase) {
        const area = chart.chartArea;
        if (!area) return corTopo;
        const grad = chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
        grad.addColorStop(0, corTopo);
        grad.addColorStop(1, corBase);
        return grad;
      }

      function renderizarGrafico(labels, dataEntradas, dataSaidas) {
        const canvas = document.getElementById('graficoFluxo');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (chartFluxo) chartFluxo.destroy();

        chartFluxo = new Chart(ctx, {
          type: 'line',
          plugins: [crosshairVerticalPlugin],
          data: {
            labels: labels,
            datasets: [
              {
                label: 'Entradas',
                data: dataEntradas,
                borderColor: '#08c068',
                borderWidth: 2.5,
                fill: true,
                tension: 0.42,
                cubicInterpolationMode: 'monotone',
                backgroundColor: function(context) {
                  return criarGradienteArea(context.chart, 'rgba(8, 192, 104, 0.34)', 'rgba(8, 192, 104, 0.0)');
                },
                pointRadius: 0,
                pointHitRadius: 18,
                pointHoverRadius: 6,
                pointHoverBackgroundColor: '#08c068',
                pointHoverBorderColor: '#1f1f1f',
                pointHoverBorderWidth: 2.5
              },
              {
                label: 'Saídas',
                data: dataSaidas,
                borderColor: '#dc3545',
                borderWidth: 2.5,
                fill: true,
                tension: 0.42,
                cubicInterpolationMode: 'monotone',
                backgroundColor: function(context) {
                  return criarGradienteArea(context.chart, 'rgba(220, 53, 69, 0.30)', 'rgba(220, 53, 69, 0.0)');
                },
                pointRadius: 0,
                pointHitRadius: 18,
                pointHoverRadius: 6,
                pointHoverBackgroundColor: '#dc3545',
                pointHoverBorderColor: '#1f1f1f',
                pointHoverBorderWidth: 2.5
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
              legend: {
                position: 'bottom',
                align: 'center',
                labels: {
                  boxWidth: 8,
                  boxHeight: 8,
                  padding: 16,
                  usePointStyle: true,
                  pointStyle: 'circle',
                  font: { size: 11, weight: '500' },
                  color: 'rgba(255, 255, 255, 0.78)'
                }
              },
              tooltip: {
                backgroundColor: '#1c1c1c',
                titleColor: 'rgba(255, 255, 255, 0.92)',
                bodyColor: '#ffffff',
                borderColor: 'rgba(255, 255, 255, 0.12)',
                borderWidth: 1,
                cornerRadius: 8,
                padding: 12,
                boxPadding: 6,
                usePointStyle: true,
                titleMarginBottom: 8,
                callbacks: {
                  title: function(items) {
                    if (!items || !items.length) return '';
                    const lbl = items[0].label;
                    return visaoGraficoAtual === 'dia' ? ('Dia ' + String(lbl).padStart(2, '0')) : lbl;
                  },
                  label: function(context) {
                    const nome = context.dataset.label || '';
                    const valor = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(context.parsed.y || 0);
                    return ' ' + nome + ': ' + valor;
                  }
                }
              }
            },
            scales: {
              y: {
                beginAtZero: true,
                border: { display: false },
                grid: { color: 'rgba(255, 255, 255, 0.06)' },
                ticks: {
                  padding: 8,
                  color: 'rgba(255, 255, 255, 0.45)',
                  font: { size: 10 },
                  callback: function(value) {
                    return 'R$ ' + Number(value).toLocaleString('pt-BR');
                  }
                }
              },
              x: {
                border: { display: false },
                grid: { display: false },
                ticks: {
                  padding: 6,
                  color: 'rgba(255, 255, 255, 0.45)',
                  font: { size: 10 },
                  autoSkip: true,
                  maxTicksLimit: 12,
                  maxRotation: 0
                }
              }
            }
          }
        });
      }

      const NOMES_MESES_CAL = [
        'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
      ];
      let calendarioAnoAtual = new Date().getFullYear();
      let calendarioMesAtual = new Date().getMonth() + 1;

      function atualizarCabecalhoCalendario() {
        const tituloEl = document.getElementById('calendarioMesTitulo');
        if (tituloEl) {
          tituloEl.textContent = NOMES_MESES_CAL[calendarioMesAtual - 1] + ' de ' + calendarioAnoAtual;
        }
        const btnHoje = document.getElementById('btnCalendarioHoje');
        if (btnHoje) {
          const hoje = new Date();
          const isMesAtual = calendarioAnoAtual === hoje.getFullYear() && calendarioMesAtual === (hoje.getMonth() + 1);
          btnHoje.style.display = isMesAtual ? 'none' : 'inline-flex';
        }
      }

      function mudarMesCalendario(delta) {
        calendarioMesAtual += delta;
        if (calendarioMesAtual < 1) {
          calendarioMesAtual = 12;
          calendarioAnoAtual -= 1;
        } else if (calendarioMesAtual > 12) {
          calendarioMesAtual = 1;
          calendarioAnoAtual += 1;
        }
        carregarCalendarioMesAtual();
      }

      function irParaMesAtualCalendario() {
        const hoje = new Date();
        calendarioAnoAtual = hoje.getFullYear();
        calendarioMesAtual = hoje.getMonth() + 1;
        carregarCalendarioMesAtual();
      }

      async function carregarCalendarioMesAtual() {
        const grid = document.getElementById('calendarioDiasGrid');
        if (!grid) return;

        atualizarCabecalhoCalendario();
        mostrarSpinnerLocal('containerCalendario', 'Atualizando...');

        try {
          const res = await fetch('/api/movimentacoes/grafico?visao=dia&mes=' + calendarioMesAtual + '&ano=' + calendarioAnoAtual);
          if (res.ok) {
            const dados = await res.json();
            renderizarCalendarioMesAtual(calendarioAnoAtual, calendarioMesAtual, dados);
          } else {
            renderizarCalendarioMesAtual(calendarioAnoAtual, calendarioMesAtual, { labels: [], entradas: [], saidas: [] });
          }
        } catch (e) {
          renderizarCalendarioMesAtual(calendarioAnoAtual, calendarioMesAtual, { labels: [], entradas: [], saidas: [] });
        } finally {
          ocultarSpinnerLocal('containerCalendario');
        }
      }

      function renderizarCalendarioMesAtual(ano, mes, dados) {
        const grid = document.getElementById('calendarioDiasGrid');
        if (!grid) return;

        const mapaDias = {};
        if (dados && Array.isArray(dados.labels)) {
          dados.labels.forEach((lbl, idx) => {
            const numDia = parseInt(String(lbl).split('/')[0], 10);
            if (!isNaN(numDia) && numDia >= 1 && numDia <= 31) {
              mapaDias[numDia] = {
                entrada: Number((dados.entradas && dados.entradas[idx]) || 0),
                saida: Number((dados.saidas && dados.saidas[idx]) || 0)
              };
            }
          });
        }

        const form = document.getElementById('formFiltro');
        const filtroIni = form?.querySelector('input[name="data_inicio"]')?.value || '';
        const filtroFim = form?.querySelector('input[name="data_fim"]')?.value || '';
        const diaFiltradoIso = (filtroIni && filtroIni === filtroFim) ? filtroIni : '';

        const hoje = new Date();
        const diaHoje = (hoje.getFullYear() === ano && (hoje.getMonth() + 1) === mes) ? hoje.getDate() : -1;
        const primeiroDiaSemana = new Date(ano, mes - 1, 1).getDay();
        const totalDiasMes = new Date(ano, mes, 0).getDate();

        const fmtBRL = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

        let html = '';
        for (let i = 0; i < primeiroDiaSemana; i++) {
          html += '<div class="cal-day-empty" aria-hidden="true"></div>';
        }

        for (let dia = 1; dia <= totalDiasMes; dia++) {
          const info = mapaDias[dia] || { entrada: 0, saida: 0 };
          const temEntrada = info.entrada > 0;
          const temSaida = info.saida > 0;

          const mmStr = String(mes).padStart(2, '0');
          const ddStr = String(dia).padStart(2, '0');
          const dataIso = ano + '-' + mmStr + '-' + ddStr;

          const classes = ['cal-day'];
          if (temEntrada && temSaida) classes.push('is-ambos');
          else if (temEntrada) classes.push('is-entrada');
          else if (temSaida) classes.push('is-saida');
          if (dia === diaHoje) classes.push('is-hoje');
          if (dataIso === diaFiltradoIso) classes.push('is-selecionado');

          const partesTip = [ddStr + '/' + mmStr + '/' + ano];
          if (temEntrada) partesTip.push('Entradas: ' + fmtBRL(info.entrada));
          if (temSaida) partesTip.push('Saídas: ' + fmtBRL(info.saida));
          if (!temEntrada && !temSaida) partesTip.push('Sem movimentações');

          html += '<button type="button" class="' + classes.join(' ') + '" data-iso="' + dataIso + '" title="' + partesTip.join(' · ') + '" onclick="filtrarPorDiaCalendario(this.dataset.iso)">' + dia + '</button>';
        }

        grid.innerHTML = html;
      }

      function filtrarPorDiaCalendario(dataIso) {
        const form = document.getElementById('formFiltro');
        if (!form || !dataIso) return;
        const inpIni = form.querySelector('input[name="data_inicio"]');
        const inpFim = form.querySelector('input[name="data_fim"]');
        if (inpIni) inpIni.value = dataIso;
        if (inpFim) inpFim.value = dataIso;
        const dataBr = dataIso.split('-').reverse().join('/');
        prepararBuscaSimples(null, form, 'Extrato filtrado para ' + dataBr + '!');
        const tabela = document.getElementById('containerTabela');
        if (tabela) tabela.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }

      function mostrarSkeletonGlobais() {
        mostrarSpinnerLocal('painel-resumo-container', 'Calculando...');
        mostrarSpinnerLocal('containerGrafico', 'Atualizando Gráfico...');
        mostrarSpinnerLocal('containerCalendario', 'Atualizando...');
        mostrarSpinnerLocal('containerTabela', 'Atualizando Extrato...');
      }

      function ocultarSkeletonGlobais() {
        ocultarSpinnerLocal('painel-resumo-container');
        ocultarSpinnerLocal('containerGrafico');
        ocultarSpinnerLocal('containerCalendario');
        ocultarSpinnerLocal('containerTabela');
      }

      // =======================================================================
      // AJAX PARA FILTROS E PAGINAÇÃO
      // =======================================================================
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
            aplicarVisibilidadeFinanceira();
            atualizarParallaxHero(true);

            window.history.pushState({}, '', url);
            mostrarToast('sucesso', 'Busca Concluída!', titleMsg);
            carregarFiltrosGrafico();
          } else {
            mostrarToast('erro', 'Erro', 'Não foi possível realizar a busca.');
          }
        } catch (err) {
          mostrarToast('erro', 'Falha de Conexão', 'Verifique a sua rede e tente novamente.');
        } finally {
          ocultarSkeletonGlobais();
        }
      }

      function limparFiltros() {
        const form = document.getElementById('formFiltro');
        if (form) {
          form.querySelectorAll('input').forEach(i => { i.value = ''; });
          form.querySelectorAll('select').forEach(s => { s.selectedIndex = 0; });
          prepararBuscaSimples(null, form, 'Os filtros foram removidos!');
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
            aplicarVisibilidadeFinanceira();
            atualizarParallaxHero(true);

            window.history.pushState({}, '', url);
            carregarFiltrosGrafico();
          } else {
            mostrarToast('erro', 'Erro', 'Falha ao carregar a página.');
          }
        } catch (err) {
          mostrarToast('erro', 'Erro', 'Falha ao carregar a página.');
        } finally {
          ocultarSkeletonGlobais();
        }
      }

      function atualizarModaisDinamicos(doc) {
        const staticModals = [
          'modalRelatorio',
          'novaEntradaModal',
          'novaSaidaModal',
          'sidebarMenu',
          'modalImprimirComprovante',
          'modalFotoPerfil',
          'modalMeuPerfil'
        ];
        document.querySelectorAll('.modal').forEach(m => {
          if (!staticModals.includes(m.id)) m.remove();
        });
        doc.querySelectorAll('.modal').forEach(m => {
          if (!staticModals.includes(m.id)) document.body.appendChild(m.cloneNode(true));
        });
      }

      // =======================================================================
      // CANVAS DE ASSINATURA DIGITAL (STROKE SMOOTHING + TELA EXPANDIDA)
      // =======================================================================
      let strokeSmoothingAtivo = true;
      let canvasOrigemExpandido = null;

      const canvases = {
        canvasEntrada: {
          ctx: null, isDrawing: false, empty: true, hiddenId: 'assinaturaEntradaHidden',
          bound: false, strokes: [], currentStroke: null, logicalW: 0, logicalH: 0,
          pointerId: null, lastVelocity: 0
        },
        canvasSaida: {
          ctx: null, isDrawing: false, empty: true, hiddenId: 'assinaturaSaidaHidden',
          bound: false, strokes: [], currentStroke: null, logicalW: 0, logicalH: 0,
          pointerId: null, lastVelocity: 0
        },
        canvasExpandido: {
          ctx: null, isDrawing: false, empty: true, hiddenId: null,
          bound: false, strokes: [], currentStroke: null, logicalW: 0, logicalH: 0,
          pointerId: null, lastVelocity: 0
        }
      };

      function atualizarBotoesSuavizacao() {
        document.querySelectorAll('.sig-smooth-toggle').forEach(btn => {
          btn.classList.toggle('is-active', strokeSmoothingAtivo);
          const span = btn.querySelector('span');
          if (!span) return;
          if (btn.closest('#overlayAssinaturaExpandida')) {
            span.textContent = strokeSmoothingAtivo ? 'Traço Caneta: Ativo' : 'Traço Caneta: Off';
          } else {
            span.textContent = strokeSmoothingAtivo ? 'Caneta' : 'Padrão';
          }
        });
      }

      function alternarSuavizacaoTraco() {
        strokeSmoothingAtivo = !strokeSmoothingAtivo;
        atualizarBotoesSuavizacao();
        ['canvasEntrada', 'canvasSaida', 'canvasExpandido'].forEach(id => {
          const st = canvases[id];
          if (st && st.ctx && st.strokes.length > 0) {
            redesenharCanvasAssinatura(id);
            exportarCanvasAssinatura(id);
          }
        });
      }

      function obterLimitesEspessura(canvasId) {
        if (canvasId === 'canvasExpandido') {
          return { minW: 1.15, maxW: 3.1, baseW: 2.1 };
        }
        return { minW: 0.95, maxW: 2.5, baseW: 1.65 };
      }

      function calcularEspessuraCaneta(canvasId, velocidade, pressao) {
        const cfg = obterLimitesEspessura(canvasId);
        if (!strokeSmoothingAtivo) return cfg.baseW;

        const velNorm = Math.min(1, Math.max(0, (velocidade - 0.12) / 2.1));
        let largura = cfg.maxW - velNorm * (cfg.maxW - cfg.minW);

        if (typeof pressao === 'number' && pressao > 0 && pressao !== 0.5) {
          const fatorPressao = 0.65 + Math.min(1, pressao) * 0.7;
          largura = largura * 0.55 + (cfg.baseW * fatorPressao) * 0.45;
        }
        return Math.max(cfg.minW, Math.min(cfg.maxW, largura));
      }

      // Refina um traço após soltar o ponteiro (média ponderada + Chaikin suave preservando pontas)
      function suavizarPontosTraco(pontos) {
        if (!Array.isArray(pontos) || pontos.length < 3) return pontos;

        // 1. Média ponderada leve (0.2 / 0.6 / 0.2) para eliminar micro-tremores
        const media = [pontos[0]];
        for (let i = 1; i < pontos.length - 1; i++) {
          const ant = pontos[i - 1];
          const cur = pontos[i];
          const prox = pontos[i + 1];
          media.push({
            x: ant.x * 0.2 + cur.x * 0.6 + prox.x * 0.2,
            y: ant.y * 0.2 + cur.y * 0.6 + prox.y * 0.2,
            w: ant.w * 0.25 + cur.w * 0.5 + prox.w * 0.25
          });
        }
        media.push(pontos[pontos.length - 1]);

        // 2. Uma passagem Chaikin (0.25 / 0.75) ancorando início e fim
        const refinado = [media[0]];
        for (let i = 0; i < media.length - 1; i++) {
          const p0 = media[i];
          const p1 = media[i + 1];
          if (i > 0) {
            refinado.push({
              x: p0.x * 0.75 + p1.x * 0.25,
              y: p0.y * 0.75 + p1.y * 0.25,
              w: p0.w * 0.75 + p1.w * 0.25
            });
          }
          if (i < media.length - 2) {
            refinado.push({
              x: p0.x * 0.25 + p1.x * 0.75,
              y: p0.y * 0.25 + p1.y * 0.75,
              w: p0.w * 0.25 + p1.w * 0.75
            });
          }
        }
        refinado.push(media[media.length - 1]);

        // 3. Afinamento sutil na saída da caneta (últimos pontos)
        const n = refinado.length;
        if (n >= 4) {
          refinado[n - 1] = { ...refinado[n - 1], w: Math.max(0.8, refinado[n - 1].w * 0.72) };
          refinado[n - 2] = { ...refinado[n - 2], w: Math.max(0.9, refinado[n - 2].w * 0.86) };
        }
        return refinado;
      }

      // Desenha um segmento quadrático com variação gradual de espessura
      function desenharSegmentoSuave(ctx, p0, ctrl, p2, wStart, wEnd) {
        const dist = Math.hypot(p2.x - p0.x, p2.y - p0.y);
        const passos = Math.max(1, Math.min(8, Math.ceil(dist / 3)));

        let prevX = p0.x;
        let prevY = p0.y;
        for (let s = 1; s <= passos; s++) {
          const t = s / passos;
          const inv = 1 - t;
          const x = inv * inv * p0.x + 2 * inv * t * ctrl.x + t * t * p2.x;
          const y = inv * inv * p0.y + 2 * inv * t * ctrl.y + t * t * p2.y;
          const w = wStart + (wEnd - wStart) * t;

          ctx.beginPath();
          ctx.lineWidth = w;
          ctx.moveTo(prevX, prevY);
          ctx.lineTo(x, y);
          ctx.stroke();

          prevX = x;
          prevY = y;
        }
      }

      function desenharTracoCompleto(ctx, traco, usarSuavizacao) {
        if (!traco || !traco.length) return;
        ctx.strokeStyle = '#141414';
        ctx.fillStyle = '#141414';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const pts = usarSuavizacao ? suavizarPontosTraco(traco) : traco;

        if (pts.length === 1) {
          ctx.beginPath();
          ctx.arc(pts[0].x, pts[0].y, Math.max(1, (pts[0].w || 1.6) * 0.55), 0, Math.PI * 2);
          ctx.fill();
          return;
        }

        if (pts.length === 2) {
          ctx.beginPath();
          ctx.lineWidth = (pts[0].w + pts[1].w) * 0.5;
          ctx.moveTo(pts[0].x, pts[0].y);
          ctx.lineTo(pts[1].x, pts[1].y);
          ctx.stroke();
          return;
        }

        let p0 = pts[0];
        let mid1 = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        ctx.beginPath();
        ctx.lineWidth = pts[0].w;
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(mid1.x, mid1.y);
        ctx.stroke();

        for (let i = 1; i < pts.length - 1; i++) {
          const ctrl = pts[i];
          const prox = pts[i + 1];
          const mid2 = { x: (ctrl.x + prox.x) / 2, y: (ctrl.y + prox.y) / 2 };
          desenharSegmentoSuave(ctx, mid1, ctrl, mid2, pts[i - 1].w, ctrl.w);
          mid1 = mid2;
        }

        const ultimo = pts[pts.length - 1];
        ctx.beginPath();
        ctx.lineWidth = ultimo.w;
        ctx.moveTo(mid1.x, mid1.y);
        ctx.lineTo(ultimo.x, ultimo.y);
        ctx.stroke();
      }

      function redesenharCanvasAssinatura(canvasId) {
        const canvas = document.getElementById(canvasId);
        const state = canvases[canvasId];
        if (!canvas || !state || !state.ctx) return;

        state.ctx.clearRect(0, 0, state.logicalW, state.logicalH);
        state.strokes.forEach(traco => desenharTracoCompleto(state.ctx, traco, strokeSmoothingAtivo));
        if (state.currentStroke && state.currentStroke.length > 0) {
          desenharTracoCompleto(state.ctx, state.currentStroke, false);
        }
      }

      function exportarCanvasAssinatura(canvasId) {
        const canvas = document.getElementById(canvasId);
        const state = canvases[canvasId];
        if (!canvas || !state) return;

        state.empty = state.strokes.length === 0;
        if (state.hiddenId) {
          const hidden = document.getElementById(state.hiddenId);
          if (hidden) hidden.value = state.empty ? '' : canvas.toDataURL('image/png');
        }
      }

      function mapearTracosEntreTamanhos(strokes, fromW, fromH, toW, toH, fromId, toId) {
        if (!strokes || strokes.length === 0 || !fromW || !fromH || !toW || !toH) return [];
        const scale = Math.min(toW / fromW, toH / fromH);
        const offsetX = (toW - fromW * scale) / 2;
        const offsetY = (toH - fromH * scale) / 2;
        const cfgFrom = obterLimitesEspessura(fromId);
        const cfgTo = obterLimitesEspessura(toId);
        const ratioW = cfgTo.baseW / cfgFrom.baseW;

        return strokes.map(traco =>
          traco.map(pt => ({
            x: pt.x * scale + offsetX,
            y: pt.y * scale + offsetY,
            w: Math.max(cfgTo.minW, Math.min(cfgTo.maxW, (pt.w || cfgFrom.baseW) * ratioW))
          }))
        );
      }

      function initCanvas(canvasId, preservarTracos = false) {
        const canvas = document.getElementById(canvasId);
        const state = canvases[canvasId];
        if (!canvas || !state) return;

        const prevW = state.logicalW;
        const prevH = state.logicalH;
        const tracosAntigos = preservarTracos ? state.strokes : [];

        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        const dpr = Math.max(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);

        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.strokeStyle = '#141414';
        ctx.fillStyle = '#141414';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        state.ctx = ctx;
        state.logicalW = rect.width;
        state.logicalH = rect.height;
        state.isDrawing = false;
        state.currentStroke = null;
        state.pointerId = null;

        if (preservarTracos && tracosAntigos.length > 0 && prevW > 0 && prevH > 0) {
          state.strokes = mapearTracosEntreTamanhos(tracosAntigos, prevW, prevH, rect.width, rect.height, canvasId, canvasId);
          redesenharCanvasAssinatura(canvasId);
          exportarCanvasAssinatura(canvasId);
        } else {
          state.strokes = [];
          state.empty = true;
          if (state.hiddenId) {
            const hidden = document.getElementById(state.hiddenId);
            if (hidden) hidden.value = '';
          }
        }

        if (!state.bound) {
          state.bound = true;
          canvas.addEventListener('pointerdown', (e) => startDrawing(e, canvasId));
          canvas.addEventListener('pointermove', (e) => draw(e, canvasId));
          canvas.addEventListener('pointerup', (e) => stopDrawing(e, canvasId));
          canvas.addEventListener('pointercancel', (e) => stopDrawing(e, canvasId));
        }
      }

      function obterPontoEvento(e, rect) {
        return {
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          t: e.timeStamp || performance.now(),
          p: typeof e.pressure === 'number' ? e.pressure : 0.5
        };
      }

      function startDrawing(e, canvasId) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();

        const canvas = document.getElementById(canvasId);
        const state = canvases[canvasId];
        if (!canvas || !state || !state.ctx) return;

        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}

        const rect = canvas.getBoundingClientRect();
        const pt = obterPontoEvento(e, rect);
        const wInicial = calcularEspessuraCaneta(canvasId, 0.25, pt.p);

        state.isDrawing = true;
        state.pointerId = e.pointerId;
        state.empty = false;
        state.lastVelocity = 0.25;
        state.currentStroke = [{ x: pt.x, y: pt.y, w: wInicial, t: pt.t }];

        state.ctx.beginPath();
        state.ctx.fillStyle = '#141414';
        state.ctx.arc(pt.x, pt.y, wInicial * 0.5, 0, Math.PI * 2);
        state.ctx.fill();
      }

      function draw(e, canvasId) {
        const state = canvases[canvasId];
        if (!state || !state.isDrawing || state.pointerId !== e.pointerId) return;
        e.preventDefault();

        const canvas = document.getElementById(canvasId);
        const rect = canvas.getBoundingClientRect();
        const eventos = (typeof e.getCoalescedEvents === 'function' && e.getCoalescedEvents().length > 0)
          ? e.getCoalescedEvents()
          : [e];

        const traco = state.currentStroke;

        eventos.forEach(ev => {
          const bruto = obterPontoEvento(ev, rect);
          const ant = traco[traco.length - 1];
          const dist = Math.hypot(bruto.x - ant.x, bruto.y - ant.y);
          if (dist < 1.6) return;

          // Estabilização em tempo real do ponteiro quando o traço caneta está ativo
          const fator = strokeSmoothingAtivo ? 0.68 : 1;
          const x = ant.x + (bruto.x - ant.x) * fator;
          const y = ant.y + (bruto.y - ant.y) * fator;
          const dt = Math.max(1, bruto.t - (ant.t || bruto.t - 16));
          const vel = dist / dt;
          state.lastVelocity = state.lastVelocity * 0.72 + vel * 0.28;

          const w = calcularEspessuraCaneta(canvasId, state.lastVelocity, bruto.p);
          const novoPt = { x, y, w, t: bruto.t };
          traco.push(novoPt);

          const len = traco.length;
          if (len === 2) {
            state.ctx.beginPath();
            state.ctx.lineWidth = (ant.w + w) * 0.5;
            state.ctx.moveTo(ant.x, ant.y);
            state.ctx.lineTo(x, y);
            state.ctx.stroke();
          } else if (len >= 3) {
            const pA = traco[len - 3];
            const pB = traco[len - 2];
            const pC = traco[len - 1];
            const m1 = { x: (pA.x + pB.x) / 2, y: (pA.y + pB.y) / 2 };
            const m2 = { x: (pB.x + pC.x) / 2, y: (pB.y + pC.y) / 2 };
            desenharSegmentoSuave(state.ctx, m1, pB, m2, pA.w, pB.w);
          }
        });
      }

      function stopDrawing(e, canvasId) {
        const state = canvases[canvasId];
        if (!state || !state.isDrawing) return;
        if (e && state.pointerId !== null && e.pointerId !== state.pointerId) return;

        state.isDrawing = false;
        state.pointerId = null;

        if (state.currentStroke && state.currentStroke.length > 0) {
          const tracoLimpo = state.currentStroke.map(p => ({ x: p.x, y: p.y, w: p.w }));
          state.strokes.push(tracoLimpo);
          state.currentStroke = null;
          redesenharCanvasAssinatura(canvasId);
          exportarCanvasAssinatura(canvasId);
        }
      }

      function desfazerTracoAssinatura(canvasId) {
        const state = canvases[canvasId];
        if (!state || state.strokes.length === 0) return;
        state.strokes.pop();
        redesenharCanvasAssinatura(canvasId);
        exportarCanvasAssinatura(canvasId);
      }

      function limparAssinatura(canvasId) {
        const state = canvases[canvasId];
        if (!state) return;
        state.strokes = [];
        state.currentStroke = null;
        if (state.ctx) {
          state.ctx.clearRect(0, 0, state.logicalW, state.logicalH);
        }
        state.empty = true;
        if (state.hiddenId) {
          const hidden = document.getElementById(state.hiddenId);
          if (hidden) hidden.value = '';
        }
      }

      function abrirAssinaturaExpandida(origemCanvasId) {
        const overlay = document.getElementById('overlayAssinaturaExpandida');
        if (!overlay) return;

        canvasOrigemExpandido = origemCanvasId;
        const titulo = document.getElementById('tituloAssinaturaExpandida');
        if (titulo) {
          titulo.textContent = origemCanvasId === 'canvasEntrada'
            ? 'Assinatura de Entrada · Tela Cheia'
            : 'Assinatura de Retirada · Tela Cheia';
        }

        overlay.classList.remove('d-none');
        atualizarBotoesSuavizacao();

        requestAnimationFrame(() => {
          initCanvas('canvasExpandido', false);
          const origem = canvases[origemCanvasId];
          const exp = canvases.canvasExpandido;
          if (origem && origem.strokes.length > 0) {
            exp.strokes = mapearTracosEntreTamanhos(
              origem.strokes,
              origem.logicalW,
              origem.logicalH,
              exp.logicalW,
              exp.logicalH,
              origemCanvasId,
              'canvasExpandido'
            );
            exp.empty = false;
            redesenharCanvasAssinatura('canvasExpandido');
          }
        });
      }

      function fecharAssinaturaExpandida(aplicar) {
        const overlay = document.getElementById('overlayAssinaturaExpandida');
        if (!overlay) return;

        if (aplicar && canvasOrigemExpandido) {
          const origem = canvases[canvasOrigemExpandido];
          const exp = canvases.canvasExpandido;
          if (origem && exp) {
            if (exp.strokes.length > 0) {
              origem.strokes = mapearTracosEntreTamanhos(
                exp.strokes,
                exp.logicalW,
                exp.logicalH,
                origem.logicalW,
                origem.logicalH,
                'canvasExpandido',
                canvasOrigemExpandido
              );
              redesenharCanvasAssinatura(canvasOrigemExpandido);
              exportarCanvasAssinatura(canvasOrigemExpandido);
            } else {
              limparAssinatura(canvasOrigemExpandido);
            }
          }
        }

        overlay.classList.add('d-none');
        canvasOrigemExpandido = null;
      }

      window.addEventListener('resize', () => {
        const overlay = document.getElementById('overlayAssinaturaExpandida');
        if (overlay && !overlay.classList.contains('d-none')) {
          initCanvas('canvasExpandido', true);
        }
      });

      document.addEventListener('keydown', (e) => {
        const overlay = document.getElementById('overlayAssinaturaExpandida');
        if (e.key === 'Escape' && overlay && !overlay.classList.contains('d-none')) {
          e.preventDefault();
          e.stopPropagation();
          fecharAssinaturaExpandida(false);
        }
      }, true);

      document.getElementById('novaEntradaModal').addEventListener('shown.bs.modal', function () {
        atualizarBotoesSuavizacao();
        initCanvas('canvasEntrada', false);
      });
      document.getElementById('novaSaidaModal').addEventListener('shown.bs.modal', function () {
        atualizarBotoesSuavizacao();
        initCanvas('canvasSaida', false);
      });

      function maskMoeda(i) {
        let v = i.value.replace(/\\D/g, '');
        if (!v) { i.value = ''; return; }
        v = (v / 100).toFixed(2) + '';
        v = v.replace('.', ',');
        v = v.replace(/(\\d)(?=(\\d{3})+(?!\\d))/g, '$1.');
        i.value = v;
      }

      // =======================================================================
      // SUBMISSÃO AJAX COM INTERCEPTADOR DE COMPROVANTE PDF
      // =======================================================================
      let isSubmitting = false;

      function prepararEnvio(event, form, titleMsg) {
        event.preventDefault();
        if (!form.checkValidity()) { form.reportValidity(); return; }
        if (isSubmitting) return;

        const canvasId = form.id === 'formEntrada' ? 'canvasEntrada' : 'canvasSaida';
        if (canvases[canvasId].empty) {
          mostrarToast('erro', 'Atenção', 'Por favor, preencha a assinatura antes de salvar.');
          return;
        }
        submeter(form, titleMsg);
      }

      function prepararSubmissaoSimples(event, form, titleMsg) {
        event.preventDefault();
        if (!form.checkValidity()) { form.reportValidity(); return; }
        if (isSubmitting) return;
        submeter(form, titleMsg);
      }

      async function submeter(form, titleMsg) {
        const inputMoeda = form.querySelector('.mask-moeda');
        const valorOriginalFmt = inputMoeda ? inputMoeda.value : '';
        if (inputMoeda && inputMoeda.value) {
          inputMoeda.value = inputMoeda.value.replace(/\\./g, '').replace(',', '.');
        }

        const modalEl = form.closest('.modal');
        if (modalEl) {
          const modal = bootstrap.Modal.getInstance(modalEl) || bootstrap.Modal.getOrCreateInstance(modalEl);
          modal.hide();
        }

        mostrarToastCarregando('Salvando movimentação...');
        isSubmitting = true;

        try {
          const formData = new URLSearchParams();
          new FormData(form).forEach((value, key) => formData.append(key, value));

          const response = await fetch(form.action, {
            method: form.method || 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: formData.toString()
          });

          if (response.ok) {
            const html = await response.text();
            const doc = new DOMParser().parseFromString(html, 'text/html');

            const oldContent = document.querySelector('.content');
            const newContent = doc.querySelector('.content');
            if (oldContent && newContent) oldContent.innerHTML = newContent.innerHTML;

            atualizarModaisDinamicos(doc);
            aplicarVisibilidadeFinanceira();
            atualizarParallaxHero(true);

            form.reset();
            const dtInput = form.querySelector('input[type="date"]');
            if (dtInput && (form.id === 'formEntrada' || form.id === 'formSaida')) {
              dtInput.value = new Date().toISOString().split('T')[0];
            }
            if (form.id === 'formEntrada') limparAssinatura('canvasEntrada');
            if (form.id === 'formSaida') limparAssinatura('canvasSaida');

            carregarFiltrosGrafico();

            const responseUrl = new URL(response.url);
            if (responseUrl.searchParams.has('comprovanteSaida')) {
              const saidaId = responseUrl.searchParams.get('comprovanteSaida');
              mostrarToast('sucesso', 'Concluído!', titleMsg);

              const btnImprimir = document.getElementById('btnImprimirComprovanteModal');
              if (btnImprimir) btnImprimir.href = '/movimentacoes/comprovante/' + saidaId;
              bootstrap.Modal.getOrCreateInstance(document.getElementById('modalImprimirComprovante')).show();
            } else {
              mostrarToast('sucesso', 'Concluído!', titleMsg);
            }
          } else {
            if (inputMoeda) inputMoeda.value = valorOriginalFmt;
            mostrarToast('erro', 'Erro', 'Não foi possível salvar os dados no servidor.');
          }
        } catch (err) {
          if (inputMoeda) inputMoeda.value = valorOriginalFmt;
          mostrarToast('erro', 'Falha de Conexão', 'Verifique sua internet e tente novamente.');
        } finally {
          isSubmitting = false;
        }
      }

      // =======================================================================
      // EXPORTAÇÃO EXCEL
      // =======================================================================
      function baixarRelatorioExcel() {
        const dataInicio = document.getElementById('relatorioDataInicio').value;
        const dataFim = document.getElementById('relatorioDataFim').value;
        const colsMarcadas = Array.from(document.querySelectorAll('.chk-coluna:checked')).map(cb => cb.value).join(',');

        if (!colsMarcadas) {
          mostrarToast('erro', 'Atenção', 'Selecione pelo menos uma coluna para exportar no relatório.');
          return;
        }

        let url = \`/exportar/movimentacoes?cols=\${colsMarcadas}\`;
        if (dataInicio) url += \`&data_inicio=\${dataInicio}\`;
        if (dataFim) url += \`&data_fim=\${dataFim}\`;

        window.ignorarSkeletonMenu = true;
        window.open(url, '_blank');

        bootstrap.Modal.getInstance(document.getElementById('modalRelatorio'))?.hide();
        mostrarToast('sucesso', 'Download Iniciado!', 'O seu relatório Excel está sendo baixado.');
      }

      // =======================================================================
      // INICIALIZAÇÃO DA VIEW
      // =======================================================================
      document.addEventListener('DOMContentLoaded', () => {
        aplicarVisibilidadeFinanceira();
        iniciarParallaxHero();
        carregarFiltrosGrafico();

        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.has('comprovanteSaida')) {
          const saidaId = urlParams.get('comprovanteSaida');
          mostrarToast('sucesso', 'Sucesso!', 'Retirada registrada com sucesso.');

          const btnImprimir = document.getElementById('btnImprimirComprovanteModal');
          if (btnImprimir) btnImprimir.href = '/movimentacoes/comprovante/' + saidaId;
          bootstrap.Modal.getOrCreateInstance(document.getElementById('modalImprimirComprovante')).show();

          const url = new URL(window.location.href);
          url.searchParams.delete('comprovanteSaida');
          window.history.replaceState({}, document.title, url.toString());
        }
      });
    </script>
    <script src="./script/checkLogin.js"></script>
  </body>
  </html>
  `;
}

module.exports = entradasSaidasView;