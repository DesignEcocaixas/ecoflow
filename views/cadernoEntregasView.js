// views/cadernoEntregasView.js
const menuLateral = require("./menuLateral");
const termosComponent = require("./termosComponent");

function cadernoEntregasView(req, cadernos = [], veiculos = [], clientesHistorico = [], paginacao = {}, filtros = {}, catalogoItens = [], colaboradores = [], top5Caixas = { itens: [], totalGeral: 0 }) {
  const usuarioObj = (req && req.session) ? req.session.user : req;
  const termosHTML = termosComponent(usuarioObj);
  const user = usuarioObj || { nome: "Usuário", tipo_usuario: "admin" };
  const page = paginacao.page || 1;
  const totalPages = paginacao.totalPages || 1;

  const fmtData = (d) => {
    try {
      if(!d) return "-";
      const dt = new Date(d);
      return dt.toLocaleDateString("pt-BR") + " " + dt.toLocaleTimeString("pt-BR", { hour: '2-digit', minute: '2-digit' });
    } catch {
      return d || "-";
    }
  };

  const fmtMoeda = (n) => Number(n || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  cadernos.forEach(c => {
      if (c.entregas && c.entregas.length > 0) {
          const paradas = c.entregas.map(e => {
              if (e.coordenadas && e.coordenadas.trim() !== '') {
                  return encodeURIComponent(e.coordenadas.trim().replace(/\s/g, ''));
              } 
              return encodeURIComponent(e.local_entrega + ", Camaçari, BA");
          }).join('/');
          const baseMapsUrl = "https://www" + ".google.com/maps/dir//";
          c.linkNavegacao = baseMapsUrl + paradas;
      } else {
          c.linkNavegacao = "#";
      }
  });

  const historicoClientes = {};
  if (clientesHistorico && clientesHistorico.length > 0) {
      clientesHistorico.forEach(c => {
          historicoClientes[c.nome] = {
              link: c.link_endereco || "",
              coord: c.coordenadas || ""
          };
      });
  }

  const renderClienteField = (clienteAtual = "") => {
      const safeVal = clienteAtual.replace(/"/g, '"');
      return `
          <div class="autocomplete-container">
              <input type="text" name="local[]" class="form-control form-control-sm client-input shadow-sm" oninput="handleClientInput(event, this)" onclick="handleClientInput(event, this)" value="${safeVal}" placeholder="Digite o nome..." required autocomplete="off">
              <div class="autocomplete-dropdown shadow-sm" style="display:none;"></div>
          </div>
      `;
  };

  const renderSubItensEdicao = (itensStr, totalQtd) => {
    if (!itensStr) {
      return `
        <div class="row g-1 mb-1 sub-item-row">
            <div class="col-8">
                <div class="autocomplete-container">
                    <input type="text" class="form-control form-control-sm sub-item-nome shadow-sm" placeholder="Item do Pedido" oninput="handleItemInput(event, this)" onclick="handleItemInput(event, this)" required autocomplete="off">
                    <div class="autocomplete-dropdown shadow-sm" style="display:none;"></div>
                </div>
            </div>
            <div class="col-3">
                <input type="number" class="form-control form-control-sm sub-item-qtd shadow-sm" placeholder="Qtd" value="${totalQtd || ''}" required>
            </div>
            <div class="col-1 text-end">
                <button type="button" class="btn btn-sm text-danger p-0 mt-1" onclick="this.closest('.sub-item-row').remove();"><i class="fa-solid fa-minus-circle"></i></button>
            </div>
        </div>
      `;
    }

    const partes = itensStr.split(',');
    return partes.map((part) => {
      let nomeItem = part.trim();
      let qtdItem = 1;
      const matchQtd = nomeItem.match(/(.+)\s*\(x?(\d+)\)/i);
      if (matchQtd) {
        nomeItem = matchQtd[1].trim();
        qtdItem = parseInt(matchQtd[2], 10);
      }
      const safeItem = nomeItem.replace(/"/g, '"');

      return `
        <div class="row g-1 mb-1 sub-item-row">
            <div class="col-8">
                <div class="autocomplete-container">
                    <input type="text" class="form-control form-control-sm sub-item-nome shadow-sm" value="${safeItem}" placeholder="Item do Pedido" oninput="handleItemInput(event, this)" onclick="handleItemInput(event, this)" required autocomplete="off">
                    <div class="autocomplete-dropdown shadow-sm" style="display:none;"></div>
                </div>
            </div>
            <div class="col-3">
                <input type="number" class="form-control form-control-sm sub-item-qtd shadow-sm" value="${qtdItem}" placeholder="Qtd" required>
            </div>
            <div class="col-1 text-end">
                <button type="button" class="btn btn-sm text-danger p-0 mt-1" onclick="this.closest('.sub-item-row').remove();"><i class="fa-solid fa-minus-circle"></i></button>
            </div>
        </div>
      `;
    }).join('');
  };

  const veiculosOptions = veiculos.map(v => `<option value="${v.id}">${v.modelo}</option>`).join("");

  const linhas = cadernos.map((c, idx) => {
    const paradasData = JSON.stringify(c.entregas ? c.entregas.map(e => e.coordenadas || e.local_entrega + ", Camaçari, BA") : []);
    const isFirst = idx === 0 ? 'id="tour-linha-caderno"' : '';

    return `
    <tr class="align-middle table-hover-row" style="cursor: pointer;" onclick="bootstrap.Modal.getOrCreateInstance(document.getElementById('detalheModal${c.id}')).show();" ${isFirst}>
      <td class="text-muted fw-medium py-2 px-3"><i class="fa-regular fa-calendar-check me-1"></i> ${fmtData(c.data_criacao)}</td>
      <td class="text-white fw-bold py-2 px-3"><i class="fa-solid fa-id-card text-muted me-1"></i> ${c.motorista}</td>
      <td class="text-white py-2 px-3">${c.veiculo_modelo || '<span class="text-muted small">Não informado</span>'}</td>
      <td class="text-center py-2 px-3">
        <span class="badge text-dark" style="background-color: #08c068; font-size: 0.65rem;">
           ${c.entregas ? c.entregas.length : 0} Locais
        </span>
      </td>
      <td class="text-end py-2 px-3">
        <div class="btn-group">
          <button class="btn btn-sm btn-outline-secondary border-custom text-accent py-1 px-2 shadow-sm ${c.entregas && c.entregas.length > 0 ? '' : 'disabled'}" 
                  onclick="event.stopPropagation(); iniciarNavegacao(${paradasData.replace(/"/g, "'")})" title="Iniciar Navegação">
            <i class="fa-solid fa-location-arrow" style="font-size:0.75rem;"></i>
          </button>
          
          <a href="/caderno-entregas/pdf/${c.id}" target="_blank" class="btn btn-sm btn-outline-secondary border-custom text-white py-1 px-2 shadow-sm" onclick="event.stopPropagation();" title="Imprimir Manifesto PDF">
            <i class="fa-solid fa-file-pdf" style="font-size:0.75rem;"></i>
          </a>
          <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-danger py-1 px-2 shadow-sm" 
                  onclick="event.stopPropagation(); bootstrap.Modal.getOrCreateInstance(document.getElementById('excluirModal${c.id}')).show();" title="Excluir Caderno">
            <i class="fa-solid fa-trash" style="font-size:0.75rem;"></i>
          </button>
        </div>
      </td>
    </tr>
    `;
  }).join("");

  const modais = cadernos.map(c => {
    const paradasData = JSON.stringify(c.entregas ? c.entregas.map(e => e.coordenadas || e.local_entrega + ", Camaçari, BA") : []);
    
    const itensEdicaoHtml = (c.entregas && c.entregas.length > 0) ? c.entregas.map((e) => `
        <div class="row g-2 mb-3 entrega-item align-items-start border-custom p-3 rounded bg-custom-darker position-relative shadow-sm mx-1">
            <input type="hidden" name="id[]" value="${e.id || ''}">
            <input type="hidden" name="entrega_id[]" value="${e.id || ''}">
            <input type="hidden" name="id_entrega[]" value="${e.id || ''}">
            <input type="hidden" name="itens_pedido[]" class="hidden-itens">
            <input type="hidden" name="quantidade[]" class="hidden-qtd">

            <div class="col-12 col-md-5">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.7rem;">Cliente / Local</label>
                ${renderClienteField(e.local_entrega)}
            </div>
            <div class="col-12 col-md-4">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.7rem;">Link do Maps</label>
                <input type="url" name="link[]" class="form-control form-control-sm link-maps-input shadow-sm" value="${e.link_endereco || ''}" placeholder="Cole o link aqui" oninput="extrairCoordenadasAoColar(this)">
            </div>
            <div class="col-12 col-md-3">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.7rem;">Coordenadas(Opcional)</label>
                <input type="text" name="coordenadas_rota[]" class="form-control form-control-sm shadow-sm coord-input" value="${e.coordenadas || ''}" placeholder="Lat, Lng">
            </div>
            
            <div class="col-12 col-md-8 mt-2">
                <label class="form-label text-white fw-bold mb-1" style="font-size:0.7rem;"><i class="fa-solid fa-list-check text-muted me-1"></i> Itens do Pedido</label>
                <div class="sub-itens-container bg-custom-dark p-2 rounded border-custom">
                    ${renderSubItensEdicao(e.itens_pedido, e.quantidade)}
                </div>
                <button type="button" class="btn btn-xs btn-link text-accent text-decoration-none p-0 mt-1 fw-bold" style="font-size:0.7rem;" onclick="addSubItemLinha(this)">
                    <i class="fa-solid fa-plus-circle me-1"></i> Adicionar outro item
                </button>
            </div>

            <div class="col-12 col-md-4 mt-2">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.7rem;">Valor a Receber (Opcional)</label>
                <div class="input-group input-group-sm shadow-sm">
                  <span class="input-group-text border-custom">R$</span>
                  <input type="text" name="valor_aberto[]" class="form-control mask-moeda" oninput="maskMoeda(this)" value="${e.valor_aberto ? fmtMoeda(e.valor_aberto) : ''}" placeholder="0,00">
                </div>
            </div>
            <button type="button" class="btn btn-sm btn-danger position-absolute d-flex align-items-center justify-content-center shadow" style="width: 24px; height: 24px; top: -10px; right: -10px; border-radius: 50%; padding: 0; z-index: 10;" onclick="this.closest('.entrega-item').remove();" title="Remover Local">
                <i class="fa-solid fa-xmark"></i>
            </button>
        </div>
    `).join('') : ''; 

    const btnIniciarNavegacao = (c.entregas && c.entregas.length > 0)
        ? `<button type="button" onclick="iniciarNavegacao(${paradasData.replace(/"/g, "'")})" class="btn btn-sm btn-primary fw-bold px-3 shadow-sm"><i class="fa-solid fa-location-arrow me-1"></i> Iniciar Navegação</button>`
        : '';

    const colabMotorista = colaboradores.find(col => col.nome === c.motorista) || {};
    const imgMotEdit = colabMotorista.foto ? `/uploads/${colabMotorista.foto}` : `https://ui-avatars.com/api/?name=${encodeURIComponent(c.motorista || 'Motorista')}&background=1f1f1f&color=08c068`;

    const colabAjudante = colaboradores.find(col => col.nome === c.ajudante) || {};
    const imgAjuEdit = c.ajudante 
        ? (colabAjudante.foto ? `/uploads/${colabAjudante.foto}` : `https://ui-avatars.com/api/?name=${encodeURIComponent(c.ajudante)}&background=1f1f1f&color=08c068`) 
        : `https://ui-avatars.com/api/?name=Ajudante&background=222&color=6c757d`;

    const veiculoAtual = veiculos.find(v => String(v.id) === String(c.veiculo_id)) || {};
    const imgVeiculoDetalhe = veiculoAtual.foto
        ? `/uploads/${veiculoAtual.foto}`
        : `https://ui-avatars.com/api/?name=${encodeURIComponent(c.veiculo_modelo || 'Veiculo')}&background=1f1f1f&color=08c068`;

    return `
    <div class="modal fade" id="detalheModal${c.id}" tabindex="-1">
      <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content erp-modal border-0 shadow">
          <div class="modal-header bg-custom-darker">
            <h6 class="modal-title fw-bold text-white" style="font-size: 0.85rem;"><i class="fa-solid fa-route text-accent me-2"></i> Detalhes da Rota</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4 bg-custom-dark">
            <div class="bg-custom-darker p-3 rounded shadow-sm border-custom mb-3" style="font-size: 0.8rem;">
                <div class="row">
                    <div class="col-12 col-md-4 mb-2">
                        <span class="text-muted">Motorista:</span>
                        <div class="d-flex align-items-center gap-2 mt-1">
                            <img src="${imgMotEdit}" alt="Foto de ${c.motorista || 'Motorista'}" class="rounded shadow-sm border-custom bg-custom-dark" style="width: 38px; height: 38px; object-fit: cover; flex-shrink: 0;">
                            <strong class="text-white text-truncate">${c.motorista}</strong>
                        </div>
                    </div>
                    <div class="col-12 col-md-4 mb-2">
                        <span class="text-muted">Ajudante:</span>
                        <div class="d-flex align-items-center gap-2 mt-1">
                            <img src="${imgAjuEdit}" alt="Foto de ${c.ajudante || 'Ajudante'}" class="rounded shadow-sm border-custom bg-custom-dark" style="width: 38px; height: 38px; object-fit: cover; flex-shrink: 0;">
                            <strong class="text-white text-truncate">${c.ajudante || '-'}</strong>
                        </div>
                    </div>
                    <div class="col-12 col-md-4">
                        <span class="text-muted">Veículo:</span>
                        <div class="d-flex align-items-center gap-2 mt-1">
                            <img src="${imgVeiculoDetalhe}" alt="Foto do veículo ${c.veiculo_modelo || ''}" class="rounded shadow-sm border-custom bg-custom-dark" style="width: 38px; height: 38px; object-fit: cover; flex-shrink: 0;">
                            <strong class="text-white text-truncate">${c.veiculo_modelo || 'Não informado'}</strong>
                        </div>
                    </div>
                </div>
            </div>

            <h6 class="fw-bold mb-3 mt-4 text-white" style="font-size: 0.8rem;">Locais de Entrega (${c.entregas ? c.entregas.length : 0}):</h6>
            
            ${(c.entregas && c.entregas.length > 0) ? c.entregas.map((e, index) => `
                <div class="d-flex justify-content-between align-items-center bg-custom-darker p-3 border-custom rounded-3 mb-2 shadow-sm">
                    <div class="flex-grow-1 pe-3">
                        <span class="badge mb-1" style="background-color: #1f1f1f; border: 1px solid rgba(255,255,255,0.1); color: #fff;">${index + 1}</span>
                        <h6 class="fw-bold mb-1 text-white" style="font-size:0.85rem;">
                            ${e.local_entrega}
                            ${e.coordenadas ? '<i class="fa-solid fa-location-crosshairs ms-1 text-accent" title="Usando Coordenadas Exatas"></i>' : ''}
                        </h6>
                        <div class="text-muted mb-2 mt-1" style="font-size:0.75rem;">
                            <div><i class="fa-solid fa-box-open me-1 opacity-75"></i> <strong class="text-white">Itens:</strong> ${e.itens_pedido || '-'}</div>
                            <div><i class="fa-solid fa-cubes me-1 opacity-75"></i> <strong class="text-white">Qtd Total:</strong> ${e.quantidade || '-'}</div>
                            ${e.valor_aberto && Number(e.valor_aberto) > 0 ? `<div class="mt-1"><i class="fa-solid fa-sack-dollar text-accent me-1"></i> <strong class="text-accent">A Receber: R$ ${fmtMoeda(e.valor_aberto)}</strong></div>` : ''}
                        </div>
                        ${e.link_endereco ? `<a href="${e.link_endereco}" target="_blank" class="small text-accent text-decoration-none fw-medium"><i class="fa-solid fa-map-location-dot me-1"></i> Ver no Mapa</a>` : '<span class="text-muted small">Sem link cadastrado</span>'}
                    </div>
                    ${e.link_endereco ? `
                        <div class="text-center p-1 bg-white rounded" style="width: 70px; height: 70px; flex-shrink:0;">
                            <img src="https://api.qrserver.com/v1/create-qr-code/?size=65x65&data=${encodeURIComponent(e.link_endereco)}" class="img-fluid" alt="QR Code Rota">
                        </div>
                    ` : ''}
                </div>
            `).join('') : '<p class="text-muted small text-center py-3">Nenhuma pizzaria registrada neste caderno.</p>'}
          </div>
          <div class="modal-footer bg-custom-darker border-top p-3">
            <div class="d-flex flex-column flex-sm-row justify-content-between align-items-stretch align-items-sm-center gap-2 w-100">
                <div class="d-flex flex-column flex-sm-row flex-wrap gap-2">
                    ${btnIniciarNavegacao}
                    <a href="/caderno-entregas/pdf/${c.id}" target="_blank" class="btn btn-sm btn-outline-secondary text-white fw-bold px-3 d-flex align-items-center justify-content-center">
                        <i class="fa-solid fa-print me-1"></i> Imprimir
                    </a>
                    <button type="button" class="btn btn-sm btn-warning fw-bold text-dark px-3 d-flex align-items-center justify-content-center" onclick="bootstrap.Modal.getInstance(document.getElementById('detalheModal${c.id}')).hide(); bootstrap.Modal.getOrCreateInstance(document.getElementById('editarCadernoModal${c.id}')).show();">
                        <i class="fa-solid fa-pen-to-square me-1"></i> Editar
                    </button>
                </div>
                <button type="button" class="btn btn-sm btn-secondary fw-bold px-4 d-flex align-items-center justify-content-center" data-bs-dismiss="modal">
                    Fechar
                </button>
            </div>
        </div>
        </div>
      </div>
    </div>

    <div class="modal fade" id="editarCadernoModal${c.id}" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <form method="POST" action="/caderno-entregas/editar/${c.id}" class="modal-content erp-modal shadow-lg" onsubmit="prepararSubmissaoSimples(event, this, 'Rota montada com sucesso!')">
          <div class="modal-header bg-custom-darker text-white border-0">
            <h6 class="modal-title fw-bold" style="font-size: 0.85rem;"><i class="fa-solid fa-pen-to-square me-2 text-warning"></i> Editar Caderno de Entregas</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4 bg-custom-dark position-relative" id="modalEditBody${c.id}">
            <div class="row g-3 mb-4">
              <div class="col-12 col-md-4">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Motorista</label>
                <div class="d-flex align-items-center gap-2">
                    <img id="fotoMotoristaEdit${c.id}" src="${imgMotEdit}" class="rounded shadow-sm border-custom bg-custom-darker" style="width: 28px; height: 28px; object-fit: cover; flex-shrink: 0;">
                    <div class="autocomplete-container flex-grow-1">
                        <input type="text" name="motorista" class="form-control form-control-sm shadow-sm" value="${c.motorista}" required placeholder="Digite ou selecione" oninput="handleColabInput(event, this, 'fotoMotoristaEdit${c.id}')" onclick="handleColabInput(event, this, 'fotoMotoristaEdit${c.id}')" autocomplete="off">
                        <div class="autocomplete-dropdown shadow-sm" style="display:none;"></div>
                    </div>
                </div>
              </div>
              <div class="col-12 col-md-4">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Ajudante</label>
                <div class="d-flex align-items-center gap-2">
                    <img id="fotoAjudanteEdit${c.id}" src="${imgAjuEdit}" class="rounded shadow-sm border-custom bg-custom-darker" style="width: 28px; height: 28px; object-fit: cover; flex-shrink: 0;">
                    <div class="autocomplete-container flex-grow-1">
                        <input type="text" name="ajudante" class="form-control form-control-sm shadow-sm" value="${c.ajudante || ''}" placeholder="Opcional" oninput="handleColabInput(event, this, 'fotoAjudanteEdit${c.id}')" onclick="handleColabInput(event, this, 'fotoAjudanteEdit${c.id}')" autocomplete="off">
                        <div class="autocomplete-dropdown shadow-sm" style="display:none;"></div>
                    </div>
                </div>
              </div>
              <div class="col-12 col-md-4">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Veículo</label>
                <select name="veiculo_id" class="form-select form-select-sm" required>
                    ${veiculos.map(v => `<option value="${v.id}" ${v.id === c.veiculo_id ? 'selected' : ''}>${v.modelo}</option>`).join("")}
                </select>
              </div>
            </div>

            <div class="d-flex justify-content-between align-items-end mb-2 border-bottom border-custom pb-2 flex-wrap gap-2">
                <h6 class="fw-bold text-white mb-0" style="font-size: 0.8rem;"><i class="fa-solid fa-route me-1 text-accent"></i> Modificar Locais e Rota</h6>
                <div class="d-flex gap-2">
                    <input type="file" id="inputPdfPedidoEdicao${c.id}" accept="application/pdf,.pdf" multiple class="d-none" onchange="importarPdfParaCaderno(this, 'containerEdicao${c.id}', 'modalEditBody${c.id}')">
                    <button type="button" class="btn btn-sm btn-outline-warning fw-bold px-3 py-1 shadow-sm" style="font-size: 0.75rem;" onclick="document.getElementById('inputPdfPedidoEdicao${c.id}').click()" title="Adicionar entregas automaticamente usando PDF(s) da proposta/pedido">
                        <i class="fa-solid fa-file-pdf me-1"></i> Importar PDF
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-primary fw-bold" style="font-size: 0.75rem;" onclick="addEntregaDinamica('containerEdicao${c.id}')"><i class="fa-solid fa-plus me-1"></i> Inserir Linha</button>
                </div>
            </div>
            
            <div id="containerEdicao${c.id}" class="pt-2 pb-2 px-1 container-entregas-dinamico">
                ${itensEdicaoHtml}
            </div>
          </div>
          <div class="modal-footer bg-custom-darker border-0 d-flex flex-nowrap">
            <button type="button" class="btn btn-sm btn-outline-secondary text-white w-100" data-bs-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-primary w-100 fw-bold"><i class="fa-solid fa-save me-1"></i> Atualizar Rota</button>
          </div>
        </form>
      </div>
    </div>

    <div class="modal fade" id="excluirModal${c.id}" tabindex="-1">
      <div class="modal-dialog modal-sm modal-dialog-centered">
        <div class="modal-content erp-modal border-0">
          <form method="POST" action="/caderno-entregas/excluir/${c.id}" onsubmit="prepararSubmissaoSimples(event, this, 'Caderno Excluído!')">
            <div class="modal-body text-center p-4 bg-custom-darker">
              <i class="fa-solid fa-triangle-exclamation fa-2x text-danger mb-3"></i>
              <h6 class="mb-2 fw-bold text-white" style="font-size: 0.9rem;">Excluir Caderno?</h6>
              <p class="text-muted mb-0" style="font-size:0.75rem;">As entregas vinculadas serão apagadas, mas o histórico de clientes continuará salvo.</p>
            </div>
            <div class="modal-footer justify-content-center bg-custom-darker border-0 d-flex flex-nowrap">
              <button type="button" class="btn btn-sm btn-secondary w-100" data-bs-dismiss="modal">Cancelar</button>
              <button type="submit" class="btn btn-sm btn-danger w-100">Excluir</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `;
  }).join("");

  const qsParams = [];
  if (filtros.data_inicio) qsParams.push(`data_inicio=${filtros.data_inicio}`);
  if (filtros.data_fim) qsParams.push(`data_fim=${filtros.data_fim}`);
  const baseQueryString = qsParams.length > 0 ? '&' + qsParams.join('&') : '';

  const pageLinks = (() => {
    let html = '';
    const maxVisible = 5;

    const addPage = (num) => {
        html += `<li class="page-item ${num === page ? "active" : ""}"><a class="page-link ${num === page ? "fw-bold text-white" : ""}" href="/caderno-entregas?page=${num}${baseQueryString}" onclick="navegarPagina(event, this.href)">${num}</a></li>`;
    };

    const addEllipsis = () => {
        html += `<li class="page-item disabled"><a class="page-link">...</a></li>`;
    };

    if (totalPages <= maxVisible + 2) {
        for (let i = 1; i <= totalPages; i++) addPage(i);
    } else {
        addPage(1);
        if (page > 3) addEllipsis();

        let limInf = Math.max(2, page - 1);
        let limSup = Math.min(totalPages - 1, page + 1);

        if (page <= 2) limSup = 3;
        if (page >= totalPages - 1) limInf = totalPages - 2;

        for (let i = limInf; i <= limSup; i++) addPage(i);

        if (page < totalPages - 2) addEllipsis();
        addPage(totalPages);
    }
    return html;
  })();

  const paginacaoHtml = totalPages > 1 ? `
    <div id="paginacaoCadernosContainer" class="d-flex flex-column align-items-center justify-content-center mt-4 gap-2 text-white-50 small w-100">
        <nav><ul class="pagination pagination-sm mb-0 shadow-sm" id="listaPaginasUl">
            <li class="page-item ${page <= 1 ? "disabled" : ""}"><a class="page-link" href="/caderno-entregas?page=${page - 1}${baseQueryString}" onclick="navegarPagina(event, this.href)">«</a></li>
            ${pageLinks}
            <li class="page-item ${page >= totalPages ? "disabled" : ""}"><a class="page-link" href="/caderno-entregas?page=${page + 1}${baseQueryString}" onclick="navegarPagina(event, this.href)">»</a></li>
        </ul></nav>
    </div>
  ` : "";

  const menuHTML = menuLateral(user, "/caderno-entregas");

  const modalImprimirNovoHtml = `
    <div class="modal fade" id="modalImprimirNovo" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered modal-sm">
        <div class="modal-content erp-modal border-0 shadow-lg">
          <div class="modal-header bg-custom-darker border-0 pb-0 pt-4 px-4">
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Fechar"></button>
          </div>
          <div class="modal-body text-center p-5 pt-2 bg-custom-darker">
            <div class="mb-4">
               <div class="d-inline-flex align-items-center justify-content-center bg-custom-dark rounded-circle shadow-sm border-custom" style="width: 70px; height: 70px;">
                   <i class="fa-solid fa-route fa-xl text-accent"></i>
               </div>
            </div>
            <h6 class="fw-bold text-white mb-3">Caderno Gerado com Sucesso</h6>
            <p class="text-muted mb-4" style="font-size:0.8rem; line-height: 1.5;">A rota foi otimizada e salva no sistema.</p>
            <div class="d-flex flex-column gap-2 mt-2">
               <a href="#" target="_blank" id="btnImprimirNovoModal" class="btn btn-sm btn-primary fw-bold shadow-sm" onclick="bootstrap.Modal.getInstance(document.getElementById('modalImprimirNovo')).hide();">
                   <i class="fa-solid fa-print me-1"></i> Imprimir caderno
               </a>
               <button type="button" id="btnDispararNovoModal" class="btn btn-sm btn-success fw-bold shadow-sm text-dark">
                   <i class="fa-brands fa-whatsapp me-1"></i> Disparar Mensagens
               </button>
               <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-white fw-bold" data-bs-dismiss="modal">
                   Fechar
               </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  const modalProcessandoRotaHtml = `
    <div class="modal fade" id="modalProcessandoRota" data-bs-backdrop="static" data-bs-keyboard="false" tabindex="-1">
      <div class="modal-dialog modal-dialog-centered modal-sm">
        <div class="modal-content erp-modal border-0 shadow-lg text-center p-4 bg-custom-darker">
          <div class="modal-body p-2">
            <div class="mb-3">
              <i class="fa-solid fa-gear fa-spin text-accent fa-3x"></i>
            </div>
            <h6 class="fw-bold text-white mb-2" id="loadingModalTitulo">Otimizando Rota...</h6>
            <p class="text-muted small mb-3" id="loadingModalSub" style="font-size: 0.75rem;">Consultando inteligência geográfica do Google Maps...</p>
            <div class="progress bg-custom-dark border-custom rounded-pill" style="height: 8px;">
              <div id="loadingModalBarra" class="progress-bar progress-bar-striped progress-bar-animated bg-success" role="progressbar" style="width: 15%;"></div>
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
    <title>Caderno | Ecoflow</title>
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

      /* =====================================================================
         HERO PANORÂMICO COM ROLAGEM PARALLAX + DEGRADÊ PARA OS CONTAINERS
      ===================================================================== */
      .caderno-hero {
        position: sticky;
        top: 0;
        z-index: 1;
        min-height: 350px;
        overflow: hidden;
        padding: 22px 28px 64px 28px;
        display: flex;
        flex-direction: column;
        background: linear-gradient(
          180deg,
          #0c3322 0%,
          #122b20 35%,
          #18221e 68%,
          #1f1f1f 100%
        );
      }

      .caderno-hero-bg {
        position: absolute;
        inset: 0;
        z-index: 1;
        overflow: hidden;
        pointer-events: none;
        will-change: transform;
      }

      .caderno-hero-img {
        width: 100%;
        height: 108%;
        object-fit: cover;
        object-position: center 40%;
        filter: brightness(0.9) contrast(1.04);
        user-select: none;
      }

      /* Scrim de leitura + transição suave da foto para o fundo escuro */
      .caderno-hero-scrim {
        position: absolute;
        inset: 0;
        z-index: 2;
        pointer-events: none;
        background:
          linear-gradient(
            90deg,
            rgba(15, 21, 18, 0.88) 0%,
            rgba(15, 21, 18, 0.52) 42%,
            rgba(15, 21, 18, 0.14) 72%,
            rgba(15, 21, 18, 0.42) 100%
          ),
          linear-gradient(
            180deg,
            rgba(12, 36, 25, 0.52) 0%,
            rgba(15, 21, 18, 0.08) 42%,
            rgba(31, 31, 31, 0.62) 82%,
            #1f1f1f 100%
          );
      }

      .caderno-hero-inner {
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
        background: rgba(15, 19, 17, 0.58);
        color: #ffffff;
        backdrop-filter: blur(6px);
      }

      .hero-pill-accent {
        background: rgba(8, 192, 104, 0.18);
        border-color: rgba(8, 192, 104, 0.45);
        color: #7ef2b6;
      }

      /* Camada inferior que desliza por cima do Hero com degradê suave */
      .caderno-body-sheet {
        position: relative;
        z-index: 10;
        background-color: #1f1f1f;
        margin-top: -26px;
        padding-top: 14px;
      }

      .caderno-body-sheet::before {
        content: "";
        position: absolute;
        left: 0;
        right: 0;
        bottom: 100%;
        height: 82px;
        background: linear-gradient(
          180deg,
          rgba(31, 31, 31, 0) 0%,
          rgba(31, 31, 31, 0.32) 38%,
          rgba(31, 31, 31, 0.78) 74%,
          #1f1f1f 100%
        );
        pointer-events: none;
        z-index: 10;
      }

      .caderno-body-container {
        position: relative;
        z-index: 11;
        padding: 0 24px 28px 24px;
      }
      
      .bg-custom-dark { background-color: #2a2a2a !important; }
      .bg-custom-darker { background-color: #222222 !important; }
      .border-custom { border-color: rgba(255,255,255,0.08) !important; border-width: 1px; }
      .text-accent { color: #08c068 !important; }

      .text-dark { color: #ffffff !important; }
      .text-muted { color: rgba(255,255,255,0.5) !important; }

    .custom-tooltip .tooltip-inner {
        background-color: #1a1d20; 
        border: 1px solid #198754; 
        color: #ffffff;
        padding: 10px 14px;
        font-size: 0.8rem;
        border-radius: 8px;
        text-align: left;
        max-width: 280px;
        box-shadow: 0 4px 15px rgba(0, 0, 0, 0.3);
    }

    .custom-tooltip .tooltip-arrow::before {
        border-top-color: #198754 !important; 
    }
      
      .btn-primary, .btn-success { background-color: #08c068; border-color: #08c068; color: #1f1f1f; }
      .btn-primary:hover, .btn-success:hover, .btn-primary:active, .btn-success:active { background-color: #06a055 !important; border-color: #06a055 !important; color: #ffffff !important; }
      .btn-outline-primary, .btn-outline-success { color: #08c068; border-color: #08c068; }
      .btn-outline-primary:hover, .btn-outline-success:hover { background-color: #08c068; color: #1f1f1f; border-color: #08c068; }
      .btn-outline-secondary { color: rgba(255,255,255,0.6); border-color: rgba(255,255,255,0.2); }
      .btn-outline-secondary:hover { background-color: rgba(255,255,255,0.1); color: #fff; border-color: rgba(255,255,255,0.3); }

      .form-control, .form-select, .input-group-text { background-color: #222; border: 1px solid rgba(255,255,255,0.1); color: #fff; font-size: 0.8rem; }
      .form-control:focus, .form-select:focus { background-color: #2a2a2a; border-color: #08c068; color: #fff; box-shadow: 0 0 0 0.2rem rgba(8, 192, 104, 0.25); }
      .input-group-text { background-color: #2a2a2a; color: rgba(255,255,255,0.6); }
      .form-control::placeholder { color: rgba(255,255,255,0.5); font-size: 0.8rem; }

      .table { --bs-table-bg: transparent; --bs-table-color: #fff; --bs-table-hover-bg: rgba(255,255,255,0.06); --bs-table-hover-color: #fff; color: #fff; margin-bottom: 0; }
      .table thead th { background-color: #222 !important; color: rgba(255,255,255,0.6) !important; border-bottom: 1px solid rgba(255,255,255,0.1) !important; font-weight: 600; }
      .table tbody td { border-bottom: 1px solid rgba(255,255,255,0.05) !important; background-color: transparent !important; color: #fff !important; }
      .table-hover-row { transition: background-color 0.2s ease; }
      .table-hover-row:hover > td, .table-hover > tbody > tr:hover > td, .table-hover > tbody > tr:hover > * { background-color: rgba(255,255,255,0.06) !important; color: #fff !important; box-shadow: inset 0 0 0 9999px rgba(255, 255, 255, 0.03); }

      .erp-modal { border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); background-color: #2a2a2a; color: #fff; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }
      .erp-modal .modal-header { border-bottom: 1px solid rgba(255,255,255,0.08); background-color: #222 !important; }
      .erp-modal .modal-footer { border-top: 1px solid rgba(255,255,255,0.08); background-color: #222 !important; }
      .list-group-item { background-color: transparent !important; border-color: rgba(255,255,255,0.05); color: #fff; }

      /* PAGINATION SMART */
      .pagination .page-link { background-color: #222; border-color: rgba(255,255,255,0.1); color: rgba(255,255,255,0.7); cursor: pointer; }
      .pagination .page-item.active .page-link { background-color: #08c068; border-color: #08c068; color: #1f1f1f !important; font-weight: bold; }
      .pagination .page-link:hover { background-color: #2a2a2a; color: #fff; }
      .pagination .page-item.disabled .page-link { background-color: #1f1f1f; color: rgba(255,255,255,0.25); border-color: rgba(255,255,255,0.05); }

      .toast { transform: translateX(120%); transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1), opacity 0.4s ease !important; }
      .toast.showing, .toast.show { transform: translateX(0); }
      .modal.fade .modal-dialog { transform: scale(0.85) translateY(30px); transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1) !important; }
      .modal.show .modal-dialog { transform: scale(1) translateY(0); }
      
      .autocomplete-container { position: relative; width: 100%; }
      .autocomplete-dropdown { position: absolute; top: 100%; left: 0; right: 0; z-index: 2000; background-color: #2a2a2a; border: 1px solid rgba(255,255,255,0.1); border-top: none; border-radius: 0 0 6px 6px; max-height: 250px; overflow-y: auto; box-shadow: 0 4px 10px rgba(0,0,0,0.5); display: none; }
      .autocomplete-item { padding: 8px 12px; cursor: pointer; border-bottom: 1px solid rgba(255,255,255,0.05); font-size: 0.8rem; color: rgba(255,255,255,0.8); }
      .autocomplete-item:last-child { border-bottom: none; }
      .autocomplete-item:hover { background-color: rgba(8,192,104,0.1); color: #08c068; }
      .autocomplete-item strong { color: #08c068; }

      .toast-timer { height: 4px; background: rgba(255, 255, 255, 0.4); width: 100%; position: absolute; bottom: 0; left: 0; transform-origin: left; }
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

      .local-spinner-overlay {
          position: absolute;
          top: 0; left: 0; right: 0; bottom: 0;
          background-color: #222222;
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
          position: relative !important;
          z-index: 1056 !important;
      }

      /* Botão de ajuda inline no cabeçalho */
      .btn-ajuda-inline {
          background-color: rgba(15, 19, 17, 0.55);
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
        .caderno-hero {
          position: relative;
          top: auto;
          min-height: 255px;
          padding: 16px 16px 42px 16px;
        }
        .caderno-hero-img {
          height: 100%;
          object-position: center 35%;
        }
        .caderno-hero-scrim {
          background:
            linear-gradient(
              180deg,
              rgba(12, 34, 24, 0.62) 0%,
              rgba(15, 21, 18, 0.32) 38%,
              rgba(31, 31, 31, 0.85) 82%,
              #1f1f1f 100%
            );
        }
        .hero-title { font-size: 1.45rem; }
        .hero-pill { font-size: 0.7rem; padding: 4px 9px; }
        .caderno-body-sheet { margin-top: -14px; padding-top: 10px; }
        .caderno-body-sheet::before { height: 48px; }
        .caderno-body-container { padding: 0 14px 22px 14px; }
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
        <h5 class="offcanvas-title ms-2" style="font-size: 0.9rem;"><i class="fa-solid fa-bars text-muted me-2"></i> Menu</h5>
        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="offcanvas"></button>
      </div>
      <div class="offcanvas-body">
        <div class="text-center mb-4 mt-2"><img src="/img/logo.png" class="img-fluid" style="max-width:140px;"></div>
        ${menuHTML}
      </div>
    </div>

    <div class="content">
      <!-- HERO PANORÂMICO COM IMAGEM DO ENTREGADOR + PARALLAX -->
      <section class="caderno-hero">
        <div class="caderno-hero-bg">
          <img src="/img/entregador.png"
               alt="Logística e Entregas"
               class="caderno-hero-img"
               draggable="false"
               onerror="this.style.display='none';" />
        </div>
        <div class="caderno-hero-scrim"></div>

        <div class="caderno-hero-inner">
          <div class="d-flex align-items-center justify-content-between gap-2">
            <div>
              <button class="btn btn-sm btn-outline-secondary border-custom d-md-none" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebarMenu" id="tour-menu" style="background: rgba(0,0,0,0.4);">
                <i class="fa-solid fa-bars text-white"></i>
              </button>
            </div>
            <button type="button" class="btn-ajuda-inline" id="btnAjudaTour" onclick="toggleTourMode()" title="Como funciona esta tela?">
              <i class="fa-solid fa-circle-question"></i> <span class="d-none d-sm-inline">Ajuda</span>
            </button>
          </div>

          <div class="mt-auto pt-4 pt-md-5">
            <h1 class="hero-title mb-1">Caderno de Entregas</h1>
            <p class="hero-subtitle mb-0">Crie e otimize rotas com inteligência geográfica</p>

            <div class="hero-meta-bar">
              <span class="hero-pill hero-pill-accent">
                <i class="fa-solid fa-route me-1"></i> ${paginacao.total || cadernos.length} rota(s) registrada(s)
              </span>
              <span class="hero-pill">
                <i class="fa-solid fa-truck me-1 text-accent"></i> ${veiculos.length} veículo(s) na frota
              </span>
              <span class="hero-pill d-none d-sm-inline-flex">
                <i class="fa-solid fa-map-pin me-1 text-accent"></i> ${clientesHistorico.length} cliente(s) mapeado(s)
              </span>
            </div>

            <div class="d-flex flex-wrap gap-2 mt-3">
              <button type="button" id="tour-novo" class="btn btn-sm btn-success fw-bold text-dark px-3 py-2 shadow-sm" style="font-size: 0.8rem;" data-bs-toggle="modal" data-bs-target="#novoCadernoModal">
                <i class="fa-solid fa-plus me-1"></i> Novo Caderno
              </button>
              <button type="button" id="tour-relatorio" class="btn btn-sm btn-outline-secondary text-white px-3 py-2" style="font-size: 0.8rem; background: rgba(15, 19, 17, 0.55); backdrop-filter: blur(6px);" data-bs-toggle="modal" data-bs-target="#modalRelatorioCadernos">
                <i class="fa-solid fa-file-excel text-accent me-1"></i> Exportar Relatório
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- CONTAINERS ABAIXO (DESLIZAM POR CIMA DO HERO COM DEGRADÊ SUAVE) -->
      <div class="caderno-body-sheet">
        <div class="caderno-body-container">
      <!-- GRÁFICO / TABELA: TOP 5 MODELOS DE CAIXAS -->
      <!-- PAINEL SUPERIOR: TOP 5 MODELOS (ESQUERDA) + ROTAS REGISTRADAS (DIREITA) -->
      <div class="row g-3 mb-3 align-items-stretch">
        <div class="col-12 col-xl-7 col-xxl-8">
          ${(() => {
            const listaTop5 = (top5Caixas && Array.isArray(top5Caixas.itens)) ? top5Caixas.itens : [];
            const totalGeralTop5 = (top5Caixas && top5Caixas.totalGeral) ? top5Caixas.totalGeral : 0;
            const mesesDisp = (top5Caixas && Array.isArray(top5Caixas.meses)) ? top5Caixas.meses : [];
            const anosDisp = (top5Caixas && Array.isArray(top5Caixas.anos)) ? top5Caixas.anos : [];
            const modoAtual = (top5Caixas && top5Caixas.modo === 'ano') ? 'ano' : 'mes';
            const valorAtual = (top5Caixas && top5Caixas.valor) ? String(top5Caixas.valor) : '';
            const maxQtdTop5 = listaTop5.length > 0 ? Math.max(...listaTop5.map(i => i.quantidade)) : 1;

            const listaSelectAtual = modoAtual === 'ano' ? anosDisp : mesesDisp;
            const itemSelectAtual = listaSelectAtual.find(x => x.value === valorAtual) || listaSelectAtual[0];

            const labelPeriodoAtual = modoAtual === 'ano'
              ? (itemSelectAtual ? `Ano ${itemSelectAtual.label}` : 'Por Ano')
              : (itemSelectAtual ? itemSelectAtual.label : 'Mês Atual');

            const optionsPeriodoHtml = listaSelectAtual.length > 0
              ? listaSelectAtual.map(opt => `<option value="${opt.value}" ${opt.value === valorAtual ? 'selected' : ''}>${opt.label}</option>`).join('')
              : `<option value="">Nenhum registro</option>`;

            const badgeMaterial = (mat) => {
              if (mat === 'Branca') return '<span class="badge fw-semibold" style="background-color: rgba(255, 255, 255, 0.14); color: #f8f9fa; border: 1px solid rgba(255, 255, 255, 0.32); font-size: 0.68rem;">Branca</span>';
              if (mat === 'Parda') return '<span class="badge fw-semibold" style="background-color: rgba(210, 155, 95, 0.18); color: #e2b279; border: 1px solid rgba(210, 155, 95, 0.35); font-size: 0.68rem;">Parda</span>';
              return '<span class="badge bg-custom-dark border-custom text-muted" style="font-size: 0.68rem;">Não informado</span>';
            };

            const badgeTipo = (tipo) => {
              if (tipo === 'Separada') return '<span class="badge bg-info bg-opacity-10 text-info border border-info border-opacity-50" style="font-size: 0.68rem;">Separada</span>';
              return '<span class="badge bg-success bg-opacity-10 text-accent border border-success border-opacity-50" style="font-size: 0.68rem;">Conjugada</span>';
            };

            const linhasTop5Html = listaTop5.map((item, idx) => {
              const pctBarra = Math.max(6, Math.round((item.quantidade / maxQtdTop5) * 100));
              const pctTotal = totalGeralTop5 > 0 ? ((item.quantidade / totalGeralTop5) * 100).toFixed(1).replace('.', ',') : '0,0';
              const qtdFmt = Number(item.quantidade || 0).toLocaleString('pt-BR');
              const corBarra = idx === 0 ? '#08c068' : (idx === 1 ? '#0ea572' : (idx === 2 ? '#158a6d' : 'rgba(8, 192, 104, 0.55)'));
              const badgePos = idx === 0
                ? '<span class="badge text-dark fw-bold" style="background-color: #08c068; font-size: 0.68rem; min-width: 28px;">1º</span>'
                : `<span class="badge bg-custom-dark border-custom text-white-50 fw-bold" style="font-size: 0.68rem; min-width: 28px;">${idx + 1}º</span>`;
              const modeloTitle = String(item.modelo || '').replace(/"/g, '&quot;');

              return `
                <tr class="align-middle">
                  <td class="py-2 px-2 text-center" style="width: 44px;">${badgePos}</td>
                  <td class="py-2 px-2" style="overflow: hidden;">
                    <div class="d-flex justify-content-between align-items-center mb-1 gap-2" style="min-width: 0;">
                      <span class="fw-bold text-white text-truncate" style="font-size: 0.8rem;" title="${modeloTitle}">${item.modelo}</span>
                      <span class="text-muted flex-shrink-0" style="font-size: 0.68rem;">${pctTotal}%</span>
                    </div>
                    <div class="progress bg-custom-dark w-100" style="height: 6px; border-radius: 99px; overflow: hidden;">
                      <div class="progress-bar" role="progressbar" style="width: ${pctBarra}%; background-color: ${corBarra}; border-radius: 99px;"></div>
                    </div>
                  </td>
                  <td class="py-2 px-2 text-center text-nowrap">${badgeTipo(item.tipo)}</td>
                  <td class="py-2 px-2 text-center text-nowrap">${badgeMaterial(item.material)}</td>
                  <td class="py-2 px-2 text-end text-nowrap">
                    <strong class="text-accent" style="font-size: 0.82rem;">${qtdFmt}</strong>
                    <span class="text-muted" style="font-size: 0.68rem;"> un.</span>
                  </td>
                </tr>
              `;
            }).join('');

            const mesesJsonAttr = JSON.stringify(mesesDisp).replace(/"/g, '&quot;');
            const anosJsonAttr = JSON.stringify(anosDisp).replace(/"/g, '&quot;');

            return `
            <div class="bg-custom-darker p-3 rounded-3 shadow-sm border-custom position-relative h-100 d-flex flex-column" id="containerTop5Caixas" data-modo="${modoAtual}" data-meses="${mesesJsonAttr}" data-anos="${anosJsonAttr}">
              <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2 pb-2 border-bottom border-custom" id="tour-top5-caixas">
                <div class="d-flex align-items-center gap-2 flex-wrap">
                  <h6 class="fw-bold text-white mb-0" style="font-size: 0.85rem;">
                    <i class="fa-solid fa-chart-column text-accent me-2"></i> Top 5 Modelos
                  </h6>
                  <span class="badge bg-custom-dark border-custom text-white-50" id="badgePeriodoTop5" style="font-size: 0.65rem;">
                    ${labelPeriodoAtual}
                  </span>
                </div>
                <div class="d-flex align-items-center gap-2 flex-wrap">
                  <span class="text-muted" id="resumoTotalTop5" style="font-size: 0.72rem; ${totalGeralTop5 > 0 ? '' : 'display: none;'}">
                    Total: <strong class="text-white">${Number(totalGeralTop5).toLocaleString('pt-BR')}</strong> un.
                  </span>

                  <div class="btn-group btn-group-sm shadow-sm" role="group" aria-label="Alternar agrupamento Top 5">
                    <button type="button" id="btnTop5Mes" class="btn btn-sm ${modoAtual === 'mes' ? 'btn-primary fw-bold text-dark' : 'btn-outline-secondary border-custom text-white'}" style="font-size: 0.7rem;" onclick="alternarModoTop5('mes')">Por Mês</button>
                    <button type="button" id="btnTop5Ano" class="btn btn-sm ${modoAtual === 'ano' ? 'btn-primary fw-bold text-dark' : 'btn-outline-secondary border-custom text-white'}" style="font-size: 0.7rem;" onclick="alternarModoTop5('ano')">Por Ano</button>
                  </div>

                  <select id="selectPeriodoTop5" class="form-select form-select-sm bg-custom-dark border-custom text-white shadow-sm" style="width: auto; min-width: 140px; font-size: 0.72rem;" onchange="carregarTop5Caixas(document.getElementById('containerTop5Caixas').dataset.modo, this.value)">
                    ${optionsPeriodoHtml}
                  </select>
                </div>
              </div>

              <div id="conteudoTop5Caixas" class="flex-grow-1 d-flex flex-column justify-content-center">
                ${listaTop5.length > 0 ? `
                <div class="table-responsive">
                  <table class="table table-sm align-middle mb-0" style="font-size: 0.8rem; table-layout: fixed; width: 100%; min-width: 500px;">
                    <thead>
                      <tr>
                        <th class="py-1 px-2 text-center" style="width: 44px;">#</th>
                        <th class="py-1 px-2">Modelo da Caixa</th>
                        <th class="py-1 px-2 text-center" style="width: 98px;">Tipo</th>
                        <th class="py-1 px-2 text-center" style="width: 92px;">Material</th>
                        <th class="py-1 px-2 text-end" style="width: 98px;">Quantidade</th>
                      </tr>
                    </thead>
                    <tbody class="border-top-0">
                      ${linhasTop5Html}
                    </tbody>
                  </table>
                </div>
                ` : `
                <div class="text-center text-muted py-4" style="font-size: 0.78rem;">
                  <i class="fa-solid fa-box-open opacity-50 me-1"></i> Nenhum item de caixa registrado para exibir o Top 5 neste período.
                </div>
                `}
              </div>
            </div>
            `;
          })()}
        </div>

        <div class="col-12 col-xl-5 col-xxl-4">
          <div class="bg-custom-darker p-3 rounded-3 shadow-sm border-custom h-100 d-flex flex-column justify-content-between gap-3">
            <div>
              <div class="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom border-custom">
                <h6 class="fw-bold text-white mb-0 text-nowrap" style="font-size: 0.85rem;">
                  <i class="fa-solid fa-list-ul text-accent me-2"></i> Rotas Registradas
                </h6>
                <span class="badge bg-custom-dark border-custom text-white-50" style="font-size: 0.65rem;">
                  ${paginacao.total || 0} registro(s)
                </span>
              </div>

              <form id="formFiltroCaderno" method="GET" action="/caderno-entregas" onsubmit="prepararBuscaSimples(event, this, 'Filtros Aplicados!')">
                <div id="tour-filtro">
                  <label class="form-label text-muted fw-bold mb-2 d-block" style="font-size: 0.7rem;">
                    <i class="fa-regular fa-calendar text-accent me-1"></i> FILTRAR POR PERÍODO
                  </label>
                  <div class="row g-2">
                    <div class="col-6">
                      <label class="text-muted mb-1 d-block" style="font-size: 0.68rem;">De:</label>
                      <input type="date" name="data_inicio" class="form-control form-control-sm shadow-sm" value="${filtros.data_inicio || ''}" title="Data Inicial">
                    </div>
                    <div class="col-6">
                      <label class="text-muted mb-1 d-block" style="font-size: 0.68rem;">Até:</label>
                      <input type="date" name="data_fim" class="form-control form-control-sm shadow-sm" value="${filtros.data_fim || ''}" title="Data Final">
                    </div>
                  </div>
                  <div class="d-flex gap-2 mt-2">
                    <button type="submit" class="btn btn-sm btn-primary fw-bold flex-grow-1 shadow-sm" title="Filtrar Período">
                      <i class="fa-solid fa-filter me-1"></i> Filtrar
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-secondary border-custom px-3 text-danger bg-custom-dark shadow-sm" onclick="limparFiltrosCaderno()" title="Limpar Filtro">
                      <i class="fa-solid fa-eraser"></i>
                    </button>
                  </div>
                </div>
              </form>

              </div>

            <div class="pt-3 border-top border-custom" id="tour-whatsapp">
              <div class="bg-custom-dark border border-custom rounded-2 py-2 px-3 d-flex align-items-center justify-content-between gap-2 shadow-sm">
                <label class="form-check-label text-white fw-bold mb-0 d-flex align-items-center" for="switchWhatsappClientes" style="font-size: 0.74rem; cursor: pointer;">
                  <i class="fa-brands fa-whatsapp text-success me-2 fs-6"></i> Avisos WhatsApp
                </label>
                <div class="form-check form-switch m-0 p-0 d-flex align-items-center">
                  <input class="form-check-input text-accent border-secondary m-0" type="checkbox" id="switchWhatsappClientes" style="cursor: pointer; width: 2.2em; height: 1.15em;" ${req && req.session && (req.session.whatsappAtivo === true || req.session.whatsappAtivo === 'true') ? 'checked' : ''} onchange="window.alternarStatusWhatsapp(this.checked)">
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <span id="resumoRegistrosText" class="text-muted d-block w-100 text-end" style="font-size: 0.75rem; margin-bottom: 0.5rem;">Exibindo página ${page} de ${totalPages}</span>

      <div class="table-responsive bg-custom-darker rounded-3 shadow-sm border-custom mb-4 position-relative" id="tabelaContainer">
        ${cadernos.length > 0 
          ? `<table class="table table-sm align-middle mb-0" style="font-size: 0.8rem; border-collapse: separate; border-spacing: 0;">
               <thead>
                 <tr>
                   <th class="py-2 px-3">Data de Saída</th>
                   <th class="py-2 px-3">Motorista</th>
                   <th class="py-2 px-3">Veículo</th>
                   <th class="py-2 px-3 text-center">Entregas</th>
                   <th class="py-2 px-3 text-end">Ações</th>
                 </tr>
               </thead>
               <tbody class="border-top-0">
                 ${linhas}
               </tbody>
             </table>` 
          : `<div class="col-12 text-center text-muted mt-4 py-5 text-center-empty"><i class="fa-solid fa-route fa-2x opacity-25 mb-3"></i><p style="font-size:0.8rem;">Nenhum caderno encontrado para este filtro.</p></div>`
        }
      </div>

     ${paginacaoHtml}
        </div>
      </div>
    </div>

    <!-- MODAL RELATORIO DE CADERNOS -->
    <div class="modal fade" id="modalRelatorioCadernos" tabindex="-1">
      <div class="modal-dialog modal-md modal-dialog-centered">
        <div class="modal-content erp-modal border-0 shadow-lg bg-custom-darker">
          <div class="modal-header modal-header-dark border-custom">
            <h6 class="modal-title fw-bold text-white" style="font-size: 0.85rem;"><i class="fa-solid fa-file-excel text-accent me-2"></i> Exportar Relatório de Entregas</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4 bg-custom-dark">
            
            <div class="mb-3">
              <label class="form-label text-white fw-bold mb-3"><i class="fa-solid fa-calendar-days text-accent me-1"></i> Período do Relatório</label>
              <div class="row g-2">
                <div class="col-6">
                  <label class="form-label text-white-50 small mb-1" for="relatorioDataInicio">De:</label>
                  <input type="date" id="relatorioDataInicio" class="form-control form-control-sm shadow-sm" value="${filtros.data_inicio || ''}">
                </div>
                <div class="col-6">
                  <label class="form-label text-white-50 small mb-1" for="relatorioDataFim">Até:</label>
                  <input type="date" id="relatorioDataFim" class="form-control form-control-sm shadow-sm" value="${filtros.data_fim || ''}">
                </div>
              </div>
            </div>

            <div class="mb-3 pt-3 border-top border-custom">
              <label class="form-label text-white fw-bold mb-2"><i class="fa-solid fa-layer-group text-accent me-1"></i> Tipo de Relatório</label>
              <div class="btn-group w-100 shadow-sm" role="group">
                <input type="radio" class="btn-check" name="tipoRelatorioCaderno" id="radioRelRotas" value="rotas" checked onchange="alternarTipoRelatorioCaderno('rotas')">
                <label class="btn btn-sm btn-outline-success fw-bold" for="radioRelRotas"><i class="fa-solid fa-route me-1"></i> Rotas (Geral)</label>

                <input type="radio" class="btn-check" name="tipoRelatorioCaderno" id="radioRelRanking" value="ranking" onchange="alternarTipoRelatorioCaderno('ranking')">
                <label class="btn btn-sm btn-outline-success fw-bold" for="radioRelRanking"><i class="fa-solid fa-trophy me-1"></i> Modelos por vendas</label>
              </div>
            </div>

            <div id="secRelatorioRotas" class="mb-4 pt-2">
              <label class="form-label text-white fw-bold mb-3"><i class="fa-solid fa-table-columns text-accent me-1"></i> Selecione as Colunas Desejadas</label>
              <div class="row g-2">
                 <div class="col-6"><div class="form-check form-switch"><input class="form-check-input chk-col-caderno border-secondary" type="checkbox" value="id" id="chkColId" checked><label class="form-check-label text-white-50 small" for="chkColId">ID do Caderno</label></div></div>
                 <div class="col-6"><div class="form-check form-switch"><input class="form-check-input chk-col-caderno border-secondary" type="checkbox" value="data" id="chkColData" checked><label class="form-check-label text-white-50 small" for="chkColData">Data e Horário</label></div></div>
                 <div class="col-6"><div class="form-check form-switch"><input class="form-check-input chk-col-caderno border-secondary" type="checkbox" value="motorista" id="chkColMot" checked><label class="form-check-label text-white-50 small" for="chkColMot">Motorista</label></div></div>
                 <div class="col-6"><div class="form-check form-switch"><input class="form-check-input chk-col-caderno border-secondary" type="checkbox" value="ajudante" id="chkColAju" checked><label class="form-check-label text-white-50 small" for="chkColAju">Ajudante</label></div></div>
                 <div class="col-6"><div class="form-check form-switch"><input class="form-check-input chk-col-caderno border-secondary" type="checkbox" value="veiculo" id="chkColVeiculo" checked><label class="form-check-label text-white-50 small" for="chkColVeiculo">Veículo</label></div></div>
                 <div class="col-6"><div class="form-check form-switch"><input class="form-check-input chk-col-caderno border-secondary" type="checkbox" value="qtd_entregas" id="chkColQtdEntregas" checked><label class="form-check-label text-white-50 small" for="chkColQtdEntregas">Qtd Entregas (Rota)</label></div></div>
                 <div class="col-6"><div class="form-check form-switch"><input class="form-check-input chk-col-caderno border-secondary" type="checkbox" value="clientes" id="chkColClientes" checked><label class="form-check-label text-white-50 small" for="chkColClientes">Clientes (Quantidades)</label></div></div>
                 <div class="col-6"><div class="form-check form-switch"><input class="form-check-input chk-col-caderno border-secondary" type="checkbox" value="qtd_itens" id="chkColQtdItens" checked><label class="form-check-label text-white-50 small" for="chkColQtdItens">Soma Total de Itens</label></div></div>
              </div>
            </div>

            <div id="secRelatorioRanking" class="mb-4 pt-2" style="display: none;">
              <label class="form-label text-white fw-bold mb-2"><i class="fa-solid fa-filter text-accent me-1"></i> Filtros Opcionais</label>
              <div class="row g-2 mb-3">
                <div class="col-12 col-sm-4">
                  <label class="form-label text-white-50 small mb-1" for="rankingFiltroTipoCaixa">Tipo:</label>
                  <select id="rankingFiltroTipoCaixa" class="form-select form-select-sm shadow-sm">
                    <option value="">Todos</option>
                    <option value="Conjugada">Conjugada</option>
                    <option value="Separada">Separada</option>
                  </select>
                </div>
                <div class="col-12 col-sm-4">
                  <label class="form-label text-white-50 small mb-1" for="rankingFiltroMaterial">Material:</label>
                  <select id="rankingFiltroMaterial" class="form-select form-select-sm shadow-sm">
                    <option value="">Todos</option>
                    <option value="Branca">Branca</option>
                    <option value="Parda">Parda</option>
                  </select>
                </div>
                <div class="col-12 col-sm-4">
                  <label class="form-label text-white-50 small mb-1" for="rankingFiltroTipo">Personalização:</label>
                  <select id="rankingFiltroTipo" class="form-select form-select-sm shadow-sm">
                    <option value="">Todos</option>
                    <option value="Personalizada">Personalizada</option>
                    <option value="Offset">Offset</option>
                    <option value="Lisa">Lisa</option>
                  </select>
                </div>
              </div>
              <div class="p-2 rounded bg-custom-darker border border-custom text-white-50" style="font-size: 0.72rem; line-height: 1.45;">
                <i class="fa-solid fa-circle-info text-accent me-1"></i>
                Gera o relatório de modelos por venda extraído dos itens entregues no período com <strong class="text-white">Modelo da Caixa</strong>, <strong class="text-white">Tipo (Conjugada/Separada)</strong>, <strong class="text-white">Material</strong>, <strong class="text-white">Personalização (Personalizada/Offset/Lisa)</strong>, <strong class="text-white">Quantidade</strong> e aba de resumo consolidado.
              </div>
            </div>

            <button type="button" onclick="baixarRelatorioCadernos()" class="btn btn-sm btn-success w-100 fw-bold shadow-sm"><i class="fa-solid fa-download me-1"></i> Gerar</button>
          </div>
        </div>
      </div>
    </div>

    <div class="modal fade" id="migracaoModal" tabindex="-1" data-bs-backdrop="static">
        <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable" style="max-width: 520px;">
            <div class="modal-content erp-modal shadow-lg">

                <div class="modal-header bg-custom-darker text-white border-0">
                    <h6 class="modal-title fw-bold" style="font-size: 0.85rem;">
                        <i class="fa-solid fa-satellite-dish me-2 text-warning"></i> 
                        Sincronizar Coordenadas
                    </h6>
                    <button type="button" class="btn-close btn-close-white" onclick="fecharMigracao()"></button>
                </div>

                <div class="modal-body p-4 bg-custom-dark text-center" id="migracaoStartScreen">
                    <i class="fa-solid fa-satellite-dish fa-2x text-warning mb-3"></i>
                    <h6 class="fw-bold text-white mb-2" style="font-size: 0.9rem;">
                        Atualizar Clientes Antigos?
                    </h6>
                    <p class="text-muted small mb-0">
                        O sistema irá varrer todos os clientes que ainda não possuem coordenadas exatas 
                        e tentará buscar a localização precisa no Google Maps. O processo atualizará um 
                        por um e mostrará o resultado nesta tela.
                    </p>
                </div>

                <div class="modal-body p-0 bg-custom-darker" id="migracaoProcessScreen" style="display: none; height: 400px;">
                    <iframe id="iframeMigracao" src="about:blank" style="width: 100%; height: 100%; border: none; background: #2a2a2a;"></iframe>
                </div>

                <div class="modal-footer bg-custom-darker border-0 p-3">
                    <div class="d-flex gap-2 w-100">
                        <button type="button" class="btn btn-sm btn-warning fw-bold text-dark w-50" onclick="iniciarMigracao()">
                            <i class="fa-solid fa-rotate me-1"></i> Sincronizar
                        </button>
                        <button type="button" class="btn btn-sm btn-outline-secondary text-white fw-bold w-50" onclick="fecharMigracao()">
                            Fechar
                        </button>
                    </div>
                </div>

            </div>
        </div>
    </div>

    <div class="modal fade" id="novoCadernoModal" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <form method="POST" action="/caderno-entregas/novo" class="modal-content erp-modal shadow-lg" onsubmit="prepararSubmissaoSimples(event, this, 'Rota montada com sucesso!')">
          <div class="modal-header bg-custom-darker text-white border-0">
            <h6 class="modal-title fw-bold" style="font-size: 0.85rem;"><i class="fa-solid fa-plus-circle me-2 text-accent"></i> Criar Caderno de Entregas (Otimizado)</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4 bg-custom-dark position-relative" id="modalNovoBody">
            <h6 class="fw-bold text-accent mb-3 border-bottom border-custom pb-2" style="font-size: 0.8rem;"><i class="fa-solid fa-truck me-1"></i> Equipe e Transporte</h6>
            <div class="row g-3 mb-4">
              <div class="col-12 col-md-4">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Motorista</label>
                <div class="d-flex align-items-center gap-2">
                    <img id="fotoMotoristaNovo" src="https://ui-avatars.com/api/?name=Motorista&background=1f1f1f&color=08c068" class="rounded shadow-sm border-custom bg-custom-darker" style="width: 28px; height: 28px; object-fit: cover; flex-shrink: 0;">
                    <div class="autocomplete-container flex-grow-1">
                        <input type="text" name="motorista" class="form-control form-control-sm shadow-sm" required placeholder="Digite ou selecione" oninput="handleColabInput(event, this, 'fotoMotoristaNovo')" onclick="handleColabInput(event, this, 'fotoMotoristaNovo')" autocomplete="off">
                        <div class="autocomplete-dropdown shadow-sm" style="display:none;"></div>
                    </div>
                </div>
              </div>
              <div class="col-12 col-md-4">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Ajudante</label>
                <div class="d-flex align-items-center gap-2">
                    <img id="fotoAjudanteNovo" src="https://ui-avatars.com/api/?name=Ajudante&background=222&color=6c757d" class="rounded shadow-sm border-custom bg-custom-darker" style="width: 28px; height: 28px; object-fit: cover; flex-shrink: 0;">
                    <div class="autocomplete-container flex-grow-1">
                        <input type="text" name="ajudante" class="form-control form-control-sm shadow-sm" placeholder="Opcional" oninput="handleColabInput(event, this, 'fotoAjudanteNovo')" onclick="handleColabInput(event, this, 'fotoAjudanteNovo')" autocomplete="off">
                        <div class="autocomplete-dropdown shadow-sm" style="display:none;"></div>
                    </div>
                </div>
              </div>
              <div class="col-12 col-md-4">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Veículo</label>
                <select name="veiculo_id" class="form-select form-select-sm shadow-sm" required>
                    <option value="" disabled selected>Escolha o veículo...</option>
                    ${veiculosOptions}
                </select>
              </div>
            </div>

            <div class="d-flex justify-content-between align-items-end mb-2 border-bottom border-custom pb-2 flex-wrap gap-2">
                <h6 class="fw-bold text-white mb-0" style="font-size: 0.8rem;"><i class="fa-solid fa-route me-1 text-accent"></i> Locais de Entrega</h6>
                <div class="d-flex gap-2">
                    <input type="file" id="inputPdfPedidoCaderno" accept="application/pdf,.pdf" multiple class="d-none" onchange="importarPdfParaCaderno(this, 'containerEntregas')">
                    <button type="button" class="btn btn-sm btn-outline-warning fw-bold px-3 py-1 shadow-sm" style="font-size: 0.75rem;" onclick="document.getElementById('inputPdfPedidoCaderno').click()" title="Preencher automaticamente usando o PDF da proposta/pedido">
                        <i class="fa-solid fa-file-pdf me-1"></i> Importar PDF
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-primary fw-bold px-3 py-1 shadow-sm" style="font-size: 0.75rem;" onclick="addEntregaDinamica('containerEntregas')"><i class="fa-solid fa-plus me-1"></i> Adicionar Local</button>
                </div>
            </div>

            <div id="containerEntregas" class="pt-2 pb-2 px-1 container-entregas-dinamico">
                <div class="row g-2 mb-3 entrega-item align-items-start border-custom p-3 rounded bg-custom-darker position-relative shadow-sm mx-1">
                    <input type="hidden" name="id[]" value="">
                    <input type="hidden" name="entrega_id[]" value="">
                    <input type="hidden" name="id_entrega[]" value="">

                    <input type="hidden" name="itens_pedido[]" class="hidden-itens">
                    <input type="hidden" name="quantidade[]" class="hidden-qtd">

                    <div class="col-12 col-md-5">
                        <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Cliente / Local</label>
                        <div class="autocomplete-container">
                            <input type="text" name="local[]" class="form-control form-control-sm client-input shadow-sm" oninput="handleClientInput(event, this)" onclick="handleClientInput(event, this)" placeholder="Digite o nome..." required autocomplete="off">
                            <div class="autocomplete-dropdown shadow-sm" style="display:none;"></div>
                        </div>
                    </div>
                    <div class="col-12 col-md-4">
                        <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Link do Maps</label>
                        <input type="url" name="link[]" class="form-control form-control-sm link-maps-input shadow-sm" placeholder="Cole o link aqui" oninput="extrairCoordenadasAoColar(this)">
                    </div>
                    <div class="col-12 col-md-3">
                        <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Coordenadas</label>
                        <input type="text" name="coordenadas_rota[]" class="form-control form-control-sm coord-input shadow-sm" placeholder="Lat, Lng">
                    </div>

                    <div class="col-12 col-md-8 mt-2">
                        <label class="form-label text-white fw-bold mb-1" style="font-size:0.75rem;"><i class="fa-solid fa-list-check text-muted me-1"></i> Itens do Pedido</label>
                        <div class="sub-itens-container bg-custom-dark p-2 rounded border-custom">
                            <div class="row g-1 mb-1 sub-item-row">
                                <div class="col-8">
                                    <div class="autocomplete-container">
                                        <input type="text" class="form-control form-control-sm sub-item-nome shadow-sm" placeholder="Item do Pedido" oninput="handleItemInput(event, this)" onclick="handleItemInput(event, this)" required autocomplete="off">
                                        <div class="autocomplete-dropdown shadow-sm" style="display:none;"></div>
                                    </div>
                                </div>
                                <div class="col-3">
                                    <input type="number" class="form-control form-control-sm sub-item-qtd shadow-sm" placeholder="Qtd" required>
                                </div>
                                <div class="col-1 text-end">
                                    <button type="button" class="btn btn-sm text-danger p-0 mt-1 shadow-sm" onclick="this.closest('.sub-item-row').remove();"><i class="fa-solid fa-minus-circle"></i></button>
                                </div>
                            </div>
                        </div>
                        <button type="button" class="btn btn-xs btn-link text-accent text-decoration-none p-0 mt-1 fw-bold" style="font-size:0.75rem;" onclick="addSubItemLinha(this)">
                            <i class="fa-solid fa-plus-circle me-1"></i> Adicionar outro item
                        </button>
                    </div>

                    <div class="col-12 col-md-4 mt-2">
                        <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Valor a Receber (Opcional)</label>
                        <div class="input-group input-group-sm shadow-sm">
                          <span class="input-group-text border-custom">R$</span>
                          <input type="text" name="valor_aberto[]" class="form-control mask-moeda" oninput="maskMoeda(this)" placeholder="0,00">
                        </div>
                    </div>
                    <button type="button" class="btn btn-sm btn-danger position-absolute d-flex align-items-center justify-content-center shadow" style="width: 24px; height: 24px; top: -10px; right: -10px; border-radius: 50%; padding: 0; z-index: 10;" onclick="this.closest('.entrega-item').remove();" title="Remover Local">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
            </div>
          </div>
          <div class="modal-footer bg-custom-darker border-0 d-flex justify-content-end gap-2 flex-wrap">
              <button type="button" class="btn btn-sm btn-outline-secondary text-white fw-bold px-3" style="min-width: 140px;" data-bs-dismiss="modal">
                  Cancelar
              </button>
              <button type="submit" class="btn btn-sm btn-success fw-bold px-3" style="min-width: 140px;">
                  <i class="fa-solid fa-location-arrow me-1"></i> Gerar Caderno
              </button>
          </div>
        </form>
      </div>
    </div>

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

    ${modais}
    ${modalImprimirNovoHtml}
    ${modalProcessandoRotaHtml}
    ${termosHTML}

    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
    <script>
      let isSubmitting = false;
      let dictClientes = ${JSON.stringify(historicoClientes)};
      let clientNames = Object.keys(dictClientes);
      const arrayItensCatalogo = ${JSON.stringify(catalogoItens.map(i => i.nome) || [])};
      const listaColabDB = ${JSON.stringify(colaboradores || [])};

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
              { id: 'tour-menu', title: 'Menu Lateral', content: 'Acesse os outros módulos do sistema.', placement: 'bottom' },
              { id: 'tour-novo', title: 'Novo Caderno', content: 'Crie uma nova rota manualmente ou importando PDFs de pedido para o sistema organizar a melhor entrega.', placement: 'bottom' },
              { id: 'tour-relatorio', title: 'Exportar Relatório', content: 'Gere planilhas em Excel com o detalhamento das rotas ou o ranking de modelos mais vendidos no período.', placement: 'bottom' },
              { id: 'tour-top5-caixas', title: 'Top 5 Modelos de Caixas', content: 'Acompanhe os 5 modelos mais entregues com Tipo, Material e Quantidade por mês ou por ano.', placement: 'bottom' },
              { id: 'tour-filtro', title: 'Pesquisa por Data', content: 'Encontre cadernos de entrega criados em um período específico.', placement: 'bottom' },
              { id: 'tour-whatsapp', title: 'Automação de WhatsApp', content: 'Ative esta opção para disparar avisos automáticos aos clientes quando a rota for iniciada.', placement: 'top' }
          ];

          if (document.getElementById('tour-linha-caderno')) {
              steps.push({ id: 'tour-linha-caderno', title: 'Visualizar Rota', content: 'Clique em um caderno salvo para ver detalhes, imprimir o manifesto em PDF ou iniciar a rota no Google Maps.', placement: 'top' });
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

          const heroParent = el.closest('.caderno-hero');
          const sheetParent = el.closest('.caderno-body-sheet');
          const contentEl = document.querySelector('.content');

          if (heroParent) {
              heroParent.classList.add('tour-highlight-parent');
              if (contentEl) {
                  contentEl.scrollTop = 0;
                  initParallaxHero();
              }
          }
          if (sheetParent) sheetParent.classList.add('tour-highlight-parent');

          if (step.id === 'tour-linha-caderno') {
              const cardParent = el.closest('tr');
              if (cardParent) cardParent.classList.add('tour-highlight-parent');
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
              title: '<i class="fa-solid fa-circle-info text-accent me-2"></i>' + step.title,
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
          
          document.getElementById('btnAjudaTour').classList.remove('text-accent');
          tourAtivo = false;
      };

     // ==========================================
      // ALTERNAR TOP 5 MODELOS (POR MÊS / POR ANO)
      // ==========================================
      function atualizarEstiloBotoesTop5(modo) {
          const mapaBotoes = { mes: 'btnTop5Mes', ano: 'btnTop5Ano' };
          Object.entries(mapaBotoes).forEach(([chave, id]) => {
              const btn = document.getElementById(id);
              if (!btn) return;
              if (chave === modo) {
                  btn.className = 'btn btn-sm btn-primary fw-bold text-dark';
              } else {
                  btn.className = 'btn btn-sm btn-outline-secondary border-custom text-white';
              }
          });
      }

      function alternarModoTop5(novoModo) {
          const container = document.getElementById('containerTop5Caixas');
          const selectEl = document.getElementById('selectPeriodoTop5');
          if (!container || !selectEl) return;

          const modoFinal = novoModo === 'ano' ? 'ano' : 'mes';
          container.dataset.modo = modoFinal;
          atualizarEstiloBotoesTop5(modoFinal);

          let lista = [];
          try {
              lista = JSON.parse(modoFinal === 'mes' ? (container.dataset.meses || '[]') : (container.dataset.anos || '[]'));
          } catch (e) {
              lista = [];
          }

          if (lista.length > 0) {
              const agora = new Date();
              const alvoAtual = modoFinal === 'ano'
                  ? String(agora.getFullYear())
                  : \`\${agora.getFullYear()}-\${String(agora.getMonth() + 1).padStart(2, '0')}\`;
              const valorInicial = lista.some(item => item.value === alvoAtual) ? alvoAtual : lista[0].value;

              selectEl.innerHTML = lista.map(item =>
                  \`<option value="\${item.value}" \${item.value === valorInicial ? 'selected' : ''}>\${item.label}</option>\`
              ).join('');
              carregarTop5Caixas(modoFinal, valorInicial);
          } else {
              selectEl.innerHTML = '<option value="">Nenhum registro</option>';
              carregarTop5Caixas(modoFinal, '');
          }
      }

      async function carregarTop5Caixas(modo, valor) {
          const container = document.getElementById('containerTop5Caixas');
          const conteudoEl = document.getElementById('conteudoTop5Caixas');
          const badgePeriodoEl = document.getElementById('badgePeriodoTop5');
          const resumoTotalEl = document.getElementById('resumoTotalTop5');
          const selectEl = document.getElementById('selectPeriodoTop5');
          if (!container || !conteudoEl) return;

          const modoFinal = modo === 'ano' ? 'ano' : 'mes';
          mostrarSpinnerLocal('containerTop5Caixas', '');

          try {
              const params = new URLSearchParams();
              params.append('modo', modoFinal);
              if (valor) params.append('valor', valor);

              const resp = await fetch('/caderno-entregas/top5-caixas?' + params.toString());
              const data = await resp.json();

              if (!resp.ok || !data.success) {
                  mostrarToast('erro', 'Erro', data.message || 'Falha ao carregar Top 5.');
                  return;
              }

              const listaTop5 = Array.isArray(data.itens) ? data.itens : [];
              const totalGeral = data.totalGeral || 0;
              const maxQtd = listaTop5.length > 0 ? Math.max(...listaTop5.map(i => i.quantidade)) : 1;

              if (badgePeriodoEl) {
                  const optTexto = selectEl?.options[selectEl.selectedIndex]?.text || valor || '';
                  if (modoFinal === 'ano') {
                      badgePeriodoEl.innerText = optTexto && optTexto !== 'Nenhum registro' ? \`Ano \${optTexto}\` : 'Por Ano';
                  } else {
                      badgePeriodoEl.innerText = optTexto || 'Mês Atual';
                  }
              }

              if (resumoTotalEl) {
                  if (totalGeral > 0) {
                      resumoTotalEl.innerHTML = \`Total: <strong class="text-white">\${Number(totalGeral).toLocaleString('pt-BR')}</strong> un.\`;
                      resumoTotalEl.style.display = 'inline';
                  } else {
                      resumoTotalEl.style.display = 'none';
                  }
              }

              const renderBadgeMaterial = (mat) => {
                  if (mat === 'Branca') return '<span class="badge fw-semibold" style="background-color: rgba(255, 255, 255, 0.14); color: #f8f9fa; border: 1px solid rgba(255, 255, 255, 0.32); font-size: 0.68rem;">Branca</span>';
                  if (mat === 'Parda') return '<span class="badge fw-semibold" style="background-color: rgba(210, 155, 95, 0.18); color: #e2b279; border: 1px solid rgba(210, 155, 95, 0.35); font-size: 0.68rem;">Parda</span>';
                  return '<span class="badge bg-custom-dark border-custom text-muted" style="font-size: 0.68rem;">Não informado</span>';
              };

              const renderBadgeTipo = (tipo) => {
                  if (tipo === 'Separada') return '<span class="badge bg-info bg-opacity-10 text-info border border-info border-opacity-50" style="font-size: 0.68rem;">Separada</span>';
                  return '<span class="badge bg-success bg-opacity-10 text-accent border border-success border-opacity-50" style="font-size: 0.68rem;">Conjugada</span>';
              };

              if (listaTop5.length > 0) {
                  const linhasHtml = listaTop5.map((item, idx) => {
                      const pctBarra = Math.max(6, Math.round((item.quantidade / maxQtd) * 100));
                      const pctTotal = totalGeral > 0 ? ((item.quantidade / totalGeral) * 100).toFixed(1).replace('.', ',') : '0,0';
                      const qtdFmt = Number(item.quantidade || 0).toLocaleString('pt-BR');
                      const corBarra = idx === 0 ? '#08c068' : (idx === 1 ? '#0ea572' : (idx === 2 ? '#158a6d' : 'rgba(8, 192, 104, 0.55)'));
                      const badgePos = idx === 0
                          ? '<span class="badge text-dark fw-bold" style="background-color: #08c068; font-size: 0.68rem; min-width: 28px;">1º</span>'
                          : \`<span class="badge bg-custom-dark border-custom text-white-50 fw-bold" style="font-size: 0.68rem; min-width: 28px;">\${idx + 1}º</span>\`;

                      const modeloTitle = String(item.modelo || '').replace(/"/g, '&quot;');
                      return \`
                        <tr class="align-middle">
                          <td class="py-2 px-2 text-center" style="width: 44px;">\${badgePos}</td>
                          <td class="py-2 px-2" style="overflow: hidden;">
                            <div class="d-flex justify-content-between align-items-center mb-1 gap-2" style="min-width: 0;">
                              <span class="fw-bold text-white text-truncate" style="font-size: 0.8rem;" title="\${modeloTitle}">\${item.modelo}</span>
                              <span class="text-muted flex-shrink-0" style="font-size: 0.68rem;">\${pctTotal}%</span>
                            </div>
                            <div class="progress bg-custom-dark w-100" style="height: 6px; border-radius: 99px; overflow: hidden;">
                              <div class="progress-bar" role="progressbar" style="width: \${pctBarra}%; background-color: \${corBarra}; border-radius: 99px;"></div>
                            </div>
                          </td>
                          <td class="py-2 px-2 text-center text-nowrap">\${renderBadgeTipo(item.tipo)}</td>
                          <td class="py-2 px-2 text-center text-nowrap">\${renderBadgeMaterial(item.material)}</td>
                          <td class="py-2 px-2 text-end text-nowrap">
                            <strong class="text-accent" style="font-size: 0.82rem;">\${qtdFmt}</strong>
                            <span class="text-muted" style="font-size: 0.68rem;"> un.</span>
                          </td>
                        </tr>
                      \`;
                  }).join('');

                  conteudoEl.innerHTML = \`
                    <div class="table-responsive">
                      <table class="table table-sm align-middle mb-0" style="font-size: 0.8rem; table-layout: fixed; width: 100%; min-width: 500px;">
                        <thead>
                          <tr>
                            <th class="py-1 px-2 text-center" style="width: 44px;">#</th>
                            <th class="py-1 px-2">Modelo da Caixa</th>
                            <th class="py-1 px-2 text-center" style="width: 98px;">Tipo</th>
                            <th class="py-1 px-2 text-center" style="width: 92px;">Material</th>
                            <th class="py-1 px-2 text-end" style="width: 98px;">Quantidade</th>
                          </tr>
                        </thead>
                        <tbody class="border-top-0">
                          \${linhasHtml}
                        </tbody>
                      </table>
                    </div>
                  \`;
              } else {
                  conteudoEl.innerHTML = \`
                    <div class="text-center text-muted py-3" style="font-size: 0.78rem;">
                      <i class="fa-solid fa-box-open opacity-50 me-1"></i> Nenhum item de caixa registrado para exibir o Top 5 neste período.
                    </div>
                  \`;
              }

              const urlAtual = new URL(window.location.href);
              urlAtual.searchParams.set('top5_modo', modoFinal);
              if (valor) urlAtual.searchParams.set('top5_valor', valor);
              else urlAtual.searchParams.delete('top5_valor');
              window.history.replaceState({}, '', urlAtual.toString());
          } catch (err) {
              console.error('Erro ao alternar Top 5:', err);
              mostrarToast('erro', 'Falha de Conexão', 'Não foi possível atualizar o Top 5.');
          } finally {
              ocultarSpinnerLocal('containerTop5Caixas');
          }
      }

      // ==========================================
      // LÓGICA DE EXPORTAÇÃO EXCEL
      // ==========================================
      function alternarTipoRelatorioCaderno(tipo) {
          const secRotas = document.getElementById('secRelatorioRotas');
          const secRanking = document.getElementById('secRelatorioRanking');
          if (!secRotas || !secRanking) return;

          if (tipo === 'ranking') {
              secRotas.style.display = 'none';
              secRanking.style.display = 'block';
          } else {
              secRotas.style.display = 'block';
              secRanking.style.display = 'none';
          }
      }

      function baixarRelatorioCadernos() {
          const tipoSelecionado = document.querySelector('input[name="tipoRelatorioCaderno"]:checked')?.value || 'rotas';
          const dataInicio = document.getElementById('relatorioDataInicio').value;
          const dataFim = document.getElementById('relatorioDataFim').value;

          let url = '';
          let msgToast = '';

          if (tipoSelecionado === 'ranking') {
              const params = new URLSearchParams();
              if (dataInicio) params.append('data_inicio', dataInicio);
              if (dataFim) params.append('data_fim', dataFim);

              const mat = document.getElementById('rankingFiltroMaterial')?.value || '';
              const tipoPers = document.getElementById('rankingFiltroTipo')?.value || '';
              const tipoCaixa = document.getElementById('rankingFiltroTipoCaixa')?.value || '';
              if (mat) params.append('material', mat);
              if (tipoPers) params.append('tipo', tipoPers);
              if (tipoCaixa) params.append('tipo_caixa', tipoCaixa);

              const qs = params.toString();
              url = '/caderno-entregas/relatorio-caixas' + (qs ? '?' + qs : '');
              msgToast = 'O relatório de Ranking de Caixas está sendo gerado.';
          } else {
              const colsMarcadas = Array.from(document.querySelectorAll('.chk-col-caderno:checked')).map(cb => cb.value).join(',');
              if (!colsMarcadas) {
                  mostrarToast('erro', 'Atenção', 'Selecione pelo menos uma coluna para exportar no relatório.');
                  return;
              }
              url = \`/exportar/caderno-entregas?cols=\${colsMarcadas}\`;
              if (dataInicio) url += \`&data_inicio=\${dataInicio}\`;
              if (dataFim) url += \`&data_fim=\${dataFim}\`;
              msgToast = 'A sua planilha com as colunas selecionadas está sendo gerada.';
          }

          window.open(url, '_blank');

          const modalRelatorio = bootstrap.Modal.getInstance(document.getElementById('modalRelatorioCadernos'));
          if (modalRelatorio) modalRelatorio.hide();

          mostrarToast('sucesso', 'Download Iniciado!', msgToast);
      }

      // =======================================================================
      // ALTERNAR CONFIGURAÇÃO DE DISPARO DO WHATSAPP E DISPARO MANUAL 
      // =======================================================================
      window.alternarStatusWhatsapp = async function(ativo) {
          console.log(\`[WHATSAPP CONFIG] ⚙️ Função de envio automático foi \${ativo ? 'ATIVADA' : 'DESATIVADA'} pelo usuário.\`);

          try {
              const response = await fetch('/caderno-entregas/config/whatsapp', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ ativo })
              });
              if (response.ok) {
                  mostrarToast('sucesso', 'Configuração Salva!', ativo ? 'Os avisos de saída por WhatsApp estão Ativados.' : 'Os avisos por WhatsApp estão Desativados.');
              } else {
                  mostrarToast('erro', 'Erro', 'Não foi possível alterar a configuração de avisos.');
              }
          } catch (err) {
              mostrarToast('erro', 'Falha de Conexão', 'Erro de rede ao tentar salvar configuração.');
          }
      };

      async function dispararMensagensNovoCaderno(id) {
          const modalImp = bootstrap.Modal.getInstance(document.getElementById('modalImprimirNovo'));
          if (modalImp) modalImp.hide();

          mostrarToastCarregando('Iniciando disparo em lote...');

          try {
              const response = await fetch('/caderno-entregas/disparar-manual', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ ids: [id] })
              });

              if (response.ok) {
                  mostrarToast('sucesso', 'Mensagens Enviadas!', 'O processo de disparo foi iniciado no servidor.');
              } else {
                  mostrarToast('erro', 'Falha no Servidor', 'Ocorreu um problema ao disparar as mensagens.');
              }
          } catch (err) {
              mostrarToast('erro', 'Erro de Conexão', 'Verifique a sua internet e tente novamente.');
          }
      }

      // =======================================================================
      // LÓGICA DE FORMULÁRIOS E UI
      // =======================================================================
      function handleColabInput(event, inputEl, imgId) {
          const dropdown = inputEl.nextElementSibling;
          let val = inputEl.value;
          const searchVal = val.toLowerCase().trim();
          dropdown.innerHTML = '';

          const imgEl = document.getElementById(imgId);

          const updateFoto = (nomeStr, fotoUrl) => {
              if (imgEl) {
                  if (fotoUrl) {
                      imgEl.src = fotoUrl;
                  } else {
                      const fallbackName = nomeStr.trim() ? encodeURIComponent(nomeStr.trim()) : (inputEl.name === 'ajudante' ? 'Ajudante' : 'Motorista');
                      imgEl.src = \`https://ui-avatars.com/api/?name=\${fallbackName}&background=\${inputEl.name === 'ajudante' && !nomeStr.trim() ? '222' : '1f1f1f'}&color=\${inputEl.name === 'ajudante' && !nomeStr.trim() ? '6c757d' : '08c068'}\`;
                  }
              }
          };

          const matches = listaColabDB.filter(c => c.nome.toLowerCase().includes(searchVal));
          const listToShow = searchVal ? matches : listaColabDB;

          if (listToShow.length > 0) {
              dropdown.style.display = 'block';
              listToShow.forEach(match => {
                  const item = document.createElement('div');
                  item.className = 'autocomplete-item d-flex align-items-center gap-2';
                  
                  const fotoSrc = match.foto ? \`/uploads/\${match.foto}\` : \`https://ui-avatars.com/api/?name=\${encodeURIComponent(match.nome)}&background=1f1f1f&color=08c068\`;
                  
                  let nomeDisplay = match.nome;
                  if (searchVal) {
                      const safeRegex = searchVal.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&');
                      const regex = new RegExp(\`(\${safeRegex})\`, "gi");
                      nomeDisplay = match.nome.replace(regex, "<strong>$1</strong>");
                  }
                  
                  const badgeText = match.tipo_usuario ? match.tipo_usuario.replace('_', ' ').toUpperCase() : 'COLABORADOR';

                  item.innerHTML = \`
                      <img src="\${fotoSrc}" class="rounded border-custom" style="width: 24px; height: 24px; object-fit: cover; flex-shrink: 0;">
                      <div class="text-truncate">
                          \${nomeDisplay} <span class="badge bg-custom-darker border-custom text-muted ms-1" style="font-size:0.55rem;">\${badgeText}</span>
                      </div>
                  \`;

                  item.onmousedown = function(e) {
                      e.preventDefault(); 
                      inputEl.value = match.nome;
                      updateFoto(match.nome, fotoSrc);
                      dropdown.style.display = 'none';
                  };
                  dropdown.appendChild(item);
              });
          } else {
              dropdown.style.display = 'none';
          }

          const exactMatch = listaColabDB.find(c => c.nome.toLowerCase() === searchVal);
          if (exactMatch) {
              const fotoSrc = exactMatch.foto ? \`/uploads/\${exactMatch.foto}\` : \`https://ui-avatars.com/api/?name=\${encodeURIComponent(exactMatch.nome)}&background=1f1f1f&color=08c068\`;
              updateFoto(exactMatch.nome, fotoSrc);
          } else {
              updateFoto(val, null);
          }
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

              const toast = new bootstrap.Toast(toastEl, {
                  autohide: true,
                  delay: 5000
              });

              toast.show();
          }
      }

      function mostrarToastCarregando(mensagem) {
          const successToastEl = document.getElementById('sucessoToast');
          if(!successToastEl) return;
          document.getElementById('sucessoTitulo').innerText = "A Processar";
          document.getElementById('sucessoSub').innerText = mensagem;

          successToastEl.setAttribute('data-bs-autohide', 'false');

          const timerEl = document.getElementById('sucessoTimer');
          if (timerEl) timerEl.style.display = 'none';

          const oldInstance = bootstrap.Toast.getInstance(successToastEl);
          if (oldInstance) oldInstance.dispose();
          const successToast = new bootstrap.Toast(successToastEl);
          successToast.show();
      }

      function getAppleSpinner(scale = 1) {
          return \`<div class="apple-spinner" style="transform: scale(\${scale});">
                    <div></div><div></div><div></div><div></div><div></div><div></div>
                    <div></div><div></div><div></div><div></div><div></div><div></div>
                  </div>\`;
      }

      function mostrarSpinnerLocal(elementId, texto = '') {
          const el = document.getElementById(elementId);
          if (!el) return;
          if (el.querySelector('.local-spinner-overlay')) return;
          
          const overlay = document.createElement('div');
          overlay.className = 'local-spinner-overlay text-white-50';
          overlay.innerHTML = getAppleSpinner(1) + (texto ? \`<span class="mt-3 fw-medium" style="font-size: 0.8rem;">\${texto}</span>\` : '');
          el.appendChild(overlay);
      }

      function ocultarSpinnerLocal(elementId) {
          const el = document.getElementById(elementId);
          if (!el) return;
          const overlay = el.querySelector('.local-spinner-overlay');
          if (overlay) overlay.remove();
      }

      function mostrarSkeletonGlobais() {
          mostrarSpinnerLocal('containerTop5Caixas', '');
          mostrarSpinnerLocal('tabelaContainer', 'Atualizando Rotas...');
          
          const modalEdicaoAberto = document.querySelector('.modal.show .modal-body[id^="modalNovoBody"]');
          if(modalEdicaoAberto) {
              mostrarSpinnerLocal(modalEdicaoAberto.id, 'Salvando...');
          }
      }

      function ocultarSkeletonGlobais() {
          ocultarSpinnerLocal('containerTop5Caixas');
          ocultarSpinnerLocal('tabelaContainer');
          
          document.querySelectorAll('.modal-body[id^="modalNovoBody"]').forEach(el => {
              ocultarSpinnerLocal(el.id);
          });
      }

      mostrarSkeletonGlobais();

      if (document.readyState === 'complete') {
          setTimeout(ocultarSkeletonGlobais, 100);
      } else {
          window.addEventListener('load', ocultarSkeletonGlobais);
      }

      window.addEventListener('beforeunload', () => {
          mostrarSkeletonGlobais();
      });

      document.addEventListener("DOMContentLoaded", () => {
          const urlParams = new URLSearchParams(window.location.search);

          const cadernoCriadoId = urlParams.get('cadernoCriado');
          if (cadernoCriadoId) {
              mostrarToast('sucesso', 'Sucesso!', 'Caderno criado e otimizado com sucesso.');

              const btnImprimir = document.getElementById('btnImprimirNovoModal');
              if (btnImprimir) {
                  btnImprimir.href = "/caderno-entregas/pdf/" + cadernoCriadoId;
              }
              
              const btnDisparar = document.getElementById('btnDispararNovoModal');
              if (btnDisparar) {
                  btnDisparar.setAttribute('onclick', \`dispararMensagensNovoCaderno(\${cadernoCriadoId})\`);
              }

              const modalImp = bootstrap.Modal.getOrCreateInstance(document.getElementById('modalImprimirNovo'));
              modalImp.show();

              const url = new URL(window.location.href);
              url.searchParams.delete('cadernoCriado');
              window.history.replaceState({}, document.title, url.toString());
          }
      });

      async function prepararBuscaSimples(event, form, titleMsg) {
          if (event) event.preventDefault();

          mostrarSkeletonGlobais();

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
                  initParallaxHero();

                  window.history.pushState({}, '', url);
                  mostrarToast('sucesso', 'Busca Concluída!', titleMsg);
              } else {
                  mostrarToast('erro', 'Erro', 'Não foi possível realizar a busca.');
              }
          } catch (err) {
              console.error(err);
              mostrarToast('erro', 'Falha de Conexão', 'Verifique a sua rede e tente novamente.');
          } finally {
              ocultarSkeletonGlobais();
          }
      }

      function limparFiltrosCaderno() {
          const form = document.getElementById('formFiltroCaderno');
          if (form) {
              form.querySelectorAll('input[type="date"]').forEach(i => i.value = '');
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
                  const parser = new DOMParser();
                  const doc = parser.parseFromString(html, 'text/html');

                  const oldContent = document.querySelector('.content');
                  const newContent = doc.querySelector('.content');
                  if (oldContent && newContent) {
                      oldContent.innerHTML = newContent.innerHTML;
                  }

                  atualizarModaisDinamicos(doc);
                  initParallaxHero();
                  window.history.pushState({}, '', url);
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
          const staticModals = ['modalInstrucoes', 'migracaoModal', 'novoCadernoModal', 'modalImprimirNovo', 'modalProcessandoRota', 'sidebarMenu', 'modalRelatorioCadernos'];
          document.querySelectorAll('.modal').forEach(m => {
              if (!staticModals.includes(m.id)) m.remove();
          });
          doc.querySelectorAll('.modal').forEach(m => {
              if (!staticModals.includes(m.id)) document.body.appendChild(m.cloneNode(true));
          });
      }

      function iniciarNavegacao(listaParadas) {
          const paradasFormatadas = listaParadas.map(p => encodeURIComponent(p)).join('/');
          const url = "https://www.google.com/maps/dir//" + paradasFormatadas;
          window.open(url, '_blank');
      }

      function iniciarMigracao() {
          document.getElementById('migracaoStartScreen').style.display = 'none';
          document.getElementById('migracaoProcessScreen').style.display = 'block';
          document.getElementById('iframeMigracao').src = '/caderno-entregas/migrar-coordenadas';
      }

      function fecharMigracao() {
          const iframe = document.getElementById('iframeMigracao');
          if (iframe.src !== "about:blank" && !iframe.src.endsWith("about:blank")) {
              window.location.reload();
          } else {
              bootstrap.Modal.getInstance(document.getElementById('migracaoModal')).hide();
          }
      }

      function handleClientInput(event, inputEl) {
          const containerItem = inputEl.closest('.entrega-item');
          if (!containerItem) return;

          const linkInput = containerItem.querySelector('.link-maps-input');
          const coordInput = containerItem.querySelector('.coord-input');
          const dropdown = inputEl.nextElementSibling;

          let val = inputEl.value;

          if (event && event.inputType && event.inputType.startsWith('insert') && val.trim() !== '') {
              let perfectMatch = clientNames.find(name => name.toLowerCase().startsWith(val.toLowerCase()));
              if (perfectMatch && perfectMatch.toLowerCase() !== val.toLowerCase()) {
                  const currentLength = val.length;
                  inputEl.value = perfectMatch;
                  inputEl.setSelectionRange(currentLength, perfectMatch.length);
                  val = inputEl.value;
              }
          }

          const searchVal = val.toLowerCase().trim();
          dropdown.innerHTML = '';

          if (!searchVal) {
              dropdown.style.display = 'none';
              if (linkInput) linkInput.value = '';
              if (coordInput) coordInput.value = '';
              return;
          }

          const matches = clientNames.filter(name => name.toLowerCase().includes(searchVal));

          if (matches.length > 0) {
              dropdown.style.display = 'block';
              matches.forEach(match => {
                  const item = document.createElement('div');
                  item.className = 'autocomplete-item';

                  const safeRegex = searchVal.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&');
                  const regex = new RegExp(\`(\${safeRegex})\`, "gi");
                  item.innerHTML = match.replace(regex, "<strong>$1</strong>");

                  item.onmousedown = function(e) {
                      e.preventDefault();
                      inputEl.value = match;
                      if (linkInput) linkInput.value = dictClientes[match].link || '';
                      if (coordInput) coordInput.value = dictClientes[match].coord || '';
                      dropdown.style.display = 'none';
                  };
                  dropdown.appendChild(item);
              });
          } else {
              dropdown.style.display = 'block';
              const novoItem = document.createElement('div');
              novoItem.className = 'autocomplete-item text-accent fw-bold';
              novoItem.innerHTML = \`<i class="fa-solid fa-plus-circle me-1"></i> Cadastrar cliente "<strong>\${val}</strong>"\`;
              novoItem.onmousedown = function(e) {
                  e.preventDefault();
                  inputEl.value = val;
                  if (linkInput) linkInput.value = '';
                  if (coordInput) coordInput.value = '';
                  dropdown.style.display = 'none';
              };
              dropdown.appendChild(novoItem);
          }

          if (dictClientes[val]) {
              if (linkInput) linkInput.value = dictClientes[val].link || '';
              if (coordInput) coordInput.value = dictClientes[val].coord || '';
          } else {
              if (linkInput) linkInput.value = '';
              if (coordInput) coordInput.value = '';
          }
      }

      function handleItemInput(event, inputEl) {
          const dropdown = inputEl.nextElementSibling;
          let val = inputEl.value;

          if (event && event.inputType && event.inputType.startsWith('insert') && val.trim() !== '') {
              let perfectMatch = arrayItensCatalogo.find(name => name.toLowerCase().startsWith(val.toLowerCase()));
              if (perfectMatch && perfectMatch.toLowerCase() !== val.toLowerCase()) {
                  const currentLength = val.length;
                  inputEl.value = perfectMatch;
                  inputEl.setSelectionRange(currentLength, perfectMatch.length);
                  val = inputEl.value;
              }
          }

          const searchVal = val.toLowerCase().trim();
          dropdown.innerHTML = '';

          if (!searchVal) {
              dropdown.style.display = 'none';
              return;
          }

          const matches = arrayItensCatalogo.filter(name => name.toLowerCase().includes(searchVal));

          if (matches.length > 0) {
              dropdown.style.display = 'block';
              matches.forEach(match => {
                  const item = document.createElement('div');
                  item.className = 'autocomplete-item';

                  const safeRegex = searchVal.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&');
                  const regex = new RegExp(\`(\${safeRegex})\`, "gi");
                  item.innerHTML = match.replace(regex, "<strong>$1</strong>");

                  item.onmousedown = function(e) {
                      e.preventDefault();
                      inputEl.value = match;
                      dropdown.style.display = 'none';
                  };
                  dropdown.appendChild(item);
              });
          } else {
              dropdown.style.display = 'block';
              const novoItem = document.createElement('div');
              novoItem.className = 'autocomplete-item text-accent fw-bold';
              novoItem.innerHTML = \`<i class="fa-solid fa-keyboard me-1"></i> Cadastrar novo item "<strong>\${val}</strong>"\`;
              novoItem.onmousedown = function(e) {
                  e.preventDefault();
                  inputEl.value = val;
                  dropdown.style.display = 'none';
              };
              dropdown.appendChild(novoItem);
          }
      }

      document.addEventListener('click', function(e) {
          document.querySelectorAll('.autocomplete-dropdown').forEach(d => {
              if (!d.contains(e.target) && e.target !== d.previousElementSibling) {
                  d.style.display = 'none';
              }
          });
      });

      function extrairCoordenadasAoColar(inputElement) {
          const container = inputElement.closest('.entrega-item') || inputElement.closest('form');
          if (!container) return;

          const inputCoords = container.querySelector('input[name="coordenadas"]') || container.querySelector('input[name="coordenadas_rota[]"]');
          if (!inputCoords) return;

          const url = inputElement.value;
          if (!url) return;

          let match = url.match(/!3d(-?\\d+\\.\\d+)!4d(-?\\d+\\.\\d+)/);
          if (!match) match = url.match(/query=(-?\\d+\\.\\d+),(-?\\d+\\.\\d+)/);
          if (!match) match = url.match(/@(-?\\d+\\.\\d+),(-?\\d+\\.\\d+)/);

          if (match && match.length >= 3) {
              inputCoords.value = match[1] + ", " + match[2];
              inputCoords.style.transition = "all 0.3s";
              inputCoords.style.backgroundColor = "rgba(8,192,104,0.15)";
              setTimeout(() => {
                  inputCoords.style.backgroundColor = "";
              }, 1500);
          }
      }

      function fecharModalCarregamentoSeguro() {
          const loadingModalEl = document.getElementById('modalProcessandoRota');
          if (loadingModalEl) {
              const modalLoading = bootstrap.Modal.getInstance(loadingModalEl);
              if (modalLoading) {
                  modalLoading.hide();
              }
              setTimeout(() => {
                  document.querySelectorAll('.modal-backdrop').forEach(el => el.remove());
                  document.body.classList.remove('modal-open');
                  document.body.style = '';
              }, 300);
          }
      }

      async function prepararSubmissaoSimples(event, form, titleMsg) {
          event.preventDefault();

          if (!form.checkValidity()) {
              form.reportValidity();
              return;
          }

          if (isSubmitting) return;

          limparMoedas(form);
          isSubmitting = true;

          let intervalProgress = null;

          const loadingModalEl = document.getElementById('modalProcessandoRota');
          const barraModal = document.getElementById('loadingModalBarra');
          const subModal = document.getElementById('loadingModalSub');
          const tituloModal = document.getElementById('loadingModalTitulo');

          const isProcessamentoRota = form.action.includes('/caderno-entregas/novo') ||
                                     form.action.includes('/caderno-entregas/editar/');

          const modalEl = form.closest('.modal');
          if (modalEl) {
              const modalAtual = bootstrap.Modal.getInstance(modalEl) ||
                                 bootstrap.Modal.getOrCreateInstance(modalEl);
              modalAtual.hide();
          }

          await new Promise(resolve => setTimeout(resolve, 300));

          if (isProcessamentoRota) {
              if (tituloModal) tituloModal.innerText = "Otimizando Rota...";
              if (subModal) subModal.innerText = "Consultando inteligência geográfica do Google Maps...";
              if (barraModal) barraModal.style.width = '15%';

              if (loadingModalEl) {
                  const modalLoading = bootstrap.Modal.getOrCreateInstance(loadingModalEl);
                  modalLoading.show();
              }

              let progresso = 15;
              intervalProgress = setInterval(() => {
                  if (progresso < 98) {
                      progresso += Math.floor(Math.random() * 8) + 2;

                      if (progresso > 98) progresso = 98;
                      if (barraModal) barraModal.style.width = progresso + '%';

                      if (progresso > 30 && progresso < 60 && subModal) {
                          subModal.innerText = "Consultando Google Maps API...";
                      }

                      if (progresso >= 60 && progresso < 85 && subModal) {
                          subModal.innerText = "Traçando rota inteligente e calculando tempos...";
                      }

                      if (progresso >= 85 && subModal) {
                          subModal.innerText = "Gerando caderno e salvando dados da cidade...";
                      }
                  }
              }, 400);
          } else {
              mostrarSkeletonGlobais();
          }

          try {
              const formData = new URLSearchParams();
              const fd = new FormData(form);

              for (const [key, value] of fd.entries()) {
                  formData.append(key, value);
              }

              const response = await fetch(form.action, {
                  method: form.method || 'POST',
                  headers: {
                      'Content-Type': 'application/x-www-form-urlencoded'
                  },
                  body: formData.toString()
              });

              if (intervalProgress) clearInterval(intervalProgress);
              if (barraModal && isProcessamentoRota) barraModal.style.width = '100%';
              if (subModal && isProcessamentoRota) subModal.innerText = "Finalizando processamento...";
              if (isProcessamentoRota) await new Promise(resolve => setTimeout(resolve, 350));

              const processarResposta = async () => {
                  if (response.ok) {
                      await new Promise(r => setTimeout(r, 200));

                      const freshResponse = await fetch(window.location.href);
                      const html = await freshResponse.text();

                      const parser = new DOMParser();
                      const doc = parser.parseFromString(html, 'text/html');

                      const oldContent = document.querySelector('.content');
                      const newContent = doc.querySelector('.content');

                      if (oldContent && newContent) {
                          oldContent.innerHTML = newContent.innerHTML;
                      }

                      atualizarModaisDinamicos(doc);
                      initParallaxHero();
                      form.reset();

                      const dynamicContainers = form.querySelectorAll('.container-entregas-dinamico .entrega-item:not(:first-child)');
                      dynamicContainers.forEach(el => el.remove());

                      const defaultImgMot = "https://ui-avatars.com/api/?name=Motorista&background=1f1f1f&color=08c068";
                      const defaultImgAju = "https://ui-avatars.com/api/?name=Ajudante&background=222&color=6c757d";

                      const fotoMotNovo = document.getElementById('fotoMotoristaNovo');
                      const fotoAjuNovo = document.getElementById('fotoAjudanteNovo');

                      if (fotoMotNovo) fotoMotNovo.src = defaultImgMot;
                      if (fotoAjuNovo) fotoAjuNovo.src = defaultImgAju;

                      const responseUrl = new URL(response.url);

                      if (responseUrl.searchParams.has('cadernoCriado')) {
                          const cadernoCriadoId = responseUrl.searchParams.get('cadernoCriado');

                          mostrarToast('sucesso', 'Sucesso!', 'Caderno criado e otimizado com sucesso.');

                          const btnImprimir = document.getElementById('btnImprimirNovoModal');
                          if (btnImprimir) {
                              btnImprimir.href = "/caderno-entregas/pdf/" + cadernoCriadoId;
                          }

                          const btnDisparar = document.getElementById('btnDispararNovoModal');
                          if (btnDisparar) {
                              btnDisparar.setAttribute('onclick', \`dispararMensagensNovoCaderno(\${cadernoCriadoId})\`);
                          }

                          setTimeout(() => {
                              const modalImp = bootstrap.Modal.getOrCreateInstance(document.getElementById('modalImprimirNovo'));
                              modalImp.show();
                          }, 150);

                      } else {
                          mostrarToast('sucesso', 'Concluído!', titleMsg);
                      }

                  } else {
                      mostrarToast('erro', 'Erro', 'Não foi possível salvar os dados no servidor.');
                  }
                  isSubmitting = false;
              };

              if (isProcessamentoRota && loadingModalEl) {
                  const modalLoading = bootstrap.Modal.getInstance(loadingModalEl);
                  if (modalLoading) {
                      loadingModalEl.addEventListener('hidden.bs.modal', function handler() {
                          loadingModalEl.removeEventListener('hidden.bs.modal', handler);
                          processarResposta();
                      });
                      modalLoading.hide();
                  } else {
                      processarResposta();
                  }
              } else {
                  ocultarSkeletonGlobais();
                  processarResposta();
              }

          } catch (err) {
              console.error(err);
              if (intervalProgress) clearInterval(intervalProgress);

              if (loadingModalEl) {
                  const modalLoading = bootstrap.Modal.getInstance(loadingModalEl);
                  if (modalLoading) modalLoading.hide();
              } else {
                  ocultarSkeletonGlobais();
              }

              mostrarToast('erro', 'Falha de Conexão', 'Verifique a sua internet e tente novamente.');
              isSubmitting = false;
          }
      }

      function addEntregaDinamica(containerId) {
          const container = document.getElementById(containerId);
          const html = \`
              <div class="row g-2 mb-3 entrega-item align-items-start border-custom p-3 rounded bg-custom-darker position-relative shadow-sm mx-1">
                  <input type="hidden" name="id[]" value="">
                  <input type="hidden" name="entrega_id[]" value="">
                  <input type="hidden" name="id_entrega[]" value="">

                  <input type="hidden" name="itens_pedido[]" class="hidden-itens">
                  <input type="hidden" name="quantidade[]" class="hidden-qtd">

                  <div class="col-12 col-md-5">
                      <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Cliente / Local</label>
                      <div class="autocomplete-container">
                          <input type="text" name="local[]" class="form-control form-control-sm client-input shadow-sm" oninput="handleClientInput(event, this)" onclick="handleClientInput(event, this)" placeholder="Digite o nome..." required autocomplete="off">
                          <div class="autocomplete-dropdown shadow-sm" style="display:none;"></div>
                      </div>
                  </div>
                  <div class="col-12 col-md-4">
                      <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Link do Maps</label>
                      <input type="url" name="link[]" class="form-control form-control-sm link-maps-input shadow-sm" placeholder="Cole o link aqui" oninput="extrairCoordenadasAoColar(this)">
                  </div>
                  <div class="col-12 col-md-3">
                      <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Coordenadas</label>
                      <input type="text" name="coordenadas_rota[]" class="form-control form-control-sm coord-input shadow-sm" placeholder="Lat, Lng">
                  </div>

                  <div class="col-12 col-md-8 mt-2">
                      <label class="form-label text-white fw-bold mb-1" style="font-size:0.75rem;"><i class="fa-solid fa-list-check text-muted me-1"></i> Itens do Pedido</label>
                      <div class="sub-itens-container bg-custom-dark p-2 rounded border-custom">
                          <div class="row g-1 mb-1 sub-item-row">
                              <div class="col-8">
                                  <div class="autocomplete-container">
                                      <input type="text" class="form-control form-control-sm sub-item-nome shadow-sm" placeholder="Item do Pedido" oninput="handleItemInput(event, this)" onclick="handleItemInput(event, this)" required autocomplete="off">
                                      <div class="autocomplete-dropdown shadow-sm" style="display:none;"></div>
                                  </div>
                              </div>
                              <div class="col-3">
                                  <input type="number" class="form-control form-control-sm sub-item-qtd shadow-sm" placeholder="Qtd" required>
                              </div>
                              <div class="col-1 text-end">
                                  <button type="button" class="btn btn-sm text-danger p-0 mt-1 shadow-sm" onclick="this.closest('.sub-item-row').remove();"><i class="fa-solid fa-minus-circle"></i></button>
                              </div>
                          </div>
                      </div>
                      <button type="button" class="btn btn-xs btn-link text-accent text-decoration-none p-0 mt-1 fw-bold" style="font-size:0.75rem;" onclick="addSubItemLinha(this)">
                          <i class="fa-solid fa-plus-circle me-1"></i> Adicionar outro item
                      </button>
                  </div>

                  <div class="col-12 col-md-4 mt-2">
                      <label class="form-label text-muted fw-bold mb-1" style="font-size:0.75rem;">Valor a Receber (Opcional)</label>
                      <div class="input-group input-group-sm shadow-sm">
                        <span class="input-group-text border-custom">R$</span>
                        <input type="text" name="valor_aberto[]" class="form-control mask-moeda" oninput="maskMoeda(this)" placeholder="0,00">
                      </div>
                  </div>
                  <button type="button" class="btn btn-sm btn-danger position-absolute d-flex align-items-center justify-content-center shadow" style="width: 24px; height: 24px; top: -10px; right: -10px; border-radius: 50%; padding: 0; z-index: 10;" onclick="this.closest('.entrega-item').remove();" title="Remover Local">
                      <i class="fa-solid fa-xmark"></i>
                  </button>
              </div>
          \`
          container.insertAdjacentHTML('beforeend', html);
          
          setTimeout(() => {
              if (container.lastElementChild) {
                  container.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
          }, 50);
      }

      async function importarPdfParaCaderno(inputEl, containerId, spinnerBodyId) {
          if (!inputEl.files || inputEl.files.length === 0) return;

          const container = document.getElementById(containerId);
          if (!container) return;

          const bodyId = spinnerBodyId || inputEl.closest('.modal-body')?.id || 'modalNovoBody';

          const formData = new FormData();
          for (let i = 0; i < inputEl.files.length; i++) {
              formData.append('pdfs', inputEl.files[i]);
          }

          mostrarSpinnerLocal(bodyId, 'Lendo PDF...');

          try {
              const response = await fetch('/caderno-entregas/ler-pdf', {
                  method: 'POST',
                  body: formData
              });
              const data = await response.json();

              if (!response.ok || !data.success) {
                  mostrarToast('erro', 'Erro na Leitura', data.message || 'Falha ao ler o PDF.');
                  return;
              }

              const pedidos = data.pedidos || [];
              if (pedidos.length === 0) {
                  mostrarToast('erro', 'Aviso', 'Nenhuma informação de pedido foi encontrada no PDF.');
                  return;
              }

              pedidos.forEach(pedido => {
                  // Reutiliza um bloco vazio se houver; caso contrário, cria um novo local
                  let cardAlvo = Array.from(container.querySelectorAll('.entrega-item')).find(el => {
                      const cliInput = el.querySelector('.client-input');
                      return cliInput && cliInput.value.trim() === '';
                  });

                  if (!cardAlvo) {
                      addEntregaDinamica(containerId);
                      cardAlvo = container.lastElementChild;
                  }

                  const cliInput = cardAlvo.querySelector('.client-input');
                  const linkInput = cardAlvo.querySelector('.link-maps-input');
                  const coordInput = cardAlvo.querySelector('.coord-input');
                  const valorInput = cardAlvo.querySelector('.mask-moeda');
                  const subItensContainer = cardAlvo.querySelector('.sub-itens-container');

                  if (cliInput && pedido.cliente) {
                      cliInput.value = pedido.cliente;
                  }

                  // Preenche Link/Coordenadas vindos do banco ou do dicionário local
                  const infoLocal = pedido.cliente && dictClientes[pedido.cliente] ? dictClientes[pedido.cliente] : null;
                  if (linkInput) linkInput.value = pedido.link_endereco || (infoLocal ? infoLocal.link : '') || '';
                  if (coordInput) coordInput.value = pedido.coordenadas || (infoLocal ? infoLocal.coord : '') || '';
                  if (valorInput) valorInput.value = pedido.valor_aberto || '';

                  // Preenche as linhas de itens do pedido
                  if (subItensContainer && Array.isArray(pedido.itens) && pedido.itens.length > 0) {
                      subItensContainer.innerHTML = '';
                      pedido.itens.forEach(item => {
                          const rowHtml = \`
                              <div class="row g-1 mb-1 sub-item-row">
                                  <div class="col-8">
                                      <div class="autocomplete-container">
                                          <input type="text" class="form-control form-control-sm sub-item-nome shadow-sm" placeholder="Item do Pedido" oninput="handleItemInput(event, this)" onclick="handleItemInput(event, this)" required autocomplete="off">
                                          <div class="autocomplete-dropdown shadow-sm" style="display:none;"></div>
                                      </div>
                                  </div>
                                  <div class="col-3">
                                      <input type="number" class="form-control form-control-sm sub-item-qtd shadow-sm" placeholder="Qtd" required>
                                  </div>
                                  <div class="col-1 text-end">
                                      <button type="button" class="btn btn-sm text-danger p-0 mt-1 shadow-sm" onclick="this.closest('.sub-item-row').remove();"><i class="fa-solid fa-minus-circle"></i></button>
                                  </div>
                              </div>
                          \`;
                          subItensContainer.insertAdjacentHTML('beforeend', rowHtml);
                          const novaRow = subItensContainer.lastElementChild;
                          novaRow.querySelector('.sub-item-nome').value = item.nome;
                          novaRow.querySelector('.sub-item-qtd').value = item.qtd;
                      });
                  }
              });

              const msg = pedidos.length === 1
                  ? \`Pedido preenchido automaticamente (\${pedidos[0].cliente || pedidos[0].arquivo}).\`
                  : \`\${pedidos.length} pedidos preenchidos automaticamente!\`;
              mostrarToast('sucesso', 'PDF Importado!', msg);
          } catch (err) {
              console.error('Erro ao importar PDF:', err);
              mostrarToast('erro', 'Falha de Conexão', 'Não foi possível processar o arquivo PDF.');
          } finally {
              inputEl.value = '';
              ocultarSpinnerLocal(bodyId);
          }
      }

      function addSubItemLinha(btn) {
          const container = btn.closest('.entrega-item').querySelector('.sub-itens-container');
          const html = \`
              <div class="row g-1 mb-1 sub-item-row">
                  <div class="col-8">
                      <div class="autocomplete-container">
                          <input type="text" class="form-control form-control-sm sub-item-nome shadow-sm" placeholder="Item do Pedido" oninput="handleItemInput(event, this)" onclick="handleItemInput(event, this)" required autocomplete="off">
                          <div class="autocomplete-dropdown shadow-sm" style="display:none;"></div>
                      </div>
                  </div>
                  <div class="col-3">
                      <input type="number" class="form-control form-control-sm sub-item-qtd shadow-sm" placeholder="Qtd" required>
                  </div>
                  <div class="col-1 text-end">
                      <button type="button" class="btn btn-sm text-danger p-0 mt-1 shadow-sm" onclick="this.closest('.sub-item-row').remove();"><i class="fa-solid fa-minus-circle"></i></button>
                  </div>
              </div>
          \`;
          container.insertAdjacentHTML('beforeend', html);
      }

      function maskMoeda(i) {
          let v = i.value.replace(/\\D/g,'');
          if(!v) { i.value = ''; return; }
          v = (v/100).toFixed(2) + '';
          v = v.replace(".", ",");
          v = v.replace(/(\\d)(?=(\\d{3})+(?!\\d))/g, "$1.");
          i.value = v;
      }

      function limparMoedas(form) {
          const inputs = form.querySelectorAll('.mask-moeda');
          inputs.forEach(i => {
              if(i.value) {
                  i.value = i.value.replace(/\\./g, '').replace(',', '.');
              }
          });

          const cards = form.querySelectorAll('.entrega-item');
          cards.forEach(card => {
              const rows = card.querySelectorAll('.sub-item-row');
              let combinedItens = [];
              let totalQtd = 0;

              rows.forEach(row => {
                  const nome = row.querySelector('.sub-item-nome').value.trim();
                  const qtd = parseInt(row.querySelector('.sub-item-qtd').value, 10) || 0;
                  if (nome) {
                      combinedItens.push(\`\${nome} (x\${qtd})\`);
                      totalQtd += qtd;
                  }
              });

              const hiddenItensInput = card.querySelector('.hidden-itens');
              const hiddenQtdInput = card.querySelector('.hidden-qtd');
              
              if (hiddenItensInput) hiddenItensInput.value = combinedItens.join(', ');
              if (hiddenQtdInput) hiddenQtdInput.value = totalQtd;
          });

          return true;
      }

      function initParallaxHero() {
        const contentEl = document.querySelector('.content');
        if (!contentEl) return;

        let ticking = false;
        const aplicarParallax = () => {
          ticking = false;
          const hero = contentEl.querySelector('.caderno-hero');
          const heroInner = contentEl.querySelector('.caderno-hero-inner');
          const heroBg = contentEl.querySelector('.caderno-hero-bg');
          if (!hero || !heroInner) return;

          if (window.innerWidth < 768) {
            heroInner.style.transform = '';
            heroInner.style.opacity = '';
            if (heroBg) heroBg.style.transform = '';
            return;
          }

          const scrollTop = contentEl.scrollTop;
          const heroHeight = hero.offsetHeight || 360;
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

      document.addEventListener('DOMContentLoaded', function () {
        const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
        tooltipTriggerList.forEach(function (tooltipTriggerEl) {
            new bootstrap.Tooltip(tooltipTriggerEl);
        });
        initParallaxHero();
      });
    </script>
    <script src="./script/checkLogin.js"></script>
  </body>
  </html>
  `;
}

module.exports = cadernoEntregasView;