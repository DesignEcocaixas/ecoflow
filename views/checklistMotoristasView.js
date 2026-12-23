// views/checklistMotoristasView.js
const menuLateral = require("./menuLateral");
const termosComponent = require("./termosComponent");

function checklistMotoristasView(usuario, itens = [], paginacao = {}, filtrosDb = [], motoristasCadastrados = [], veiculosCadastrados = []) {
  const user = usuario || { nome: "Usuário", tipo_usuario: "admin" };
  const veiculosFrotaLista = Array.isArray(veiculosCadastrados) ? veiculosCadastrados : [];
  const termosHTML = termosComponent(usuario);
  const page = paginacao.page || 1;
  const totalPages = paginacao.totalPages || 1;

  // Parâmetros de Filtro
  const data_inicio = paginacao.data_inicio || "";
  const data_fim = paginacao.data_fim || "";

  // Constrói a string de query parameters para não perder o filtro na paginação
  const qParam = (data_inicio ? `&data_inicio=${encodeURIComponent(data_inicio)}` : "") +
                 (data_fim ? `&data_fim=${encodeURIComponent(data_fim)}` : "");

  // Recebe os dados de relacionamento unificado do banco de dados
  const filtrosData = Array.isArray(filtrosDb) ? filtrosDb : [];
  const motoristasUnicos = [...new Set(filtrosData.map(f => f.motorista))].sort();

  const fmtDataHora = (d) => {
    try {
      return new Date(d).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    } catch {
      return d || "-";
    }
  };

  const fmtKM = (n) => {
    if (n === null || n === undefined || n === "") return "";
    const num = Number(n);
    return Number.isFinite(num) ? num.toLocaleString("pt-BR") : "";
  };

  // 1. GERAR AS LINHAS DA LISTA COMPACTA COM CORES DINÂMICAS POR VEÍCULO
  const linhasLista = itens.map((item, index) => {
    let badgeClass = "bg-custom-dark border-custom text-muted shadow-sm";
    let iconClass = "text-muted";
    let iconName = "ph-car-profile";

    if (item.veiculo === "Master") {
      badgeClass = "bg-primary bg-opacity-10 text-primary border border-primary border-opacity-50 shadow-sm";
      iconClass = "text-primary";
    } else if (item.veiculo === "Strada") {
      badgeClass = "bg-warning bg-opacity-10 text-warning border border-warning border-opacity-50 shadow-sm";
      iconClass = "text-warning";
    } else if (item.veiculo === "Effa E21") {
      badgeClass = "bg-info bg-opacity-10 text-info border border-info border-opacity-50 shadow-sm";
      iconClass = "text-info";
      iconName = "ph-truck";
    } else if (item.veiculo === "Fiorino") {
      badgeClass = "bg-danger bg-opacity-10 text-danger border border-danger border-opacity-50 shadow-sm";
      iconClass = "text-danger";
    }

    const tourRowId = index === 0 ? 'id="tour-linha-checklist"' : '';

    return `
    <tr class="align-middle table-hover-row"
        style="cursor: pointer;"
        ${tourRowId}
        onclick="bootstrap.Modal.getOrCreateInstance(document.getElementById('editarModal${item.id}')).show();"
        title="Clique para editar este checklist">
      <td class="text-muted fw-medium py-2 px-3 text-nowrap">
        <i class="ph-bold ph-clock me-1"></i> ${fmtDataHora(item.criado_em)}
      </td>
      <td class="py-2 px-3">
        <div class="d-flex align-items-center text-truncate" style="max-width: 240px;" title="${item.motorista || "Não informado"}">
          <i class="ph-fill ph-identification-card text-accent me-2 flex-shrink-0"></i>
          <strong class="text-white text-truncate">${item.motorista || "Não informado"}</strong>
        </div>
      </td>
      <td class="py-2 px-3 text-nowrap">
        <span class="badge ${badgeClass}" style="font-size: 0.7rem;">
          <i class="ph-fill ${iconName} ${iconClass} me-1"></i> ${item.veiculo || "-"}
        </span>
      </td>
      <td class="py-2 px-3 text-nowrap d-none d-sm-table-cell">
        ${item.quilometragem != null && item.quilometragem !== ""
          ? `<span class="text-white fw-medium"><i class="ph-bold ph-gauge text-accent me-1"></i>${fmtKM(item.quilometragem)} km</span>`
          : `<span class="text-muted">-</span>`}
      </td>
      <td class="text-muted py-2 px-3 d-none d-md-table-cell">
        <div class="text-truncate" style="max-width: 200px;" title="${item.registrado_por || "-"}">
          <i class="ph-bold ph-user-circle me-1 opacity-75"></i> ${item.registrado_por || "-"}
        </div>
      </td>
      <td class="text-end py-2 px-3 text-nowrap" onclick="event.stopPropagation();">
        <div class="btn-group">
          <a href="/checklist-motoristas/download/${item.id}"
             class="btn btn-sm btn-outline-secondary border-custom text-white py-1 px-2 shadow-sm d-inline-flex align-items-center"
             title="Baixar Planilha Excel">
            <i class="ph-bold ph-file-xls text-accent" style="font-size: 0.85rem;"></i>
            <span class="d-none d-lg-inline ms-1" style="font-size: 0.72rem;">Planilha</span>
          </a>
          <button type="button"
                  class="btn btn-sm btn-outline-secondary border-custom text-warning py-1 px-2 shadow-sm ms-1"
                  data-bs-toggle="modal"
                  data-bs-target="#editarModal${item.id}"
                  title="Editar">
            <i class="ph-bold ph-pencil-simple" style="font-size: 0.8rem;"></i>
          </button>
          <button type="button"
                  class="btn btn-sm btn-outline-secondary border-custom text-danger py-1 px-2 shadow-sm ms-1"
                  data-bs-toggle="modal"
                  data-bs-target="#excluirModal${item.id}"
                  title="Excluir">
            <i class="ph-bold ph-trash" style="font-size: 0.8rem;"></i>
          </button>
        </div>
      </td>
    </tr>
  `;
  }).join("");

  // 2. GERAR OS MODAIS DE EDIÇÃO E EXCLUSÃO (COM AJAX onSubmit)
  const modais = itens.map(item => `
    <div class="modal fade" id="editarModal${item.id}" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-lg modal-dialog-scrollable modal-dialog-centered">
        <form method="POST" action="/checklist-motoristas/editar/${item.id}" enctype="multipart/form-data" class="modal-content erp-modal shadow-lg border-0 bg-custom-darker" onsubmit="prepararSubmissaoSimples(event, this, 'Checklist Atualizado!')">
          <div class="modal-header bg-custom-darker border-custom">
            <h6 class="modal-title fw-bold text-white" style="font-size: 0.85rem;"><i class="ph-fill ph-pencil-simple me-2 text-warning"></i> Editar Checklist</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body text-sm bg-custom-dark p-4 position-relative" id="editarModalBody${item.id}">
             <div class="card bg-custom-darker border-custom shadow-sm p-3 mb-3">
              <h6 class="fw-bold mb-3 text-accent" style="font-size:0.8rem;">Informações Gerais</h6>
              <div class="row g-2">
                <div class="col-12 col-md-6">
                  <label class="form-label text-muted mb-1" style="font-size:0.75rem;">Motorista</label>
                  <select name="motorista" class="form-select form-select-sm shadow-sm" required>
                    <option value="" disabled>Selecione...</option>
                    ${(() => {
                        const options = [...motoristasCadastrados.map(m => m.nome)];
                        if (item.motorista && !options.includes(item.motorista)) options.push(item.motorista);
                        return options.map(nome => `<option value="${nome}" ${item.motorista === nome ? "selected" : ""}>${nome}</option>`).join("");
                    })()}
                  </select>
                </div>
                <div class="col-12 col-md-6">
                  <label class="form-label text-muted mb-1" style="font-size:0.75rem;">Responsável Logístico</label>
                  <select name="responsavel" class="form-select form-select-sm shadow-sm" required>
                    <option ${item.responsavel === "Eliege" ? "selected" : ""}>Eliege</option>
                    <option ${item.responsavel === "Mirna" ? "selected" : ""}>Mirna</option>
                    <option ${item.responsavel === "Renilson" ? "selected" : ""}>Renilson</option>
                  </select>
                </div>
                <div class="col-12 col-md-6">
                  <label class="form-label text-muted mb-1" style="font-size:0.75rem;">Veículo</label>
                  <select name="veiculo" id="editSelectVeiculo${item.id}" class="form-select form-select-sm shadow-sm" onchange="validarKmEdicao(${item.id})" required>
                    <option ${item.veiculo === "Master" ? "selected" : ""}>Master</option>
                    <option ${item.veiculo === "Strada" ? "selected" : ""}>Strada</option>
                    <option ${item.veiculo === "Fiorino" ? "selected" : ""}>Fiorino</option>
                    <option ${item.veiculo === "Effa E21" ? "selected" : ""}>Effa E21</option>
                  </select>
                </div>
                <div class="col-12 col-md-6">
                  <label class="form-label text-muted mb-1" style="font-size:0.75rem;">Quilometragem (KM)</label>
                  <div class="input-group input-group-sm shadow-sm">
                    <input type="text" name="quilometragem" id="editInputKm${item.id}" inputmode="numeric" class="form-control form-control-sm mask-km" data-veiculo-original="${item.veiculo || ""}" data-km-original="${item.quilometragem != null ? item.quilometragem : ""}" oninput="maskKM(this); validarKmEdicao(${item.id});" value="${fmtKM(item.quilometragem)}" placeholder="Ex: 45.200" required>
                    <span class="input-group-text bg-custom-dark border-custom text-muted border-start-0">km</span>
                  </div>
                  <div id="editKmErro${item.id}" class="text-danger fw-semibold mt-1 d-none" style="font-size: 0.68rem;"></div>
                </div>
              </div>
            </div>
            <div class="card bg-custom-darker border-custom shadow-sm p-3 mb-3">
                <h6 class="fw-bold mb-3 text-accent" style="font-size:0.8rem;">Estado do Veículo</h6>
                <div class="row g-2">
                    <div class="col-6"><label class="form-label mb-1 text-muted" style="font-size:0.75rem;">Óleo</label><select name="oleo" class="form-select form-select-sm"><option ${item.oleo === 'Baixo' ? 'selected' : ''}>Baixo</option><option ${item.oleo === 'Médio' ? 'selected' : ''}>Médio</option><option ${item.oleo === 'Apto' ? 'selected' : ''}>Apto</option></select></div>
                    <div class="col-6"><label class="form-label mb-1 text-muted" style="font-size:0.75rem;">Água</label><select name="agua" class="form-select form-select-sm"><option ${item.agua === 'Baixo' ? 'selected' : ''}>Baixo</option><option ${item.agua === 'Médio' ? 'selected' : ''}>Médio</option><option ${item.agua === 'Apto' ? 'selected' : ''}>Apto</option></select></div>
                    <div class="col-6"><label class="form-label mb-1 text-muted" style="font-size:0.75rem;">Freio</label><select name="freio" class="form-select form-select-sm"><option ${item.freio === 'Baixo' ? 'selected' : ''}>Baixo</option><option ${item.freio === 'Médio' ? 'selected' : ''}>Médio</option><option ${item.freio === 'Apto' ? 'selected' : ''}>Apto</option></select></div>
                    <div class="col-6"><label class="form-label mb-1 text-muted" style="font-size:0.75rem;">Direção</label><select name="direcao" class="form-select form-select-sm"><option ${item.direcao === 'Baixo' ? 'selected' : ''}>Baixo</option><option ${item.direcao === 'Médio' ? 'selected' : ''}>Médio</option><option ${item.direcao === 'Apto' ? 'selected' : ''}>Apto</option></select></div>
                    <div class="col-6"><label class="form-label mb-1 text-muted" style="font-size:0.75rem;">Combustível</label><select name="combustivel" class="form-select form-select-sm"><option ${item.combustivel === 'Reserva' ? 'selected' : ''}>Reserva</option><option ${item.combustivel === 'Abaixo de meio tanque' ? 'selected' : ''}>Abaixo de meio tanque</option><option ${item.combustivel === 'Meio tanque' ? 'selected' : ''}>Meio tanque</option><option ${item.combustivel === 'Acima de meio tanque' ? 'selected' : ''}>Acima de meio tanque</option><option ${item.combustivel === 'Completo' ? 'selected' : ''}>Completo</option></select></div>
                    <div class="col-6"><label class="form-label mb-1 text-muted" style="font-size:0.75rem;">Luzes</label><select name="luzes" class="form-select form-select-sm"><option ${item.luzes === 'Todos Aptos' ? 'selected' : ''}>Todos Aptos</option><option ${item.luzes === 'Defeito pisca' ? 'selected' : ''}>Defeito pisca</option><option ${item.luzes === 'Defeito lanterna' ? 'selected' : ''}>Defeito lanterna</option><option ${item.luzes === 'Defeito farol' ? 'selected' : ''}>Defeito farol</option></select></div>
                    <div class="col-6"><label class="form-label mb-1 text-muted" style="font-size:0.75rem;">Pneu Calibragem</label><select name="pneu_calibragem" class="form-select form-select-sm"><option ${item.pneu_calibragem === 'Baixo' ? 'selected' : ''}>Baixo</option><option ${item.pneu_calibragem === 'Médio' ? 'selected' : ''}>Médio</option><option ${item.pneu_calibragem === 'Apto' ? 'selected' : ''}>Apto</option></select></div>
                    <div class="col-6"><label class="form-label mb-1 text-muted" style="font-size:0.75rem;">Pneu Estado</label><select name="pneu_estado" class="form-select form-select-sm"><option ${item.pneu_estado === 'Desgastado' ? 'selected' : ''}>Desgastado</option><option ${item.pneu_estado === 'Meia vida' ? 'selected' : ''}>Meia vida</option><option ${item.pneu_estado === 'Apto' ? 'selected' : ''}>Apto</option></select></div>
                    <div class="col-6"><label class="form-label mb-1 text-muted" style="font-size:0.75rem;">Ruídos</label><select name="ruidos" class="form-select form-select-sm"><option ${item.ruidos === 'Sem ruídos anormais' ? 'selected' : ''}>Sem ruídos anormais</option><option ${item.ruidos === 'Ruído motor' ? 'selected' : ''}>Ruído motor</option><option ${item.ruidos === 'Ruído suspensão' ? 'selected' : ''}>Ruído suspensão</option><option ${item.ruidos === 'Ruído portas' ? 'selected' : ''}>Ruído portas</option></select></div>
                    <div class="col-6"><label class="form-label mb-1 text-muted" style="font-size:0.75rem;">Lixo Interno</label><select name="lixo" class="form-select form-select-sm"><option ${item.lixo === 'Pendente' ? 'selected' : ''}>Pendente</option><option ${item.lixo === 'Feito' ? 'selected' : ''}>Feito</option></select></div>

                    <div class="col-6"><label class="form-label mb-1 text-muted" style="font-size:0.75rem;" title="Macaco, triângulo, chave de roda">Kit Pneu</label><select name="kit_pneu" class="form-select form-select-sm"><option ${item.kit_pneu === 'Completo' ? 'selected' : ''}>Completo</option><option ${item.kit_pneu === 'Incompleto' ? 'selected' : ''}>Incompleto</option><option ${item.kit_pneu === 'Ausente' ? 'selected' : ''}>Ausente</option></select></div>
                    <div class="col-6"><label class="form-label mb-1 text-muted" style="font-size:0.75rem;" title="Cabos e suporte de celular">Acessórios Cabine</label><select name="acessorios_cabine" class="form-select form-select-sm"><option ${item.acessorios_cabine === 'Presentes' ? 'selected' : ''}>Presentes</option><option ${item.acessorios_cabine === 'Danificados' ? 'selected' : ''}>Danificados</option><option ${item.acessorios_cabine === 'Ausentes' ? 'selected' : ''}>Ausentes</option></select></div>
                </div>
            </div>
            <div class="card bg-custom-darker border-custom shadow-sm p-3 mb-1">
              <h6 class="fw-bold mb-3 text-accent" style="font-size:0.8rem;">Observações e Anexos</h6>
              <div class="row g-2">
                <div class="col-12 col-md-7">
                  <label class="form-label text-muted mb-1" style="font-size:0.75rem;">Observação Extra</label>
                  <textarea name="observacao" class="form-control form-control-sm shadow-sm" rows="3" placeholder="Algo a reportar?">${item.observacao || ""}</textarea>
                </div>
                <div class="col-12 col-md-5">
                  <label class="form-label text-muted mb-1" style="font-size:0.75rem;">Anexar Foto</label><br>
                  ${item.foto ? `<a href="/uploads/${item.foto}" target="_blank" class="btn btn-sm btn-outline-success w-100 mb-2 shadow-sm"><i class="ph-bold ph-image me-1"></i> Ver Foto</a>` : ""}
                  <input type="file" name="foto" class="form-control form-control-sm shadow-sm" accept="image/*">
                </div>
              </div>
            </div>
          </div>
          <div class="modal-footer border-top border-custom bg-custom-darker">
            <button type="button" class="btn btn-sm btn-outline-secondary text-white" data-bs-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-primary fw-bold text-dark shadow-sm"><i class="ph-bold ph-floppy-disk me-1"></i> Salvar Alterações</button>
          </div>
        </form>
      </div>
    </div>

    <div class="modal fade" id="excluirModal${item.id}" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-sm modal-dialog-centered">
        <div class="modal-content erp-modal border-0 shadow-lg bg-custom-darker">
          <form method="POST" action="/checklist-motoristas/excluir/${item.id}" onsubmit="prepararSubmissaoSimples(event, this, 'Checklist Excluído!')">
            <div class="modal-body text-center p-4 position-relative" id="excluirModalBody${item.id}">
              <i class="ph-fill ph-warning-circle text-danger mb-3" style="font-size: 3rem;"></i>
              <h6 class="mb-2 fw-bold text-white">Excluir Checklist?</h6>
              <p class="text-muted mb-0" style="font-size:0.8rem;">Deseja excluir o checklist do motorista <b>${item.motorista}</b>?</p>
            </div>
            <div class="modal-footer justify-content-center bg-custom-darker border-0 d-flex flex-nowrap">
              <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
              <button type="submit" class="btn btn-sm btn-danger w-100 fw-bold shadow-sm">Sim, Excluir</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `).join("");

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
          html += `<li class="page-item"><a class="page-link" href="/checklist-motoristas?page=${ultima + 1}${qParam}" onclick="navegarPagina(event, this.href)">${ultima + 1}</a></li>`;
        } else if (p - ultima > 2) {
          html += `<li class="page-item disabled"><span class="page-link text-muted border-0 bg-transparent">...</span></li>`;
        }
      }
      html += `<li class="page-item ${p === page ? "active" : ""}"><a class="page-link ${p === page ? "fw-bold" : ""}" href="/checklist-motoristas?page=${p}${qParam}" onclick="navegarPagina(event, this.href)">${p}</a></li>`;
      ultima = p;
    });

    return html;
  })();

  const paginacaoHtml = totalPages > 1 ? `
    <nav aria-label="Paginação" class="mt-4">
      <ul class="pagination pagination-sm justify-content-center mb-4">
        <li class="page-item ${page <= 1 ? "disabled" : ""}">
          <a class="page-link" href="/checklist-motoristas?page=${page - 1}${qParam}" onclick="navegarPagina(event, this.href)">&laquo;</a>
        </li>
        ${pageLinks}
        <li class="page-item ${page >= totalPages ? "disabled" : ""}">
          <a class="page-link" href="/checklist-motoristas?page=${page + 1}${qParam}" onclick="navegarPagina(event, this.href)">&raquo;</a>
        </li>
      </ul>
    </nav>
  ` : "";

  const menuHTML = menuLateral(user, "/checklist-motoristas");

  return `
  <!DOCTYPE html>
  <html lang="pt-br">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>Checklist | Ecoflow</title>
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

      /* Pagination */
      .pagination .page-link { background-color: #222; border-color: rgba(255,255,255,0.1); color: rgba(255,255,255,0.6); }
      .pagination .page-item.active .page-link { background-color: #08c068; border-color: #08c068; color: #1f1f1f !important; }
      .pagination .page-link:hover { background-color: #2a2a2a; color: #fff; }
      .pagination .page-item.disabled .page-link { background-color: #1f1f1f; color: rgba(255,255,255,0.3); border-color: rgba(255,255,255,0.05); }

      /* Wizard Styles (Adaptado Dark) */
      .wizard-step { display: none; animation: slideIn 0.3s ease-out forwards; }
      .wizard-step.active { display: block; }
      @keyframes slideIn {
        from { opacity: 0; transform: translateX(30px); }
        to { opacity: 1; transform: translateX(0); }
      }
      .slide-img-container {
        width: 100%;
        height: 180px;
        background: #2a2a2a;
        border-radius: 10px;
        margin-bottom: 20px;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 1px solid rgba(255,255,255,0.05);
      }
      .slide-img-container img { width: 100%; height: 100%; object-fit: contain; filter: brightness(0.9); }
      .wizard-header { background: #222; border-bottom: 1px solid rgba(255,255,255,0.08); padding: 15px 20px; border-radius: 12px 12px 0 0; }
      .wizard-progress { height: 6px; background-color: #1f1f1f; border-radius: 10px; overflow: hidden; margin-top: 10px; border: 1px solid rgba(255,255,255,0.05); }
      .wizard-progress-bar { height: 100%; background-color: #08c068; width: 0%; transition: width 0.3s ease; }

      /* ANIMAÇÕES GLOBAIS (TOASTS E MODAIS) */
      .toast { transform: translateX(120%); transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1), opacity 0.4s ease !important; }
      .toast.showing, .toast.show { transform: translateX(0); }
      .modal.fade .modal-dialog { transform: scale(0.85) translateY(30px); transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1) !important; }
      .modal.show .modal-dialog { transform: scale(1) translateY(0); }

      .toast-timer { height: 4px; background: #08c068; width: 100%; position: absolute; bottom: 0; left: 0; transform-origin: left; }
      @keyframes shrinkToast { from { width: 100%; } to { width: 0%; } }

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

      @media (max-width: 767.98px) { body { flex-direction: column; } .sidebar { display: none; } .content { padding: 16px; } }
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
        <hr class="border-custom mt-4">
        <a href="/logout" class="text-danger mt-2" style="font-size: 0.85rem;"><i class="ph-bold ph-sign-out me-2"></i>Sair do Sistema</a>
      </div>
    </div>

    <div class="content">
      <div class="d-flex align-items-center justify-content-between mb-4">
        <div class="d-flex align-items-center gap-3">
            <button class="btn btn-sm btn-outline-secondary border-custom d-md-none" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebarMenu" id="btn-tour-menu"><i class="ph-bold ph-list text-white"></i></button>
            <div>
              <div class="d-flex align-items-center">
                <h5 class="mb-0 fw-bold text-white"><i class="ph-fill ph-clipboard-text text-muted me-2"></i>Checklist Diário</h5>
                <button type="button" class="btn-ajuda-inline" id="btnAjudaTour" onclick="toggleTourMode()" title="Como funciona esta tela?">
                  <i class="ph-fill ph-question"></i>
                </button>
              </div>
              <span class="text-muted d-none d-sm-block mt-1" style="font-size:0.7rem;">Controle e inspeção de frota</span>
            </div>
        </div>
      </div>

      <div class="bg-custom-darker p-3 rounded-3 shadow-sm border border-custom mb-4 position-relative" id="containerFiltros">
        <div class="row g-3 align-items-end">

          <div class="col-12 col-lg-8" id="tour-filtros-data">
            <form id="formFiltro" method="GET" action="/checklist-motoristas" class="row g-2 align-items-end" onsubmit="prepararBuscaSimples(event, this, 'Filtros Aplicados!')">
              <div class="col-12 col-sm-5">
                <label class="form-label text-muted mb-1" style="font-size:0.75rem;">Data Inicial (De:)</label>
                <input type="date" name="data_inicio" class="form-control form-control-sm shadow-sm" value="${data_inicio}">
              </div>
              <div class="col-12 col-sm-5">
                <label class="form-label text-muted mb-1" style="font-size:0.75rem;">Data Final (Até:)</label>
                <input type="date" name="data_fim" class="form-control form-control-sm shadow-sm" value="${data_fim}">
              </div>
              <div class="col-12 col-sm-2 d-flex gap-2 mt-2 mt-sm-0">
                <button type="submit" class="btn btn-sm btn-primary flex-grow-1 shadow-sm px-2 fw-bold text-dark d-flex align-items-center justify-content-center gap-1">
                  <i class="ph-bold ph-funnel"></i> <span>Buscar</span>
                </button>
                <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-danger px-2 shadow-sm" title="Limpar Filtros" onclick="limparFiltrosChecklist()">
                  <i class="ph-bold ph-eraser"></i>
                </button>
              </div>
            </form>
          </div>

          <div class="col-12 col-lg-4 d-flex justify-content-lg-end gap-2">
              <button id="tour-btn-novo" class="btn btn-sm btn-success shadow-sm flex-grow-1 flex-lg-grow-0 text-nowrap fw-bold text-dark d-flex align-items-center justify-content-center" data-bs-toggle="modal" data-bs-target="#novoChecklistModal">
                <i class="ph-bold ph-plus me-1"></i> Novo Checklist
              </button>
              <button id="tour-btn-relatorio" class="btn btn-sm btn-outline-success shadow-sm flex-grow-1 flex-lg-grow-0 text-nowrap fw-bold d-flex align-items-center justify-content-center" data-bs-toggle="modal" data-bs-target="#relatorioModal">
                <i class="ph-bold ph-file-xls me-1"></i> Relatório
              </button>
          </div>

        </div>
      </div>

      <div class="table-responsive bg-custom-darker rounded-3 shadow-sm border border-custom mb-4 position-relative" id="tabelaContainer" style="min-height: 180px;">
        ${itens.length > 0 ? `
          <table class="table table-sm align-middle mb-0" style="font-size: 0.8rem;">
            <thead>
              <tr>
                <th class="py-2 px-3">Data / Hora</th>
                <th class="py-2 px-3">Motorista</th>
                <th class="py-2 px-3">Veículo</th>
                <th class="py-2 px-3 d-none d-sm-table-cell">KM</th>
                <th class="py-2 px-3 d-none d-md-table-cell">Registrado por</th>
                <th class="py-2 px-3 text-end">Ações</th>
              </tr>
            </thead>
            <tbody class="border-top-0">
              ${linhasLista}
            </tbody>
          </table>
        ` : `
          <div class="text-center text-muted py-5">
            <i class="ph-fill ph-clipboard-text fs-1 opacity-25 mb-2 d-block"></i>
            <span style="font-size:0.8rem;">Nenhum checklist encontrado.</span>
          </div>
        `}
      </div>

      ${paginacaoHtml}
      <script type="application/json" id="veiculosFrotaData">${JSON.stringify(veiculosFrotaLista).replace(/</g, "\\u003c")}</script>
    </div>

    <div class="modal fade" id="novoChecklistModal" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered">
        <form id="wizardForm" method="POST" action="/checklist-motoristas/novo" enctype="multipart/form-data" class="modal-content erp-modal shadow-lg border-0 bg-custom-darker" onsubmit="event.preventDefault();">

          <div class="wizard-header bg-custom-darker border-custom">
            <div class="d-flex justify-content-between align-items-center">
              <h6 class="fw-bold mb-0 text-white" id="stepTitle" style="font-size: 0.85rem;">Passo 1</h6>
              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" onclick="resetWizard()"></button>
            </div>
            <div class="wizard-progress">
              <div class="wizard-progress-bar" id="progressBar"></div>
            </div>
          </div>

          <div class="modal-body p-4 bg-custom-dark position-relative" id="wizardModalBody" style="min-height: 480px;">

            <div class="wizard-step active" data-title="Identificação">
              <div class="slide-img-container bg-custom-darker border-custom shadow-sm">
                <img src="/img/motorista.png" onerror="this.src='./img/motorista.png'" alt="Identificação">
              </div>
              <div class="mb-3">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.75rem;">Motorista</label>
                <select name="motorista" class="form-select form-select-sm shadow-sm" required>
                  <option value="" disabled selected>Selecione...</option>
                  ${motoristasCadastrados.map(m => `<option value="${m.nome}">${m.nome}</option>`).join("")}
                </select>
              </div>
              <div class="row g-2 mb-3">
                <div class="col-6">
                  <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.75rem;">Veículo</label>
                  <select name="veiculo" id="wizardSelectVeiculo" class="form-select form-select-sm shadow-sm" onchange="atualizarReferenciaKmWizard()" required>
                    <option value="" disabled selected>Selecione...</option>
                    <option value="Master">Renault Master</option>
                    <option value="Strada">Fiat Strada</option>
                    <option value="Fiorino">Fiat Fiorino</option>
                    <option value="Effa E21">Effa E21</option>
                  </select>
                </div>
                <div class="col-6">
                  <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.75rem;">Quilometragem Atual</label>
                  <div class="input-group input-group-sm shadow-sm">
                    <input type="text" name="quilometragem" id="wizardInputKm" inputmode="numeric" class="form-control form-control-sm mask-km" oninput="maskKM(this); validarKmWizard();" placeholder="Ex: 45.200" required>
                    <span class="input-group-text bg-custom-darker border-custom text-muted border-start-0">km</span>
                  </div>
                </div>
                <div class="col-12">
                  <div id="wizardKmHint" class="text-muted" style="font-size: 0.7rem;">
                    <i class="ph-bold ph-info me-1"></i>Selecione o veículo para verificar o KM da ficha técnica.
                  </div>
                  <div id="wizardKmErro" class="text-danger fw-semibold d-none mt-1" style="font-size: 0.72rem;"></div>
                </div>
              </div>
              <div class="mb-3">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.75rem;">Responsável Logístico</label>
                <select name="responsavel" class="form-select form-select-sm shadow-sm" required>
                  <option value="" disabled selected>Selecione...</option>
                  <option value="Eliege">Eliege</option>
                  <option value="Mirna">Mirna</option>
                  <option value="Renilson">Renilson</option>
                </select>
              </div>
            </div>

            <div class="wizard-step" data-title="Nível de Óleo e Água">
              <div class="slide-img-container bg-custom-darker border-custom shadow-sm">
                <img src="./img/oleo-e-agua.png" onerror="this.src='./img/oleo-e-agua.png'" alt="Motor">
              </div>
              <div class="mb-3">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.75rem;">Como está o nível do Óleo?</label>
                <select name="oleo" class="form-select form-select-sm shadow-sm" required>
                  <option value="" disabled selected>Selecione...</option>
                  <option value="Apto">Apto (Normal)</option>
                  <option value="Médio">Médio</option>
                  <option value="Baixo">Baixo (Crítico)</option>
                </select>
              </div>
              <div class="mb-3">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.75rem;">Como está a Água do Radiador?</label>
                <select name="agua" class="form-select form-select-sm shadow-sm" required>
                  <option value="" disabled selected>Selecione...</option>
                  <option value="Apto">Apto (Normal)</option>
                  <option value="Médio">Médio</option>
                  <option value="Baixo">Baixo (Crítico)</option>
                </select>
              </div>
            </div>

            <div class="wizard-step" data-title="Fluidos Complementares">
              <div class="slide-img-container bg-custom-darker border-custom shadow-sm">
                <img src="./img/freio.png" onerror="this.src='./img/freio.png'" alt="Fluidos">
              </div>
              <div class="mb-3">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.75rem;">Fluido de Freio</label>
                <select name="freio" class="form-select form-select-sm shadow-sm" required>
                  <option value="" disabled selected>Selecione...</option>
                  <option value="Apto">Apto</option>
                  <option value="Médio">Médio</option>
                  <option value="Baixo">Baixo</option>
                </select>
              </div>
              <div class="mb-3">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.75rem;">Fluido de Direção Hidráulica</label>
                <select name="direcao" class="form-select form-select-sm shadow-sm" required>
                  <option value="" disabled selected>Selecione...</option>
                  <option value="Apto">Apto</option>
                  <option value="Médio">Médio</option>
                  <option value="Baixo">Baixo</option>
                </select>
              </div>
            </div>

            <div class="wizard-step" data-title="Pneus">
              <div class="slide-img-container bg-custom-darker border-custom shadow-sm">
                <img src="./img/pneus.png" onerror="this.src='./img/pneus.png'" alt="Pneus">
              </div>
              <div class="mb-3">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.75rem;">Calibragem dos Pneus</label>
                <select name="pneu_calibragem" class="form-select form-select-sm shadow-sm" required>
                  <option value="" disabled selected>Selecione...</option>
                  <option value="Apto">Apto (Calibrados)</option>
                  <option value="Médio">Médio</option>
                  <option value="Baixo">Baixo (Murchos)</option>
                </select>
              </div>
              <div class="mb-3">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.75rem;">Estado de Conservação</label>
                <select name="pneu_estado" class="form-select form-select-sm shadow-sm" required>
                  <option value="" disabled selected>Selecione...</option>
                  <option value="Apto">Apto (Bons)</option>
                  <option value="Meia vida">Meia vida</option>
                  <option value="Desgastado">Desgastados (Carecas)</option>
                </select>
              </div>
            </div>

            <div class="wizard-step" data-title="Sinalização e Mecânica">
              <div class="slide-img-container bg-custom-darker border-custom shadow-sm">
                <img src="/img/luzes-e-ruidos.png" onerror="this.src='./img/luzes-e-ruidos.png'" alt="Luzes e Motor">
              </div>
              <div class="mb-3">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.75rem;">Luzes e Lanternas</label>
                <select name="luzes" class="form-select form-select-sm shadow-sm" required>
                  <option value="" disabled selected>Selecione...</option>
                  <option value="Todos Aptos">Todos Aptos (Funcionando)</option>
                  <option value="Defeito pisca">Defeito no Pisca</option>
                  <option value="Defeito lanterna">Defeito na Lanterna</option>
                  <option value="Defeito farol">Defeito no Farol</option>
                </select>
              </div>
              <div class="mb-3">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.75rem;">Ruídos Anormais no Veículo</label>
                <select name="ruidos" class="form-select form-select-sm shadow-sm" required>
                  <option value="" disabled selected>Selecione...</option>
                  <option value="Sem ruídos anormais">Sem ruídos (Normal)</option>
                  <option value="Ruído motor">Barulho no Motor</option>
                  <option value="Ruído suspensão">Barulho na Suspensão</option>
                  <option value="Ruído portas">Barulho nas Portas</option>
                </select>
              </div>
            </div>

            <div class="wizard-step" data-title="Interior e Autonomia">
              <div class="slide-img-container bg-custom-darker border-custom shadow-sm">
                <img src="/img/limpeza-e-combustivel.png" onerror="this.src='./img/limpeza-e-combustivel.png'" alt="Interior">
              </div>
              <div class="mb-3">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.75rem;">Nível de Combustível</label>
                <select name="combustivel" class="form-select form-select-sm shadow-sm" required>
                  <option value="" disabled selected>Selecione...</option>
                  <option value="Completo">Tanque Cheio</option>
                  <option value="Acima de meio tanque">Acima de meio tanque</option>
                  <option value="Meio tanque">Meio tanque</option>
                  <option value="Abaixo de meio tanque">Abaixo de meio tanque</option>
                  <option value="Reserva">Reserva</option>
                </select>
              </div>
              <div class="mb-3">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.75rem;">Limpeza: Lixo interno removido?</label>
                <select name="lixo" class="form-select form-select-sm shadow-sm" required>
                  <option value="" disabled selected>Selecione...</option>
                  <option value="Feito">Sim, Feito (Limpo)</option>
                  <option value="Pendente">Pendente (Sujo)</option>
                </select>
              </div>
            </div>

            <div class="wizard-step" data-title="Ferramentas e Acessórios">
              <div class="slide-img-container bg-custom-darker border-custom shadow-sm d-flex align-items-center justify-content-center">
                <i class="ph-fill ph-toolbox text-muted opacity-25" style="font-size: 4.5rem;"></i>
              </div>
              <div class="mb-3">
                <label class="form-label text-muted mb-0 fw-bold" style="font-size:0.75rem;">Kit básico de troca de pneu</label>
                <div class="text-muted mb-1" style="font-size:0.65rem;">(Macaco, triângulo, chave de roda)</div>
                <select name="kit_pneu" class="form-select form-select-sm shadow-sm" required>
                  <option value="" disabled selected>Selecione...</option>
                  <option value="Completo">Completo</option>
                  <option value="Incompleto">Incompleto</option>
                  <option value="Ausente">Ausente</option>
                </select>
              </div>
              <div class="mb-3">
                <label class="form-label text-muted mb-0 fw-bold" style="font-size:0.75rem;">Acessórios de Cabine</label>
                <div class="text-muted mb-1" style="font-size:0.65rem;">(Cabos e suporte de celular)</div>
                <select name="acessorios_cabine" class="form-select form-select-sm shadow-sm" required>
                  <option value="" disabled selected>Selecione...</option>
                  <option value="Presentes">Presentes (Aptos)</option>
                  <option value="Danificados">Danificados</option>
                  <option value="Ausentes">Ausentes</option>
                </select>
              </div>
            </div>

            <div class="wizard-step" data-title="Finalização">
              <div class="slide-img-container bg-custom-darker border-custom shadow-sm">
                 <img src="/img/observacoes.png" onerror="this.src='./img/observacoes.png'" alt="Foto">
              </div>
              <div class="mb-3">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Anexar Foto do Veículo</label>
                <input type="file" name="foto" class="form-control form-control-sm shadow-sm" accept="image/*">
              </div>
              <div class="mb-3">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.75rem;">Observações Extras</label>
                <textarea name="observacao" class="form-control form-control-sm shadow-sm" rows="3" placeholder="Algo mais a reportar? Descreva aqui..."></textarea>
              </div>
            </div>

          </div>

          <div class="modal-footer bg-custom-darker border-custom d-flex justify-content-between p-3 rounded-bottom-3">
            <button type="button" class="btn btn-sm btn-outline-secondary text-white px-3 py-1" id="prevBtn" onclick="nextPrev(-1)" style="display:none;">
              <i class="ph-bold ph-caret-left me-1"></i> Voltar
            </button>
            <button type="button" class="btn btn-sm btn-primary flex-grow-1 ms-2 py-1 fw-bold shadow-sm text-dark" id="nextBtn" onclick="nextPrev(1)">
              Próximo <i class="ph-bold ph-caret-right ms-1"></i>
            </button>
          </div>
        </form>
      </div>
    </div>

    <div class="modal fade" id="relatorioModal" tabindex="-1">
      <div class="modal-dialog modal-dialog-centered modal-sm">
        <div class="modal-content erp-modal border-0 shadow-lg bg-custom-darker">
          <form method="GET" action="/checklist-motoristas/relatorio" target="_blank" onsubmit="iniciarDownloadRelatorio(this)">
            <div class="modal-header bg-custom-darker border-custom pb-3">
              <h6 class="modal-title fw-bold text-white"><i class="ph-bold ph-file-xls text-accent me-2"></i> Relatório Mensal</h6>
              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
            </div>
            <div class="modal-body p-4 bg-custom-dark position-relative" id="relatorioModalBody">
              <p class="text-muted mb-3" style="font-size:0.75rem;">Filtre os dados para gerar a planilha consolidada.</p>

              <div class="mb-3">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Motorista</label>
                <select id="relatorioMotorista" name="motorista" class="form-select form-select-sm shadow-sm">
                  <option value="">Todos os Motoristas</option>
                  ${motoristasUnicos.map(m => `<option value="${m}">${m}</option>`).join("")}
                </select>
              </div>

              <div class="row g-2 mb-2">
                <div class="col-6">
                  <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Ano</label>
                  <select id="relatorioAno" name="ano" class="form-select form-select-sm shadow-sm">
                    <option value="">Todos</option>
                  </select>
                </div>
                <div class="col-6">
                  <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Mês</label>
                  <select id="relatorioMes" name="mes" class="form-select form-select-sm shadow-sm">
                    <option value="">Todos</option>
                  </select>
                </div>
              </div>
            </div>
            <div class="modal-footer bg-custom-darker border-custom d-flex justify-content-between">
              <button type="button" class="btn btn-sm btn-outline-secondary text-white w-100" data-bs-dismiss="modal">Cancelar</button>
              <button type="submit" class="btn btn-sm btn-success w-100 mt-2 m-0 fw-bold shadow-sm text-dark"><i class="ph-bold ph-download-simple me-1"></i> Gerar Excel</button>
            </div>
          </form>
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

    ${modais}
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
              { id: 'tour-filtros-data', title: 'Filtro por Período', content: 'Filtre os checklists registrados informando uma data inicial e final, ou limpe os campos com a borracha.', placement: 'bottom' },
              { id: 'tour-btn-novo', title: 'Novo Checklist', content: 'Inicie uma nova inspeção diária de veículo passo a passo, com fotos e observações.', placement: 'bottom' },
              { id: 'tour-btn-relatorio', title: 'Relatório Mensal', content: 'Exporte uma planilha Excel consolidada filtrando por motorista, ano e mês.', placement: 'bottom' }
          ];

          if (document.getElementById('tour-linha-checklist')) {
              steps.push({
                  id: 'tour-linha-checklist',
                  title: 'Lista de Checklists',
                  content: 'Clique em qualquer linha para visualizar ou editar todos os itens inspecionados, ou utilize os botões à direita para baixar a planilha individual ou excluir.',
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

          const parentContainer = el.closest('#containerFiltros, #tabelaContainer');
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
      // LÓGICA CASCATA DO FILTRO (MOTORISTA -> ANO -> MÊS)
      // ==========================================
      const filtrosData = ${JSON.stringify(filtrosData)};
      const nomesMesesJs = [
        "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
        "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
      ];

      const selectMot = document.getElementById('relatorioMotorista');
      const selectAno = document.getElementById('relatorioAno');
      const selectMes = document.getElementById('relatorioMes');

      function atualizaFiltros(e) {
          if(!selectMot || !selectAno || !selectMes) return;

          const changedElement = e ? e.target.id : null;
          const motSel = selectMot.value;
          const anoSel = selectAno.value;
          const mesSel = selectMes.value;

          let dadosFiltradosMot = filtrosData;
          if (motSel) {
              dadosFiltradosMot = filtrosData.filter(f => f.motorista === motSel);
          }

          if (changedElement === 'relatorioMotorista' || !changedElement) {
              const anosDisponiveis = [...new Set(dadosFiltradosMot.map(f => f.ano))].sort((a,b) => b - a);
              const keepsAno = anosDisponiveis.includes(Number(anoSel));

              selectAno.innerHTML = '<option value="">Todos</option>';
              anosDisponiveis.forEach(a => {
                  selectAno.innerHTML += \`<option value="\${a}" \${keepsAno && anoSel == a ? 'selected' : ''}>\${a}</option>\`;
              });
          }

          const anoAtualizado = selectAno.value;
          let dadosFiltradosAno = dadosFiltradosMot;
          if (anoAtualizado) {
              dadosFiltradosAno = dadosFiltradosMot.filter(f => f.ano == anoAtualizado);
          }

          const mesesDisponiveis = [...new Set(dadosFiltradosAno.map(f => f.mes))].sort((a,b) => a - b);
          const keepsMes = mesesDisponiveis.includes(Number(mesSel));

          selectMes.innerHTML = '<option value="">Todos</option>';
          mesesDisponiveis.forEach(m => {
              const valStr = String(m).padStart(2, '0');
              const nomeM = nomesMesesJs[m - 1];
              selectMes.innerHTML += \`<option value="\${valStr}" \${keepsMes && Number(mesSel) == m ? 'selected' : ''}>\${nomeM}</option>\`;
          });
      }

      if (selectMot && selectAno && selectMes) {
          selectMot.addEventListener('change', atualizaFiltros);
          selectAno.addEventListener('change', atualizaFiltros);
          atualizaFiltros();
      }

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
          mostrarSpinnerLocal('containerFiltros', 1);
          mostrarSpinnerLocal('tabelaContainer', 1.2);
      }

      function ocultarLoadersContainers() {
          ocultarSpinnerLocal('containerFiltros');
          ocultarSpinnerLocal('tabelaContainer');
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

      // Activity indicator breve ao abrir cada modal (edição, exclusão, novo, relatório)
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
      // AJAX PARA FILTROS E PAGINAÇÃO (SEM RELOAD)
      // =======================================================================
      window.prepararBuscaSimples = async function(event, form, titleMsg) {
          if (event) event.preventDefault();

          mostrarSpinnerLocal('tabelaContainer', 1.2);

          try {
              const formData = new FormData(form);
              const queryString = new URLSearchParams(formData).toString();
              const url = form.action + '?' + queryString;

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
                  window.mostrarToast('sucesso', 'Busca Concluída!', titleMsg);
              } else {
                  window.mostrarToast('erro', 'Erro', 'Não foi possível realizar a busca.');
              }
          } catch (err) {
              console.error(err);
              window.mostrarToast('erro', 'Falha de Conexão', 'Verifique a sua rede e tente novamente.');
          } finally {
              ocultarSpinnerLocal('tabelaContainer');
          }
      };

      window.limparFiltrosChecklist = function() {
          const form = document.getElementById('formFiltro');
          if (form) {
              form.querySelectorAll('input').forEach(i => i.value = '');
              window.prepararBuscaSimples(null, form, 'Os filtros foram removidos!');
          }
      };

      window.navegarPagina = async function(event, url) {
          event.preventDefault();
          mostrarSpinnerLocal('tabelaContainer', 1.2);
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
              } else {
                  window.mostrarToast('erro', 'Erro', 'Falha ao carregar a página.');
              }
          } catch (err) {
              window.mostrarToast('erro', 'Erro', 'Falha ao carregar a página.');
          } finally {
              ocultarSpinnerLocal('tabelaContainer');
          }
      };

      function atualizarModaisDinamicos(doc) {
          const staticModals = ['novoChecklistModal', 'relatorioModal', 'sidebarMenu'];
          document.querySelectorAll('.modal').forEach(m => {
              if (!staticModals.includes(m.id)) m.remove();
          });
          doc.querySelectorAll('.modal').forEach(m => {
              if (!staticModals.includes(m.id)) document.body.appendChild(m.cloneNode(true));
          });
      }

      // =======================================================================
      // DOWNLOAD DE RELATÓRIO COM TOAST (Nativo via target="_blank")
      // =======================================================================
      window.iniciarDownloadRelatorio = function(form) {
          const modalEl = form.closest('.modal');
          if (modalEl) {
              const modal = bootstrap.Modal.getInstance(modalEl) || bootstrap.Modal.getOrCreateInstance(modalEl);
              modal.hide();
          }
          window.mostrarToast('sucesso', 'Download Iniciado!', 'O seu relatório Excel está sendo baixado.');
      };

      // =======================================================================
      // SUBMISSÃO AJAX SEM RECARREGAR A PÁGINA (SUPORTA FOTOS) PARA CRUD
      // =======================================================================
      let isSubmitting = false;

      window.prepararSubmissaoSimples = async function(event, form, titleMsg) {
          if (event) event.preventDefault();
          if (isSubmitting) return;

          // Valida KM nos modais de edição antes de enviar
          const editKmInput = form.querySelector('input[id^="editInputKm"]');
          if (editKmInput) {
              const editId = editKmInput.id.replace('editInputKm', '');
              if (!window.validarKmEdicao(editId)) {
                  editKmInput.reportValidity();
                  return;
              }
          }
          if (!form.checkValidity()) {
              form.reportValidity();
              return;
          }

          const modalEl = form.closest('.modal');
          const modalBody = modalEl ? modalEl.querySelector('.modal-body') : null;

          if (modalBody) {
              mostrarSpinnerLocal(modalBody, 1.2);
          }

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

                  const oldContent = document.querySelector('.content');
                  const newContent = doc.querySelector('.content');
                  if (oldContent && newContent) {
                      oldContent.innerHTML = newContent.innerHTML;
                  }

                  atualizarModaisDinamicos(doc);

                  form.reset();
                  if (form.id === 'wizardForm') {
                      window.resetWizard();
                  }

                  window.mostrarToast('sucesso', 'Concluído!', titleMsg);
              } else {
                  let msgErro = 'Não foi possível salvar os dados no servidor.';
                  try {
                      const textoErro = (await response.text() || '').trim();
                      if (textoErro && textoErro.length < 300) msgErro = textoErro;
                  } catch {}
                  window.mostrarToast('erro', 'Atenção!', msgErro);
              }
          } catch (err) {
              console.error(err);
              window.mostrarToast('erro', 'Falha de Conexão', 'Verifique a sua rede e tente novamente.');
          } finally {
              if (modalBody) ocultarSpinnerLocal(modalBody);
              isSubmitting = false;
          }
      };

      window.maskKM = function(i) {
          let v = i.value.replace(/\\D/g, '');
          if (!v) { i.value = ''; return; }
          v = v.replace(/(\\d)(?=(\\d{3})+(?!\\d))/g, '$1.');
          i.value = v;
      };

      function parseKmFront(val) {
          const limpo = String(val || '').replace(/\\D/g, '');
          return limpo ? parseInt(limpo, 10) : null;
      }

      function obterVeiculosFrota() {
          try {
              const el = document.getElementById('veiculosFrotaData');
              return el ? JSON.parse(el.textContent || '[]') : [];
          } catch {
              return [];
          }
      }

      function buscarKmFichaTecnica(nomeVeiculo) {
          if (!nomeVeiculo) return null;
          const alvo = String(nomeVeiculo).trim().toLowerCase();
          const frota = obterVeiculosFrota();
          const encontrados = frota.filter(v => {
              const modelo = String(v.modelo || '').trim().toLowerCase();
              const completo = (String(v.marca || '') + ' ' + String(v.modelo || '')).trim().toLowerCase();
              return modelo === alvo || completo === alvo || modelo.includes(alvo) || completo.includes(alvo);
          });
          if (!encontrados.length) return null;
          encontrados.sort((a, b) => Number(b.km || 0) - Number(a.km || 0));
          return encontrados[0].km != null ? Number(encontrados[0].km) : null;
      }

      window.atualizarReferenciaKmWizard = function() {
          const sel = document.getElementById('wizardSelectVeiculo');
          const hint = document.getElementById('wizardKmHint');
          const inputKm = document.getElementById('wizardInputKm');
          if (!sel || !hint) return;

          const kmFicha = buscarKmFichaTecnica(sel.value);
          if (kmFicha !== null) {
              hint.innerHTML = \`<i class="ph-bold ph-shield-check text-accent me-1"></i>KM na ficha técnica: <strong class="text-white">\${kmFicha.toLocaleString('pt-BR')} km</strong> (não pode ser menor)\`;
              if (inputKm) inputKm.placeholder = kmFicha.toLocaleString('pt-BR');
          } else if (sel.value) {
              hint.innerHTML = '<i class="ph-bold ph-info me-1"></i>Informe a quilometragem atual exibida no painel do veículo.';
          } else {
              hint.innerHTML = '<i class="ph-bold ph-info me-1"></i>Selecione o veículo para verificar o KM da ficha técnica.';
          }
          window.validarKmWizard();
      };

      window.validarKmWizard = function() {
          const sel = document.getElementById('wizardSelectVeiculo');
          const inputKm = document.getElementById('wizardInputKm');
          const erroEl = document.getElementById('wizardKmErro');
          if (!sel || !inputKm) return true;

          const kmFicha = buscarKmFichaTecnica(sel.value);
          const kmDigitado = parseKmFront(inputKm.value);

          if (kmFicha !== null && kmDigitado !== null && kmDigitado < kmFicha) {
              const msg = \`O KM não pode ser menor que \${kmFicha.toLocaleString('pt-BR')} km (registrado na ficha técnica).\`;
              inputKm.setCustomValidity(msg);
              inputKm.classList.add('border-danger');
              if (erroEl) {
                  erroEl.innerHTML = \`<i class="ph-bold ph-warning-circle me-1"></i>\${msg}\`;
                  erroEl.classList.remove('d-none');
              }
              return false;
          }

          inputKm.setCustomValidity('');
          inputKm.classList.remove('border-danger');
          if (erroEl) {
              erroEl.innerHTML = '';
              erroEl.classList.add('d-none');
          }
          return true;
      };

      window.validarKmEdicao = function(id) {
          const sel = document.getElementById('editSelectVeiculo' + id);
          const inputKm = document.getElementById('editInputKm' + id);
          const erroEl = document.getElementById('editKmErro' + id);
          if (!sel || !inputKm) return true;

          const kmFicha = buscarKmFichaTecnica(sel.value);
          const kmDigitado = parseKmFront(inputKm.value);
          const veicOrig = inputKm.dataset.veiculoOriginal || '';
          const kmOrig = inputKm.dataset.kmOriginal !== '' ? parseInt(inputKm.dataset.kmOriginal, 10) : null;

          const manteveHistorico = veicOrig === sel.value && kmOrig !== null && kmDigitado === kmOrig;

          if (kmFicha !== null && kmDigitado !== null && kmDigitado < kmFicha && !manteveHistorico) {
              const msg = \`Não pode ser menor que \${kmFicha.toLocaleString('pt-BR')} km (ficha técnica).\`;
              inputKm.setCustomValidity(msg);
              inputKm.classList.add('border-danger');
              if (erroEl) {
                  erroEl.innerHTML = \`<i class="ph-bold ph-warning-circle me-1"></i>\${msg}\`;
                  erroEl.classList.remove('d-none');
              }
              return false;
          }

          inputKm.setCustomValidity('');
          inputKm.classList.remove('border-danger');
          if (erroEl) {
              erroEl.innerHTML = '';
              erroEl.classList.add('d-none');
          }
          return true;
      };

      // ==========================================
      // LÓGICA DO WIZARD ANIMADO
      // ==========================================
      let currentTab = 0;

      function showTab(n) {
        const steps = document.getElementsByClassName("wizard-step");
        if(steps.length === 0) return;

        for (let i = 0; i < steps.length; i++) {
          steps[i].classList.remove("active");
        }
        steps[n].classList.add("active");

        const title = steps[n].getAttribute("data-title");
        const stepTitle = document.getElementById("stepTitle");
        if(stepTitle) stepTitle.innerText = "Passo " + (n + 1) + " de " + steps.length + " - " + title;

        const progress = ((n + 1) / steps.length) * 100;
        const progressBar = document.getElementById("progressBar");
        if(progressBar) progressBar.style.width = progress + "%";

        const prevBtn = document.getElementById("prevBtn");
        if (prevBtn) {
            prevBtn.style.display = n === 0 ? "none" : "inline-block";
        }

        const nextBtn = document.getElementById("nextBtn");
        if (nextBtn) {
            if (n === (steps.length - 1)) {
              nextBtn.innerHTML = 'Finalizar e Enviar <i class="ph-bold ph-check ms-1"></i>';
              nextBtn.classList.replace("btn-primary", "btn-success");
            } else {
              nextBtn.innerHTML = 'Próximo <i class="ph-bold ph-caret-right ms-1"></i>';
              nextBtn.classList.replace("btn-success", "btn-primary");
            }
        }
      }

      function validateForm(tabIndex) {
        const steps = document.getElementsByClassName("wizard-step");
        if(steps.length === 0) return true;
        if (tabIndex === 0) {
          window.validarKmWizard();
        }
        const step = steps[tabIndex];
        const inputs = step.querySelectorAll("input[required], select[required], textarea[required]");
        let valid = true;
        for (let i = 0; i < inputs.length; i++) {
          if (!inputs[i].checkValidity()) {
            inputs[i].reportValidity();
            valid = false;
            break;
          }
        }
        return valid;
      }

      window.nextPrev = function(n) {
        const steps = document.getElementsByClassName("wizard-step");
        if (n === 1 && !validateForm(currentTab)) return false;
        currentTab = currentTab + n;

        if (currentTab >= steps.length) {
          const form = document.getElementById("wizardForm");
          window.prepararSubmissaoSimples(null, form, 'Checklist Registrado!');
          return false;
        }
        showTab(currentTab);
      };

      window.resetWizard = function() {
        currentTab = 0;
        showTab(0);
        const inputKm = document.getElementById('wizardInputKm');
        const erroEl = document.getElementById('wizardKmErro');
        const hintEl = document.getElementById('wizardKmHint');
        if (inputKm) {
            inputKm.setCustomValidity('');
            inputKm.classList.remove('border-danger');
            inputKm.placeholder = 'Ex: 45.200';
        }
        if (erroEl) {
            erroEl.innerHTML = '';
            erroEl.classList.add('d-none');
        }
        if (hintEl) {
            hintEl.innerHTML = '<i class="ph-bold ph-info me-1"></i>Selecione o veículo para verificar o KM da ficha técnica.';
        }
      };

      window.addEventListener('load', () => {
        window.resetWizard();
        const modalEl = document.getElementById('novoChecklistModal');
        if(modalEl) {
           modalEl.addEventListener('hidden.bs.modal', function () {
             if (!isSubmitting) {
               const formW = document.getElementById("wizardForm");
               if(formW) formW.reset();
               window.resetWizard();
             }
           });
        }
      });
    </script>
    <script src="./script/checkLogin.js"></script>
  </body>
  </html>
  `;
}

module.exports = checklistMotoristasView;