// views/kanbanView.js
const menuLateral = require("./menuLateral");
const termosComponent = require("./termosComponent"); 

function kanbanView(usuario, colunas = [], espacoAtual = { nome: "Quadro Kanban", etiquetas: [] }, avisosExclusao = [], colaboradores = [], chapasStockly = []) {
  const user = usuario || { nome: "Usuário", tipo_usuario: "admin" };
  const menuHTML = menuLateral(user, "/espacos-trabalho");
  const termosHTML = termosComponent(usuario); 

  // Paleta de cores oficial
  const paletaCores = [
      '#08c068', '#0d6efd', '#dc3545', '#ffc107', '#6f42c1', '#fd7e14', '#20c997', '#6c757d',
      '#e83e8c', '#0dcaf0', '#198754', '#d63384', '#6610f2', '#ff8c00', '#00ced1', '#ff1493',
      '#4682b4', '#cd5c5c', '#8a2be2', '#32cd32', '#ff6347', '#40e0d0', '#da70d6', '#8b4513'
  ];

  const escapeHtmlAttr = (str) => {
      if (!str) return '';
      return String(str)
          .replace(/&/g, '&amp;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
  };
  
  // Ordena as colunas nativamente pela propriedade ordem antes de enviar para o cliente
  colunas.sort((a, b) => a.ordem - b.ordem);
  
  const colunasJsonStr = escapeHtmlAttr(JSON.stringify(colunas));
  const etiquetasJsonStr = escapeHtmlAttr(JSON.stringify(espacoAtual.etiquetas || []));
  const colaboradoresJsonStr = escapeHtmlAttr(JSON.stringify(colaboradores.map(c => ({nome: c.nome, foto: c.foto}))));
  const chapasJsonStr = escapeHtmlAttr(JSON.stringify(chapasStockly || []));
  const automacoesJsonStr = escapeHtmlAttr(JSON.stringify(espacoAtual.automacoes || {}));
  
  const optionsOperadoresHtml = (colaboradores || []).filter(c => c.tipo_usuario === 'producao').map(c => `<option value="${c.id}">${escapeHtmlAttr(c.nome)}</option>`).join('');

  const modalAvisoHtml = avisosExclusao.length > 0 ? `
  <div class="modal fade" id="modalAvisoExclusao" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content erp-modal shadow-lg border-0 bg-custom-darker">
              <div class="modal-header bg-warning text-dark border-0">
                  <h6 class="modal-title fw-bold"><i class="ph-fill ph-warning me-2"></i> Aviso de Limpeza Automática</h6>
                  <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
              </div>
              <div class="modal-body p-4 bg-custom-dark text-white">
                  <p style="font-size: 0.9rem;">Os seguintes cards atingiram o limite de tempo configurado e <strong class="text-warning">serão excluídos amanhã</strong>:</p>
                  <ul class="text-white-50 small mb-0">
                      ${avisosExclusao.map(aviso => `<li>${escapeHtmlAttr(aviso)}</li>`).join('')}
                  </ul>
              </div>
              <div class="modal-footer bg-custom-darker border-custom">
                  <button type="button" class="btn btn-sm btn-primary fw-bold text-dark w-100" data-bs-dismiss="modal">Estou Ciente</button>
              </div>
          </div>
      </div>
  </div>
  ` : '';

  // Modal: Filtros e Ordenação de Colunas
  const modalFiltrosOrdenacaoHtml = `
  <div class="modal fade" id="modalFiltrosOrdenacao" tabindex="-1">
      <div class="modal-dialog modal-dialog-centered modal-sm" style="max-width: 320px;">
          <div class="modal-content erp-modal shadow-lg border-0 bg-custom-darker">
              <div class="modal-header modal-header-dark border-custom py-3">
                  <h6 class="modal-title fw-bold text-white" style="font-size: 0.9rem;"><i class="ph-fill ph-funnel text-info me-2"></i> Filtros e Ordenação</h6>
                  <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
              </div>
              <div class="modal-body p-4 bg-custom-dark text-white">
                  
                  <h6 class="text-white-50 fw-bold mb-2" style="font-size: 0.75rem;"><i class="ph-fill ph-sort-ascending text-accent me-1"></i> Ordenar Todas as Colunas</h6>
                  <select class="form-select form-select-sm bg-custom-darker border-custom text-white shadow-sm mb-4" onchange="if(this.value){ window.ordenarTodasColunas(this.value); }">
                      <option value="" disabled selected>Escolha a ordenação...</option>
                      <option value="default">Padrão (Prazo e Prioridade)</option>
                      <option value="criacao_asc">Criação (Mais Antigos)</option>
                      <option value="criacao_desc">Criação (Mais Recentes)</option>
                      <option value="prazo_asc">Prazo (Crescente)</option>
                      <option value="prazo_desc">Prazo (Decrescente)</option>
                      <option value="etiqueta_asc">Etiquetas (Crescente A-Z)</option>
                      <option value="etiqueta_desc">Etiquetas (Decrescente Z-A)</option>
                  </select>

                  <h6 class="text-white-50 fw-bold mb-2" style="font-size: 0.75rem;"><i class="ph-fill ph-tag text-accent me-1"></i> Exibir Apenas Etiquetas</h6>
                  <div class="d-flex flex-column gap-1" style="max-height: 220px; overflow-y: auto;">
                      ${espacoAtual.etiquetas && espacoAtual.etiquetas.length > 0 ? espacoAtual.etiquetas.map(e => `
                      <label class="form-check cursor-pointer m-0 p-2 border border-custom rounded bg-custom-darker shadow-sm d-flex align-items-center hover-bg-custom">
                          <input class="form-check-input ms-0 me-2 mt-0 filtro-etiqueta-checkbox" type="checkbox" value="${e.id}" onchange="window.aplicarFiltroEtiquetas()">
                          <div class="rounded flex-shrink-0 me-2 shadow-sm" style="width: 12px; height: 12px; background-color: ${e.cor};"></div>
                          <span style="font-size: 0.8rem;" class="text-truncate fw-medium text-white">${escapeHtmlAttr(e.nome)}</span>
                      </label>
                      `).join('') : '<span class="text-white-50 small">Nenhuma etiqueta cadastrada no painel.</span>'}
                  </div>
                  
              </div>
              <div class="modal-footer modal-footer-dark border-custom d-flex flex-nowrap py-2">
                  <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white fw-bold" onclick="window.limparFiltrosEtiquetas()">Limpar Filtro</button>
                  <button type="button" class="btn btn-sm btn-primary w-100 text-dark fw-bold shadow-sm" data-bs-dismiss="modal">Concluir</button>
              </div>
          </div>
      </div>
  </div>
  `;

  // Modal: Exportação Dinâmica do Relatório (Com filtros de data e colunas)
  const modalExportacaoRelatorioHtml = `
  <div class="modal fade" id="modalExportacaoRelatorio" tabindex="-1">
      <div class="modal-dialog modal-dialog-centered" style="max-width: 400px;">
          <form id="formExportacao" class="modal-content erp-modal shadow-lg border-0 bg-custom-darker" action="/kanban/relatorio?espaco_id=${espacoAtual.id}" method="POST">
              <div class="modal-header modal-header-dark border-custom">
                  <h6 class="modal-title fw-bold text-white" style="font-size: 0.85rem;"><i class="ph-fill ph-download-simple text-success me-2"></i> Exportar Relatório</h6>
                  <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
              </div>
              <div class="modal-body p-4 bg-custom-dark text-white" style="max-height: 70vh; overflow-y: auto;">
                  
                  <h6 class="text-white-50 fw-bold mb-2" style="font-size: 0.75rem;"><i class="ph-fill ph-calendar-blank me-1"></i> 1. Período de Criação (Opcional)</h6>
                  <div class="row g-2 mb-4">
                      <div class="col-6">
                          <label class="form-label text-white-50 mb-1" style="font-size: 0.7rem;">De:</label>
                          <input type="date" name="data_inicio" class="form-control form-control-sm bg-custom-darker border-custom text-white shadow-sm" style="color-scheme: dark;">
                      </div>
                      <div class="col-6">
                          <label class="form-label text-white-50 mb-1" style="font-size: 0.7rem;">Para:</label>
                          <input type="date" name="data_fim" class="form-control form-control-sm bg-custom-darker border-custom text-white shadow-sm" style="color-scheme: dark;">
                      </div>
                  </div>

                  <h6 class="text-white-50 fw-bold mb-2" style="font-size: 0.75rem;"><i class="ph-fill ph-columns me-1"></i> 2. Colunas a Exportar</h6>
                  <div class="d-flex flex-column gap-1 mb-4">
                      ${colunas.length > 0 ? colunas.map(c => `
                      <label class="form-check cursor-pointer m-0 p-2 border border-custom rounded bg-custom-darker shadow-sm d-flex align-items-center hover-bg-custom">
                          <input class="form-check-input ms-0 me-2 mt-0" type="checkbox" name="colunas_selecionadas[]" value="${c.id}" checked>
                          <div class="rounded flex-shrink-0 me-2 shadow-sm" style="width: 12px; height: 12px; background-color: ${c.cor || '#08c068'};"></div>
                          <span style="font-size: 0.8rem;" class="text-truncate fw-medium">${escapeHtmlAttr(c.titulo)}</span>
                      </label>
                      `).join('') : '<span class="text-white-50 small">Nenhuma coluna disponível</span>'}
                  </div>

                  <h6 class="text-white-50 fw-bold mb-2" style="font-size: 0.75rem;"><i class="ph-fill ph-list-checks me-1"></i> 3. Informações do Card</h6>
                  <div class="d-flex flex-column gap-1">
                      <label class="form-check cursor-pointer m-0 p-2 border border-custom rounded bg-custom-darker shadow-sm d-flex align-items-center hover-bg-custom">
                          <input class="form-check-input ms-0 me-2 mt-0" type="checkbox" name="campos[]" value="titulo" checked> <span style="font-size: 0.8rem;">Título do Card</span>
                      </label>
                      <label class="form-check cursor-pointer m-0 p-2 border border-custom rounded bg-custom-darker shadow-sm d-flex align-items-center hover-bg-custom">
                          <input class="form-check-input ms-0 me-2 mt-0" type="checkbox" name="campos[]" value="prioridade" checked> <span style="font-size: 0.8rem;">Prioridade</span>
                      </label>
                      <label class="form-check cursor-pointer m-0 p-2 border border-custom rounded bg-custom-darker shadow-sm d-flex align-items-center hover-bg-custom">
                          <input class="form-check-input ms-0 me-2 mt-0" type="checkbox" name="campos[]" value="prazo" checked> <span style="font-size: 0.8rem;">Prazo de Conclusão</span>
                      </label>
                      <label class="form-check cursor-pointer m-0 p-2 border border-custom rounded bg-custom-darker shadow-sm d-flex align-items-center hover-bg-custom">
                          <input class="form-check-input ms-0 me-2 mt-0" type="checkbox" name="campos[]" value="data_criacao" checked> <span style="font-size: 0.8rem;">Data de Criação</span>
                      </label>
                      <label class="form-check cursor-pointer m-0 p-2 border border-custom rounded bg-custom-darker shadow-sm d-flex align-items-center hover-bg-custom">
                          <input class="form-check-input ms-0 me-2 mt-0" type="checkbox" name="campos[]" value="coluna" checked> <span style="font-size: 0.8rem;">Coluna Atual</span>
                      </label>
                      <label class="form-check cursor-pointer m-0 p-2 border border-custom rounded bg-custom-darker shadow-sm d-flex align-items-center hover-bg-custom">
                          <input class="form-check-input ms-0 me-2 mt-0" type="checkbox" name="campos[]" value="descricao" checked> <span style="font-size: 0.8rem;">Descrição</span>
                      </label>
                      <label class="form-check cursor-pointer m-0 p-2 border border-custom rounded bg-custom-darker shadow-sm d-flex align-items-center hover-bg-custom">
                          <input class="form-check-input ms-0 me-2 mt-0" type="checkbox" name="campos[]" value="etiquetas" checked> <span style="font-size: 0.8rem;">Etiquetas</span>
                      </label>
                      <label class="form-check cursor-pointer m-0 p-2 border border-custom rounded bg-custom-darker shadow-sm d-flex align-items-center hover-bg-custom" ${!espacoAtual.percas_ativo ? 'style="display:none;"' : ''}>
                          <input class="form-check-input ms-0 me-2 mt-0" type="checkbox" name="campos[]" value="percas_pintura" checked> <span style="font-size: 0.8rem;">Percas Pintura (Detalhado)</span>
                      </label>
                      <label class="form-check cursor-pointer m-0 p-2 border border-custom rounded bg-custom-darker shadow-sm d-flex align-items-center hover-bg-custom" ${!espacoAtual.percas_ativo ? 'style="display:none;"' : ''}>
                          <input class="form-check-input ms-0 me-2 mt-0" type="checkbox" name="campos[]" value="total_percas_pintura" checked> <span style="font-size: 0.8rem;" class="text-accent fw-bold">Total Percas Pintura</span>
                      </label>
                      <label class="form-check cursor-pointer m-0 p-2 border border-custom rounded bg-custom-darker shadow-sm d-flex align-items-center hover-bg-custom" ${!espacoAtual.percas_ativo ? 'style="display:none;"' : ''}>
                          <input class="form-check-input ms-0 me-2 mt-0" type="checkbox" name="campos[]" value="percas_corte" checked> <span style="font-size: 0.8rem;">Percas Corte (Detalhado)</span>
                      </label>
                      <label class="form-check cursor-pointer m-0 p-2 border border-custom rounded bg-custom-darker shadow-sm d-flex align-items-center hover-bg-custom" ${!espacoAtual.percas_ativo ? 'style="display:none;"' : ''}>
                          <input class="form-check-input ms-0 me-2 mt-0" type="checkbox" name="campos[]" value="total_percas_corte" checked> <span style="font-size: 0.8rem;" class="text-accent fw-bold">Total Percas Corte</span>
                      </label>
                  </div>
              </div>
              <div class="modal-footer modal-footer-dark border-custom d-flex flex-nowrap">
                  <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
                  <button type="button" class="btn btn-sm btn-success fw-bold w-100 shadow-sm" onclick="window.ignorarSkeletonMenu = true; document.getElementById('formExportacao').submit(); bootstrap.Modal.getInstance(document.getElementById('modalExportacaoRelatorio')).hide(); window.mostrarToast('sucesso', 'Download Iniciado', 'O seu relatório está a ser gerado.');"><i class="ph-fill ph-file-csv me-1"></i> Gerar Relatório</button>
              </div>
          </form>
      </div>
  </div>
  `;

  // Modal: Configuração individual de exclusão de uma coluna
  const modalExclusaoColunaHtml = `
  <div class="modal fade" id="modalExclusaoColuna" tabindex="-1">
      <div class="modal-dialog modal-dialog-centered modal-sm" style="max-width: 320px;">
          <form id="formExclusaoColuna" class="modal-content erp-modal shadow-lg border-0 bg-custom-darker" onsubmit="salvarExclusaoColunaUnica(event, this)">
              <div class="modal-header modal-header-dark border-custom">
                  <h6 class="modal-title fw-bold text-white" style="font-size: 0.85rem;"><i class="ph-fill ph-clock-counter-clockwise text-accent me-2"></i> Limpeza Manual</h6>
                  <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
              </div>
              <div class="modal-body p-4 bg-custom-dark text-center">
                  <input type="hidden" id="configExclusaoColId" name="colId">
                  <p class="text-white-50 mb-3" style="font-size: 0.8rem; line-height: 1.4;">Excluir os cards desta coluna a partir de quantos dias de criação?</p>
                  
                  <div class="input-group input-group-sm shadow-sm mx-auto" style="width: 140px;">
                      <span class="input-group-text bg-custom-darker border-custom text-muted"><i class="ph-fill ph-calendar-x"></i></span>
                      <input type="number" id="configExclusaoColDias" name="dias" class="form-control bg-custom-darker border-custom text-white fw-bold text-center" min="1" placeholder="Ex: 10">
                      <span class="input-group-text bg-custom-darker border-custom text-muted px-2">dias</span>
                  </div>
              </div>
              <div class="modal-footer modal-footer-dark border-custom d-flex flex-nowrap">
                  <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
                  <button type="submit" class="btn btn-sm btn-danger fw-bold w-100 shadow-sm"><i class="ph-fill ph-trash me-1"></i> Excluir</button>
              </div>
          </form>
      </div>
  </div>
  `;

  // Modal de Exclusão Automática (Background Geral)
  const modalExclusaoAutomaticaHtml = `
  <div class="modal fade" id="modalExclusaoAutomatica" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered modal-sm" style="max-width: 380px;">
          <form id="formExclusaoAutomatica" class="modal-content erp-modal shadow-lg border-0 bg-custom-darker" onsubmit="salvarExclusaoAutomatica(event, this)">
              <div class="modal-header modal-header-dark border-custom">
                  <h6 class="modal-title fw-bold text-white"><i class="ph-fill ph-clock-counter-clockwise text-accent me-2"></i> Regras de Exclusão</h6>
                  <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
              </div>
              <div class="modal-body p-3 bg-custom-dark">
                  <p class="text-white-50 mb-3 text-center" style="font-size: 0.8rem; line-height: 1.4;">Ative e defina a quantidade de dias para os cards serem excluídos de cada coluna automaticamente pelo sistema.</p>
                  
                  <div class="d-flex flex-column gap-2">
                  ${colunas.map(c => {
                      const hasRule = c.dias_exclusao && c.dias_exclusao > 0;
                      const numCards = c.cards ? c.cards.length : 0;
                      return `
                      <div class="p-2 border border-custom rounded bg-custom-darker d-flex flex-column gap-2 shadow-sm">
                          <div class="d-flex align-items-center justify-content-between overflow-hidden w-100">
                              <div class="form-check form-switch mb-0 d-flex align-items-center gap-2" style="padding-left: 0;">
                                  <input class="form-check-input cursor-pointer m-0 border-custom shadow-sm" type="checkbox" id="chk_col_${c.id}" ${hasRule ? 'checked' : ''} onchange="toggleDiasExclusao('${c.id}', this.checked)" style="width: 32px; height: 16px;">
                                  <label class="form-check-label d-flex align-items-center gap-2 m-0 cursor-pointer" for="chk_col_${c.id}">
                                      <div class="rounded shadow-sm flex-shrink-0" style="width: 14px; height: 14px; background-color: ${c.cor || '#08c068'}; mt-1"></div>
                                      <span class="text-white fw-medium text-truncate" style="font-size:0.85rem;" title="${escapeHtmlAttr(c.titulo)}">${escapeHtmlAttr(c.titulo)}</span>
                                  </label>
                              </div>
                              <span class="badge bg-custom-dark border-custom flex-shrink-0" style="font-size: 0.65rem;">${numCards} <i class="ph-fill ph-stack ms-1"></i></span>
                          </div>
                          <div class="input-group input-group-sm shadow-sm" style="width: 100%;">
                              <span class="input-group-text bg-custom-darker border-custom text-muted"><i class="ph-fill ph-calendar-x"></i></span>
                              <input type="number" name="col_${c.id}" id="input_col_${c.id}" class="form-control bg-custom-darker border-custom text-white fw-bold" value="${hasRule ? c.dias_exclusao : ''}" min="1" ${hasRule ? '' : 'disabled'} placeholder="Desativado" style="text-align: left;">
                              <span class="input-group-text bg-custom-darker border-custom text-muted px-2">dias</span>
                          </div>
                      </div>
                      `;
                  }).join('')}
                  </div>
                  ${colunas.length === 0 ? '<p class="text-white-50 small mb-0 text-center">Nenhuma coluna criada no painel.</p>' : ''}
              </div>
              <div class="modal-footer modal-footer-dark border-custom d-flex flex-nowrap">
                  <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
                  <button type="submit" class="btn btn-sm btn-primary text-dark fw-bold w-100 shadow-sm"><i class="ph-fill ph-floppy-disk me-1"></i> Salvar Regras</button>
              </div>
          </form>
      </div>
  </div>
  `;

  // Modal: Automações do Workspace
  // Modal: Automações do Workspace
  const modalAutomacoesHtml = `
  <div class="modal fade" id="modalAutomacoesKanban" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable" style="max-width: 560px;">
          <form id="formAutomacoesKanban" class="modal-content erp-modal shadow-lg border-0 bg-custom-darker" onsubmit="window.salvarAutomacoesWorkspace(event)">
              <div class="modal-header modal-header-dark border-custom py-3">
                  <h6 class="modal-title fw-bold text-white" style="font-size: 0.92rem;">
                      <i class="ph-fill ph-lightning text-warning me-2"></i> Automações do Workspace
                  </h6>
                  <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
              </div>
              <div class="modal-body p-3 bg-custom-dark text-white">
                  <p class="text-white-50 mb-3" style="font-size: 0.78rem; line-height: 1.4;">
                      Escolha uma automação abaixo e clique em <strong>Adicionar</strong>. As regras salvas rodam automaticamente para todos neste workspace.
                  </p>

                  <div class="p-2 border border-custom rounded bg-custom-darker shadow-sm mb-3">
                      <label class="form-label text-white-50 fw-bold mb-1" style="font-size: 0.72rem;">Nova automação</label>
                      <div class="d-flex gap-2">
                          <select id="selectTipoNovaAutomacao" class="form-select form-select-sm bg-custom-dark border-custom text-white">
                              <option value="concluir_ao_mover">Concluir card automaticamente ao mover para coluna(s)</option>
                              <option value="reabrir_ao_sair">Reabrir card concluído ao sair da(s) coluna(s) de conclusão</option>
                              <option value="mover_ao_concluir">Mover card para uma coluna ao marcar como concluído</option>
                              <option value="etiqueta_ao_mover">Aplicar etiqueta ao mover card para uma coluna</option>
                              <option value="prioridade_ao_mover">Alterar prioridade ao mover card para uma coluna</option>
                              <option value="prioridade_alta_prazo">Elevar para prioridade Alta pelo prazo</option>
                          </select>
                          <button type="button" class="btn btn-sm btn-primary text-dark fw-bold flex-shrink-0 px-3" onclick="window.adicionarRegraAutomacao()">
                              <i class="ph-bold ph-plus me-1"></i> Adicionar
                          </button>
                      </div>
                  </div>

                  <div id="listaRegrasAutomacao" class="d-flex flex-column gap-2"></div>
              </div>
              <div class="modal-footer modal-footer-dark border-custom d-flex flex-nowrap py-2">
                  <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
                  <button type="submit" id="btnSalvarAutomacoes" class="btn btn-sm btn-primary text-dark fw-bold w-100 shadow-sm">
                      <i class="ph-fill ph-floppy-disk me-1"></i> Salvar Automações
                  </button>
              </div>
          </form>
      </div>
  </div>
  `;

  // Modal para Transferência entre Workspaces
  const modalTransferirCardHtml = `
  <div class="modal fade" id="modalTransferirCard" tabindex="-1" style="z-index: 2080;">
      <div class="modal-dialog modal-dialog-centered modal-sm">
          <div class="modal-content erp-modal shadow-lg border-0 bg-custom-darker">
              <div class="modal-header modal-header-dark border-custom py-2 px-3">
                  <h6 class="modal-title fw-bold text-white" style="font-size: 0.9rem;"><i class="ph-fill ph-share-network text-warning me-2"></i> Transferir Card</h6>
                  <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
              </div>
              <div class="modal-body p-3 bg-custom-dark">
                  <p class="text-white-50 mb-3" style="font-size: 0.75rem;">Mova este card e os seus anexos para outro Workspace.</p>
                  
                  <div class="mb-2">
                      <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Workspace Destino</label>
                      <select id="selectTransferWorkspace" class="form-select form-select-sm bg-custom-darker border-custom text-white shadow-sm" onchange="carregarColunasTransferencia(this.value)">
                          <option value="">Carregando...</option>
                      </select>
                  </div>
                  
                  <div class="mb-4">
                          <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Coluna Destino</label>
                          <select id="selectTransferColuna" class="form-select form-select-sm bg-custom-darker border-custom text-white shadow-sm" disabled>
                              <option value="">Selecione um Workspace primeiro</option>
                          </select>
                  </div>
                  
                  <button class="btn btn-sm btn-warning w-100 fw-bold shadow-sm py-2" onclick="executarTransferenciaCard()"><i class="ph-fill ph-paper-plane-tilt me-1"></i> Confirmar Transferência</button>
              </div>
          </div>
      </div>
  </div>
  `;

  return `
  <!DOCTYPE html>
  <html lang="pt-BR">
  <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
      <title>${espacoAtual.nome} - Kanban | Ecoflow</title>
      <link rel="icon" type="image/x-icon" href="/img/favicon.ico">
      <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
      <!-- FONT AWESOME MANTIDO PARA GARANTIR COMPATIBILIDADE SE ALGUM MÓDULO NÃO TIVER SIDO ATUALIZADO -->
      <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
      <script src="https://unpkg.com/@phosphor-icons/web"></script>
      <style>
          /* Scrollbars Globais */
          ::-webkit-scrollbar { width: 6px; height: 6px; }
          ::-webkit-scrollbar-track { background: transparent; }
          ::-webkit-scrollbar-thumb { background: rgba(8, 192, 104, 0.3); border-radius: 10px; }
          ::-webkit-scrollbar-thumb:hover { background: rgba(8, 192, 104, 0.7); }
          html, body, .content, .kanban-cards-container, .modal-body, .offcanvas-body { scrollbar-width: thin; scrollbar-color: rgba(8, 192, 104, 0.3) transparent; }

          /* TEMA ESCURO GLOBAL */
          :root {
              --bg-color: #151515;
              --surface-color: #1f1f1f;
              --verde-ecoflow: #08c068;
              --verde-hover: #06a056;
          }

          body { display: flex; height: 100vh; margin: 0; background-color: var(--bg-color); color: #e0e0e0; font-family: 'Segoe UI', sans-serif; overflow: hidden; transition: background-color 0.3s ease; }
          
          .sidebar { width: 240px; background-color: var(--surface-color); border-right: 1px solid rgba(255,255,255,0.05); color: white; padding: 20px; display: flex; flex-direction: column; transition: background-color 0.3s ease, border-color 0.3s ease; z-index: 1040; }
          .content { flex: 1; min-height: 0; padding: 12px 14px 6px 14px; overflow: hidden; display: flex; flex-direction: column; background-color: var(--bg-color); transition: background-color 0.3s ease; position: relative; }
          
          .bg-custom-dark { background-color: #2a2a2a !important; transition: background-color 0.3s ease; }
          .bg-custom-darker { background-color: #222222 !important; transition: background-color 0.3s ease; }
          .border-custom { border-color: rgba(255,255,255,0.08) !important; border-width: 1px; transition: border-color 0.3s ease; }
          .text-accent { color: var(--verde-ecoflow) !important; }
          .hover-bg-custom:hover { background-color: rgba(255,255,255,0.05); }
          .cursor-pointer { cursor: pointer !important; }

          .btn-primary { background-color: var(--verde-ecoflow); border-color: var(--verde-ecoflow); color: #1f1f1f; }
          .btn-primary:hover { background-color: var(--verde-hover) !important; border-color: var(--verde-hover) !important; color: #1f1f1f !important; }
          
          /* Correção do Botão Verde de Download no Tema Claro/Escuro */
          body.theme-light .btn-outline-success { color: #198754 !important; border-color: #198754 !important; }
          body.theme-light .btn-outline-success:hover { color: #fff !important; background-color: #198754 !important; }
          .btn-outline-success:hover { color: #fff !important; background-color: #198754 !important; border-color: #198754 !important; }

          /* Modais ERP */
          .erp-modal { border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); background-color: #2a2a2a; color: #fff; box-shadow: 0 10px 30px rgba(0,0,0,0.5); transition: background-color 0.3s ease, border-color 0.3s ease; }
          .modal-header-dark { background-color: #151515; border-bottom: 1px solid rgba(255,255,255,0.05); transition: background-color 0.3s ease, border-color 0.3s ease; }
          .modal-footer-dark { background-color: #151515; border-top: 1px solid rgba(255,255,255,0.05); transition: background-color 0.3s ease, border-color 0.3s ease; }

          /* Animação Scale X + Scale Y Reveal nos menus suspensos */
          @keyframes kanbanDropdownScaleXY {
              0% {
                  opacity: 0;
                  transform: scaleX(0.25) scaleY(0.06);
              }
              45% {
                  opacity: 1;
                  transform: scaleX(1.03) scaleY(0.24);
              }
              100% {
                  opacity: 1;
                  transform: scaleX(1) scaleY(1);
              }
          }
          .content .dropdown-menu.show,
          #modalCardDetalhes .dropdown-menu.show,
          #searchResultsKanban:not(.d-none) {
              transform-origin: top left;
              will-change: transform, opacity;
              animation: kanbanDropdownScaleXY 0.32s cubic-bezier(0.22, 1, 0.36, 1) both !important;
          }
          .content .dropdown-menu.show[data-popper-placement="bottom-end"],
          .content .dropdown-menu.show.dropdown-menu-end,
          #modalCardDetalhes .dropdown-menu.show[data-popper-placement="bottom-end"],
          #modalCardDetalhes .dropdown-menu.show.dropdown-menu-end {
              transform-origin: top right;
          }
          .content .dropdown-menu.show[data-popper-placement^="top"],
          #modalCardDetalhes .dropdown-menu.show[data-popper-placement^="top"] {
              transform-origin: bottom left;
          }
          .content .dropdown-menu.show[data-popper-placement="top-end"],
          #modalCardDetalhes .dropdown-menu.show[data-popper-placement="top-end"] {
              transform-origin: bottom right;
          }
          .content .dropdown-menu.show[data-popper-placement^="right"],
          #modalCardDetalhes .dropdown-menu.show[data-popper-placement^="right"] {
              transform-origin: left top;
          }
          .content .dropdown-menu.show[data-popper-placement^="left"],
          #modalCardDetalhes .dropdown-menu.show[data-popper-placement^="left"] {
              transform-origin: right top;
          }
          #searchResultsKanban:not(.d-none) {
              transform-origin: top center;
          }

          /* Animação Rubber Band suave estilo Apple nos modais (sem desfoque) */
          @keyframes kanbanModalRubberBand {
              0% {
                  opacity: 0;
                  transform: translate3d(0, 8px, 0) scale3d(0.95, 0.95, 1);
              }
              48% {
                  opacity: 1;
                  transform: translate3d(0, 0, 0) scale3d(1.016, 0.992, 1);
              }
              74% {
                  transform: translate3d(0, 0, 0) scale3d(0.996, 1.004, 1);
              }
              100% {
                  opacity: 1;
                  transform: translate3d(0, 0, 0) scale3d(1, 1, 1);
              }
          }
          .modal.fade {
              transition: opacity 0.16s ease-out !important;
          }
          .modal.fade .modal-dialog {
              transform: none !important;
              transition: none !important;
          }
          .modal.show .modal-content.kanban-rubber-in {
              will-change: transform, opacity;
              animation: kanbanModalRubberBand 0.36s cubic-bezier(0.22, 1, 0.36, 1) both !important;
          }
          .kanban-card.kanban-card-rubber-in {
              will-change: transform, opacity;
              animation: kanbanModalRubberBand 0.36s cubic-bezier(0.22, 1, 0.36, 1) both !important;
          }
          .modal-backdrop.fade {
              transition: opacity 0.2s linear !important;
          }

          /* KANBAN BOARD & SNAPPING */
          .kanban-wrapper { flex: 1 1 auto; min-height: 0; overflow: hidden; position: relative; margin-top: 10px; z-index: 1; }
          /* Barra Superior do Kanban sem quebra/desalinhamento */
          .kanban-top-bar {
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 10px;
              flex-wrap: nowrap;
              width: 100%;
          }
          .kanban-top-left {
              display: flex;
              align-items: center;
              gap: 10px;
              min-width: 0;
              flex-shrink: 1;
          }
          .kanban-top-search {
              flex: 1 1 220px;
              max-width: 320px;
              min-width: 165px;
              position: relative;
          }
          .kanban-top-actions {
              display: flex;
              align-items: center;
              justify-content: flex-end;
              gap: 6px;
              flex-wrap: nowrap;
              flex-shrink: 0;
          }
          .kanban-top-actions .btn-sm {
              height: 31px;
              display: inline-flex;
              align-items: center;
              justify-content: center;
          }
          #kanbanMonthPicker {
              width: auto;
              min-width: 162px;
              height: 31px;
              color-scheme: dark;
              padding: 0 8px;
              font-size: 0.75rem;
              line-height: 29px;
          }
          #kanbanMonthPicker::-webkit-calendar-picker-indicator {
              margin-left: 4px;
              cursor: pointer;
          }
          .kanban-zoom-group .btn:disabled {
              opacity: 0.35;
              pointer-events: none;
          }

          @media (max-width: 1199.98px) {
              .kanban-top-bar {
                  flex-wrap: wrap;
              }
              .kanban-top-left {
                  order: 1;
                  flex: 1 1 auto;
              }
              .kanban-top-actions {
                  order: 2;
                  flex-wrap: wrap;
              }
              .kanban-top-search {
                  order: 3;
                  flex: 1 1 100%;
                  max-width: 100%;
              }
          }

          .kanban-board { 
              --kanban-zoom: 1;
              display: flex; gap: 0px; align-items: flex-start; height: 100%; 
              overflow-x: auto; padding-bottom: 6px;
              -webkit-overflow-scrolling: touch;
              cursor: grab;
              scrollbar-width: thin; scrollbar-color: rgba(8, 192, 104, 0.3) transparent;
          }
          .kanban-board:active { cursor: grabbing; }
          
          .kanban-column {
              background-color: #222;
              border: none;
              border-right: 1px dotted rgba(255,255,255,0.22);
              border-radius: 0px;
              width: calc(305px * var(--kanban-zoom, 1));
              min-width: calc(305px * var(--kanban-zoom, 1));
              max-height: 100%;
              display: flex;
              flex-direction: column;
              box-shadow: none; 
              transition: width 0.2s ease, min-width 0.2s ease, background-color 0.3s ease, border-color 0.3s ease;
              cursor: default;
              margin-right: 0px;
          }
          .kanban-column:last-child {
              border-right: none;
          }
          .kanban-header {
              position: relative;
              padding: calc(4px * var(--kanban-zoom, 1)) calc(22px * var(--kanban-zoom, 1)) calc(4px * var(--kanban-zoom, 1)) calc(10px * var(--kanban-zoom, 1));
              min-height: calc(34px * var(--kanban-zoom, 1));
              font-weight: 600;
              background-color: transparent;
              border: none;
              border-radius: 0px;
              color: white;
              margin-bottom: 4px;
              transition: padding 0.2s ease, min-height 0.2s ease;
          }
          .kanban-header::before {
              content: "";
              position: absolute;
              top: 0;
              left: 0;
              right: 5px;
              bottom: 0;
              background-color: #1c1c1c;
              background-image:
                  linear-gradient(to bottom, var(--col-color, #08c068) 0, var(--col-color, #08c068) 3px, transparent 3px),
                  linear-gradient(var(--col-header-bg, rgba(8, 192, 104, 0.24)), var(--col-header-bg, rgba(8, 192, 104, 0.24)));
              clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%);
              z-index: 0;
              pointer-events: none;
              transition: background-color 0.3s ease;
          }
          .kanban-header .column-title-inline,
          .kanban-header > div > span.fw-bold {
              font-size: max(0.7rem, calc(0.84rem * var(--kanban-zoom, 1))) !important;
              line-height: 1.15;
          }
          .kanban-header .btn-link {
              padding-top: 0 !important;
              padding-bottom: 0 !important;
              line-height: 1;
          }
          .kanban-board.kanban-zoom-compact .kanban-header .gap-2 {
              gap: 4px !important;
          }
          .kanban-board.kanban-zoom-compact .kanban-header .btn {
              padding: 0 2px !important;
          }
          
          .column-title-inline { transition: background 0.2s; border-radius: 4px; padding: 2px 4px; margin-left: -4px; outline: none; cursor: text; }
          .column-title-inline:focus { background-color: rgba(255,255,255,0.1); }
          .column-title-inline[contenteditable]:empty::before { content: "Título..."; color: rgba(255,255,255,0.3); }

          .kanban-cards-container {
              padding: 5px;
              flex-grow: 1;
              overflow-y: auto;
              min-height: 100px;
          }

          .color-square {
              width: 26px; height: 26px; border-radius: 6px; cursor: pointer;
              box-shadow: inset 0 0 0 1px rgba(0,0,0,0.2);
              transition: transform 0.2s, box-shadow 0.2s;
              display: inline-block;
          }
          .color-square:hover { transform: scale(1.1); box-shadow: 0 0 5px rgba(255,255,255,0.5); }
          .color-square.active { box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--verde-ecoflow); transform: scale(1.1); }
          .dropdown-toggle.hide-caret::after { display: none; } 

          .kanban-card {
              background-color: #2a2a2a;
              border: 1px solid rgba(255,255,255,0.08);
              border-radius: 0px;
              padding: calc(12px * var(--kanban-zoom, 1));
              margin-bottom: calc(12px * var(--kanban-zoom, 1));
              cursor: pointer;
              border-left: max(3px, calc(5px * var(--kanban-zoom, 1))) solid var(--verde-ecoflow);
              color: #fff;
              transition: transform 0.2s cubic-bezier(0.25, 0.8, 0.25, 1), box-shadow 0.2s ease, opacity 0.3s, border-left-color 0.3s ease, background-color 0.3s ease, padding 0.2s ease;
              box-shadow: 0 2px 5px rgba(0,0,0,0.2);
              touch-action: manipulation;
          }
          .kanban-card .card-title-board {
              font-size: max(0.68rem, calc(0.85rem * var(--kanban-zoom, 1))) !important;
              line-height: 1.3;
          }
          .kanban-card .preview-html,
          .kanban-card .preview-html * {
              font-size: max(0.64rem, calc(0.8rem * var(--kanban-zoom, 1))) !important;
          }
          .kanban-card .anexo-cover {
              height: calc(100px * var(--kanban-zoom, 1));
          }
          .kanban-card .badge {
              font-size: max(0.56rem, calc(0.68rem * var(--kanban-zoom, 1))) !important;
          }
          .kanban-card:hover { box-shadow: 0 6px 12px rgba(0,0,0,0.3); background-color: #2d2d2d; }
          .kanban-card:active:not(.sortable-chosen):not(.sortable-drag) { transform: scale(0.985); }

          /* Animação suave de entrada ao carregar o Kanban */
          @keyframes kanbanHeaderEnter {
              from {
                  opacity: 0;
                  transform: translate3d(0, -12px, 0);
              }
              to {
                  opacity: 1;
                  transform: none;
              }
          }
          @keyframes kanbanColEnter {
              from {
                  opacity: 0;
                  transform: translate3d(0, 18px, 0) scale(0.985);
              }
              to {
                  opacity: 1;
                  transform: none;
              }
          }
          @keyframes kanbanBgFadeIn {
              from { opacity: 0; }
              to { opacity: 1; }
          }
          #kanban-top-header {
              animation: kanbanHeaderEnter 0.42s cubic-bezier(0.22, 1, 0.36, 1) backwards;
          }
          .kanban-column.kanban-col-enter {
              animation: kanbanColEnter 0.46s cubic-bezier(0.22, 1, 0.36, 1) var(--enter-delay, 0ms) backwards;
          }
          body.has-wallpaper .kanban-wallpaper-bg {
              animation: kanbanBgFadeIn 0.6s ease both;
          }

         /* Avatares de usuários que alteraram o card (lado oposto das etiquetas) */
          .card-editors-avatars {
              display: inline-flex;
              align-items: center;
              flex-shrink: 0;
              position: relative;
              isolation: isolate;
          }
          .card-editor-avatar {
              width: max(18px, calc(22px * var(--kanban-zoom, 1)));
              height: max(18px, calc(22px * var(--kanban-zoom, 1)));
              border-radius: 50%;
              object-fit: cover;
              border: 2px solid #2a2a2a;
              background-color: #1f1f1f;
              position: relative;
              transition: transform 0.16s ease, border-color 0.3s ease;
          }
          .card-editor-avatar:hover {
              transform: translateY(-2px) scale(1.1);
              z-index: 20 !important;
          }
          .card-editor-extra {
              width: max(18px, calc(22px * var(--kanban-zoom, 1)));
              height: max(18px, calc(22px * var(--kanban-zoom, 1)));
              border-radius: 50%;
              border: 2px solid #2a2a2a;
              background-color: #1f1f1f;
              color: #08c068;
              font-size: max(0.5rem, calc(0.58rem * var(--kanban-zoom, 1)));
              font-weight: 700;
              display: inline-flex;
              align-items: center;
              justify-content: center;
              margin-left: -7px;
              position: relative;
              z-index: 0;
          }
          .kanban-card.sortable-ghost { opacity: 0.5; }

          .card-completed { opacity: 0.6; }
          .card-completed .card-title-board { text-decoration: line-through; color: rgba(255,255,255,0.5); }

          @keyframes pulseRed {
              0% { border-color: rgba(255,255,255,0.08); box-shadow: 0 2px 5px rgba(0,0,0,0.2); }
              50% { border-color: rgba(220,53,69,0.5); box-shadow: 0 0 10px rgba(220,53,69,0.3); background-color: rgba(220,53,69,0.05); }
              100% { border-color: rgba(255,255,255,0.08); box-shadow: 0 2px 5px rgba(0,0,0,0.2); }
          }
          .card-prioridade-alta {
              animation: pulseRed 2s infinite ease-in-out;
          }
          
          .preview-html {
              display: -webkit-box;
              -webkit-line-clamp: 3;
              -webkit-box-orient: vertical;
              overflow: hidden;
              font-size: 0.8rem;
              line-height: 1.4;
              color: rgba(255,255,255,0.7);
          }
          .preview-html * { background-color: transparent !important; color: inherit !important; margin-bottom: 0px !important; font-size: 0.8rem !important; }
          .preview-html ul { padding-left: 18px; margin-bottom: 0; }
          
          /* Melhoria Visual para Links */
          .preview-html a, .card-desc-modal a { 
              color: var(--verde-ecoflow) !important; 
              text-decoration: underline !important; 
              pointer-events: auto !important; 
              position: relative; 
              z-index: 10; 
              cursor: pointer !important;
              transition: background-color 0.2s;
          }
          .preview-html a:hover, .card-desc-modal a:hover {
              color: #fff !important;
              background-color: rgba(8, 192, 104, 0.2) !important;
              border-radius: 2px;
          }

          .card-title-modal { font-size: 1.25rem; font-weight: 700; outline: none; border-radius: 4px; padding: 4px; transition: background 0.2s; width: 100%; border: 1px solid transparent; }
          .card-title-modal:focus { background-color: rgba(255,255,255,0.05); border-color: rgba(255,255,255,0.1); }
          .card-title-modal[contenteditable]:empty::before { content: "Título da Tarefa..."; color: rgba(255,255,255,0.3); }

          .card-desc-container { position: relative; }
          .rich-text-toolbar {
              display: none; gap: 4px; background: #1f1f1f; border: 1px solid rgba(255,255,255,0.1);
              padding: 4px; border-radius: 6px; margin-bottom: 5px; box-shadow: 0 2px 8px rgba(0,0,0,0.4);
          }
          .card-desc-container:focus-within .rich-text-toolbar { display: flex; }
          .rich-text-toolbar button { background: transparent; border: none; color: rgba(255,255,255,0.6); cursor: pointer; border-radius: 4px; padding: 3px 8px; font-size: 0.8rem; }
          .rich-text-toolbar button:hover { background: rgba(255,255,255,0.1); color: #fff; }

          .card-desc-modal { 
              font-size: 0.9rem; color: rgba(255,255,255,0.8); outline: none; margin-top: 5px; 
              cursor: text; min-height: 80px; transition: background 0.2s, border-color 0.2s, color 0.2s; border-radius: 6px; 
              padding: 10px; border: 1px solid rgba(255,255,255,0.05); background-color: #222;
          }
          .card-desc-modal:focus { border-color: var(--verde-ecoflow); background-color: rgba(255,255,255,0.02); }
          .card-desc-modal[contenteditable]:empty::before { content: "Adicione uma descrição mais detalhada..."; color: rgba(255,255,255,0.3); }

          .inline-date-picker {
              background: transparent; border: 1px solid rgba(255,255,255,0.1); color: rgba(255,255,255,0.7);
              font-size: 0.8rem; border-radius: 4px; padding: 4px 8px; outline: none; cursor: pointer; transition: all 0.2s;
          }
          .inline-date-picker:hover, .inline-date-picker:focus { border-color: var(--verde-ecoflow); color: #fff; }
          .inline-date-picker::-webkit-calendar-picker-indicator { filter: invert(1); opacity: 0.6; cursor: pointer; }

          .history-timeline { border-left: 2px solid rgba(255,255,255,0.1); margin-left: 12px; padding-left: 24px; position: relative; }
          .history-item { position: relative; margin-bottom: 20px; font-size: 0.75rem; color: rgba(255,255,255,0.7); min-height: 28px; }
          .history-avatar {
              position: absolute;
              left: -40px; 
              top: -2px;
              width: 30px;
              height: 30px;
              border-radius: 50%;
              border: 2px solid #222;
              background-color: rgba(255,255,255,0.1);
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 0.75rem;
              color: var(--verde-ecoflow);
              font-weight: bold;
              object-fit: cover;
              z-index: 2;
              box-shadow: 0 0 0 1px rgba(255,255,255,0.05);
          }
          .history-time { font-size: 0.65rem; color: rgba(255,255,255,0.4); display: block; margin-top: 2px; }

          .anexo-cover { width: 100%; height: 100px; object-fit: cover; border-radius: 6px; border: 1px solid rgba(255,255,255,0.1); transition: opacity 0.2s; margin-bottom: 6px; }
          .anexo-doc-mini { width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; border-radius: 6px; background-color: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); color: rgba(255,255,255,0.7); font-size: 1.2rem; transition: background 0.2s; margin-bottom: 6px; }
          
          .toast { transform: translateX(120%); transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1); background-color: #2a2a2a !important; color: #fff !important; border: 1px solid rgba(255,255,255,0.08) !important; }
          .toast.showing, .toast.show { transform: translateX(0); }
          .toast-timer { height: 4px; background: var(--verde-ecoflow); width: 100%; position: absolute; bottom: 0; left: 0; transform-origin: left; }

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

          /* RESPONSIVIDADE & SCROLL SNAP */
          @media (max-width: 991.98px) {
              .kanban-board {
                  scroll-snap-type: x mandatory;
                  scroll-behavior: smooth;
                  scroll-padding-left: 14px;
              }
              .kanban-column {
                  scroll-snap-align: start;
              }
          }
          @media (max-width: 767.98px) {
              body { flex-direction: column; } 
              .sidebar { display: none; } 
              .content { width: 100%; padding: 8px; }
              .kanban-board { padding-bottom: 5px; gap: 0px; scroll-padding-left: 8px; }
              
              /* TABLET VIEW (421px até 768px) */
              .kanban-column { min-width: calc(50vw * var(--kanban-zoom, 1)) !important; width: calc(50vw * var(--kanban-zoom, 1)) !important; max-width: calc(350px * var(--kanban-zoom, 1)) !important; margin-right: 0px !important; scroll-snap-align: center; }
              
              .responsive-modal-row { flex-direction: column; height: auto !important; display: flex; }
              .responsive-modal-col { height: auto !important; overflow-y: visible !important; border-right: none !important; }
              #modal-left-col { border-bottom: 1px solid rgba(255,255,255,0.08) !important; }
              #modalCardDetalhes .modal-content { height: 95vh !important; }
              .modal-body { overflow-y: auto; }
          }
          @media (max-width: 420px) {
              /* CELULAR VIEW (até 420px) */
              .kanban-column { min-width: calc(85vw * var(--kanban-zoom, 1)) !important; width: calc(85vw * var(--kanban-zoom, 1)) !important; max-width: 100% !important; margin-right: 0px !important; scroll-snap-align: center; }
          }

          .form-control, .form-select, .input-group-text { background-color: #222; border: 1px solid rgba(255,255,255,0.1); color: #ffffff !important; font-size: 0.8rem; transition: background-color 0.3s ease, border-color 0.3s ease, color 0.3s ease; }
          .form-control:focus, .form-select:focus { background-color: #2a2a2a; border-color: #08c068; color: #ffffff !important; box-shadow: 0 0 0 0.2rem rgba(8, 192, 104, 0.25); }
          .form-control::placeholder { color: rgba(255, 255, 255, 0.4) !important; opacity: 1; }
          .input-group-text { background-color: #2a2a2a; color: rgba(255,255,255,0.6); }

          /* ==================================================================
             OVERRIDE DE CORES PARA O TEMA CLARO - RESTRITO A CARDS/COLUNAS/MODAIS 
          ================================================================== */
          body.theme-light {
              --bg-color: #e4e7ea;
          }
          body.theme-light .content {
              background-color: var(--bg-color) !important;
          }
          
          body.theme-light .kanban-column {
              background-color: #f4f5f7 !important; 
              border: none !important;
              border-right: 1px dotted rgba(0, 0, 0, 0.22) !important; 
          }
          body.theme-light .kanban-column:last-child {
              border-right: none !important;
          }
          body.theme-light .kanban-header {
              background-color: transparent !important;
              color: #333 !important;
              border-bottom: none !important;
          }
          body.theme-light .kanban-header::before {
              background-color: #eaedf0 !important;
          }
          body.theme-light .kanban-header .column-title-inline {
              color: #333 !important;
          }
          body.theme-light .kanban-header .btn-link {
              color: #666 !important;
          }
          
          body.theme-light .kanban-card {
              background-color: #ffffff !important;
              color: #333 !important;
              border-top: 1px solid #dcdcdc !important;
              border-right: 1px solid #dcdcdc !important;
              border-bottom: 1px solid #dcdcdc !important;
          }
          body.theme-light .kanban-card:hover {
              background-color: #f1f3f5 !important;
          }
          body.theme-light .kanban-card .text-white-50 {
              color: #666 !important;
          }
          body.theme-light .card-editor-avatar,
          body.theme-light .card-editor-extra {
              border-color: #ffffff !important;
          }
          body.theme-light .card-editor-extra {
              background-color: #e9ecef !important;
              color: #198754 !important;
          }
          body.theme-light .card-completed .card-title-board {
              color: #888888 !important;
          }

          body.theme-light #searchResultsKanban.bg-custom-darker {
              background-color: #222222 !important;
              border-color: rgba(255,255,255,0.08) !important;
          }
          body.theme-light #searchResultsKanban .text-white,
          body.theme-light #searchResultsKanban .fw-bold {
              color: #ffffff !important;
          }
          body.theme-light #searchResultsKanban .hover-bg-custom:hover {
              background-color: rgba(255,255,255,0.05) !important;
          }
          body.theme-light #searchResultsKanban .text-white-50 {
              color: rgba(255,255,255,0.5) !important;
          }

          body.theme-light .modal-content.erp-modal {
              background-color: #ffffff !important;
              border: 1px solid #ccc !important;
              color: #333 !important;
          }
          body.theme-light .modal-header-dark {
              background-color: #f8f9fa !important;
              border-bottom: 1px solid #dcdcdc !important;
          }
          body.theme-light .modal-footer-dark {
              background-color: #f8f9fa !important;
              border-top: 1px solid #dcdcdc !important;
          }
          body.theme-light .modal .btn-close-white {
              filter: invert(1) grayscale(100%) brightness(10%); 
          }
          body.theme-light .modal .bg-custom-dark {
              background-color: #f1f3f5 !important;
          }
          body.theme-light .modal .bg-custom-darker {
              background-color: #ffffff !important;
              border-color: #dcdcdc !important;
          }
          body.theme-light .modal .border-custom {
              border-color: #dcdcdc !important;
          }
          body.theme-light .modal .text-white {
              color: #333 !important;
          }
          body.theme-light .modal .text-white-50 {
              color: #666 !important;
          }
          body.theme-light .modal .form-control, 
          body.theme-light .modal .form-select, 
          body.theme-light .modal .input-group-text,
          body.theme-light .dropdown-menu .form-control,
          body.theme-light .dropdown-menu .form-select,
          body.theme-light .dropdown-menu .input-group-text {
              background-color: #ffffff !important;
              color: #333 !important;
              border-color: #ccc !important;
          }
          body.theme-light .dropdown-menu .form-control::placeholder {
              color: #999 !important;
          }
          body.theme-light .modal .history-item strong {
              color: #333 !important;
          }
          body.theme-light .modal .card-desc-modal {
              background-color: #f8f9fa !important;
              border-color: #dcdcdc !important;
              color: #333 !important;
          }
          body.theme-light .modal .rich-text-toolbar {
              background: #f1f3f5 !important;
              border-color: #dcdcdc !important;
          }
          body.theme-light .modal .rich-text-toolbar button {
              color: #555 !important;
          }
          body.theme-light .modal .rich-text-toolbar button:hover {
              background: rgba(0,0,0,0.08) !important;
              color: #000 !important;
          }
          body.theme-light .modal .inline-date-picker {
              color: #333 !important;
              border-color: #ccc !important;
          }
          body.theme-light .modal .inline-date-picker::-webkit-calendar-picker-indicator {
              filter: none;
          }
          body.theme-light #modal-right-col {
              background-color: #f8f9fa !important;
              border-left: 1px solid #dcdcdc !important;
          }
          
          /* Correção do Histórico e Dropdown no Tema Claro */
          body.theme-light .history-time {
              color: #888888 !important;
          }
          body.theme-light .history-time .text-accent {
              color: #198754 !important; 
          }
          body.theme-light .dropdown-menu-dark,
          body.theme-light .dropdown-menu {
              background-color: #ffffff !important;
              border-color: #ccc !important;
              box-shadow: 0 4px 12px rgba(0,0,0,0.1) !important;
          }
          body.theme-light .dropdown-menu-dark .dropdown-item,
          body.theme-light .dropdown-menu-dark .text-white,
          body.theme-light .dropdown-menu .text-white {
              color: #333 !important;
          }
          body.theme-light .dropdown-menu-dark .text-white-50,
          body.theme-light .dropdown-menu .text-white-50 {
              color: #666 !important;
          }
          body.theme-light .dropdown-menu-dark .hover-bg-custom:hover,
          body.theme-light .dropdown-menu-dark .dropdown-item:hover,
          body.theme-light .dropdown-menu .hover-bg-custom:hover,
          body.theme-light .dropdown-menu .dropdown-item:hover {
              background-color: #f1f3f5 !important;
              color: #000 !important;
          }

          /* BACKGROUND WALLPAPER LOGIC (COM PARALLAX PAISAGEM + DEGRADÊ FLUÍDO) */
          .kanban-wallpaper-bg {
              position: absolute;
              top: 0;
              left: -6%;
              width: 112%;
              height: 100%;
              background-size: cover;
              background-position: center;
              background-repeat: no-repeat;
              z-index: 0;
              pointer-events: none;
              display: none;
              will-change: transform;
              transform: translate3d(0, 0, 0);
          }
          body.has-wallpaper .kanban-wallpaper-bg {
              display: block;
          }
          body.has-wallpaper .content::before {
              content: "";
              position: absolute;
              top: 0; left: 0; right: 0;
              height: 250px;
              background: linear-gradient(to bottom, rgba(15,15,15,0.85) 0%, transparent 100%);
              z-index: 1;
              pointer-events: none;
          }
          body.has-wallpaper .content > *:not(.kanban-wallpaper-bg) {
              position: relative;
              z-index: 2;
          }
          body.has-wallpaper .kanban-column {
              background-color: rgba(34, 34, 34, 0.85) !important;
          }
          body.theme-light.has-wallpaper .kanban-column {
              background-color: rgba(248, 249, 250, 0.85) !important;
          }
      </style>
  </head>
  <body>
      <input type="hidden" id="kanban-data-input" value="${colunasJsonStr}">
      <input type="hidden" id="etiquetas-data-input" value="${etiquetasJsonStr}">
      <input type="hidden" id="colaboradores-data-input" value="${colaboradoresJsonStr}">
      <input type="hidden" id="chapas-data-input" value="${chapasJsonStr}">
      <input type="hidden" id="automacoes-data-input" value="${automacoesJsonStr}">
      <input type="file" id="globalFileInput" multiple style="display: none;" onchange="handleUploadDireto(this)">

      <div class="sidebar d-none d-md-flex">
          <div class="text-center mb-4 mt-2"><img src="/img/logo-branca.png" class="img-fluid" style="max-width:130px;" id="sidebarLogoImg"></div>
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

      <div class="content">
          <div id="kanbanWallpaperBg" class="kanban-wallpaper-bg" aria-hidden="true"></div>
          <div class="kanban-top-bar position-relative" id="kanban-top-header" style="z-index: 1050;">
              
              <div class="kanban-top-left">
                  <button class="btn btn-sm btn-outline-secondary border-custom d-md-none flex-shrink-0" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebarMenu" id="btn-tour-menu"><i class="ph-bold ph-list text-white"></i></button>
                  <a href="/espacos-trabalho" class="btn btn-sm btn-outline-secondary border-custom text-white d-none d-sm-inline-flex align-items-center flex-shrink-0" title="Voltar aos Espaços de Trabalho">
                      <i class="ph-bold ph-arrow-left"></i>
                  </a>
                  <div class="min-w-0">
                      <div class="d-flex align-items-center">
                          <h5 class="mb-0 fw-bold text-white text-truncate" style="max-width: 240px;" title="${escapeHtmlAttr(espacoAtual.nome)}"><i class="ph-fill ph-kanban text-accent me-2"></i>${espacoAtual.nome}</h5>
                          <button type="button" class="btn-ajuda-inline flex-shrink-0" id="btnAjudaTour" onclick="toggleTourMode()" title="Como funciona esta tela?">
                              <i class="ph-fill ph-question"></i>
                          </button>
                      </div>
                      <span class="text-white-50 d-none d-xxl-block" style="font-size:0.72rem;">Organize as etapas dos processos internos</span>
                  </div>
              </div>
              
              <div class="kanban-top-search">
                  <div class="d-flex align-items-center gap-2">
                      <div class="input-group input-group-sm shadow-sm w-100 kanban-search-bar flex-grow-1" id="btn-tour-pesquisa">
                          <span class="input-group-text bg-custom-darker border-custom text-muted"><i class="ph-bold ph-magnifying-glass"></i></span>
                          <input type="text" id="searchInputKanban" class="form-control bg-custom-darker border-custom border-end-0 text-white" placeholder="Pesquisar cards..." onkeyup="pesquisarCardsKanban(this.value)">
                          <button class="btn btn-outline-secondary bg-custom-darker border-custom border-start-0 text-danger" type="button" onclick="limparPesquisaKanban()" id="clearSearchBtn" style="display: none;"><i class="ph-bold ph-x"></i></button>
                      </div>
                      <div id="online-users-container" class="d-flex align-items-center flex-shrink-0">
                          <!-- Avatares de usuários online serão injetados aqui via JS -->
                      </div>
                  </div>
                  <div id="searchResultsKanban" class="position-absolute w-100 bg-custom-darker border border-custom rounded shadow-lg mt-1 d-none" style="max-height: 300px; overflow-y: auto; left: 0;"></div>
              </div>

              <div class="kanban-top-actions">
                  <!-- BOTÕES DE VISUALIZAÇÃO KANBAN / DATA E SELETOR DE MÊS -->
                  <div class="btn-group shadow-sm border border-custom rounded flex-shrink-0" role="group" id="btn-tour-view">
                      <input type="radio" class="btn-check" name="btnradio_view" id="view_kanban" autocomplete="off" checked onchange="window.mudarVisualizacao('default')">
                      <label class="btn btn-sm btn-outline-secondary text-white border-0" for="view_kanban" title="Visualização Padrão (Kanban)"><i class="ph-bold ph-columns"></i></label>

                      <input type="radio" class="btn-check" name="btnradio_view" id="view_weekday" autocomplete="off" onchange="window.mudarVisualizacao('weekday')">
                      <label class="btn btn-sm btn-outline-secondary text-white border-0" for="view_weekday" title="Agrupar por Dia da Semana"><i class="ph-bold ph-calendar-check"></i></label>

                      <input type="radio" class="btn-check" name="btnradio_view" id="view_month" autocomplete="off" onchange="window.mudarVisualizacao('month')">
                      <label class="btn btn-sm btn-outline-secondary text-white border-0" for="view_month" title="Agrupar por Mês"><i class="ph-bold ph-calendar-blank"></i></label>
                  </div>
                  
                  <!-- SELETOR DE MÊS (Aparece apenas na visualização por dia da semana) -->
                  <input type="month" id="kanbanMonthPicker" class="form-control form-control-sm bg-custom-darker border-custom text-white shadow-sm flex-shrink-0" style="display: none;" onchange="window.renderizarKanban()">

                  <!-- CONTROLE DE ZOOM DAS COLUNAS -->
                  <div class="btn-group shadow-sm border border-custom rounded kanban-zoom-group flex-shrink-0" role="group" id="btn-tour-zoom">
                      <button type="button" class="btn btn-sm btn-outline-secondary text-white border-0 px-2" id="btnZoomOut" onclick="window.alterarZoomKanban(-10)" title="Reduzir colunas (Zoom -)">
                          <i class="ph-bold ph-magnifying-glass-minus"></i>
                      </button>
                      <button type="button" class="btn btn-sm btn-outline-secondary text-white border-0 px-2 fw-semibold" id="btnZoomReset" onclick="window.resetarZoomKanban()" title="Restaurar tamanho padrão (100%)" style="min-width: 44px; font-size: 0.72rem;">
                          100%
                      </button>
                      <button type="button" class="btn btn-sm btn-outline-secondary text-white border-0 px-2" id="btnZoomIn" onclick="window.alterarZoomKanban(10)" title="Aumentar colunas (Zoom +)">
                          <i class="ph-bold ph-magnifying-glass-plus"></i>
                      </button>
                  </div>

                  <button class="btn btn-sm btn-outline-secondary text-white border-custom shadow-sm px-2 flex-shrink-0" onclick="abrirModalEtiquetas()" title="Etiquetas" id="btn-tour-tags">
                      <i class="ph-bold ph-tag"></i>
                  </button>

                  <!-- MENU DE CONFIGURAÇÕES DA VIEW (TEMA / BACKGROUND / REGRAS) -->
                  <div class="dropdown flex-shrink-0" id="btn-tour-config">
                      <button class="btn btn-sm btn-outline-secondary text-white border-custom shadow-sm px-2" type="button" data-bs-toggle="dropdown" aria-expanded="false" title="Configurações da View">
                          <i class="ph-bold ph-gear"></i>
                      </button>
                      <ul class="dropdown-menu dropdown-menu-dark shadow-lg p-0" style="background-color: #2a2a2a; border-color: rgba(255,255,255,0.1); min-width: 235px; z-index: 1060;">
                          <li class="px-3 py-2 border-bottom border-custom">
                              <div class="form-check form-switch mb-0 d-flex align-items-center gap-2">
                                  <input class="form-check-input cursor-pointer m-0" type="checkbox" id="themeSwitch" onchange="toggleTheme()" style="width: 32px; height: 16px;">
                                  <label class="form-check-label text-white cursor-pointer fw-medium m-0" for="themeSwitch" style="font-size: 0.85rem; padding-top: 2px;">Modo Claro</label>
                              </div>
                          </li>
                          <li class="px-3 py-2 border-bottom border-custom">
                              <div class="form-check form-switch mb-0 d-flex align-items-center gap-2">
                                  <input class="form-check-input cursor-pointer m-0" type="checkbox" id="percasSwitch" onchange="togglePercasWorkspace(this.checked)" ${espacoAtual.percas_ativo ? 'checked' : ''} style="width: 32px; height: 16px;">
                                  <label class="form-check-label text-white cursor-pointer fw-medium m-0" for="percasSwitch" style="font-size: 0.85rem; padding-top: 2px;">Percas(Produção)</label>
                              </div>
                          </li>
                          
                          <li class="px-3 py-2 border-bottom border-custom">
                              <button class="btn btn-sm btn-outline-info w-100 fw-bold border-custom d-flex align-items-center justify-content-center gap-2" type="button" data-bs-toggle="modal" data-bs-target="#modalFiltrosOrdenacao">
                                  <i class="ph-bold ph-funnel"></i> Filtros e Ordenação
                              </button>
                          </li>

                          <li class="px-3 py-2 border-bottom border-custom">
                              <button class="btn btn-sm btn-outline-secondary w-100 fw-bold border-custom text-white d-flex align-items-center justify-content-center gap-2" type="button" data-bs-toggle="modal" data-bs-target="#modalExclusaoAutomatica">
                                  <i class="ph-bold ph-clock-counter-clockwise"></i> Exclusão programada
                              </button>
                          </li>
                          <li class="px-3 py-2 border-bottom border-custom">
                              <button class="btn btn-sm btn-outline-success w-100 fw-bold border-custom d-flex align-items-center justify-content-center gap-2" type="button" data-bs-toggle="modal" data-bs-target="#modalExportacaoRelatorio">
                                  <i class="ph-bold ph-file-csv"></i> Baixar Relatório
                              </button>
                          </li>
                          <li class="px-3 py-3">
                              <label class="form-label text-white fw-medium mb-2 d-block" style="font-size: 0.8rem;"><i class="ph-bold ph-image me-1"></i> Papel de Parede</label>
                              <div class="d-flex flex-column gap-2">
                                  <input class="d-none" type="file" id="bgUpload" accept="image/*" onchange="changeBackground(this, ${espacoAtual.id})">
                                  <button class="btn btn-sm btn-outline-secondary w-100 fw-bold border-custom text-white" onclick="document.getElementById('bgUpload').click()"><i class="ph-bold ph-upload-simple me-1"></i> Escolher Fundo</button>
                                  <button class="btn btn-sm btn-outline-danger w-100 fw-bold" onclick="clearBackground(${espacoAtual.id})" style="font-size: 0.75rem;"><i class="ph-bold ph-trash me-1"></i> Remover Fundo</button>
                              </div>
                          </li>
                      </ul>
                  </div>
                  
                  <button id="btn-tour-automacoes" class="btn btn-sm btn-outline-secondary text-white border-custom shadow-sm px-2 flex-shrink-0 gap-1" type="button" onclick="window.abrirModalAutomacoes()" title="Automações do Workspace">
                      <i class="ph-bold ph-lightning text-warning"></i>
                      <span id="badgeAutomacoesAtivas" class="badge rounded-pill bg-warning text-dark" style="font-size: 0.6rem; padding: 2px 5px; display: none;">0</span>
                  </button>

                  <button id="btn-tour-coluna" class="btn btn-sm btn-primary fw-bold shadow-sm text-dark px-2 flex-shrink-0" data-bs-toggle="modal" data-bs-target="#modalNovaColuna" title="Nova Coluna">
                      <i class="ph-bold ph-plus"></i>
                  </button>
              </div>
          </div>

          <div class="kanban-wrapper">
              <div class="kanban-board" id="kanbanBoard"></div>
          </div>
      </div>

      ${modalAvisoHtml}
      ${modalExclusaoAutomaticaHtml}
      ${modalFiltrosOrdenacaoHtml}
      ${modalExportacaoRelatorioHtml}
      ${modalExclusaoColunaHtml}
      ${modalAutomacoesHtml}

      <div class="modal fade" id="modalGerenciarEtiquetas" tabindex="-1">
          <div class="modal-dialog modal-dialog-centered modal-sm">
              <div class="modal-content erp-modal shadow-lg border-0 bg-custom-darker">
                  <div class="modal-header modal-header-dark border-custom py-2 px-3">
                      <h6 class="modal-title fw-bold text-white" style="font-size: 0.9rem;"><i class="ph-fill ph-tag text-accent me-2"></i> Etiquetas</h6>
                      <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                  </div>
                  <div class="modal-body p-3 bg-custom-dark">
                      <div class="mb-3 p-2 border border-custom rounded bg-custom-darker">
                          <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Nova Etiqueta</label>
                          <input type="text" class="form-control form-control-sm shadow-sm mb-2" id="inputNomeEtiqueta" placeholder="Ex: Ana Silva">
                          <input type="hidden" id="inputCorEtiqueta" value="#0d6efd">
                          <div class="d-flex flex-wrap gap-1 mb-2" id="paletaCoresEtiqueta">
                              ${paletaCores.map(c => `<div class="color-square ${c === '#0d6efd' ? 'active' : ''}" style="width: 20px; height: 20px; background-color: ${c};" onclick="selecionarCorEtiqueta(this, '${c}')"></div>`).join('')}
                          </div>
                          <button class="btn btn-sm btn-outline-success w-100 fw-bold py-1" onclick="salvarNovaEtiqueta()">Adicionar</button>
                      </div>
                      <div id="listaEtiquetasExistentes" class="d-flex flex-column gap-2 overflow-auto pe-1" style="max-height: 200px;">
                          </div>
                  </div>
              </div>
          </div>
      </div>

      <div class="modal fade" id="modalCardDetalhes" tabindex="-1" data-bs-backdrop="static">
          <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
              <div class="modal-content erp-modal shadow-lg border-0 bg-custom-darker" style="height: 85vh;">
                  <div class="modal-header modal-header-dark border-custom py-2 px-3">
                      <div class="d-flex w-100 justify-content-between align-items-center">
                          <div class="d-flex align-items-center gap-2">
                              <span class="badge bg-custom-dark border-custom text-white" id="modalCardIdBadge">#CARD</span>
                              <div class="d-flex gap-1">
                                  <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-white-50 p-1 d-flex align-items-center justify-content-center transition-hover shadow-sm" style="width: 24px; height: 24px; border-radius: 4px;" onclick="copiarDadosCard()" title="Copiar / Compartilhar Card">
                                      <i class="ph-bold ph-copy" style="font-size: 1rem;"></i>
                                  </button>
                                  <div class="dropdown">
                                      <button class="btn btn-sm btn-outline-secondary border-custom text-white-50 p-1 d-flex align-items-center justify-content-center transition-hover shadow-sm" type="button" data-bs-toggle="dropdown" style="width: 24px; height: 24px; border-radius: 4px;" title="Importar ou Transferir">
                                          <i class="ph-bold ph-export" style="font-size: 1rem;"></i>
                                      </button>
                                      <ul class="dropdown-menu dropdown-menu-dark shadow-lg border-custom p-1" style="background-color: #2a2a2a; min-width: 220px; z-index: 1060;">
                                          <li><a class="dropdown-item text-white hover-bg-custom cursor-pointer rounded mb-1" onclick="importarDadosCard()"><i class="ph-bold ph-clipboard text-accent me-2"></i> Colar Dados Copiados</a></li>
                                          <li><a class="dropdown-item text-white hover-bg-custom cursor-pointer rounded" onclick="abrirModalTransferir()"><i class="ph-bold ph-share-network text-warning me-2"></i> Enviar para Workspace</a></li>
                                      </ul>
                                  </div>
                              </div>
                          </div>
                          <div>
                              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" onclick="fecharModalCard()"></button>
                          </div>
                      </div>
                  </div>
                  <div class="modal-body p-0 bg-custom-dark">
                      <div class="row g-0 h-100 responsive-modal-row">
                          
                          <div id="modal-left-col" class="col-12 col-md-7 col-lg-8 p-4 border-end border-custom h-100 overflow-y-auto d-flex flex-column responsive-modal-col">
                              
                              <div class="d-flex align-items-start gap-2 mb-3">
                                  <input type="checkbox" id="modalCardStatus" class="form-check-input bg-transparent border-custom mt-2" style="width: 20px; height: 20px;" onchange="atualizarStatusModal()">
                                  <div id="modalCardTitulo" class="card-title-modal text-white" contenteditable="true" onblur="salvarTextosModal()" onpaste="colarTextoPuro(event)"></div>
                              </div>

                              <div class="row g-3 mb-3">
                                <div class="col-md-4">
                                    <label class="text-white-50 fw-bold mb-1" style="font-size: 0.75rem;">Prioridade</label>
                                    <select id="modalCardPrioridade"
                                            class="form-select form-select-sm bg-custom-darker border-custom text-white"
                                            onchange="salvarTextosModal()">
                                        <option value="baixa">Baixa</option>
                                        <option value="normal" selected>Normal</option>
                                        <option value="alta">Alta</option>
                                    </select>
                                </div>

                                <div class="col-md-4">
                                    <label class="text-white-50 fw-bold mb-1" style="font-size: 0.75rem;">Prazo de Conclusão</label>
                                    <div class="d-flex flex-column gap-1">
                                        <input type="date"
                                            id="modalCardPrazo"
                                            class="inline-date-picker w-100 p-1"
                                            onchange="salvarTextosModal()">
                                    </div>
                                </div>

                                <div class="col-md-4">
                                    <label class="text-white-50 fw-bold mb-1" style="font-size: 0.75rem;">Coluna Atual</label>
                                    <select id="modalCardColunaSelect"
                                            class="form-select form-select-sm bg-custom-darker border-custom text-white"
                                            onchange="moverCardPeloSelect(this.value)">
                                        <!-- Preenchido via JS -->
                                    </select>
                                </div>
                            </div>

                              <div class="mb-2">
                                    <div class="d-flex align-items-center justify-content-between mb-2">
                                        <div class="d-flex align-items-center gap-2">
                                            <label class="text-white-50 fw-bold mb-0" style="font-size: 0.75rem;">
                                                <i class="ph-bold ph-users me-1"></i> Etiquetas
                                            </label>

                                            <div id="modalCardEtiquetasVisual" class="d-flex flex-wrap gap-2"></div>
                                        </div>
                                    </div>

                                    <div class="dropdown">
                                        <button
                                            class="btn btn-sm border-custom bg-custom-darker text-white text-start d-flex justify-content-between align-items-center"
                                            type="button"
                                            data-bs-toggle="dropdown"
                                            aria-expanded="false"
                                            style="max-width: 280px;"
                                            data-bs-popper-config='{"strategy":"fixed"}'>
                                            <span id="modalCardEtiquetasSelecionadas" class="text-truncate">
                                                Selecione as etiquetas...
                                            </span>
                                            <i class="ph-bold ph-caret-down text-white-50 ms-2"></i>
                                        </button>

                                        <ul class="dropdown-menu dropdown-menu-dark p-2 shadow-lg"
                                            id="dropdownEtiquetasLista"
                                            style="max-width: 280px; background-color: #2a2a2a; border-color: rgba(255,255,255,0.1); max-height: 200px; overflow-y: auto; z-index: 1060;">
                                        </ul>
                                    </div>
                                </div>

                              <div id="modalCardPercasContainer" style="display: ${espacoAtual.percas_ativo ? 'block' : 'none'};">
                                  <h6 class="text-white-50 fw-bold mb-3 mt-4 border-top border-custom pt-3" style="font-size: 0.75rem;"><i class="ph-bold ph-scissors me-1"></i> Controle de Percas</h6>
                                  
                                  <div class="mb-3">
                                      <div class="d-flex align-items-center mb-2">
                                          <span class="text-accent fw-bold" style="font-size: 0.75rem;">Percas Pintura</span>
                                          <button type="button" class="btn btn-sm btn-outline-primary py-0 px-2 shadow-sm ms-2" style="font-size: 0.7rem; width: 22px; height: 22px; padding: 0; display: flex; align-items: center; justify-content: center; border-radius: 4px;" onclick="adicionarLinhaPerca('Pintura'); salvarTextosModal();" title="Adicionar Linha"><i class="ph-bold ph-plus"></i></button>
                                      </div>
                                      <div id="containerPercasPintura" class="d-flex flex-column gap-2"></div>
                                  </div>

                                  <div class="mb-3">
                                      <div class="d-flex align-items-center mb-2">
                                          <span class="text-accent fw-bold" style="font-size: 0.75rem;">Percas Corte</span>
                                          <button type="button" class="btn btn-sm btn-outline-primary py-0 px-2 shadow-sm ms-2" style="font-size: 0.7rem; width: 22px; height: 22px; padding: 0; display: flex; align-items: center; justify-content: center; border-radius: 4px;" onclick="adicionarLinhaPerca('Corte'); salvarTextosModal();" title="Adicionar Linha"><i class="ph-bold ph-plus"></i></button>
                                      </div>
                                      <div id="containerPercasCorte" class="d-flex flex-column gap-2"></div>
                                  </div>
                              </div>

                              <div class="mb-4 mt-3">
                                  <label class="text-white-50 fw-bold mb-1" style="font-size: 0.75rem;"><i class="ph-bold ph-text-align-left me-1"></i> Descrição</label>
                                  <div class="card-desc-container">
                                      <div class="rich-text-toolbar shadow-sm">
                                          <button type="button" onmousedown="event.preventDefault(); document.execCommand('bold', false, null);"><i class="ph-bold ph-text-b"></i></button>
                                          <button type="button" onmousedown="event.preventDefault(); document.execCommand('italic', false, null);"><i class="ph-bold ph-text-italic"></i></button>
                                          <button type="button" onmousedown="event.preventDefault(); document.execCommand('underline', false, null);"><i class="ph-bold ph-text-underline"></i></button>
                                          <button type="button" onmousedown="event.preventDefault(); document.execCommand('insertUnorderedList', false, null);"><i class="ph-bold ph-list-bullets"></i></button>
                                          <button type="button" onmousedown="event.preventDefault(); window.inserirCheckboxTarefa();" title="Adicionar Check-list"><i class="ph-bold ph-check-square"></i></button>
                                      </div>
                                      <div id="modalCardDescricao" class="card-desc-modal" contenteditable="true" onblur="salvarTextosModal()"></div>
                                  </div>
                              </div>

                              <div class="mb-3">
                                  <label class="text-white-50 fw-bold mb-2" style="font-size: 0.75rem;"><i class="ph-bold ph-paperclip me-1"></i> Anexos</label>
                                  <div id="modalCardAnexos" class="row g-2"></div>
                              </div>

                              <div class="mt-auto d-flex justify-content-end gap-2 pt-3 border-top border-custom">
                                  <button class="btn btn-sm btn-outline-secondary border-custom text-white-50 d-flex align-items-center gap-1" onclick="acionarUploadModal()" title="Anexar Arquivos"><i class="ph-bold ph-paperclip"></i> Anexar</button>
                                  <button class="btn btn-sm btn-outline-secondary border-custom text-white-50 d-flex align-items-center gap-1" onclick="confirmarDeletarCardModal()" title="Excluir Card"><i class="ph-bold ph-trash"></i> Excluir</button>
                              </div>

                          </div>

                          <div id="modal-right-col" class="col-12 col-md-5 col-lg-4 p-4 bg-custom-darker h-100 overflow-y-auto responsive-modal-col">
                              <h6 class="text-white fw-bold mb-4" style="font-size: 0.85rem;"><i class="ph-fill ph-clock-counter-clockwise text-accent me-2"></i> Histórico</h6>
                              <div id="modalCardHistory" class="history-timeline"></div>
                          </div>

                      </div>
                  </div>
              </div>
          </div>
      </div>

      <div class="modal fade" id="modalNovaColuna" tabindex="-1" data-bs-backdrop="static">
          <div class="modal-dialog modal-dialog-centered modal-sm">
              <div class="modal-content erp-modal shadow-lg border-0 bg-custom-darker">
                  <div class="modal-header modal-header-dark border-custom">
                      <h6 class="modal-title fw-bold text-white"><i class="ph-fill ph-columns text-accent me-2"></i> Adicionar Coluna</h6>
                      <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                  </div>
                  <div class="modal-body p-4 bg-custom-dark">
                      <div class="mb-3">
                          <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.8rem;">Título da Coluna</label>
                          <input type="text" class="form-control form-control-sm shadow-sm" id="inputTituloColuna" placeholder="Ex: Em Andamento">
                      </div>
                      <div class="mb-2">
                          <label class="form-label text-white-50 fw-bold mb-2" style="font-size:0.8rem;">Cor da Coluna</label>
                          <input type="hidden" id="inputCorColuna" value="#08c068">
                          <div class="d-flex flex-wrap gap-2" id="paletaCoresNovaColuna">
                              ${paletaCores.map(c => `<div class="color-square ${c === '#08c068' ? 'active' : ''}" style="background-color: ${c};" onclick="selecionarCorNovaColuna(this, '${c}')"></div>`).join('')}
                          </div>
                      </div>
                  </div>
                  <div class="modal-footer modal-footer-dark border-custom d-flex flex-nowrap">
                      <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
                      <button type="button" class="btn btn-sm btn-primary text-dark fw-bold w-100 shadow-sm" onclick="salvarNovaColuna()">Salvar</button>
                  </div>
              </div>
          </div>
      </div>

      <div class="modal fade" id="modalDeletarCard" tabindex="-1">
          <div class="modal-dialog modal-dialog-centered modal-sm">
              <div class="modal-content erp-modal shadow-lg border-0 bg-custom-darker">
                  <div class="modal-body p-4 text-center bg-custom-dark rounded">
                      <i class="ph-fill ph-trash text-danger fs-1 mb-3" style="font-size: 3rem;"></i>
                      <h6 class="text-white fw-bold mb-2">Excluir Card?</h6>
                      <p class="text-white-50 small mb-4">Esta ação apagará permanentemente a tarefa e os seus anexos.</p>
                      <input type="hidden" id="deleteCardId">
                      <div class="d-flex gap-2">
                          <button type="button" class="btn btn-sm btn-outline-secondary w-50" data-bs-dismiss="modal">Cancelar</button>
                          <button type="button" class="btn btn-sm btn-danger w-50 fw-bold" onclick="executarDeletarCard()">Excluir</button>
                      </div>
                  </div>
              </div>
          </div>
      </div>

      <div class="modal fade" id="modalDeletarColuna" tabindex="-1">
          <div class="modal-dialog modal-dialog-centered modal-sm">
              <div class="modal-content erp-modal shadow-lg border-0 bg-custom-darker">
                  <div class="modal-body p-4 text-center bg-custom-dark rounded">
                      <i class="ph-fill ph-warning-circle text-warning fs-1 mb-3" style="font-size: 3rem;"></i>
                      <h6 class="text-white fw-bold mb-2">Excluir Coluna?</h6>
                      <p class="text-white-50 small mb-4">Todos os cards dentro dela serão perdidos. Esta ação não pode ser desfeita.</p>
                      <input type="hidden" id="deleteColunaId">
                      <div class="d-flex gap-2">
                          <button type="button" class="btn btn-sm btn-outline-secondary w-50" data-bs-dismiss="modal">Cancelar</button>
                          <button type="button" class="btn btn-sm btn-danger w-50 fw-bold" onclick="executarDeletarColuna()">Excluir</button>
                      </div>
                  </div>
              </div>
          </div>
      </div>

      <div class="modal fade" id="modalDeletarAnexo" tabindex="-1" style="z-index: 2070;">
          <div class="modal-dialog modal-dialog-centered modal-sm">
              <div class="modal-content erp-modal shadow-lg border-0 bg-custom-darker">
                  <div class="modal-body p-4 text-center bg-custom-dark rounded">
                      <i class="ph-fill ph-trash text-danger fs-1 mb-3" style="font-size: 3rem;"></i>
                      <h6 class="text-white fw-bold mb-2">Excluir Anexo?</h6>
                      <p class="text-white-50 small mb-4">Esta ação apagará permanentemente o ficheiro.</p>
                      <input type="hidden" id="deleteAnexoId">
                      <input type="hidden" id="deleteAnexoCardId">
                      <div class="d-flex gap-2">
                          <button type="button" class="btn btn-sm btn-outline-secondary w-50" data-bs-dismiss="modal">Cancelar</button>
                          <button type="button" class="btn btn-sm btn-danger w-50 fw-bold" onclick="executarDeletarAnexo()">Excluir</button>
                      </div>
                  </div>
              </div>
          </div>
      </div>

      <div class="modal fade" id="modalVerImagem" tabindex="-1" style="z-index: 2060;">
          <div class="modal-dialog modal-dialog-centered modal-lg">
              <div class="modal-content bg-transparent border-0 shadow-none">
                  <div class="modal-header border-0 pb-0 justify-content-end">
                      <i class="ph-fill ph-x-circle text-white cursor-pointer" data-bs-dismiss="modal" style="font-size: 2rem; filter: drop-shadow(0 0 10px rgba(0,0,0,0.8));"></i>
                  </div>
                  <div class="modal-body text-center p-0">
                      <img id="imgPreviewGrande" src="" class="img-fluid rounded shadow-lg border border-custom" style="max-height: 85vh;">
                  </div>
              </div>
          </div>
      </div>

      <div class="modal fade" id="modalTransferirCard" tabindex="-1" style="z-index: 2080;" data-bs-backdrop="static">
          <div class="modal-dialog modal-dialog-centered modal-sm">
              <div class="modal-content erp-modal shadow-lg border-0 bg-custom-darker">
                  <div class="modal-header modal-header-dark border-custom py-2 px-3">
                      <h6 class="modal-title fw-bold text-white" style="font-size: 0.9rem;"><i class="ph-fill ph-share-network text-warning me-2"></i> Transferir Card</h6>
                      <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                  </div>
                  <div class="modal-body p-3 bg-custom-dark">
                      <p class="text-white-50 mb-3" style="font-size: 0.75rem;">Mova este card e os seus anexos para outro Workspace.</p>
                      
                      <div class="mb-2">
                          <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Workspace Destino</label>
                          <select id="selectTransferWorkspace" class="form-select form-select-sm bg-custom-darker border-custom text-white shadow-sm" onchange="carregarColunasTransferencia(this.value)">
                              <option value="">Carregando...</option>
                          </select>
                      </div>
                      
                      <div class="mb-4">
                          <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Coluna Destino</label>
                          <select id="selectTransferColuna" class="form-select form-select-sm bg-custom-darker border-custom text-white shadow-sm" disabled>
                              <option value="">Selecione um Workspace primeiro</option>
                          </select>
                      </div>
                      
                      <button class="btn btn-sm btn-warning w-100 fw-bold shadow-sm py-2" onclick="executarTransferenciaCard()"><i class="ph-fill ph-paper-plane-tilt me-1"></i> Confirmar Transferência</button>
                  </div>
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

      <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
      <script src="https://cdn.jsdelivr.net/npm/sortablejs@latest/Sortable.min.js"></script>
      <script src="/socket.io/socket.io.js"></script>

      ${termosHTML}
      
      <script>

            // Decodifica entidades HTML vindas do Omie (ex: &apos;, &amp;, &quot;)
            window.decodeHtmlEntities = function(str) {
                if (!str) return '';
                return String(str)
                    .replace(/&apos;|&#0?39;/gi, "'")
                    .replace(/&quot;|&#0?34;/gi, '"')
                    .replace(/&amp;/gi, '&');
            };

            // Função global para evitar quebra do HTML nos atributos
            window.escapeHtmlAttr = function(str) {
                if (!str) return '';
                return window.decodeHtmlEntities(str)
                    .replace(/&/g, '&amp;')
                    .replace(/"/g, '&quot;')
                    .replace(/'/g, '&#39;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;');
            };
          // =======================================================================
          // TOUR DE BOOTSTRAP POPOVERS (ONBOARDING KANBAN)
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
              document.getElementById('btnAjudaTour').classList.add('text-accent');
              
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
                  { id: 'btn-tour-menu', title: 'Menu Lateral', content: 'Aceda aos outros módulos do Ecoflow por aqui.', placement: 'bottom' },
                  { id: 'btn-tour-pesquisa', title: 'Pesquisa Global', content: 'Encontre cartões rapidamente pelo título, descrição ou dados anexos.', placement: 'bottom' },
                  { id: 'btn-tour-view', title: 'Modos de Visualização', content: 'Agrupe os cartões por Dia da Semana, Mês, ou volte ao Kanban Padrão.', placement: 'bottom' },
                  { id: 'btn-tour-zoom', title: 'Zoom das Colunas', content: 'Reduza o tamanho das colunas para visualizar mais etapas do quadro ao mesmo tempo, ou clique na porcentagem para voltar a 100%.', placement: 'bottom' },
                  { id: 'btn-tour-tags', title: 'Gestão de Etiquetas', content: 'Crie etiquetas coloridas para classificar visualmente as tarefas.', placement: 'bottom' },
                  { id: 'btn-tour-config', title: 'Configurações do Quadro', content: 'Ajuste o tema, regras de exclusão, filtros, exportação e papel de parede.', placement: 'bottom' },
                  { id: 'btn-tour-automacoes', title: 'Automações do Workspace', content: 'Configure regras automáticas para concluir, reabrir, mover, etiquetar ou priorizar cards.', placement: 'bottom' },
                  { id: 'btn-tour-coluna', title: 'Nova Coluna', content: 'Crie uma nova coluna/etapa para o fluxo de trabalho.', placement: 'bottom' }
              ];

              const primeiraColuna = document.querySelector('.kanban-column .dropdown');
              if (primeiraColuna) {
                  primeiraColuna.id = 'tour-primeira-coluna-config';
                  steps.push({ id: 'tour-primeira-coluna-config', title: 'Ações da Coluna', content: 'Clique na engrenagem para ordenar, mover, limpar ou editar esta coluna.', placement: 'bottom' });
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
              const parentConfig = el.closest('.kanban-header'); 
              if (parentConfig) parentConfig.classList.add('tour-highlight-parent');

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
              
              document.getElementById('btnAjudaTour').classList.remove('text-accent');
              tourAtivo = false;
          };

          // =======================================================================
          // APPLE SPINNER LOADER E FUNÇÕES GLOBAIS
          // =======================================================================
          window.getAppleSpinner = function(scale) {
              const s = scale || 1;
              return '<div class="apple-spinner" style="transform: scale(' + s + ');">' +
                     '<div></div><div></div><div></div><div></div><div></div><div></div>' +
                     '<div></div><div></div><div></div><div></div><div></div><div></div>' +
                     '</div>';
          };

          window.gerarSkeletonKanban = function() {
              return '<div class="d-flex flex-column align-items-center justify-content-center w-100" style="min-height: 50vh;">' +
                     window.getAppleSpinner(1.5) +
                     '<span class="text-white-50 mt-4 fw-medium" style="font-size: 0.9rem;">Carregando Quadro...</span>' +
                     '</div>';
          };

          window.mostrarSkeletonGlobais = function() {
              const board = document.getElementById('kanbanBoard');
              if (board && !board.classList.contains('skeleton-active')) { 
                  board.innerHTML = gerarSkeletonKanban(); 
                  board.classList.add('skeleton-active'); 
              }
          };

          window.ocultarSkeletonGlobais = function() {
              const board = document.getElementById('kanbanBoard');
              if (board) board.classList.remove('skeleton-active');
          };

          // =======================================================================
          // LÓGICAS DO QUADRO KANBAN
          // =======================================================================
          const NOME_USUARIO = "${user.nome}";
          const socket = io();
          
          let colunasDados = JSON.parse(document.getElementById('kanban-data-input').value);
          let etiquetasDados = JSON.parse(document.getElementById('etiquetas-data-input').value || '[]');
          const colabCache = JSON.parse(document.getElementById('colaboradores-data-input').value || '[]');
          let automacoesWorkspace = JSON.parse(document.getElementById('automacoes-data-input').value || '{}');
          
          const paletaBase = ${JSON.stringify(paletaCores)};
          let modalNovaColunaObj, modalVerImagemObj, modalDeletarCardObj, modalDeletarColunaObj, modalCardDetalhesObj, modalDeletarAnexoObj, modalGerenciarEtiquetasObj, modalAutomacoesObj;
          let cardAbertoId = null;

          window.ultimoCardCriadoPorMim = 0;
          window.ultimoCardMovidoPorMim = 0;
          window.ultimoCardAtualizadoPorMim = 0;
          window.ultimoCardDeletadoPorMim = 0;
          window.ultimaColunaCriadaPorMim = 0;
          window.ultimaColunaDeletadaPorMim = 0;
          window.lastNotificationTime = 0;
          window.lastNotificationMsg = "";
          window.ordemColunas = {};
          window.lastFeedbackTime = window.lastFeedbackTime || {};
          
          window.filtroEtiquetasAtivo = [];
          window.kanbanEntradaAnimada = false;

          function registrarEditorNoCard(card, nomeUsuario) {
              if (!card || !nomeUsuario) return;
              const nome = String(nomeUsuario).trim();
              if (!nome || ['sistema', 'omie', 'um colega'].includes(nome.toLowerCase())) return;
              if (!Array.isArray(card.editores)) card.editores = [];
              card.editores = card.editores.filter(u => String(u).trim().toLowerCase() !== nome.toLowerCase());
              card.editores.unshift(nome);
          }

          // ==========================================
          // CONTROLO DE NOTIFICAÇÕES (TOASTS)
          // ==========================================
          window.mostrarToast = function(tipo, titulo, subtitulo) {
              const toastId = tipo === 'sucesso' ? 'sucessoToast' : 'erroToast';
              const toastEl = document.getElementById(toastId);
              if (!toastEl) return;
              
              if (titulo) document.getElementById(tipo === 'sucesso' ? 'sucessoTitulo' : 'erroTitulo').innerText = titulo;
              if (subtitulo) document.getElementById(tipo === 'sucesso' ? 'sucessoSub' : 'erroSub').innerText = subtitulo;
              
              // Animação da barra de tempo (Timer)
              const timerId = tipo === 'sucesso' ? 'sucessoTimer' : 'erroTimer';
              const timerEl = document.getElementById(timerId);
              if (timerEl) {
                  timerEl.style.display = 'block';
                  timerEl.style.width = '100%';
                  timerEl.style.transition = 'none';
                  
                  setTimeout(() => {
                      timerEl.style.transition = 'width 3s linear';
                      timerEl.style.width = '0%';
                  }, 50);
              }
              
              const toast = new bootstrap.Toast(toastEl, { delay: 3000 });
              toast.show();
          };

          // ==========================================
          // APPLE SPINNER LOADER E FUNÇÕES GLOBAIS
          // ==========================================
          window.getAppleSpinner = function(scale) {
              const s = scale || 1;
              return '<div class="apple-spinner" style="transform: scale(' + s + ');">' +
                     '<div></div><div></div><div></div><div></div><div></div><div></div>' +
                     '<div></div><div></div><div></div><div></div><div></div><div></div>' +
                     '</div>';
          };

          // Função para encontrar a foto do usuário
          function getUsuarioFoto(nomeUsuario) {
              const alvo = String(nomeUsuario || '').trim().toLowerCase();
              const u = colabCache.find(x => x && x.nome && x.nome.trim().toLowerCase() === alvo);
              if (u && u.foto) return '/uploads/' + u.foto;
              return 'https://ui-avatars.com/api/?name=' + encodeURIComponent(nomeUsuario || 'U') + '&background=1f1f1f&color=fff&size=64&font-size=0.33';
          }

          function renderizarUsuariosOnline(usersList) {
              const container = document.getElementById('online-users-container');
              if (!container) return;
              
              if (!usersList || usersList.length === 0) {
                  container.innerHTML = '';
                  return;
              }

              const maxShow = 3;
              let html = '';
              
              usersList.slice(0, maxShow).forEach((u, index) => {
                  if(!u.online) return;
                  const fotoUrl = getUsuarioFoto(u.nome);
                  html += \`
                      <div class="position-relative" style="margin-left: \${index === 0 ? '0' : '-8px'}; z-index: \${maxShow - index};" title="\${u.nome} (Online)">
                          <img src="\${fotoUrl}" class="rounded-circle shadow-sm" style="width: 28px; height: 28px; object-fit: cover; border: 2px solid #1f1f1f;">
                          <span class="position-absolute bottom-0 end-0 bg-success border border-dark rounded-circle" style="width: 8px; height: 8px; margin-bottom: 2px; margin-right: 2px;"></span>
                      </div>
                  \`;
              });

              if (usersList.length > maxShow) {
                  html += \`
                      <div class="rounded-circle shadow-sm d-flex align-items-center justify-content-center bg-custom-darker border" style="width: 28px; height: 28px; margin-left: -8px; z-index: 0; border-color: #1f1f1f !important;">
                          <span class="text-white-50" style="font-size: 0.6rem; font-weight: bold;">+\${usersList.length - maxShow}</span>
                      </div>
                  \`;
              }
              
              container.innerHTML = html;
          }

          // ==========================================
          // FUNÇÃO: COMPARTILHAR/COPIAR DADOS DO CARD
          // ==========================================
          window.copiarDadosCard = function() {
              if (!cardAbertoId) return;

              let cardData = null;
              let colunaNome = "";

              for (const col of colunasDados) {
                  const achado = col.cards.find(c => c.id == cardAbertoId);
                  if (achado) { cardData = achado; colunaNome = col.titulo; break; }
              }
              if (!cardData) return;

              let textoCopiar = '📌 *' + (cardData.titulo || 'Sem Título') + '* (Card #' + cardData.id + ')\\n';
              textoCopiar += '📋 Coluna: ' + colunaNome + '\\n';
              
              const p = cardData.prioridade || 'normal';
              textoCopiar += '📊 Prioridade: ' + (p.charAt(0).toUpperCase() + p.slice(1)) + '\\n';
              
              if (cardData.prazo) {
                  textoCopiar += '⏳ Prazo: ' + formatarDataCompleta(cardData.prazo) + '\\n';
              }
              
              textoCopiar += '✅ Status: ' + (cardData.concluido ? 'Concluído' : 'Pendente') + '\\n';

              const tagsDoCard = cardData.etiquetas || [];
              const tagIds = tagsDoCard.map(t => typeof t === 'object' ? t.id : t);
              if (tagIds.length > 0) {
                  const nomesTags = tagIds.map(id => {
                      const tag = etiquetasDados.find(e => e.id == id);
                      return tag ? tag.nome : '';
                  }).filter(n => n !== '');
                  if (nomesTags.length > 0) {
                      textoCopiar += '🏷️ Etiquetas: ' + nomesTags.join(', ') + '\\n';
                  }
              }

              if (cardData.descricao) {
                  let descTexto = cardData.descricao;
                  // Converte quebras de linha e divs para novas linhas
                  descTexto = descTexto.replace(/<br\\s*[\\/]?>/gi, "\\n");
                  descTexto = descTexto.replace(/<\\/div>/gi, "\\n");
                  descTexto = descTexto.replace(/<\\/p>/gi, "\\n");
                  
                  // Traduz visualmente as checkboxes
                  descTexto = descTexto.replace(/<input[^>]*checked[^>]*>/gi, "[x] ");
                  descTexto = descTexto.replace(/<input[^>]*type="checkbox"[^>]*>/gi, "[ ] ");
                  
                  // Limpa qualquer outra tag HTML restante
                  descTexto = descTexto.replace(/<[^>]+>/ig, "");
                  
                  // Decodifica possíveis entidades HTML
                  const div = document.createElement('div');
                  div.innerHTML = descTexto;
                  descTexto = div.textContent || div.innerText || "";
                  
                  // Remove excessos de quebras vazias
                  descTexto = descTexto.replace(/\\n{3,}/g, "\\n\\n").trim();

                  textoCopiar += '\\n📝 *Descrição:*\\n' + descTexto + '\\n';
              }

              navigator.clipboard.writeText(textoCopiar).then(() => {
                  mostrarToast('sucesso', 'Copiado!', 'A informação do card foi copiada para a área de transferência.');
              }).catch(err => {
                  mostrarToast('erro', 'Erro', 'Não foi possível copiar os dados.');
                  console.error('Erro ao copiar: ', err);
              });
          };

          // ==========================================
          // FUNÇÃO: COLAR/IMPORTAR DADOS DO CARD
          // ==========================================
          window.importarDadosCard = async function() {
              if (!cardAbertoId) return;
              try {
                  let text = '';
                  if (navigator.clipboard && navigator.clipboard.readText) {
                      text = await navigator.clipboard.readText();
                  } else {
                      text = prompt("Cole (Ctrl+V) os dados que copiou anteriormente de outro card:");
                  }

                  if (!text || text.trim() === '') {
                      mostrarToast('erro', 'Aviso', 'A área de transferência está vazia ou bloqueada.');
                      return;
                  }

                  const linhas = text.split('\\n');
                  let novoTitulo = '';
                  let novaPrioridade = 'normal';
                  let novoStatus = false;
                  let novoPrazo = '';
                  let novaDescricao = '';
                  let isDesc = false;

                  linhas.forEach(linha => {
                      const lLimpa = linha.trim();
                      if (lLimpa.startsWith('📌 *')) {
                          const match = lLimpa.match(/📌 \\*(.*?)\\*/);
                          if (match) novoTitulo = match[1];
                      } else if (lLimpa.startsWith('📊 Prioridade:')) {
                          const p = lLimpa.replace('📊 Prioridade:', '').trim().toLowerCase();
                          if (['baixa', 'normal', 'alta'].includes(p)) novaPrioridade = p;
                      } else if (lLimpa.startsWith('⏳ Prazo:')) {
                          const dStr = lLimpa.replace('⏳ Prazo:', '').trim();
                          const parts = dStr.split('/');
                          if (parts.length === 3) novoPrazo = \`\${parts[2]}-\${parts[1]}-\${parts[0]}\`;
                      } else if (lLimpa.startsWith('✅ Status:')) {
                          novoStatus = lLimpa.includes('Concluído');
                      } else if (lLimpa.startsWith('📝 *Descrição:*')) {
                          isDesc = true;
                      } else if (isDesc && lLimpa !== '') {
                          let l = lLimpa;
                          if (l.startsWith('[x] ')) l = \`<div style="margin-bottom: 6px;"><input type="checkbox" checked style="margin-right: 6px; cursor: pointer;"> \${l.substring(4)}</div>\`;
                          else if (l.startsWith('[ ] ')) l = \`<div style="margin-bottom: 6px;"><input type="checkbox" style="margin-right: 6px; cursor: pointer;"> \${l.substring(4)}</div>\`;
                          else l = \`<div>\${l}</div>\`;
                          novaDescricao += l;
                      }
                  });

                  if (novoTitulo) document.getElementById('modalCardTitulo').innerText = novoTitulo;
                  if (novaPrioridade) document.getElementById('modalCardPrioridade').value = novaPrioridade;
                  document.getElementById('modalCardStatus').checked = novoStatus;
                  if (novoPrazo) document.getElementById('modalCardPrazo').value = novoPrazo;
                  if (novaDescricao) document.getElementById('modalCardDescricao').innerHTML = novaDescricao;

                  salvarTextosModal();
                  mostrarToast('sucesso', 'Importado!', 'Os dados foram perfeitamente colados no card.');
              } catch(e) {
                  console.error(e);
                  mostrarToast('erro', 'Aviso', 'Não foi possível aceder à área de transferência do seu dispositivo.');
              }
          };

          // ==========================================
          // FUNÇÕES: TRANSFERIR CARD ENTRE WORKSPACES
          // ==========================================
          window.abrirModalTransferir = async function() {
              if (!cardAbertoId) return;
              const selectWs = document.getElementById('selectTransferWorkspace');
              const selectCol = document.getElementById('selectTransferColuna');
              
              selectWs.innerHTML = '<option value="">Carregando...</option>';
              selectCol.innerHTML = '<option value="">Aguardando...</option>';
              selectCol.disabled = true;
              
              const modal = new bootstrap.Modal(document.getElementById('modalTransferirCard'));
              modal.show();

              try {
                  const res = await fetch('/kanban/api/espacos');
                  const data = await res.json();
                  if (data.success && data.espacos && data.espacos.length > 0) {
                      selectWs.innerHTML = '<option value="" disabled selected>Escolha o Workspace</option>' + 
                          data.espacos.map(e => \`<option value="\${e.id}">\${window.escapeHtmlAttr(e.nome)}</option>\`).join('');
                  } else {
                      selectWs.innerHTML = '<option value="">Nenhum workspace disponível</option>';
                  }
              } catch(e) {
                  selectWs.innerHTML = '<option value="">Erro ao carregar workspaces</option>';
              }
          };

          window.carregarColunasTransferencia = async function(espacoId) {
              const selectCol = document.getElementById('selectTransferColuna');
              if (!espacoId) {
                  selectCol.disabled = true;
                  selectCol.innerHTML = '<option value="">Aguardando...</option>';
                  return;
              }
              selectCol.innerHTML = '<option value="">Carregando...</option>';
              selectCol.disabled = false;

              try {
                  const res = await fetch('/kanban/api/espacos/' + espacoId + '/colunas');
                  const data = await res.json();
                  if (data.success && data.colunas && data.colunas.length > 0) {
                      selectCol.innerHTML = '<option value="" disabled selected>Escolha a Coluna</option>' + 
                          data.colunas.map(c => \`<option value="\${c.id}">\${window.escapeHtmlAttr(c.titulo)}</option>\`).join('');
                  } else {
                      selectCol.innerHTML = '<option value="">Nenhuma coluna encontrada</option>';
                      selectCol.disabled = true;
                  }
              } catch(e) {
                  selectCol.innerHTML = '<option value="">Erro ao carregar colunas</option>';
                  selectCol.disabled = true;
              }
          };

          window.executarTransferenciaCard = async function() {
              if (!cardAbertoId) return;
              const novaColunaId = document.getElementById('selectTransferColuna').value;
              if (!novaColunaId) {
                  mostrarToast('erro', 'Atenção', 'Selecione a coluna de destino antes de transferir.');
                  return;
              }

              try {
                  const res = await fetch('/kanban/api/cards/transferir', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ cardId: cardAbertoId, novaColunaId: novaColunaId })
                  });
                  
                  if (res.ok) {
                      const data = await res.json();
                      if (data.success) {
                          bootstrap.Modal.getInstance(document.getElementById('modalTransferirCard')).hide();
                          fecharModalCard();
                          bootstrap.Modal.getInstance(document.getElementById('modalCardDetalhes')).hide();
                          
                          // Remover visualmente do DOM atual
                          socket.emit('deletar_card', { id: cardAbertoId, usuario: NOME_USUARIO, silencioso: true });
                          for (const col of colunasDados) {
                              col.cards = col.cards.filter(c => c.id != cardAbertoId);
                          }
                          renderizarKanban();
                          mostrarToast('sucesso', 'Transferido!', 'O card e os seus anexos foram enviados.');
                      } else {
                          mostrarToast('erro', 'Erro', 'Falha na transferência do card no servidor.');
                      }
                  }
              } catch(e) {
                  mostrarToast('erro', 'Falha de Conexão', 'Não foi possível concluir a transferência.');
              }
          };
          
          // ==========================================
          // MUDANÇA DE ORDEM DA COLUNA
          // ==========================================
          window.moverColunaKanban = function(colId, direcao) {
              const currentIndex = colunasDados.findIndex(c => c.id == colId);
              if (currentIndex === -1) return;
              
              if (direcao === 'esquerda' && currentIndex > 0) {
                  const temp = colunasDados[currentIndex - 1];
                  colunasDados[currentIndex - 1] = colunasDados[currentIndex];
                  colunasDados[currentIndex] = temp;
              } else if (direcao === 'direita' && currentIndex < colunasDados.length - 1) {
                  const temp = colunasDados[currentIndex + 1];
                  colunasDados[currentIndex + 1] = colunasDados[currentIndex];
                  colunasDados[currentIndex] = temp;
              } else {
                  return;
              }
              
              // Atualiza a propriedade de ordem baseada no novo array index
              colunasDados.forEach((c, i) => c.ordem = i);
              
              // Emite o evento ao servidor para guardar as alterações
              const novaOrdemArray = colunasDados.map(c => c.id);
              socket.emit('reordenar_colunas', { espacoId: ${espacoAtual.id}, novaOrdemIds: novaOrdemArray });
              
              renderizarKanban();
          };

          // ==========================================
          // ESTADO DA VISUALIZAÇÃO GLOBAL E ORDENAÇÃO
          // ==========================================
          window.kanbanViewMode = 'default';

          window.mudarVisualizacao = function(modo) {
              window.kanbanViewMode = modo;
              
              const viewModeKey = 'kanbanViewMode_${espacoAtual.id}_' + NOME_USUARIO;
              localStorage.setItem(viewModeKey, modo);

              const btnNovaCol = document.getElementById('btnNovaColunaHeader');
              if (btnNovaCol) {
                  btnNovaCol.style.display = window.kanbanViewMode === 'default' ? 'inline-block' : 'none';
              }
              
              const monthPicker = document.getElementById('kanbanMonthPicker');
              if (monthPicker) {
                  monthPicker.style.display = window.kanbanViewMode === 'weekday' ? 'block' : 'none';
              }
              
              window.renderizarKanban();
          };

          // ==========================================
          // CONTROLE DE ZOOM DAS COLUNAS DO BOARD
          // ==========================================
          window.kanbanZoom = 100;
          const KANBAN_ZOOM_MIN = 50;
          const KANBAN_ZOOM_MAX = 100;

          window.aplicarZoomKanban = function(novoZoom) {
              const clamped = Math.min(KANBAN_ZOOM_MAX, Math.max(KANBAN_ZOOM_MIN, Number(novoZoom) || 100));
              window.kanbanZoom = clamped;

              const board = document.getElementById('kanbanBoard');
              if (board) {
                  board.style.setProperty('--kanban-zoom', (clamped / 100).toFixed(2));
                  board.classList.toggle('kanban-zoom-compact', clamped <= 70);
              }

              const btnReset = document.getElementById('btnZoomReset');
              const btnOut = document.getElementById('btnZoomOut');
              const btnIn = document.getElementById('btnZoomIn');

              if (btnReset) {
                  btnReset.textContent = clamped + '%';
                  btnReset.classList.toggle('text-accent', clamped < 100);
                  btnReset.classList.toggle('text-white', clamped === 100);
              }
              if (btnOut) btnOut.disabled = clamped <= KANBAN_ZOOM_MIN;
              if (btnIn) btnIn.disabled = clamped >= KANBAN_ZOOM_MAX;

              localStorage.setItem('kanbanZoom_${espacoAtual.id}_' + NOME_USUARIO, String(clamped));
              if (typeof window.atualizarParallaxFundo === 'function') {
                  setTimeout(() => window.atualizarParallaxFundo(false), 220);
              }
          };

          window.alterarZoomKanban = function(delta) {
              window.aplicarZoomKanban(window.kanbanZoom + delta);
          };

          window.resetarZoomKanban = function() {
              window.aplicarZoomKanban(100);
          };

          window.ordenarColuna = function(colId, tipo) {
              window.ordemColunas[colId] = tipo;
              localStorage.setItem('kanbanOrdem_${espacoAtual.id}_' + NOME_USUARIO, JSON.stringify(window.ordemColunas));
              window.renderizarKanban();
          };

          window.ordenarTodasColunas = function(tipo) {
              colunasDados.forEach(col => {
                  window.ordemColunas[col.id] = tipo;
              });
              localStorage.setItem('kanbanOrdem_${espacoAtual.id}_' + NOME_USUARIO, JSON.stringify(window.ordemColunas));
              window.renderizarKanban();
              mostrarToast('sucesso', 'Ordenação Atualizada', 'Todas as colunas foram reordenadas.');
          };

          // ==========================================
          // FILTRO POR ETIQUETAS
          // ==========================================
          window.aplicarFiltroEtiquetas = function() {
              const checkboxes = document.querySelectorAll('.filtro-etiqueta-checkbox:checked');
              window.filtroEtiquetasAtivo = Array.from(checkboxes).map(cb => parseInt(cb.value));
              window.renderizarKanban();
          };

          window.limparFiltrosEtiquetas = function() {
              document.querySelectorAll('.filtro-etiqueta-checkbox').forEach(cb => cb.checked = false);
              window.filtroEtiquetasAtivo = [];
              window.renderizarKanban();
          };

          const optionsOperadoresHtml = \`${optionsOperadoresHtml}\`;
          const chapasStocklyDados = JSON.parse(document.getElementById('chapas-data-input').value || '[]');
          const optionsChapasHtml = chapasStocklyDados
              .map(c => '<option value="' + window.escapeHtmlAttr(c.label) + '">' + window.escapeHtmlAttr(c.label) + '</option>')
              .join('');

          function hexToRgba(hex, alpha) {
              const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
              return "rgba(" + r + ", " + g + ", " + b + ", " + alpha + ")";
          }

          window.dispararNotificacaoGlobal = function(tipo, titulo, msg) {
              const now = Date.now();
              if (msg === window.lastNotificationMsg && now - window.lastNotificationTime < 2000) return; 
              window.lastNotificationTime = now;
              window.lastNotificationMsg = msg;
              
              if (tipo === 'info' && titulo !== 'Card Excluído') {
                  tipo = 'sucesso';
              }
              
              mostrarToast(tipo, titulo, msg);
              if ("Notification" in window && Notification.permission === "granted") {
                  new Notification(titulo, { body: msg, icon: '/img/favicon.ico' });
              }
          };

          window.limparCardsColuna = async function(colId) {
              const input = document.getElementById('input_limpeza_col_' + colId);
              if (!input) return;
              const dias = parseInt(input.value);
              
              if (isNaN(dias) || dias < 0) {
                  mostrarToast('erro', 'Aviso', 'Insira uma quantidade de dias válida.');
                  return;
              }

              if (confirm('Deseja realmente excluir todos os cards desta coluna com ' + dias + ' ou mais dias de criação? Esta ação não pode ser desfeita.')) {
                  fetch('/kanban/colunas/' + colId + '/limpar', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                      body: new URLSearchParams({ dias: dias }).toString()
                  })
                  .then(res => res.json())
                  .then(data => {
                      if (data.success) {
                          window.ultimoCardDeletadoPorMim = Date.now();
                          mostrarToast('sucesso', 'Limpeza Concluída', (data.deletados || 0) + ' cards antigos foram excluídos.');
                          if (data.ids && data.ids.length > 0) {
                              data.ids.forEach(id => {
                                  for (const col of colunasDados) {
                                      col.cards = col.cards.filter(c => c.id != id);
                                  }
                                  if (cardAbertoId == id) { modalCardDetalhesObj.hide(); cardAbertoId = null; }
                                  socket.emit('deletar_card', { id: id, usuario: NOME_USUARIO, silencioso: true });
                              });
                              renderizarKanban();
                          }
                      } else {
                          mostrarToast('erro', 'Erro', 'Falha ao realizar a limpeza da coluna.');
                      }
                  })
                  .catch(() => mostrarToast('erro', 'Conexão', 'Falha na rede ao tentar limpar a coluna.'));
              }
          }

          window.limparCardsVencidosColuna = function(colId) {
              const coluna = colunasDados.find(c => c.id == colId);
              if (!coluna || !coluna.cards) return;

              const hoje = new Date();
              hoje.setHours(0, 0, 0, 0);

              const cardsVencidos = coluna.cards.filter(card => {
                  if (card.concluido) return false;
                  if (!card.prazo) return false;
                  
                  const partes = String(card.prazo).slice(0, 10).split('-');
                  if (partes.length !== 3) return false;
                  
                  const prazoDate = new Date(partes[0], partes[1] - 1, partes[2]);
                  const diffTime = prazoDate - hoje;
                  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                  
                  return diffDays < 0;
              });

              if (cardsVencidos.length === 0) {
                  mostrarToast('erro', 'Aviso', 'Não há cards com status de vencido nesta coluna.');
                  return;
              }

              if (confirm('Deseja realmente excluir os ' + cardsVencidos.length + ' cards vencidos desta coluna? Esta ação não pode ser desfeita.')) {
                  window.ultimoCardDeletadoPorMim = Date.now();
                  cardsVencidos.forEach(card => {
                      const id = card.id;
                      coluna.cards = coluna.cards.filter(c => c.id != id);
                      if (cardAbertoId == id) { modalCardDetalhesObj.hide(); cardAbertoId = null; }
                      socket.emit('deletar_card', { id: id, usuario: NOME_USUARIO, silencioso: true });
                  });
                  renderizarKanban();
                  mostrarToast('sucesso', 'Limpeza Concluída', cardsVencidos.length + ' cards vencidos foram excluídos.');
              }
          }

          window.playUIFeedback = function(type) {
              try {
                  window.lastFeedbackTime = window.lastFeedbackTime || {};
                  const nowTime = Date.now();
                  if (window.lastFeedbackTime[type] && (nowTime - window.lastFeedbackTime[type] < 100)) {
                      return; 
                  }
                  window.lastFeedbackTime[type] = nowTime;

                  let audioSrc = '';
                  if (type === 'check') audioSrc = '/audio/star.mp3';
                  else if (type === 'uncheck') audioSrc = '/audio/dong-ding.mp3';
                  else if (type === 'move') audioSrc = '/audio/paper.mp3';
                  else if (type === 'create') audioSrc = '/audio/pop.mp3';
                  else if (type === 'delete') audioSrc = '/audio/trash.mp3';
                  else if (type === 'popup') audioSrc = '/audio/popup.mp3';

                  if (audioSrc) {
                      const audio = new Audio(audioSrc);
                      const playPromise = audio.play();
                      if (playPromise !== undefined) {
                          playPromise.catch(function(e) { console.log('Áudio bloqueado:', e); });
                      }
                  } else if (type === 'uncheck_fallback') {
                      if (!window.audioCtx) {
                          window.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
                      }
                      if (window.audioCtx.state === 'suspended') window.audioCtx.resume();
                      
                      const osc = window.audioCtx.createOscillator();
                      const gain = window.audioCtx.createGain();
                      osc.connect(gain);
                      gain.connect(window.audioCtx.destination);
                      
                      osc.type = 'sine';
                      osc.frequency.setValueAtTime(1000, window.audioCtx.currentTime);
                      osc.frequency.exponentialRampToValueAtTime(500, window.audioCtx.currentTime + 0.1);
                      gain.gain.setValueAtTime(0.2, window.audioCtx.currentTime);
                      gain.gain.exponentialRampToValueAtTime(0.01, window.audioCtx.currentTime + 0.1);
                      osc.start(window.audioCtx.currentTime);
                      osc.stop(window.audioCtx.currentTime + 0.1);
                  }
              } catch (e) {
                  console.log('Áudio não suportado ou bloqueado', e);
              }
          };

          // Faz o Popper posicionar os dropdowns do Kanban com top/left (ignorando o menu lateral)
          document.addEventListener('show.bs.dropdown', (e) => {
              const toggle = e.relatedTarget || e.target;
              if (toggle && toggle.closest('.sidebar, #sidebarMenu')) return;
              const inst = toggle && window.bootstrap && bootstrap.Dropdown.getInstance(toggle);
              if (!inst || !inst._config || inst._config._scaleXYReady) return;

              const origConfig = inst._config.popperConfig;
              inst._config.popperConfig = (defaultConfig) => {
                  const resolved = typeof origConfig === 'function'
                      ? origConfig(defaultConfig)
                      : (origConfig && typeof origConfig === 'object' ? { ...defaultConfig, ...origConfig } : { ...defaultConfig });
                  const mods = Array.isArray(resolved.modifiers) ? [...resolved.modifiers] : [...(defaultConfig.modifiers || [])];
                  mods.push({ name: 'computeStyles', options: { gpuAcceleration: false } });
                  return { ...resolved, modifiers: mods };
              };
              inst._config._scaleXYReady = true;
          });

          // Reproduz o Rubber Band apenas nos modais do Kanban (ignorando modais do menu lateral)
          document.addEventListener('show.bs.modal', (e) => {
              if (!e.target || e.target.id === 'modalFotoPerfil' || e.target.id === 'modalMeuPerfil') return;
              const content = e.target.querySelector('.modal-content');
              if (!content) return;
              content.classList.remove('kanban-rubber-in');
              void content.offsetWidth;
              content.classList.add('kanban-rubber-in');
          });
          document.addEventListener('hidden.bs.modal', (e) => {
              const content = e.target && e.target.querySelector('.modal-content');
              if (content) content.classList.remove('kanban-rubber-in');
          });

          document.addEventListener('DOMContentLoaded', () => {
              const savedTheme = localStorage.getItem('kanbanTheme');
              const themeSwitch = document.getElementById('themeSwitch');
              
              if (savedTheme === 'light') {
                  document.body.classList.add('theme-light');
                  if(themeSwitch) themeSwitch.checked = true;
              }
              
              // Inicializar o seletor de mês com o mês/ano atual
              const today = new Date();
              const yyyy = today.getFullYear();
              const mm = String(today.getMonth() + 1).padStart(2, '0');
              const monthPicker = document.getElementById('kanbanMonthPicker');
              if (monthPicker) {
                  monthPicker.value = yyyy + '-' + mm;
              }

              // Recuperar ordenação salva do usuário
              const savedOrdem = localStorage.getItem('kanbanOrdem_${espacoAtual.id}_' + NOME_USUARIO);
              if (savedOrdem) {
                  try {
                      window.ordemColunas = JSON.parse(savedOrdem);
                  } catch(e) {
                      console.error('Erro ao ler ordem', e);
                  }
              }

              // Recuperar visualização salva do usuário
              const viewModeKey = 'kanbanViewMode_${espacoAtual.id}_' + NOME_USUARIO;
              const savedViewMode = localStorage.getItem(viewModeKey);
              if (savedViewMode) {
                  window.kanbanViewMode = savedViewMode;
                  
                  if(savedViewMode === 'weekday') document.getElementById('view_weekday').checked = true;
                  else if(savedViewMode === 'month') document.getElementById('view_month').checked = true;
                  else document.getElementById('view_kanban').checked = true;

                  const btnNovaCol = document.getElementById('btnNovaColunaHeader');
                  if (btnNovaCol) btnNovaCol.style.display = savedViewMode === 'default' ? 'inline-block' : 'none';
                  
                  if (monthPicker) monthPicker.style.display = savedViewMode === 'weekday' ? 'block' : 'none';
              }

              // Recuperar zoom salvo do usuário
              const savedZoom = parseInt(localStorage.getItem('kanbanZoom_${espacoAtual.id}_' + NOME_USUARIO), 10);
              window.aplicarZoomKanban(!isNaN(savedZoom) ? savedZoom : 100);

              ${espacoAtual.wallpaper ? `aplicarWallpaper('/uploads/${espacoAtual.wallpaper}');` : ''}

              if ("Notification" in window && Notification.permission !== "granted" && Notification.permission !== "denied") {
                  Notification.requestPermission();
              }

              ${avisosExclusao.length > 0 ? `
              setTimeout(() => {
                  const m = new bootstrap.Modal(document.getElementById('modalAvisoExclusao'));
                  m.show();
              }, 800);
              ` : ''}

              modalNovaColunaObj = new bootstrap.Modal(document.getElementById('modalNovaColuna'));
              modalVerImagemObj = new bootstrap.Modal(document.getElementById('modalVerImagem'));
              modalDeletarCardObj = new bootstrap.Modal(document.getElementById('modalDeletarCard'));
              modalDeletarColunaObj = new bootstrap.Modal(document.getElementById('modalDeletarColuna'));
              modalCardDetalhesObj = new bootstrap.Modal(document.getElementById('modalCardDetalhes'));
              modalDeletarAnexoObj = new bootstrap.Modal(document.getElementById('modalDeletarAnexo'));
              modalGerenciarEtiquetasObj = new bootstrap.Modal(document.getElementById('modalGerenciarEtiquetas'));
              modalAutomacoesObj = new bootstrap.Modal(document.getElementById('modalAutomacoesKanban'));
              atualizarBadgeAutomacoes();
              
              mostrarSkeletonGlobais();
              setTimeout(() => {
                  ocultarSkeletonGlobais();
                  renderizarKanban();
                  iniciarArrastoMouse();
                  iniciarParallaxWallpaper();
              }, 150);

              const descEl = document.getElementById('modalCardDescricao');
              if (descEl) {
                  descEl.addEventListener('change', function(e) {
                      if (e.target && e.target.type === 'checkbox') {
                          const checkbox = e.target;
                          const parent = checkbox.parentElement;
                          
                          if (checkbox.checked) {
                              checkbox.setAttribute('checked', 'checked'); 
                              parent.style.textDecoration = 'line-through';
                              parent.style.opacity = '0.5';
                          } else {
                              checkbox.removeAttribute('checked');
                              parent.style.textDecoration = 'none';
                              parent.style.opacity = '1';
                          }
                          salvarTextosModal(); 
                      }
                  });
              }

              // ===============================================
              // COMUNICAÇÃO DE PRESENÇA NO ESPAÇO DE TRABALHO
              // ===============================================
              const urlParamsSocket = new URLSearchParams(window.location.search);
              const espacoIdAtual = urlParamsSocket.get('espaco_id') || 1;

              socket.emit('kanban:join_workspace', { nome: NOME_USUARIO, espaco_id: espacoIdAtual });

              socket.on('kanban:online_users', (usersList) => {
                  // Filtra duplicatas caso o utilizador tenha múltiplas abas abertas
                  const unicos = [];
                  const mapaNomes = new Map();
                  for (const u of usersList) {
                      if (!mapaNomes.has(u.nome)) {
                          mapaNomes.set(u.nome, true);
                          unicos.push({ nome: u.nome, online: true });
                      }
                  }
                  renderizarUsuariosOnline(unicos);
              });
          });

          // ==========================================
          // GESTÃO DE TEMAS E WALLPAPER
          // ==========================================
          window.toggleTheme = function() {
              const themeSwitch = document.getElementById('themeSwitch');
              
              if (themeSwitch.checked) {
                  document.body.classList.add('theme-light');
                  localStorage.setItem('kanbanTheme', 'light');
              } else {
                  document.body.classList.remove('theme-light');
                  localStorage.setItem('kanbanTheme', 'dark');
              }
          };

          window.changeBackground = async function(input, espacoId) {
              if (input.files && input.files[0]) {
                  const file = input.files[0];
                  
                  if(file.size > 5 * 1024 * 1024) {
                      mostrarToast('erro', 'Aviso', 'A imagem é muito grande. Escolha uma imagem de até 5MB.');
                      input.value = '';
                      return;
                  }

                  const formData = new FormData();
                  formData.append('wallpaper', file);

                  try {
                      const response = await fetch('/espacos-trabalho/wallpaper/' + espacoId, { method: 'POST', body: formData });
                      const data = await response.json();
                      if (data.success) {
                          aplicarWallpaper(data.path);
                          mostrarToast('sucesso', 'Fundo Atualizado', 'O papel de parede foi salvo com sucesso.');
                      } else {
                          mostrarToast('erro', 'Erro', 'Falha ao salvar a imagem no servidor.');
                      }
                  } catch (err) {
                      mostrarToast('erro', 'Erro de Rede', 'Não foi possível enviar a imagem.');
                  }
              }
          };

          // ==========================================
          // PARALLAX HORIZONTAL NO WALLPAPER AO ROLAR
          // ==========================================
          const kanbanParallaxState = {
              targetX: 0,
              currentX: 0,
              rafId: null,
              bound: false
          };

          window.atualizarParallaxFundo = function(imediato = false) {
              const bgLayer = document.getElementById('kanbanWallpaperBg');
              const contentDiv = document.querySelector('.content');
              const board = document.getElementById('kanbanBoard');
              if (!bgLayer || !contentDiv || !board || !document.body.classList.contains('has-wallpaper')) return;

              const maxShiftX = Math.round(contentDiv.clientWidth * 0.05);
              const maxScrollX = board.scrollWidth - board.clientWidth;

              if (maxScrollX > 1) {
                  const ratioX = Math.min(1, Math.max(0, board.scrollLeft / maxScrollX));
                  kanbanParallaxState.targetX = (0.5 - ratioX) * 2 * maxShiftX;
              } else {
                  kanbanParallaxState.targetX = 0;
              }

              if (imediato) {
                  kanbanParallaxState.currentX = kanbanParallaxState.targetX;
                  bgLayer.style.transform =
                      'translate3d(' + kanbanParallaxState.currentX.toFixed(2) + 'px, 0, 0)';
                  return;
              }

              if (!kanbanParallaxState.rafId) {
                  const animar = () => {
                      const dx = kanbanParallaxState.targetX - kanbanParallaxState.currentX;
                      kanbanParallaxState.currentX += dx * 0.14;

                      bgLayer.style.transform =
                          'translate3d(' + kanbanParallaxState.currentX.toFixed(2) + 'px, 0, 0)';

                      if (Math.abs(dx) > 0.15) {
                          kanbanParallaxState.rafId = window.requestAnimationFrame(animar);
                      } else {
                          kanbanParallaxState.currentX = kanbanParallaxState.targetX;
                          bgLayer.style.transform =
                              'translate3d(' + kanbanParallaxState.currentX.toFixed(2) + 'px, 0, 0)';
                          kanbanParallaxState.rafId = null;
                      }
                  };
                  kanbanParallaxState.rafId = window.requestAnimationFrame(animar);
              }
          };

          window.iniciarParallaxWallpaper = function() {
              const board = document.getElementById('kanbanBoard');
              if (!board || kanbanParallaxState.bound) return;
              kanbanParallaxState.bound = true;

              board.addEventListener('scroll', () => {
                  window.atualizarParallaxFundo(false);
              }, { passive: true });

              window.addEventListener('resize', () => {
                  window.atualizarParallaxFundo(true);
              }, { passive: true });

              window.atualizarParallaxFundo(true);
          };

          window.aplicarWallpaper = function(url) {
              const bgLayer = document.getElementById('kanbanWallpaperBg');
              if (bgLayer && url) {
                  bgLayer.style.backgroundImage = 'url("' + url + '")';
                  document.body.classList.add('has-wallpaper');
                  window.atualizarParallaxFundo(true);
              }
          };

          window.clearBackground = async function(espacoId) {
              try {
                  const formData = new URLSearchParams();
                  formData.append('clear', '1');
                  const response = await fetch('/espacos-trabalho/wallpaper/' + espacoId, { method: 'POST', body: formData });
                  const data = await response.json();
                  if (data.success) {
                      const bgLayer = document.getElementById('kanbanWallpaperBg');
                      if (bgLayer) {
                          bgLayer.style.backgroundImage = '';
                          bgLayer.style.transform = 'translate3d(0, 0, 0)';
                      }
                      document.body.classList.remove('has-wallpaper');
                      mostrarToast('sucesso', 'Concluído', 'Papel de parede removido.');
                  }
              } catch (err) {
                  mostrarToast('erro', 'Erro', 'Falha ao remover o papel de parede.');
              }
          };

          window.togglePercasWorkspace = async function(ativo) {
              try {
                  const urlParams = new URLSearchParams(window.location.search);
                  const espaco_id = urlParams.get('espaco_id');
                  if(!espaco_id) return;

                  const formData = new URLSearchParams();
                  formData.append('percas_ativo', ativo ? '1' : '0');
                  
                  const response = await fetch('/espacos-trabalho/percas/' + espaco_id, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                      body: formData.toString()
                  });

                  if (response.ok) {
                      mostrarToast('sucesso', 'Sucesso!', 'Controle de percas ' + (ativo ? 'ativado' : 'desativado') + '.');
                      setTimeout(() => window.location.reload(), 1000);
                  } else {
                      mostrarToast('erro', 'Erro', 'Falha ao atualizar configuração.');
                  }
              } catch(e) {
                  mostrarToast('erro', 'Conexão', 'Falha na rede ao atualizar a funcionalidade de percas.');
              }
          };

          window.toggleDiasExclusao = function(colId, isChecked) {
              const input = document.getElementById('input_col_' + colId);
              if (input) {
                  if (isChecked) {
                      input.disabled = false;
                      if (!input.value) input.value = 30; 
                      input.focus();
                  } else {
                      input.disabled = true;
                      input.value = ''; 
                  }
              }
          };

          window.salvarExclusaoAutomatica = async function(event, form) {
              event.preventDefault();
              
              const inputs = form.querySelectorAll('input[type="number"]');
              inputs.forEach(i => {
                  if (i.disabled || !i.value) {
                      i.disabled = false;
                      i.value = 0; 
                  }
              });

              try {
                  const formData = new URLSearchParams(new FormData(form));
                  const response = await fetch('/kanban/colunas/exclusao-automatica', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                      body: formData.toString()
                  });
                  
                  if (response.ok) {
                      mostrarToast('sucesso', 'Sucesso!', 'Regras de exclusão atualizadas.');
                      bootstrap.Modal.getInstance(document.getElementById('modalExclusaoAutomatica')).hide();
                      setTimeout(() => window.location.reload(), 1000);
                  } else {
                      mostrarToast('erro', 'Erro', 'Falha ao salvar regras de exclusão.');
                  }
              } catch(e) {
                  mostrarToast('erro', 'Conexão', 'Falha na rede ao salvar as configurações.');
              }
          };

          // ==========================================
          // AUTOMAÇÕES DO WORKSPACE (CONSTRUTOR E MOTOR)
          // ==========================================
          let regrasAutomacaoEditando = [];

          const META_TIPOS_AUTOMACAO = {
              concluir_ao_mover: {
                  titulo: 'Concluir ao mover para coluna(s)',
                  icone: 'ph-fill ph-check-circle text-success',
                  desc: 'Selecione uma ou mais colunas. Quando o card chegar em qualquer uma delas, será concluído automaticamente.'
              },
              reabrir_ao_sair: {
                  titulo: 'Reabrir ao sair da conclusão',
                  icone: 'ph-fill ph-arrow-counter-clockwise text-info',
                  desc: 'Se um card concluído for movido para fora das colunas de conclusão, ele volta a ficar pendente.'
              },
              mover_ao_concluir: {
                  titulo: 'Mover ao marcar como concluído',
                  icone: 'ph-fill ph-paper-plane-right text-accent',
                  desc: 'Envia o card automaticamente para a coluna escolhida ao marcar o checkbox de concluído.'
              },
              etiqueta_ao_mover: {
                  titulo: 'Aplicar etiqueta ao entrar na coluna',
                  icone: 'ph-fill ph-tag text-primary',
                  desc: 'Adiciona automaticamente a etiqueta escolhida quando o card entrar na etapa.'
              },
              prioridade_ao_mover: {
                  titulo: 'Alterar prioridade ao entrar na coluna',
                  icone: 'ph-fill ph-flag text-danger',
                  desc: 'Define a prioridade do card automaticamente ao entrar na coluna selecionada.'
              },
              prioridade_alta_prazo: {
                  titulo: 'Elevar para prioridade Alta pelo prazo',
                  icone: 'ph-fill ph-alarm text-warning',
                  desc: 'Destaca cards pendentes no topo da coluna quando o prazo atingir o limite.'
              }
          };

          function obterRegrasAtivasWorkspace() {
              const lista = (automacoesWorkspace && Array.isArray(automacoesWorkspace.regras))
                  ? automacoesWorkspace.regras
                  : [];
              return lista.filter(r => r && r.ativo !== false);
          }

          function atualizarBadgeAutomacoes() {
              const badge = document.getElementById('badgeAutomacoesAtivas');
              if (!badge) return;
              const totalAtivas = obterRegrasAtivasWorkspace().length;
              badge.textContent = String(totalAtivas);
              badge.style.display = totalAtivas > 0 ? 'inline-block' : 'none';
          }

          function criarRegraPadrao(tipo) {
              const id = 'regra_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
              if (tipo === 'concluir_ao_mover') return { id, tipo, ativo: true, colunas: [] };
              if (tipo === 'reabrir_ao_sair') return { id, tipo, ativo: true };
              if (tipo === 'mover_ao_concluir') return { id, tipo, ativo: true, colunaId: '' };
              if (tipo === 'etiqueta_ao_mover') return { id, tipo, ativo: true, colunaId: '', etiquetaId: '' };
              if (tipo === 'prioridade_ao_mover') return { id, tipo, ativo: true, colunaId: '', prioridade: 'alta' };
              return { id, tipo: 'prioridade_alta_prazo', ativo: true, modo: 'vencido' };
          }

          window.renderizarRegrasAutomacao = function() {
              const container = document.getElementById('listaRegrasAutomacao');
              if (!container) return;

              if (!regrasAutomacaoEditando || regrasAutomacaoEditando.length === 0) {
                  container.innerHTML =
                      '<div class="text-center text-white-50 p-4 border border-custom rounded bg-custom-darker" style="font-size: 0.78rem;">' +
                          '<i class="ph-bold ph-lightning text-warning d-block mb-2" style="font-size: 1.5rem; opacity: 0.7;"></i>' +
                          'Nenhuma automação configurada neste workspace.<br>Selecione um tipo acima e clique em <strong>Adicionar</strong>.' +
                      '</div>';
                  return;
              }

              const gerarOptionsColunas = (selecionada) => {
                  let html = '<option value="">Selecione uma coluna...</option>';
                  (colunasDados || []).forEach(c => {
                      const sel = String(c.id) === String(selecionada) ? ' selected' : '';
                      html += '<option value="' + c.id + '"' + sel + '>' + window.escapeHtmlAttr(c.titulo) + '</option>';
                  });
                  return html;
              };

              const gerarOptionsEtiquetas = (selecionada) => {
                  if (!etiquetasDados || etiquetasDados.length === 0) {
                      return '<option value="">Nenhuma etiqueta criada</option>';
                  }
                  let html = '<option value="">Selecione uma etiqueta...</option>';
                  etiquetasDados.forEach(e => {
                      const sel = String(e.id) === String(selecionada) ? ' selected' : '';
                      html += '<option value="' + e.id + '"' + sel + '>' + window.escapeHtmlAttr(e.nome) + '</option>';
                  });
                  return html;
              };

              container.innerHTML = regrasAutomacaoEditando.map((regra, idx) => {
                  const meta = META_TIPOS_AUTOMACAO[regra.tipo] || { titulo: regra.tipo, icone: 'ph-bold ph-lightning', desc: '' };
                  const disabledAttr = regra.ativo ? '' : ' disabled';
                  let corpoHtml = '';

                  if (regra.tipo === 'concluir_ao_mover') {
                      const colsSelecionadas = Array.isArray(regra.colunas) ? regra.colunas.map(String) : [];
                      if (!colunasDados || colunasDados.length === 0) {
                          corpoHtml = '<div class="text-white-50 small">Nenhuma coluna cadastrada.</div>';
                      } else {
                          const checkboxes = colunasDados.map(c => {
                              const checked = colsSelecionadas.includes(String(c.id)) ? ' checked' : '';
                              return '<label class="form-check cursor-pointer m-0 px-2 py-1 border border-custom rounded bg-custom-dark d-flex align-items-center gap-2 hover-bg-custom" style="font-size: 0.76rem;">' +
                                  '<input class="form-check-input m-0" type="checkbox"' + checked + disabledAttr +
                                  ' onchange="window.toggleColunaRegraAutomacao(' + idx + ', \\'' + c.id + '\\', this.checked)">' +
                                  '<span class="rounded flex-shrink-0" style="width: 10px; height: 10px; background-color: ' + (c.cor || '#08c068') + ';"></span>' +
                                  '<span class="text-white text-truncate">' + window.escapeHtmlAttr(c.titulo) + '</span>' +
                              '</label>';
                          }).join('');
                          corpoHtml =
                              '<div class="d-flex justify-content-between align-items-center mb-1">' +
                                  '<span class="text-white-50" style="font-size: 0.68rem;">Colunas que concluem o card:</span>' +
                                  '<span class="badge bg-custom-dark border border-custom text-accent" style="font-size: 0.65rem;">' + colsSelecionadas.length + ' selecionada(s)</span>' +
                              '</div>' +
                              '<div class="d-flex flex-column gap-1" style="max-height: 145px; overflow-y: auto;">' + checkboxes + '</div>';
                      }
                  } else if (regra.tipo === 'mover_ao_concluir') {
                      corpoHtml =
                          '<label class="form-label text-white-50 mb-1" style="font-size: 0.68rem;">Coluna de destino:</label>' +
                          '<select class="form-select form-select-sm bg-custom-dark border-custom text-white"' + disabledAttr +
                          ' onchange="window.atualizarCampoRegraAutomacao(' + idx + ', \\'colunaId\\', this.value)">' +
                              gerarOptionsColunas(regra.colunaId) +
                          '</select>';
                  } else if (regra.tipo === 'etiqueta_ao_mover') {
                      corpoHtml =
                          '<div class="row g-2">' +
                              '<div class="col-6">' +
                                  '<label class="form-label text-white-50 mb-1" style="font-size: 0.68rem;">Quando entrar em:</label>' +
                                  '<select class="form-select form-select-sm bg-custom-dark border-custom text-white"' + disabledAttr +
                                  ' onchange="window.atualizarCampoRegraAutomacao(' + idx + ', \\'colunaId\\', this.value)">' +
                                      gerarOptionsColunas(regra.colunaId) +
                                  '</select>' +
                              '</div>' +
                              '<div class="col-6">' +
                                  '<label class="form-label text-white-50 mb-1" style="font-size: 0.68rem;">Aplicar etiqueta:</label>' +
                                  '<select class="form-select form-select-sm bg-custom-dark border-custom text-white"' + disabledAttr +
                                  ' onchange="window.atualizarCampoRegraAutomacao(' + idx + ', \\'etiquetaId\\', this.value)">' +
                                      gerarOptionsEtiquetas(regra.etiquetaId) +
                                  '</select>' +
                              '</div>' +
                          '</div>';
                  } else if (regra.tipo === 'prioridade_ao_mover') {
                      corpoHtml =
                          '<div class="row g-2">' +
                              '<div class="col-7">' +
                                  '<label class="form-label text-white-50 mb-1" style="font-size: 0.68rem;">Quando entrar em:</label>' +
                                  '<select class="form-select form-select-sm bg-custom-dark border-custom text-white"' + disabledAttr +
                                  ' onchange="window.atualizarCampoRegraAutomacao(' + idx + ', \\'colunaId\\', this.value)">' +
                                      gerarOptionsColunas(regra.colunaId) +
                                  '</select>' +
                              '</div>' +
                              '<div class="col-5">' +
                                  '<label class="form-label text-white-50 mb-1" style="font-size: 0.68rem;">Definir como:</label>' +
                                  '<select class="form-select form-select-sm bg-custom-dark border-custom text-white"' + disabledAttr +
                                  ' onchange="window.atualizarCampoRegraAutomacao(' + idx + ', \\'prioridade\\', this.value)">' +
                                      '<option value="alta"' + (regra.prioridade === 'alta' ? ' selected' : '') + '>Alta</option>' +
                                      '<option value="normal"' + (regra.prioridade === 'normal' ? ' selected' : '') + '>Normal</option>' +
                                      '<option value="baixa"' + (regra.prioridade === 'baixa' ? ' selected' : '') + '>Baixa</option>' +
                                  '</select>' +
                              '</div>' +
                          '</div>';
                  } else if (regra.tipo === 'prioridade_alta_prazo') {
                      corpoHtml =
                          '<select class="form-select form-select-sm bg-custom-dark border-custom text-white"' + disabledAttr +
                          ' onchange="window.atualizarCampoRegraAutomacao(' + idx + ', \\'modo\\', this.value)">' +
                              '<option value="vencido"' + (regra.modo !== 'hoje' ? ' selected' : '') + '>Apenas quando o prazo já estiver vencido</option>' +
                              '<option value="hoje"' + (regra.modo === 'hoje' ? ' selected' : '') + '>Quando vencer hoje ou já estiver vencido</option>' +
                          '</select>';
                  }

                  return '<div class="p-3 border border-custom rounded bg-custom-darker shadow-sm" style="' + (regra.ativo ? '' : 'opacity: 0.6;') + '">' +
                      '<div class="d-flex align-items-center justify-content-between gap-2 mb-1">' +
                          '<div class="form-check form-switch mb-0 d-flex align-items-center gap-2" style="padding-left: 0;">' +
                              '<input class="form-check-input cursor-pointer m-0" type="checkbox"' + (regra.ativo ? ' checked' : '') +
                              ' onchange="window.atualizarCampoRegraAutomacao(' + idx + ', \\'ativo\\', this.checked); window.renderizarRegrasAutomacao();" style="width: 32px; height: 16px;">' +
                              '<span class="text-white fw-semibold" style="font-size: 0.82rem;"><i class="' + meta.icone + ' me-1"></i>' + meta.titulo + '</span>' +
                          '</div>' +
                          '<button type="button" class="btn btn-sm btn-link text-danger p-0 text-decoration-none" onclick="window.removerRegraAutomacao(' + idx + ')" title="Remover automação">' +
                              '<i class="ph-bold ph-trash" style="font-size: 0.95rem;"></i>' +
                          '</button>' +
                      '</div>' +
                      '<p class="text-white-50 mb-2" style="font-size: 0.72rem;">' + meta.desc + '</p>' +
                      corpoHtml +
                  '</div>';
              }).join('');
          };

          window.adicionarRegraAutomacao = function() {
              const sel = document.getElementById('selectTipoNovaAutomacao');
              const tipo = sel ? sel.value : 'concluir_ao_mover';

              if ((tipo === 'reabrir_ao_sair' || tipo === 'mover_ao_concluir' || tipo === 'prioridade_alta_prazo') &&
                  regrasAutomacaoEditando.some(r => r.tipo === tipo)) {
                  return mostrarToast('erro', 'Já adicionada', 'Essa automação já está na lista abaixo.');
              }

              regrasAutomacaoEditando.push(criarRegraPadrao(tipo));
              window.renderizarRegrasAutomacao();
          };

          window.atualizarCampoRegraAutomacao = function(idx, campo, valor) {
              if (!regrasAutomacaoEditando[idx]) return;
              regrasAutomacaoEditando[idx][campo] = valor;
          };

          window.toggleColunaRegraAutomacao = function(idx, colId, marcada) {
              const regra = regrasAutomacaoEditando[idx];
              if (!regra) return;
              if (!Array.isArray(regra.colunas)) regra.colunas = [];
              const idStr = String(colId);
              if (marcada) {
                  if (!regra.colunas.includes(idStr)) regra.colunas.push(idStr);
              } else {
                  regra.colunas = regra.colunas.filter(c => String(c) !== idStr);
              }
              window.renderizarRegrasAutomacao();
          };

          window.removerRegraAutomacao = function(idx) {
              regrasAutomacaoEditando.splice(idx, 1);
              window.renderizarRegrasAutomacao();
          };

          window.abrirModalAutomacoes = function() {
              const atuais = (automacoesWorkspace && Array.isArray(automacoesWorkspace.regras))
                  ? automacoesWorkspace.regras
                  : [];
              regrasAutomacaoEditando = atuais.map(r => ({
                  ...r,
                  colunas: Array.isArray(r.colunas) ? [...r.colunas] : undefined
              }));
              window.renderizarRegrasAutomacao();
              modalAutomacoesObj.show();
          };

          window.salvarAutomacoesWorkspace = async function(event) {
              event.preventDefault();

              for (let i = 0; i < regrasAutomacaoEditando.length; i++) {
                  const r = regrasAutomacaoEditando[i];
                  if (!r.ativo) continue;
                  if (r.tipo === 'concluir_ao_mover' && (!Array.isArray(r.colunas) || r.colunas.length === 0)) {
                      return mostrarToast('erro', 'Atenção', 'Selecione ao menos uma coluna na automação de conclusão.');
                  }
                  if (r.tipo === 'mover_ao_concluir' && !r.colunaId) {
                      return mostrarToast('erro', 'Atenção', 'Selecione a coluna de destino para cards concluídos.');
                  }
                  if (r.tipo === 'etiqueta_ao_mover' && (!r.colunaId || !r.etiquetaId)) {
                      return mostrarToast('erro', 'Atenção', 'Selecione a coluna e a etiqueta na automação de etiqueta.');
                  }
                  if (r.tipo === 'prioridade_ao_mover' && !r.colunaId) {
                      return mostrarToast('erro', 'Atenção', 'Selecione a coluna na automação de prioridade.');
                  }
              }

              const btn = document.getElementById('btnSalvarAutomacoes');
              if (btn) btn.disabled = true;

              try {
                  const response = await fetch('/kanban/automacoes/${espacoAtual.id}', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ regras: regrasAutomacaoEditando })
                  });
                  const data = await response.json();
                  if (response.ok && data.success) {
                      automacoesWorkspace = data.automacoes;
                      atualizarBadgeAutomacoes();
                      modalAutomacoesObj.hide();
                      mostrarToast('sucesso', 'Automações Salvas', 'As regras deste workspace já estão ativas.');
                  } else {
                      mostrarToast('erro', 'Erro', 'Não foi possível salvar as automações.');
                  }
              } catch (err) {
                  mostrarToast('erro', 'Conexão', 'Falha de rede ao salvar automações.');
              } finally {
                  if (btn) btn.disabled = false;
              }
          };

          function emitirAtualizacaoPorAutomacao(card, resumoAcoes) {
              const tagIds = (card.etiquetas || [])
                  .map(t => typeof t === 'object' ? parseInt(t.id, 10) : parseInt(t, 10))
                  .filter(n => !isNaN(n));
              const percasP = typeof card.percas_pintura === 'string'
                  ? card.percas_pintura
                  : JSON.stringify(card.percas_pintura || []);
              const percasC = typeof card.percas_corte === 'string'
                  ? card.percas_corte
                  : JSON.stringify(card.percas_corte || []);

              window.ultimoCardAtualizadoPorMim = Date.now();
              socket.emit('atualizar_card', {
                  id: card.id,
                  cardId: card.id,
                  titulo: card.titulo || 'Sem Título',
                  descricao: card.descricao || '',
                  concluido: card.concluido ? 1 : 0,
                  prazo: card.prazo ? String(card.prazo).slice(0, 10) : '',
                  prioridade: card.prioridade || 'normal',
                  etiquetas: tagIds,
                  percas_pintura: percasP,
                  percas_corte: percasC,
                  usuario: NOME_USUARIO
              });

              if (cardAbertoId == card.id) {
                  const chk = document.getElementById('modalCardStatus');
                  if (chk) chk.checked = !!card.concluido;
                  const selPrio = document.getElementById('modalCardPrioridade');
                  if (selPrio) selPrio.value = card.prioridade || 'normal';
                  document.querySelectorAll('.tag-checkbox').forEach(cb => {
                      cb.checked = tagIds.includes(parseInt(cb.value, 10));
                  });
                  atualizarEtiquetasVisualCardModal();
              }

              renderizarKanban();
              if (resumoAcoes && resumoAcoes.length > 0) {
                  mostrarToast('sucesso', 'Automação Aplicada', resumoAcoes.join(' • '));
              }
          }

          window.aplicarAutomacoesAoMoverCard = function(card, colOrigemId, novaColunaId) {
              if (!card) return;
              if (String(colOrigemId) === String(novaColunaId)) return;

              const regrasAtivas = obterRegrasAtivasWorkspace();
              if (regrasAtivas.length === 0) return;

              const novaColStr = String(novaColunaId);
              let mudou = false;
              const acoes = [];

              const colsConclusao = new Set();
              regrasAtivas.forEach(r => {
                  if (r.tipo === 'concluir_ao_mover' && Array.isArray(r.colunas)) {
                      r.colunas.forEach(c => colsConclusao.add(String(c)));
                  } else if (r.tipo === 'mover_ao_concluir' && r.colunaId) {
                      colsConclusao.add(String(r.colunaId));
                  }
              });

              // 1. Concluir automaticamente ao entrar em qualquer uma das colunas configuradas
              const deveConcluir = regrasAtivas.some(
                  r => r.tipo === 'concluir_ao_mover' && Array.isArray(r.colunas) && r.colunas.map(String).includes(novaColStr)
              );
              if (deveConcluir) {
                  if (!Number(card.concluido)) {
                      card.concluido = 1;
                      if (card.prioridade === 'alta') card.prioridade = 'normal';
                      mudou = true;
                      acoes.push('Card concluído automaticamente');
                      window.playUIFeedback && window.playUIFeedback('check');
                  }
              }
              // 2. Reabrir se sair das colunas de conclusão
              else if (Number(card.concluido) && regrasAtivas.some(r => r.tipo === 'reabrir_ao_sair') && !colsConclusao.has(novaColStr)) {
                  card.concluido = 0;
                  mudou = true;
                  acoes.push('Card reaberto automaticamente');
              }

              // 3. Aplicar etiqueta(s) ao entrar na coluna
              regrasAtivas.forEach(r => {
                  if (r.tipo !== 'etiqueta_ao_mover' || String(r.colunaId) !== novaColStr || !r.etiquetaId) return;
                  const etiqId = parseInt(r.etiquetaId, 10);
                  const tagsAtuais = Array.isArray(card.etiquetas) ? card.etiquetas : [];
                  const jaTem = tagsAtuais.some(t => String(typeof t === 'object' ? t.id : t) === String(etiqId));
                  if (!jaTem && !isNaN(etiqId)) {
                      const tagObj = etiquetasDados.find(e => String(e.id) === String(etiqId));
                      if (tagObj) {
                          card.etiquetas = [...tagsAtuais, tagObj];
                          mudou = true;
                          acoes.push('Etiqueta "' + tagObj.nome + '" aplicada');
                      }
                  }
              });

              // 4. Alterar prioridade ao entrar na coluna
              const regraPrio = regrasAtivas.find(
                  r => r.tipo === 'prioridade_ao_mover' && String(r.colunaId) === novaColStr && r.prioridade
              );
              if (regraPrio && card.prioridade !== regraPrio.prioridade) {
                  card.prioridade = regraPrio.prioridade;
                  mudou = true;
                  const labelPrio = card.prioridade.charAt(0).toUpperCase() + card.prioridade.slice(1);
                  acoes.push('Prioridade definida como ' + labelPrio);
              }

              if (mudou) {
                  renderizarKanban();
                  setTimeout(() => emitirAtualizacaoPorAutomacao(card, acoes), 350);
              }
          };

          window.aplicarAutomacoesAoAlterarStatus = function(cardId, concluido) {
              if (!concluido) return;
              const regraMover = obterRegrasAtivasWorkspace().find(
                  r => r.tipo === 'mover_ao_concluir' && r.colunaId
              );
              if (!regraMover) return;

              const colDestino = colunasDados.find(c => String(c.id) === String(regraMover.colunaId));
              if (!colDestino) return;

              let cardAtual = null;
              let colOrigem = null;
              for (const col of colunasDados) {
                  const achado = col.cards.find(c => String(c.id) === String(cardId));
                  if (achado) { cardAtual = achado; colOrigem = col; break; }
              }
              if (!cardAtual || !colOrigem || String(colOrigem.id) === String(colDestino.id)) return;

              setTimeout(() => {
                  const idx = colOrigem.cards.findIndex(c => String(c.id) === String(cardId));
                  if (idx === -1) return;

                  const movido = colOrigem.cards.splice(idx, 1)[0];
                  movido.coluna_id = colDestino.id;
                  colDestino.cards.push(movido);

                  const novaOrdemArray = colDestino.cards.map(c => c.id);
                  window.ultimoCardMovidoPorMim = Date.now();
                  window.playUIFeedback && window.playUIFeedback('move');

                  socket.emit('mover_card', {
                      cardId: movido.id,
                      novaColunaId: colDestino.id,
                      novaOrdem: novaOrdemArray.length - 1,
                      novaOrdemArray: novaOrdemArray,
                      usuario: NOME_USUARIO,
                      nomeColuna: colDestino.titulo
                  });

                  const selectColuna = document.getElementById('modalCardColunaSelect');
                  if (cardAbertoId == movido.id && selectColuna) {
                      selectColuna.value = colDestino.id;
                      selectColuna.dataset.originalCol = colDestino.id;
                  }

                  renderizarKanban();
                  mostrarToast('sucesso', 'Automação Aplicada', 'Card movido automaticamente para "' + colDestino.titulo + '".');
                  window.aplicarAutomacoesAoMoverCard(movido, colOrigem.id, colDestino.id);
              }, 380);
          };

          window.inserirCheckboxTarefa = function() {
              const html = '<div><input type="checkbox" style="margin-right: 6px; cursor: pointer;"> Tarefa...</div>';
              document.execCommand('insertHTML', false, html);
          };

          // ==========================================
          // GESTÃO DE ETIQUETAS E TRANSFERÊNCIA DE COLUNA
          // ==========================================
          
          window.moverCardPeloSelect = function(novaColunaId) {
              if (!cardAbertoId) return;
              const selectColuna = document.getElementById('modalCardColunaSelect');
              const oldColunaId = selectColuna.dataset.originalCol;
              
              if (oldColunaId == novaColunaId) return; 
              
              window.playUIFeedback && window.playUIFeedback('move');
              window.ultimoCardMovidoPorMim = Date.now();
              
              const novaColuna = colunasDados.find(c => c.id == novaColunaId);
              if (!novaColuna) return;

              const novaOrdemArray = novaColuna.cards ? novaColuna.cards.map(c => c.id) : [];
              novaOrdemArray.push(cardAbertoId);
              const newIndex = novaOrdemArray.length - 1;
              const nomeCol = novaColuna.titulo || 'a nova coluna';

              // Atualiza colunasDados localmente de imediato
              let cardMovidoLocal = null;
              for (const col of colunasDados) {
                  const idx = col.cards.findIndex(c => c.id == cardAbertoId);
                  if (idx > -1) {
                      cardMovidoLocal = col.cards.splice(idx, 1)[0];
                      break;
                  }
              }
              if (cardMovidoLocal) {
                  cardMovidoLocal.coluna_id = novaColunaId;
                  novaColuna.cards.push(cardMovidoLocal);
                  console.log('[RASTREIO KANBAN] Select moveu Card #' + cardAbertoId + ' | Coluna ' + oldColunaId + ' -> ' + novaColunaId + ' (' + nomeCol + ')');
              }

              socket.emit('mover_card', { 
                  cardId: cardAbertoId, 
                  novaColunaId: novaColunaId, 
                  novaOrdem: newIndex, 
                  novaOrdemArray: novaOrdemArray, 
                  usuario: NOME_USUARIO,
                  nomeColuna: nomeCol
              });

              selectColuna.dataset.originalCol = novaColunaId;
              renderizarKanban();
              mostrarToast('sucesso', 'Movido!', 'Card movido para ' + nomeCol + '.');
              if (cardMovidoLocal) {
                  window.aplicarAutomacoesAoMoverCard(cardMovidoLocal, oldColunaId, novaColunaId);
              }
          };

          window.abrirModalEtiquetas = function() {
              renderizarListaEtiquetas();
              modalGerenciarEtiquetasObj.show();
          };

          window.selecionarCorEtiqueta = function(element, cor) {
              document.getElementById('inputCorEtiqueta').value = cor;
              document.querySelectorAll('#paletaCoresEtiqueta .color-square').forEach(el => el.classList.remove('active'));
              element.classList.add('active');
          };

          window.renderizarListaEtiquetas = function() {
              const container = document.getElementById('listaEtiquetasExistentes');
              if (etiquetasDados.length === 0) {
                  container.innerHTML = '<div class="text-white-50 text-center small p-2">Nenhuma etiqueta criada.</div>';
                  return;
              }
              container.innerHTML = etiquetasDados.map(e => {
                  return '<div class="d-flex justify-content-between align-items-center p-2 bg-custom-dark border border-custom rounded">' +
                         '<div class="d-flex align-items-center gap-2">' +
                         '<div class="rounded-pill shadow-sm" style="width: 22px; height: 8px; background-color: ' + e.cor + '; border: 1px solid rgba(255,255,255,0.2);"></div>' +
                         '<span class="text-white fw-medium" style="font-size: 0.8rem;">' + window.escapeHtmlAttr(e.nome) + '</span>' +
                         '</div>' +
                         '<button class="btn btn-sm text-danger p-0 m-0" onclick="deletarEtiqueta(' + e.id + ')"><i class="ph-bold ph-x"></i></button>' +
                         '</div>';
              }).join('');
          };

          window.salvarNovaEtiqueta = function() {
              const nome = document.getElementById('inputNomeEtiqueta').value.trim();
              const cor = document.getElementById('inputCorEtiqueta').value;
              const urlParams = new URLSearchParams(window.location.search);
              const espaco_id = urlParams.get('espaco_id') || 1;

              if (nome) {
                  socket.emit('nova_etiqueta', { nome, cor, espaco_id });
                  document.getElementById('inputNomeEtiqueta').value = '';
                  mostrarToast('sucesso', 'A Guardar', 'A etiqueta está a ser processada.');
              }
          };

          window.deletarEtiqueta = function(id) {
              socket.emit('deletar_etiqueta', id);
              etiquetasDados = etiquetasDados.filter(e => e.id != id);
              renderizarListaEtiquetas();
              renderizarDropdownEtiquetasModal();
              renderizarKanban(); 
              mostrarToast('sucesso', 'Removido', 'Etiqueta eliminada.');
          };

          window.renderizarDropdownEtiquetasModal = function() {
              const list = document.getElementById('dropdownEtiquetasLista');
              if (!list) return;
              if (etiquetasDados.length === 0) {
                  list.innerHTML = '<li class="px-2 text-white-50 small">Nenhuma etiqueta cadastrada.</li>';
                  return;
              }
              list.innerHTML = etiquetasDados.map(e => {
                  return '<li>' +
                         '<label class="dropdown-item d-flex align-items-center gap-2 cursor-pointer bg-transparent hover-bg-custom py-1">' +
                         '<input class="form-check-input m-0 tag-checkbox bg-custom-darker border-custom" type="checkbox" value="' + e.id + '" onchange="triggerEtiquetasChange()">' +
                         '<div class="rounded-pill shadow-sm" style="width: 22px; height: 8px; background-color: ' + e.cor + '; border: 1px solid rgba(255,255,255,0.2); flex-shrink: 0;"></div>' +
                         '<span class="text-white" style="font-size: 0.8rem;">' + window.escapeHtmlAttr(e.nome) + '</span>' +
                         '</label>' +
                         '</li>';
              }).join('');
          };

          window.atualizarEtiquetasVisualCardModal = function() {
              const selecionados = Array.from(document.querySelectorAll('.tag-checkbox:checked')).map(cb => parseInt(cb.value));
              const visual = document.getElementById('modalCardEtiquetasVisual');
              const placeholder = document.getElementById('modalCardEtiquetasSelecionadas');

              if (selecionados.length === 0) {
                  visual.innerHTML = '';
                  placeholder.innerText = 'Selecione as etiquetas...';
                  return;
              }

              placeholder.innerText = selecionados.length + ' selecionada(s)';
              visual.innerHTML = selecionados.map(id => {
                  const tag = etiquetasDados.find(e => e.id == id);
                  if(!tag) return '';
                  return '<span class="badge d-flex align-items-center gap-2 border shadow-sm text-white" ' +
                         'style="border-color: ' + hexToRgba(tag.cor, 0.4) + ' !important; color: ' + tag.cor + ';">' +
                         '<div class="rounded-pill" ' +
                         'style="width: 22px; height: 8px; background-color: ' + tag.cor + '; border: 1px solid rgba(255,255,255,0.2); flex-shrink: 0;"></div>' +
                         window.escapeHtmlAttr(tag.nome) +
                         '</span>';
              }).join('');
          };

          window.triggerEtiquetasChange = function() {
              atualizarEtiquetasVisualCardModal();
              salvarTextosModal();
          };

          // ==========================================
          // BARRA DE PESQUISA (LIVE SEARCH)
          // ==========================================
          window.pesquisarCardsKanban = function(termo) {
              const resultsContainer = document.getElementById('searchResultsKanban');
              const clearBtn = document.getElementById('clearSearchBtn');
              
              if (!termo || termo.trim().length < 2) {
                  resultsContainer.classList.add('d-none');
                  if (clearBtn) clearBtn.style.display = 'none';
                  return;
              }
              if (clearBtn) clearBtn.style.display = 'block';
              
              const query = termo.toLowerCase();
              let matches = [];
              
              colunasDados.forEach(col => {
                  if(col.cards) {
                      col.cards.forEach(card => {
                          const tituloMatch = card.titulo && card.titulo.toLowerCase().includes(query);
                          const descMatch = card.descricao && card.descricao.toLowerCase().includes(query);
                          if (tituloMatch || descMatch) {
                              matches.push({ card, colNome: col.titulo });
                          }
                      });
                  }
              });

              if (matches.length > 0) {
                  resultsContainer.innerHTML = matches.map(m => {
                      const dataCriacao = formatarDataCompleta(m.card.criado_em || new Date().toISOString());
                      
                      let anexoPreview = '';
                      if (m.card.anexos && m.card.anexos.length > 0) {
                          const anexo = m.card.anexos[0];
                          const isImage = anexo.tipo && anexo.tipo.includes('image');
                          const path = '/uploads/' + anexo.nome_arquivo;
                          if (isImage) {
                              anexoPreview = \`<img src="\${path}" class="rounded ms-2 border border-custom" style="width: 32px; height: 32px; object-fit: cover;">\`;
                          } else {
                              anexoPreview = \`<div class="rounded ms-2 d-flex align-items-center justify-content-center bg-custom-dark border border-custom text-white-50" style="width: 32px; height: 32px;"><i class="ph-fill ph-file-pdf"></i></div>\`;
                          }
                      }

                      return '<div class="p-2 border-bottom border-custom hover-bg-custom cursor-pointer d-flex justify-content-between align-items-center" onclick="document.getElementById(\\'searchResultsKanban\\').classList.add(\\'d-none\\'); abrirModalCard(' + m.card.id + ');">' +
                             '<div class="flex-grow-1 overflow-hidden">' +
                             '<div class="fw-bold text-white text-truncate" style="font-size: 0.85rem;">' + (m.card.titulo || 'Sem Título') + '</div>' +
                             '<div class="text-white-50 d-flex align-items-center gap-2 mt-1" style="font-size: 0.7rem;">' +
                             '<span><i class="ph-bold ph-calendar-blank me-1"></i>' + dataCriacao + '</span>' +
                             '<span>|</span>' +
                             '<span>Coluna: <span class="text-accent">' + m.colNome + '</span></span>' +
                             '</div>' +
                             '</div>' +
                             anexoPreview +
                             '</div>';
                  }).join('');
              } else {
                  resultsContainer.innerHTML = '<div class="p-2 text-white-50 small text-center">Nenhum card encontrado.</div>';
              }
              resultsContainer.classList.remove('d-none');
          };

          window.limparPesquisaKanban = function() {
              const input = document.getElementById('searchInputKanban');
              const clearBtn = document.getElementById('clearSearchBtn');
              const resultsContainer = document.getElementById('searchResultsKanban');
              
              if (input) input.value = '';
              if (clearBtn) clearBtn.style.display = 'none';
              if (resultsContainer) resultsContainer.classList.add('d-none');
          };

          // EVENTO GLOBAL DE CLIQUE (LIDA COM OS LINKS DOS CARDS E DO MODAL DE FORMA NATIVA E SEGURA)
          document.addEventListener('click', (e) => {
              const searchContainer = document.getElementById('searchResultsKanban');
              if (searchContainer && !e.target.closest('#searchInputKanban') && !e.target.closest('#searchResultsKanban')) {
                  searchContainer.classList.add('d-none');
              }
              
              const link = e.target.closest('a');
              if (link && (link.closest('.preview-html') || link.closest('.card-desc-modal'))) {
                  e.preventDefault(); 
                  e.stopPropagation(); 
                  if(link.href) window.open(link.href, link.target || '_blank');
              }
          });

          // ==========================================
          // ARRASTAR O QUADRO E SCROLL HORIZONTAL
          // ==========================================
          window.iniciarArrastoMouse = function() {
              const kanbanBoard = document.getElementById('kanbanBoard');
              let isDraggingBoard = false, startX, scrollLeft;

              kanbanBoard.addEventListener('mousedown', (e) => {
                  if (e.target.closest('.kanban-card') || e.target.closest('.kanban-header') || e.target.closest('button') || e.target.closest('input') || e.target.closest('select')) return;
                  isDraggingBoard = true;
                  kanbanBoard.style.cursor = 'grabbing';
                  startX = e.pageX - kanbanBoard.offsetLeft;
                  scrollLeft = kanbanBoard.scrollLeft;
              });
              kanbanBoard.addEventListener('mouseleave', () => { isDraggingBoard = false; kanbanBoard.style.cursor = 'grab'; });
              kanbanBoard.addEventListener('mouseup', () => { isDraggingBoard = false; kanbanBoard.style.cursor = 'grab'; });
              kanbanBoard.addEventListener('mousemove', (e) => {
                  if (!isDraggingBoard) return;
                  e.preventDefault();
                  const x = e.pageX - kanbanBoard.offsetLeft;
                  kanbanBoard.scrollLeft = scrollLeft - ((x - startX) * 1.5);
              });
          };

          window.autoLinkify = function(element) {
              const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, null, false);
              const nodesToReplace = [];
              let node;
              while (node = walker.nextNode()) {
                  let p = node.parentNode;
                  let isInsideLink = false;
                  while(p && p !== element) {
                      if(p.tagName === 'A') { isInsideLink = true; break; }
                      p = p.parentNode;
                  }
                  if (isInsideLink) continue;
                  
                  const urlRegex = /(https?:\\/\\/[^\\s<]+)/g;
                  if (urlRegex.test(node.nodeValue)) {
                      nodesToReplace.push(node);
                  }
              }
              nodesToReplace.forEach(n => {
                  const urlRegex = /(https?:\\/\\/[^\\s<]+)/g;
                  const fragment = document.createDocumentFragment();
                  const parts = n.nodeValue.split(urlRegex);
                  parts.forEach(part => {
                      if(urlRegex.test(part)) {
                          const a = document.createElement('a');
                          a.href = part;
                          a.target = "_blank";
                          a.className = "text-accent text-decoration-underline";
                          a.style.pointerEvents = "auto";
                          a.textContent = part;
                          fragment.appendChild(a);
                      } else if(part) {
                          fragment.appendChild(document.createTextNode(part));
                      }
                  });
                  n.parentNode.replaceChild(fragment, n);
              });
          };

          window.formatarDataCompleta = function(dataStr) {
              if (!dataStr) return '';
              const data = new Date(dataStr);
              if (isNaN(data)) return '';
              const dia = String(data.getDate()).padStart(2, '0');
              const mes = String(data.getMonth() + 1).padStart(2, '0');
              const ano = data.getFullYear();
              return dia + '/' + mes + '/' + ano;
          };

          window.calcularBadgeDiasRestantes = function(prazoStr, isConcluido) {
              if (isConcluido) {
                  return '<span class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-50 px-2" style="font-size:0.7rem;"><i class="ph-bold ph-check me-1"></i>Concluído</span>';
              }
              if (!prazoStr) return '';
              const hoje = new Date();
              hoje.setHours(0,0,0,0);
              const partes = prazoStr.split('-');
              if(partes.length !== 3) return '';
              const prazoDate = new Date(partes[0], partes[1] - 1, partes[2]);
              const diffTime = prazoDate - hoje;
              const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
              
              const mesesAbr = ['Jan.','Fev.','Mar.','Abr.','Mai.','Jun.','Jul.','Ago.','Setem.','Out.','Nov.','Dez.'];
              const dia = String(prazoDate.getDate()).padStart(2, '0');
              const mesStr = mesesAbr[prazoDate.getMonth()];
              const textoData = dia + ' de ' + mesStr + '.';
              
              if (diffDays < 0) {
                  return '<span class="badge bg-danger bg-opacity-10 text-danger border border-danger border-opacity-50 px-2 fw-bold" style="font-size:0.7rem;"><i class="ph-fill ph-warning me-1"></i>' + textoData + '</span>';
              } else if (diffDays === 0) {
                  return '<span class="badge bg-danger bg-opacity-10 text-danger border border-danger border-opacity-50 px-2 fw-bold" style="font-size:0.7rem;"><i class="ph-bold ph-clock me-1"></i>' + textoData + '</span>';
              } else if (diffDays === 1) {
                  return '<span class="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-50 px-2 fw-bold" style="font-size:0.7rem;"><i class="ph-bold ph-clock me-1"></i>' + textoData + '</span>';
              } else {
                  return '<span class="badge bg-custom-dark border-custom text-accent px-2 fw-normal" style="font-size:0.65rem;"><i class="ph-bold ph-calendar-blank me-1"></i>' + textoData + '</span>';
              }
          };

          window.selecionarCorNovaColuna = function(element, cor) {
              document.getElementById('inputCorColuna').value = cor;
              document.querySelectorAll('#paletaCoresNovaColuna .color-square').forEach(el => el.classList.remove('active'));
              element.classList.add('active');
          };

          window.abrirImagemGrande = function(url, event) {
              if(event) event.stopPropagation();
              document.getElementById('imgPreviewGrande').src = url;
              modalVerImagemObj.show();
          };

          // ==========================================
          // GERAÇÃO DE COLUNAS VIRTUAIS (NOVO)
          // ==========================================
          function getVirtualColsWeekday() {
              const hoje = new Date();
              hoje.setHours(0,0,0,0);
              
              const monthPicker = document.getElementById('kanbanMonthPicker');
              let selYear = hoje.getFullYear();
              let selMonth = hoje.getMonth();
              
              if (monthPicker && monthPicker.value) {
                  const parts = monthPicker.value.split('-');
                  if (parts.length === 2) {
                      selYear = parseInt(parts[0], 10);
                      selMonth = parseInt(parts[1], 10) - 1; 
                  }
              }
              
              const isMesAtual = selYear === hoje.getFullYear() && selMonth === hoje.getMonth();
              let segundaBase;

              if (isMesAtual) {
                  const diaSemanaHoje = hoje.getDay();
                  const diffParaSegunda = diaSemanaHoje === 0 ? -6 : 1 - diaSemanaHoje;
                  segundaBase = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + diffParaSegunda);
              } else {
                  const primeiroDiaMes = new Date(selYear, selMonth, 1);
                  const offsetPrimeiraSegunda = (1 - primeiroDiaMes.getDay() + 7) % 7;
                  segundaBase = new Date(selYear, selMonth, 1 + offsetPrimeiraSegunda);
              }

              const fmtDiaMes = (offsetDias) => {
                  const dt = new Date(segundaBase.getFullYear(), segundaBase.getMonth(), segundaBase.getDate() + offsetDias);
                  const d = String(dt.getDate()).padStart(2, '0');
                  const m = String(dt.getMonth() + 1).padStart(2, '0');
                  return '(' + d + '/' + m + ')';
              };

              const cols = [
                  { id: 'v_atrasados', titulo: 'Atrasados (Vencidos)', cor: '#dc3545', cards: [], isVirtual: true },
                  { id: 'v_seg', titulo: 'Segunda-feira ' + fmtDiaMes(0), cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_ter', titulo: 'Terça-feira ' + fmtDiaMes(1), cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_qua', titulo: 'Quarta-feira ' + fmtDiaMes(2), cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_qui', titulo: 'Quinta-feira ' + fmtDiaMes(3), cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_sex', titulo: 'Sexta-feira ' + fmtDiaMes(4), cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_sab', titulo: 'Sábado ' + fmtDiaMes(5), cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_dom', titulo: 'Domingo ' + fmtDiaMes(6), cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_semprazo', titulo: 'Sem Prazo Definido', cor: '#6c757d', cards: [], isVirtual: true }
              ];

              colunasDados.forEach(col => {
                  if(col.cards) {
                      col.cards.forEach(card => {
                          const clonedCard = {...card, originalColor: col.cor || '#08c068', originalColName: col.titulo};
                          if(!card.prazo) {
                              cols.find(c => c.id === 'v_semprazo').cards.push(clonedCard);
                              return;
                          }
                          const partes = String(card.prazo).slice(0, 10).split('-');
                          if(partes.length !== 3) {
                              cols.find(c => c.id === 'v_semprazo').cards.push(clonedCard);
                              return;
                          }
                          const prazoDate = new Date(partes[0], partes[1] - 1, partes[2]);
                          const diffTime = prazoDate - hoje;
                          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                          if(diffDays < 0 && !card.concluido) {
                              cols.find(c => c.id === 'v_atrasados').cards.push(clonedCard);
                          } else {
                              if (prazoDate.getMonth() === selMonth && prazoDate.getFullYear() === selYear) {
                                  const day = prazoDate.getDay();
                                  const mapDay = ['v_dom', 'v_seg', 'v_ter', 'v_qua', 'v_qui', 'v_sex', 'v_sab'];
                                  cols.find(c => c.id === mapDay[day]).cards.push(clonedCard);
                              }
                          }
                      });
                  }
              });
              
              return cols;
          }

          function getVirtualColsMonth() {
              const hoje = new Date();
              hoje.setHours(0,0,0,0);

              const cols = [
                  { id: 'v_atrasados', titulo: 'Atrasados (Vencidos)', cor: '#dc3545', cards: [], isVirtual: true },
                  { id: 'v_0', titulo: 'Janeiro', cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_1', titulo: 'Fevereiro', cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_2', titulo: 'Março', cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_3', titulo: 'Abril', cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_4', titulo: 'Maio', cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_5', titulo: 'Junho', cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_6', titulo: 'Julho', cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_7', titulo: 'Agosto', cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_8', titulo: 'Setembro', cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_9', titulo: 'Outubro', cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_10', titulo: 'Novembro', cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_11', titulo: 'Dezembro', cor: '#08c068', cards: [], isVirtual: true },
                  { id: 'v_semprazo', titulo: 'Sem Prazo Definido', cor: '#6c757d', cards: [], isVirtual: true }
              ];

              colunasDados.forEach(col => {
                  if(col.cards) {
                      col.cards.forEach(card => {
                          const clonedCard = {...card, originalColor: col.cor || '#08c068', originalColName: col.titulo};
                          if(!card.prazo) {
                              cols.find(c => c.id === 'v_semprazo').cards.push(clonedCard);
                              return;
                          }
                          const partes = String(card.prazo).slice(0, 10).split('-');
                          if(partes.length !== 3) {
                              cols.find(c => c.id === 'v_semprazo').cards.push(clonedCard);
                              return;
                          }
                          const prazoDate = new Date(partes[0], partes[1] - 1, partes[2]);
                          const diffTime = prazoDate - hoje;
                          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                          if(diffDays < 0 && !card.concluido) {
                              cols.find(c => c.id === 'v_atrasados').cards.push(clonedCard);
                          } else {
                              const month = prazoDate.getMonth();
                              cols.find(c => c.id === 'v_' + month).cards.push(clonedCard);
                          }
                      });
                  }
              });
              
              return cols.filter(c => c.cards.length > 0 || c.id === 'v_atrasados' || c.id === 'v_semprazo');
          }

          // ==========================================
          // RENDERIZAÇÃO DO KANBAN BOARD E DOS ROWS DINÂMICOS
          // ==========================================
          window.adicionarLinhaPerca = function(tipo, dados = {}) {
              const container = document.getElementById('containerPercas' + tipo);
              if (!container) return;

              const div = document.createElement('div');
              div.className = 'row g-2 align-items-end perca-row p-0 mb-3 position-relative';
              
              div.innerHTML = \`
                  <div class="col-12 col-md-3">
                      <label class="text-white-50 fw-bold mb-1" style="font-size: 0.65rem;">Operador 1</label>
                      <select class="form-select form-select-sm bg-custom-darker border-custom text-white perca-op1" onchange="salvarTextosModal()">
                          <option value="">Selecione...</option>
                          \${optionsOperadoresHtml}
                      </select>
                  </div>
                  <div class="col-12 col-md-3">
                      <label class="text-white-50 fw-bold mb-1" style="font-size: 0.65rem;">Operador 2</label>
                      <select class="form-select form-select-sm bg-custom-darker border-custom text-white perca-op2" onchange="salvarTextosModal()">
                          <option value="">Selecione...</option>
                          \${optionsOperadoresHtml}
                      </select>
                  </div>
                  <div class="col-4 col-md-2">
                      <label class="text-white-50 fw-bold mb-1" style="font-size: 0.65rem;">Qtd</label>
                      <input type="number" class="form-control form-control-sm bg-custom-darker border-custom text-white perca-qtd" onchange="salvarTextosModal()" min="1" placeholder="0">
                  </div>
                  <div class="col-8 col-md-4 pe-4">
                      <label class="text-white-50 fw-bold mb-1" style="font-size: 0.65rem;">Chapas</label>
                      <select class="form-select form-select-sm bg-custom-darker border-custom text-white perca-chapa" onchange="salvarTextosModal()">
                          <option value="">Selecione a chapa...</option>
                          \${optionsChapasHtml}
                      </select>
                  </div>
                  <button type="button" class="btn btn-sm btn-danger position-absolute shadow-sm" style="width: 22px; height: 22px; top: 18px; right: 0; border-radius: 50%; padding: 0; z-index: 10; font-size: 0.65rem;" onclick="this.closest('.perca-row').remove(); salvarTextosModal();" title="Remover"><i class="ph-bold ph-x"></i></button>
              \`;

              if (dados.op1) div.querySelector('.perca-op1').value = dados.op1;
              if (dados.op2) div.querySelector('.perca-op2').value = dados.op2;
              if (dados.qtd) div.querySelector('.perca-qtd').value = dados.qtd;

              if (dados.chapa) {
                  const selectChapa = div.querySelector('.perca-chapa');
                  const existeOpcao = Array.from(selectChapa.options).some(opt => opt.value === dados.chapa);
                  if (!existeOpcao) {
                      const optLegado = document.createElement('option');
                      optLegado.value = dados.chapa;
                      optLegado.textContent = dados.material ? (dados.chapa + ' (' + dados.material + ')') : dados.chapa;
                      selectChapa.appendChild(optLegado);
                  }
                  selectChapa.value = dados.chapa;
              }

              container.appendChild(div);
          };

          window.renderizarKanban = function() {
              const board = document.getElementById('kanbanBoard');
              board.innerHTML = ''; 

              let sourceColunas = colunasDados;
              if (window.kanbanViewMode === 'weekday') {
                  sourceColunas = getVirtualColsWeekday();
              } else if (window.kanbanViewMode === 'month') {
                  sourceColunas = getVirtualColsMonth();
              }

              const animarEntrada = !window.kanbanEntradaAnimada;

              sourceColunas.forEach((col, idx) => {
                  const isVirtual = col.isVirtual;
                  const corColuna = col.cor || '#08c068';
                  const bgHeader = hexToRgba(corColuna, 0.24);
                  
                  const colDiv = document.createElement('div');
                  colDiv.className = animarEntrada ? 'kanban-column kanban-col-enter' : 'kanban-column';
                  if (animarEntrada) {
                      colDiv.style.setProperty('--enter-delay', Math.min(idx * 55, 440) + 'ms');
                  }
                  colDiv.dataset.id = col.id;
                  
                  let cardsHTML = '';
                  if (col.cards && col.cards.length > 0) {
                      const tipoOrdem = window.ordemColunas[col.id] || 'default';
                      
                      let cardsParaProcessar = col.cards;
                      if (window.filtroEtiquetasAtivo && window.filtroEtiquetasAtivo.length > 0) {
                          cardsParaProcessar = cardsParaProcessar.filter(card => {
                              const tagIds = (card.etiquetas || []).map(t => typeof t === 'object' ? t.id : t);
                              return window.filtroEtiquetasAtivo.some(id => tagIds.includes(id));
                          });
                      }

                      let cardsOrdenados = [...cardsParaProcessar].sort((a, b) => {
                          // Alta prioridade SEMPRE por cima
                          if (a.prioridade === 'alta' && b.prioridade !== 'alta') return -1;
                          if (b.prioridade === 'alta' && a.prioridade !== 'alta') return 1;

                          if (tipoOrdem === 'criacao_asc') {
                              const dataA = a.criado_em ? new Date(a.criado_em).getTime() : 0;
                              const dataB = b.criado_em ? new Date(b.criado_em).getTime() : 0;
                              return dataA - dataB;
                          } else if (tipoOrdem === 'criacao_desc') {
                              const dataA = a.criado_em ? new Date(a.criado_em).getTime() : 0;
                              const dataB = b.criado_em ? new Date(b.criado_em).getTime() : 0;
                              return dataB - dataA;
                          } else if (tipoOrdem === 'prazo_asc') {
                              if (!a.prazo && b.prazo) return 1;  
                              if (a.prazo && !b.prazo) return -1; 
                              if (!a.prazo && !b.prazo) return 0;
                              return new Date(a.prazo).getTime() - new Date(b.prazo).getTime();
                          } else if (tipoOrdem === 'prazo_desc') {
                              if (!a.prazo && b.prazo) return 1;  
                              if (a.prazo && !b.prazo) return -1; 
                              if (!a.prazo && !b.prazo) return 0;
                              return new Date(b.prazo).getTime() - new Date(a.prazo).getTime();
                          } else if (tipoOrdem === 'etiqueta_asc' || tipoOrdem === 'etiqueta_desc') {
                              const obterNomeTag = (card) => {
                                  if (!card || !Array.isArray(card.etiquetas) || card.etiquetas.length === 0) return '';
                                  const primeira = card.etiquetas[0];
                                  if (primeira && typeof primeira === 'object' && primeira.nome) {
                                      return String(primeira.nome).toLowerCase();
                                  }
                                  const tagId = (primeira && typeof primeira === 'object') ? primeira.id : primeira;
                                  const encontrada = etiquetasDados.find(e => String(e.id) === String(tagId));
                                  return encontrada && encontrada.nome ? String(encontrada.nome).toLowerCase() : '';
                              };

                              const tagA = obterNomeTag(a);
                              const tagB = obterNomeTag(b);
                              if (!tagA && !tagB) return 0;
                              if (!tagA) return 1;
                              if (!tagB) return -1;
                              return tipoOrdem === 'etiqueta_asc'
                                  ? tagA.localeCompare(tagB)
                                  : tagB.localeCompare(tagA);
                          } else {
                              if (!a.prazo && b.prazo) return 1;  
                              if (a.prazo && !b.prazo) return -1; 
      
                              if (a.prazo && b.prazo) {
                                  const dataA = new Date(a.prazo);
                                  const dataB = new Date(b.prazo);
                                  
                                  if (dataA.getTime() !== dataB.getTime()) {
                                      return dataA - dataB;
                                  }
                              }
      
                              return 0; 
                          }
                      });
                      cardsOrdenados.forEach(card => { 
                          const cardCor = isVirtual ? card.originalColor : corColuna;
                          cardsHTML += gerarHTMLCard(card, cardCor, isVirtual); 
                      });
                  }

                  const dropdownCores = isVirtual ? 
                      \`<div class="shadow-sm d-inline-block me-1 flex-shrink-0" style="width: 14px; height: 14px; border-radius: 3px; background-color: \${corColuna}; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.2);"></div>\` : 
                      \`<div class="dropdown d-inline-block flex-shrink-0">
                          <button class="btn btn-sm p-0 border-0 dropdown-toggle hide-caret d-flex align-items-center" type="button" data-bs-toggle="dropdown" data-bs-popper-config='{"strategy":"fixed"}'>
                              <div class="shadow-sm" style="width: 14px; height: 14px; border-radius: 3px; background-color: \${corColuna}; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.2);"></div>
                          </button>
                          <div class="dropdown-menu dropdown-menu-dark p-2 shadow-lg border-custom" style="background-color: #2a2a2a; z-index: 1060;">
                              <div style="display: grid; grid-template-columns: repeat(3, 26px); gap: 6px; justify-content: center;">
                                  \${paletaBase.map(c => \`<div class="color-square" style="background-color: \${c}; margin: 0;" onclick="atualizarCorColuna(\${col.id}, '\${c}')"></div>\`).join('')}
                              </div>
                          </div>
                      </div>\`;

                  // Condicionais para exibir as setas de mover apenas se for possível
                  const podeMoverEsquerda = idx > 0;
                  const podeMoverDireita = idx < sourceColunas.length - 1;
                  
                  const btnEsquerdaHtml = podeMoverEsquerda ? \`
                      <button class="btn btn-sm btn-outline-secondary w-100 d-flex align-items-center justify-content-between mb-1 border-custom" type="button" onclick="moverColunaKanban('\${col.id}', 'esquerda')">
                          <i class="ph-bold ph-arrow-left"></i> <span>Mover para Esquerda</span>
                      </button>
                  \` : '';
                  
                  const btnDireitaHtml = podeMoverDireita ? \`
                      <button class="btn btn-sm btn-outline-secondary w-100 d-flex align-items-center justify-content-between mb-3 border-custom" type="button" onclick="moverColunaKanban('\${col.id}', 'direita')">
                          <span>Mover para Direita</span> <i class="ph-bold ph-arrow-right"></i>
                      </button>
                  \` : '';

                  const dropdownConfigColuna = isVirtual ? 
                      '' : 
                      \`<div class="dropdown d-inline-block ms-auto">
                          <button class="btn btn-sm btn-link p-1 px-2 text-white-50 text-decoration-none" type="button" data-bs-toggle="dropdown" aria-expanded="false" data-bs-auto-close="outside" title="Configurações da Coluna" data-bs-popper-config='{"strategy":"fixed"}'>
                              <i class="ph-bold ph-gear" style="font-size:1rem;"></i>
                          </button>
                          <div class="dropdown-menu dropdown-menu-dark p-3 shadow-lg border-custom" style="min-width: 240px; background-color: #2a2a2a; z-index: 1060;">
                              
                              <h6 class="text-white fw-bold mb-2" style="font-size: 0.8rem;">Posição da Coluna</h6>
                              \${btnEsquerdaHtml}
                              \${btnDireitaHtml}
                              
                              <h6 class="text-white fw-bold mb-2 border-top border-custom pt-3" style="font-size: 0.8rem;">Ordenar Tarefas</h6>
                              <select class="form-select form-select-sm bg-custom-darker border-custom text-white mb-3 shadow-sm" onchange="window.ordenarColuna('\${col.id}', this.value)">
                                  <option value="default" \${window.ordemColunas[col.id] === 'default' || !window.ordemColunas[col.id] ? 'selected' : ''}>Padrão (Prazo e Prioridade)</option>
                                  <option value="criacao_asc" \${window.ordemColunas[col.id] === 'criacao_asc' ? 'selected' : ''}>Criação (Mais Antigos)</option>
                                  <option value="criacao_desc" \${window.ordemColunas[col.id] === 'criacao_desc' ? 'selected' : ''}>Criação (Mais Recentes)</option>
                                  <option value="prazo_asc" \${window.ordemColunas[col.id] === 'prazo_asc' ? 'selected' : ''}>Prazo (Crescente)</option>
                                  <option value="prazo_desc" \${window.ordemColunas[col.id] === 'prazo_desc' ? 'selected' : ''}>Prazo (Decrescente)</option>
                                  <option value="etiqueta_asc" \${window.ordemColunas[col.id] === 'etiqueta_asc' ? 'selected' : ''}>Etiquetas (A-Z)</option>
                                  <option value="etiqueta_desc" \${window.ordemColunas[col.id] === 'etiqueta_desc' ? 'selected' : ''}>Etiquetas (Z-A)</option>
                              </select>
                              
                              <h6 class="text-white fw-bold mb-2 mt-3" style="font-size: 0.8rem;">Limpeza Manual</h6>
                              <p class="text-white-50 mb-2" style="font-size: 0.7rem;">Excluir cards com mais de X dias:</p>
                              <div class="input-group input-group-sm mb-3">
                                  <input type="number" id="input_limpeza_col_\${col.id}" class="form-control bg-custom-darker border-custom text-white" placeholder="Ex: 10" min="0">
                                  <button class="btn btn-danger fw-bold" type="button" onclick="limparCardsColuna('\${col.id}')">Excluir</button>
                              </div>
                              <hr class="dropdown-divider border-custom my-2">
                              <button class="btn btn-sm btn-outline-danger w-100 fw-bold d-flex align-items-center justify-content-center gap-2" type="button" onclick="limparCardsVencidosColuna('\${col.id}')">
                                  <i class="ph-bold ph-calendar-x"></i> Excluir Vencidos
                              </button>
                          </div>
                      </div>\`;

                  const titleEditable = isVirtual ? 
                      \`<span class="text-truncate fw-bold me-2" style="padding: 2px 4px; font-size: 0.9rem;" title="\${window.escapeHtmlAttr(col.titulo)}">\${window.escapeHtmlAttr(col.titulo)}</span>\` : 
                      \`<span class="text-truncate column-title-inline" contenteditable="true" onblur="salvarTituloColuna(\${col.id}, this)" onkeydown="if(event.keyCode===13){event.preventDefault(); this.blur();}" onpaste="colarTextoPuro(event)">\${window.escapeHtmlAttr(col.titulo)}</span>\`;
                  
                  const actionButtons = isVirtual ? 
                      \`<span class="ms-auto badge bg-custom-dark border border-custom text-white-50 py-0 px-2" style="font-size: 0.68rem;">\${col.cards.length} pedidos</span>\` : 
                      \`<button class="btn btn-sm btn-link p-0 px-1 text-white-50 text-decoration-none" onclick="window.criarCardRapido(\${col.id})" title="Novo Card"><i class="ph-bold ph-plus" style="font-size: 0.85rem;"></i></button>
                       <button class="btn btn-sm btn-link p-0 text-white-50 text-decoration-none ms-1" onclick="window.confirmarDeletarColuna(\${col.id})" title="Excluir Coluna"><i class="ph-bold ph-trash" style="font-size: 0.85rem;"></i></button>\`;

                  colDiv.innerHTML = \`
                      <div class="kanban-header d-flex align-items-center justify-content-between" style="--col-color: \${corColuna}; --col-header-bg: \${bgHeader};">
                          <div class="d-flex align-items-center gap-2 w-100 overflow-hidden position-relative">
                              \${dropdownCores}
                              \${titleEditable}
                              \${dropdownConfigColuna}
                              \${actionButtons}
                          </div>
                      </div>
                      <div class="kanban-cards-container" id="coluna-\${col.id}">
                          \${cardsHTML}
                      </div>\`;
                  
                  board.appendChild(colDiv);
                  
                  new Sortable(document.getElementById('coluna-' + col.id), {
                      disabled: isVirtual, 
                      group: isVirtual ? 'none' : 'kanban',
                      animation: 150,
                      ghostClass: 'sortable-ghost',
                      filter: '[contenteditable="true"], input, button, a, select', 
                      preventOnFilter: false,
                      delay: 100, 
                      delayOnTouchOnly: true,
                      fallbackTolerance: 5,
                      onEnd: function (evt) {
                            if (isVirtual) return; 

                            const itemEl = evt.item;
                            const toList = evt.to;
                            
                            if(evt.from !== toList || evt.oldIndex !== evt.newIndex) {
                                window.playUIFeedback('move');
                                window.ultimoCardMovidoPorMim = Date.now();
                                
                                const novaColuna = toList.closest('.kanban-column');
                                const novaColunaId = novaColuna.dataset.id;
                                
                                const titleSpan = novaColuna.querySelector('.column-title-inline');
                                const novaColunaNome = titleSpan ? titleSpan.innerText.trim() : 'a nova coluna';
                                
                                const cardsNodes = novaColuna.querySelectorAll('.kanban-card');
                                const novaOrdemArray = Array.from(cardsNodes).map(el => parseInt(el.dataset.id));

                                // Sincroniza colunasDados localmente na hora do arrasto
                                let cardArrastado = null;
                                let colOrigemId = null;
                                for (const col of colunasDados) {
                                    const idx = col.cards.findIndex(c => c.id == itemEl.dataset.id);
                                    if (idx > -1) {
                                        colOrigemId = col.id;
                                        cardArrastado = col.cards.splice(idx, 1)[0];
                                        break;
                                    }
                                }
                                if (cardArrastado) {
                                    cardArrastado.coluna_id = novaColunaId;
                                    const colDestino = colunasDados.find(c => c.id == novaColunaId);
                                    if (colDestino) colDestino.cards.splice(evt.newIndex, 0, cardArrastado);
                                    console.log('[RASTREIO KANBAN] Arrasto local Card #' + itemEl.dataset.id + ' | Coluna ' + colOrigemId + ' -> ' + novaColunaId + ' (' + novaColunaNome + ')');
                                }

                                socket.emit('mover_card', { 
                                    cardId: itemEl.dataset.id, 
                                    novaColunaId: novaColunaId, 
                                    novaOrdem: evt.newIndex, 
                                    novaOrdemArray: novaOrdemArray, 
                                    usuario: NOME_USUARIO,
                                    nomeColuna: novaColunaNome 
                                });
                                
                                mostrarToast('sucesso', 'Movido!', 'Card movido para ' + novaColunaNome + '.');
                                const paiDropdown = novaColuna.querySelector('.dropdown-toggle > div');
                                if(paiDropdown) itemEl.style.borderLeftColor = paiDropdown.style.backgroundColor;
                                if (cardArrastado && String(colOrigemId) !== String(novaColunaId)) {
                                    window.aplicarAutomacoesAoMoverCard(cardArrastado, colOrigemId, novaColunaId);
                                }
                            }
                        },
                  });
              });

              if (animarEntrada && sourceColunas.length > 0) {
                  window.kanbanEntradaAnimada = true;
              }

              if (typeof window.atualizarParallaxFundo === 'function') {
                  window.atualizarParallaxFundo(true);
              }
          };

          window.aplicarCorColunaVisualmente = function(colunaId, cor) {
              const colIndex = colunasDados.findIndex(c => c.id == colunaId);
              if (colIndex > -1) colunasDados[colIndex].cor = cor;
              
              const colDiv = document.querySelector('.kanban-column[data-id="' + colunaId + '"]');
              if(colDiv) {
                  const header = colDiv.querySelector('.kanban-header');
                  if(header) {
                      header.style.setProperty('--col-color', cor);
                      header.style.setProperty('--col-header-bg', hexToRgba(cor, 0.24));
                  }
                  const dropdownSquare = colDiv.querySelector('.dropdown-toggle > div');
                  if(dropdownSquare) dropdownSquare.style.backgroundColor = cor;
                  
                  const cardsNaColuna = colDiv.querySelectorAll('.kanban-card');
                  cardsNaColuna.forEach(card => {
                      card.style.borderLeftColor = cor;
                  });
              }
          };

          window.atualizarCorColuna = function(colunaId, novaCor) {
              aplicarCorColunaVisualmente(colunaId, novaCor); 
              socket.emit('atualizar_cor_coluna', { colunaId: colunaId, cor: novaCor }); 
              mostrarToast('sucesso', 'Cores', 'A cor da coluna foi guardada!');
          };

          window.gerarHTMLAnexo = function(anexo) {
              const isImage = anexo.tipo && anexo.tipo.includes('image');
              const path = '/uploads/' + anexo.nome_arquivo;
              if (isImage) {
                  return '<img src="' + path + '" class="anexo-cover shadow-sm" style="pointer-events: none;" draggable="false" title="' + window.escapeHtmlAttr(anexo.nome_original || '') + '">';
              } else {
                  return '<div class="anexo-doc-mini shadow-sm" style="pointer-events: none;" title="' + window.escapeHtmlAttr(anexo.nome_original || '') + '"><i class="ph-bold ph-file-pdf"></i></div>';
              }
          };

          window.gerarHTMLCard = function(card, corColuna, isVirtual = false) {
              const isConcluido = card.concluido ? 'card-completed' : '';
              const isAlta = card.prioridade === 'alta' ? 'card-prioridade-alta' : '';
              
              const criadoEmFormatado = formatarDataCompleta(card.criado_em || new Date().toISOString());
              const prazoStr = card.prazo ? String(card.prazo).slice(0, 10) : '';
              
              let anexosCount = card.anexos && card.anexos.length > 0 ? card.anexos.length : 0;
              let hasDesc = card.descricao && card.descricao.length > 0;

              let originBadge = '';
              if (isVirtual) {
                  originBadge = \`<span class="badge bg-custom-darker border border-custom ms-2 text-truncate" style="max-width: 90px; font-size: 0.6rem; color: \${corColuna};"><i class="ph-fill ph-columns me-1"></i>\${window.escapeHtmlAttr(card.originalColName)}</span>\`;
              }

              let descPreview = '';
              if (hasDesc) {
                  descPreview = '<div class="text-white-50 mt-1 mb-2 preview-html">' + card.descricao + '</div>';
              }

              let tagsPillsHTML = '';
              const tagsDoCard = card.etiquetas || [];
              const tagIds = tagsDoCard.map(t => typeof t === 'object' ? t.id : t);
              
              if (tagIds.length > 0) {
                  tagIds.forEach(id => {
                      const tag = etiquetasDados.find(e => e.id == id);
                      if (tag) {
                          tagsPillsHTML += '<div class="rounded-pill shadow-sm" style="width: 22px; height: 8px; background-color: ' + tag.cor + '; border: 1px solid rgba(255,255,255,0.2);" title="' + window.escapeHtmlAttr(tag.nome) + '"></div>';
                      }
                  });
              }

              let editoresHTML = '';
              const editoresLista = Array.isArray(card.editores) ? card.editores.filter(Boolean) : [];
              if (editoresLista.length > 0) {
                  const maxAvatares = 4;
                  editoresHTML = '<div class="card-editors-avatars ms-auto">';
                  editoresLista.slice(0, maxAvatares).forEach((nomeEditor, index) => {
                      const fotoUrl = getUsuarioFoto(nomeEditor);
                      const fallbackUrl = 'https://ui-avatars.com/api/?name=' + encodeURIComponent(nomeEditor) + '&background=1f1f1f&color=fff&size=64&font-size=0.33';
                      editoresHTML +=
                          '<img src="' + window.escapeHtmlAttr(fotoUrl) + '" ' +
                          'data-fallback="' + window.escapeHtmlAttr(fallbackUrl) + '" ' +
                          'onerror="this.onerror=null; this.src=this.dataset.fallback;" ' +
                          'alt="' + window.escapeHtmlAttr(nomeEditor) + '" ' +
                          'title="Alterado por ' + window.escapeHtmlAttr(nomeEditor) + '" ' +
                          'class="card-editor-avatar shadow-sm" ' +
                          'style="margin-left: ' + (index === 0 ? '0' : '-7px') + '; z-index: ' + (maxAvatares - index) + ';">';
                  });
                  if (editoresLista.length > maxAvatares) {
                      const extrasNomes = editoresLista.slice(maxAvatares).join(', ');
                      editoresHTML += '<span class="card-editor-extra shadow-sm" title="Também alteraram: ' + window.escapeHtmlAttr(extrasNomes) + '">+' + (editoresLista.length - maxAvatares) + '</span>';
                  }
                  editoresHTML += '</div>';
              }

              let tagsHTML = '';
              if (tagsPillsHTML || editoresHTML) {
                  tagsHTML =
                      '<div class="d-flex align-items-center justify-content-between gap-2 mt-2 mb-1">' +
                          '<div class="d-flex flex-wrap align-items-center gap-1">' + tagsPillsHTML + '</div>' +
                          editoresHTML +
                      '</div>';
              }

              let anexosHTML = '<div class="card-anexos w-100" id="anexos-card-board-' + card.id + '">';
              if (card.anexos && card.anexos.length > 0) {
                  card.anexos.forEach(anexo => { anexosHTML += window.gerarHTMLAnexo(anexo); });
              }
              anexosHTML += '</div>';

              return \`
              <div class="kanban-card \${isConcluido} \${isAlta}" data-id="\${card.id}" style="border-left-color: \${corColuna};" onclick="if(!event.target.closest('a')) abrirModalCard(\${card.id})">
                  <div class="d-flex justify-content-between align-items-start mb-1">
                      <div class="d-flex flex-wrap align-items-center w-100">
                          <div class="card-title-board text-break fw-bold" style="font-size: 0.85rem;">
                              \${window.escapeHtmlAttr(card.titulo || 'Sem Título')}
                          </div>
                          \${originBadge}
                      </div>
                      \${card.concluido ? '<i class="ph-fill ph-check-circle text-success ms-2 mt-1"></i>' : ''}
                  </div>
                  \${descPreview}
                  \${tagsHTML}
                  \${anexosHTML}
                  <div class="d-flex justify-content-between align-items-center mt-2 w-100">
                      <div class="d-flex gap-2 align-items-center text-white-50" style="font-size: 0.65rem;">
                          \${(prazoStr || card.concluido) ? calcularBadgeDiasRestantes(prazoStr, card.concluido) : ''}
                          \${hasDesc ? '<span><i class="ph-bold ph-text-align-left"></i></span>' : ''}
                          \${anexosCount ? '<span><i class="ph-bold ph-paperclip"></i> ' + anexosCount + '</span>' : ''}
                      </div>
                      <div class="text-white-50" style="font-size: 0.65rem;">
                          Criação: \${criadoEmFormatado}
                      </div>
                  </div>
              </div>\`;
          };

          // ==========================================
          // MODAL DE DETALHES DO CARD E ANEXOS
          // ==========================================
          window.abrirModalCard = async function(cardId) {
              let cardData = null;
              let colunaNome = "";

              for (const col of colunasDados) {
                  const achado = col.cards.find(c => c.id == cardId);
                  if (achado) { cardData = achado; colunaNome = col.titulo; break; }
              }
              if (!cardData) return;

              cardAbertoId = cardId;
              
              document.getElementById('modalCardIdBadge').innerText = "#" + cardId;
              document.getElementById('modalCardTitulo').innerText = window.decodeHtmlEntities(cardData.titulo);
              
              const descEl = document.getElementById('modalCardDescricao');
              descEl.innerHTML = cardData.descricao || '';
              
              descEl.querySelectorAll('input[type="checkbox"]').forEach(cb => {
                  cb.removeAttribute('disabled');
                  cb.style.cursor = 'pointer';
                  const parent = cb.parentElement;
                  if (cb.checked) {
                      parent.style.textDecoration = 'line-through';
                      parent.style.opacity = '0.5';
                  } else {
                      parent.style.textDecoration = 'none';
                      parent.style.opacity = '1';
                  }
              });

              autoLinkify(descEl); 
              
              const prazoFinal = cardData.prazo ? String(cardData.prazo).slice(0, 10) : '';
              
              document.getElementById('modalCardPrazo').value = prazoFinal;
              document.getElementById('modalCardStatus').checked = !!cardData.concluido;
              
              const selectColuna = document.getElementById('modalCardColunaSelect');
              if (selectColuna) {
                  selectColuna.innerHTML = '';
                  colunasDados.forEach(col => {
                      const isSelected = (col.titulo === colunaNome) ? 'selected' : '';
                      selectColuna.innerHTML += \`<option value="\${col.id}" \${isSelected}>\${window.escapeHtmlAttr(col.titulo)}</option>\`;
                  });
                  const colOrigem = colunasDados.find(c => c.titulo === colunaNome);
                  if(colOrigem) selectColuna.dataset.originalCol = colOrigem.id;
              }
              
              const selectPrioridade = document.getElementById('modalCardPrioridade');
              if (selectPrioridade) {
                  selectPrioridade.value = cardData.prioridade || 'normal';
              }

              renderizarDropdownEtiquetasModal();
              const tagsDoCard = cardData.etiquetas || [];
              const tagIds = tagsDoCard.map(t => typeof t === 'object' ? t.id : t);
              document.querySelectorAll('.tag-checkbox').forEach(cb => {
                  cb.checked = tagIds.includes(parseInt(cb.value));
              });
              atualizarEtiquetasVisualCardModal();

              const containerPintura = document.getElementById('containerPercasPintura');
              const containerCorte = document.getElementById('containerPercasCorte');
              if(containerPintura) containerPintura.innerHTML = '';
              if(containerCorte) containerCorte.innerHTML = '';

              let pp = []; try { pp = typeof cardData.percas_pintura === 'string' ? JSON.parse(cardData.percas_pintura) : (cardData.percas_pintura || []); } catch(e){}
              let pc = []; try { pc = typeof cardData.percas_corte === 'string' ? JSON.parse(cardData.percas_corte) : (cardData.percas_corte || []); } catch(e){}

              (pp || []).forEach(p => adicionarLinhaPerca('Pintura', p));
              (pc || []).forEach(p => adicionarLinhaPerca('Corte', p));

              const cAnexos = document.getElementById('modalCardAnexos');
              if (cardData.anexos && cardData.anexos.length > 0) {
                  cAnexos.innerHTML = cardData.anexos.map(anexo => {
                      const isImage = anexo.tipo && anexo.tipo.includes('image');
                      const path = '/uploads/' + anexo.nome_arquivo;
                      
                      const btnExcluirAnexo = \`<button class="btn btn-sm btn-danger position-absolute top-0 end-0 m-2 shadow" style="padding: 2px 6px; font-size: 0.7rem; z-index: 10;" onclick="confirmarDeletarAnexoModal(\${anexo.id}, \${cardId}, event)" title="Excluir Anexo"><i class="ph-bold ph-x"></i></button>\`;

                      if (isImage) {
                          return \`<div class="col-12 position-relative"><img src="\${path}" class="anexo-cover shadow-sm w-100 cursor-pointer" style="height: auto; max-height: 300px; object-fit: cover; pointer-events: auto; cursor: pointer;" draggable="false" onclick="abrirImagemGrande('\${path}', event)" title="\${window.escapeHtmlAttr(anexo.nome_original || '')}"><span class="small text-white-50 mt-1 d-block text-truncate cursor-pointer" title="\${window.escapeHtmlAttr(anexo.nome_original || '')}"><i class="ph-bold ph-image me-1"></i> \${window.escapeHtmlAttr(anexo.nome_original || '')}</span>\${btnExcluirAnexo}</div>\`;
                      } else {
                          return \`<div class="col-12 position-relative"><a href="\${path}" target="_blank" class="anexo-doc-mini shadow-sm w-100 d-flex justify-content-start px-3 py-2 cursor-pointer" style="height: auto; pointer-events: auto; cursor: pointer !important; text-decoration: none;" title="\${window.escapeHtmlAttr(anexo.nome_original || '')}"><i class="ph-fill ph-file-pdf me-2 text-danger"></i><span class="text-truncate text-white">\${window.escapeHtmlAttr(anexo.nome_original || 'Documento')}</span></a>\${btnExcluirAnexo}</div>\`;
                      }
                  }).join('');
              } else {
                  cAnexos.innerHTML = '<div class="text-white-50 small">Nenhum anexo.</div>';
              }

              const cHist = document.getElementById('modalCardHistory');
                cHist.innerHTML = '<div class="text-center text-white-50 mt-4">' + window.getAppleSpinner(1) + '<div class="mt-2" style="font-size: 0.75rem;">Carregando histórico...</div></div>';
              
              try {
                  const resp = await fetch('/kanban/historico/' + cardId);
                  const data = await resp.json();
                  if (data.success && data.historico.length > 0) {
                      cHist.innerHTML = data.historico.map(h => {
                          const dtObj = new Date(h.criado_em);
                          const dia = String(dtObj.getDate()).padStart(2, '0');
                          const mes = String(dtObj.getMonth() + 1).padStart(2, '0');
                          const ano = dtObj.getFullYear();
                          const hor = String(dtObj.getHours()).padStart(2, '0');
                          const min = String(dtObj.getMinutes()).padStart(2, '0');
                          const dataFormatada = dia + '/' + mes + '/' + ano + ' às ' + hor + ':' + min;

                          const usuarioNome = h.usuario || 'Sistema';
                          const inicial = usuarioNome.charAt(0).toUpperCase();
                          
                          let avatarHtml = '';
                          if (h.foto) {
                              avatarHtml = \`<img src="/uploads/\${h.foto}" class="history-avatar" onerror="this.outerHTML='<div class=\\'history-avatar\\'>\${inicial}</div>'">\`;
                          } else if (usuarioNome === 'Sistema') {
                              avatarHtml = \`<div class="history-avatar"><i class="ph-fill ph-robot" style="font-size:0.8rem;"></i></div>\`;
                          } else {
                              avatarHtml = \`<div class="history-avatar">\${inicial}</div>\`;
                          }

                          return \`
                          <div class="history-item">
                              \${avatarHtml}
                              <strong class="text-white" style="font-size: 0.8rem;">\${window.escapeHtmlAttr(h.acao)}</strong>
                              <span class="history-time">\${dataFormatada} por <span class="text-accent">\${window.escapeHtmlAttr(usuarioNome)}</span></span>
                          </div>
                          \`;
                      }).join('');
                  } else {
                      cHist.innerHTML = '<div class="text-white-50 small">Nenhum histórico registrado.</div>';
                  }
              } catch(e) {
                  cHist.innerHTML = '<div class="text-danger small">Erro ao carregar histórico do banco de dados.</div>';
              }

              modalCardDetalhesObj.show();
          };

          window.fecharModalCard = function() {
              cardAbertoId = null;
          };

          window.colarTextoPuro = function(e) {
              e.preventDefault();
              const text = (e.originalEvent || e).clipboardData.getData('text/plain');
              document.execCommand('insertText', false, text);
          };

          window.atualizarStatusModal = function() {
              const checkbox = document.getElementById('modalCardStatus');
              const prioridadeSelect = document.getElementById('modalCardPrioridade');
              
              if (checkbox && checkbox.checked && prioridadeSelect && prioridadeSelect.value === 'alta') {
                  prioridadeSelect.value = 'normal';
              }
              
              if (checkbox) {
                  window.playUIFeedback(checkbox.checked ? 'check' : 'uncheck');
              }
              
              window.ultimoCardAtualizadoPorMim = Date.now();
              salvarTextosModal();
              if (checkbox && checkbox.checked && cardAbertoId) {
                  window.aplicarAutomacoesAoAlterarStatus(cardAbertoId, true);
              }
          };

          window.salvarTextosModalTimer = null;

          window.salvarTextosModal = function() {
              if (window.salvarTextosModalTimer) clearTimeout(window.salvarTextosModalTimer);
              
              window.salvarTextosModalTimer = setTimeout(() => {
                  if (!cardAbertoId) return;
                  
                  window.ultimoCardAtualizadoPorMim = Date.now();
                  
                  const titulo = document.getElementById('modalCardTitulo').innerText.trim();
                  
                  const descEl = document.getElementById('modalCardDescricao');
                  autoLinkify(descEl); 
                  let descricao = descEl.innerHTML.trim();
                  
                  const concluido = document.getElementById('modalCardStatus').checked ? 1 : 0;
                  const prazoInput = document.getElementById('modalCardPrazo');
                  const prazo = prazoInput ? prazoInput.value : '';
                  
                  const prioridadeElement = document.getElementById('modalCardPrioridade');
                  const prioridade = prioridadeElement ? prioridadeElement.value : 'normal';

                  const tagIds = Array.from(document.querySelectorAll('.tag-checkbox:checked')).map(cb => parseInt(cb.value));

                  const extrairPercas = (containerId) => {
                      const container = document.getElementById(containerId);
                      if(!container) return [];
                      const rows = container.querySelectorAll('.perca-row');
                      const data = [];
                      rows.forEach(row => {
                          data.push({
                              op1: row.querySelector('.perca-op1').value,
                              op2: row.querySelector('.perca-op2').value,
                              qtd: row.querySelector('.perca-qtd').value,
                              chapa: row.querySelector('.perca-chapa').value
                          });
                      });
                      return data;
                  };

                  const newPercasP = JSON.stringify(extrairPercas('containerPercasPintura'));
                  const newPercasC = JSON.stringify(extrairPercas('containerPercasCorte'));

                  if (!titulo) {
                      return mostrarToast('erro', 'Aviso', 'O título não pode ficar vazio.');
                  }

                  let cardOriginal = null;
                  for (const col of colunasDados) {
                      cardOriginal = col.cards.find(c => c.id == cardAbertoId);
                      if (cardOriginal) break;
                  }

                  if (cardOriginal) {
                      const oldTitulo = (cardOriginal.titulo || '').trim();
                      const oldDesc = (cardOriginal.descricao || '').trim();
                      const novaDescNormalizada = (descricao === '<br>' || descricao === '<div><br></div>') ? '' : descricao;
                      const oldConcluido = cardOriginal.concluido ? 1 : 0;
                      const oldPrazo = cardOriginal.prazo ? String(cardOriginal.prazo).slice(0, 10) : '';
                      const oldPrioridade = cardOriginal.prioridade || 'normal';
                      
                      const oldTags = cardOriginal.etiquetas || [];
                      const oldTagIds = oldTags.map(t => typeof t === 'object' ? t.id : t).sort().join(',');
                      const newTagIds = tagIds.sort().join(',');

                      const strObj = (obj) => {
                          if (!obj) return '[]';
                          return typeof obj === 'string' ? obj : JSON.stringify(obj);
                      };

                      const oldPercasP = strObj(cardOriginal.percas_pintura);
                      const oldPercasC = strObj(cardOriginal.percas_corte);

                      if (titulo === oldTitulo &&
                          novaDescNormalizada === oldDesc &&
                          concluido === oldConcluido &&
                          prazo === oldPrazo &&
                          prioridade === oldPrioridade &&
                          newTagIds === oldTagIds &&
                          oldPercasP === newPercasP &&
                          oldPercasC === newPercasC) {
                          return; 
                      }
                  }

                  socket.emit('atualizar_card', { 
                      id: cardAbertoId, 
                      cardId: cardAbertoId, 
                      titulo: titulo, 
                      descricao: descricao, 
                      concluido: concluido, 
                      prazo: prazo, 
                      prioridade: prioridade,
                      etiquetas: tagIds,
                      percas_pintura: newPercasP,
                      percas_corte: newPercasC,
                      usuario: NOME_USUARIO 
                  });
              }, 300);
          };

          window.acionarUploadModal = function() {
              if(!cardAbertoId) return;
              uploadCardAtualId = cardAbertoId;
              const fileInput = document.getElementById('globalFileInput');
              fileInput.value = ''; 
              fileInput.click();    
          };

          window.confirmarDeletarCardModal = function() {
              if(!cardAbertoId) return;
              document.getElementById('deleteCardId').value = cardAbertoId;
              modalCardDetalhesObj.hide();
              modalDeletarCardObj.show();
          };

          window.confirmarDeletarAnexoModal = function(anexoId, cardId, event) {
              if(event) event.stopPropagation();
              document.getElementById('deleteAnexoId').value = anexoId;
              document.getElementById('deleteAnexoCardId').value = cardId;
              modalDeletarAnexoObj.show();
          };

          window.executarDeletarAnexo = async function() {
              const anexoId = document.getElementById('deleteAnexoId').value;
              const cardId = document.getElementById('deleteAnexoCardId').value;
              modalDeletarAnexoObj.hide();

              try {
                  const response = await fetch('/kanban/anexos/' + anexoId, { method: 'DELETE' });
                  if(response.ok) {
                      window.playUIFeedback('delete');
                      mostrarToast('sucesso', 'Excluído!', 'O anexo foi removido.');
                      
                      for (const col of colunasDados) {
                          const c = col.cards.find(x => x.id == cardId);
                          if (c && c.anexos) {
                              c.anexos = c.anexos.filter(a => a.id != anexoId);
                              break;
                          }
                      }
                      
                      abrirModalCard(cardId);
                      renderizarKanban();
                  } else {
                      mostrarToast('erro', 'Erro', 'Falha ao remover o anexo.');
                  }
              } catch(e) {
                  mostrarToast('erro', 'Falha na Rede', 'Verifique a sua internet.');
              }
          };

          // ==========================================
          // AÇÕES COLUNAS E CARDS (CRUD)
          // ==========================================
          window.salvarNovaColuna = function() {
              const titulo = document.getElementById('inputTituloColuna').value.trim();
              const cor = document.getElementById('inputCorColuna').value;
              const urlParams = new URLSearchParams(window.location.search);
              const espaco_id = urlParams.get('espaco_id');

              if(titulo && espaco_id) {
                  window.ultimaColunaCriadaPorMim = Date.now();
                  window.playUIFeedback('create');
                  socket.emit('nova_coluna', { titulo, cor, espaco_id });
                  document.getElementById('inputTituloColuna').value = '';
                  modalNovaColunaObj.hide();
                  mostrarToast('sucesso', 'Concluído!', 'Nova coluna criada no painel.');
              } else {
                  mostrarToast('erro', 'Atenção', 'Título vazio ou falha na identificação do espaço.');
              }
          };

          window.salvarTituloColuna = function(colunaId, el) {
              const novoTitulo = el.innerText.trim();
              if (novoTitulo) {
                  const colIndex = colunasDados.findIndex(c => c.id == colunaId);
                  
                  if (colIndex > -1 && colunasDados[colIndex].titulo === novoTitulo) {
                      return; 
                  }

                  if (colIndex > -1) colunasDados[colIndex].titulo = novoTitulo;
                  socket.emit('atualizar_titulo_coluna', { colunaId: colunaId, titulo: novoTitulo });
                  mostrarToast('sucesso', 'Atualizado!', 'Título da coluna guardado com sucesso.');
              } else {
                  const colIndex = colunasDados.findIndex(c => c.id == colunaId);
                  if (colIndex > -1) el.innerText = colunasDados[colIndex].titulo;
                  mostrarToast('erro', 'Aviso', 'O título da coluna não pode ser vazio.');
              }
          };

          window.criarCardRapido = function(colunaId) { 
              window.ultimoCardCriadoPorMim = Date.now();
              window.playUIFeedback('create');
              
              // FEEDBACK VISUAL: Adiciona o spinner fantasma na coluna
              const colContainer = document.getElementById('coluna-' + colunaId);
              if (colContainer) {
                  const spinnerCard = document.createElement('div');
                  spinnerCard.className = 'kanban-card kanban-card-rubber-in skeleton-card-spinner d-flex justify-content-center align-items-center py-3 mb-2 shadow-sm';
                  spinnerCard.style.borderLeftColor = '#08c068';
                  spinnerCard.innerHTML = window.getAppleSpinner(1) + '<span class="ms-3 text-white-50 fw-medium" style="font-size: 0.8rem;">Criando card...</span>';
                  
                  colContainer.appendChild(spinnerCard);
                  colContainer.scrollTop = colContainer.scrollHeight;
              }

              socket.emit('novo_card', { colunaId: colunaId, titulo: 'Clique para editar', descricao: '', usuario: NOME_USUARIO }); 
              
              // NOTIFICAÇÃO LOCAL: Mostra o Toast de sucesso para quem clicou no botão
              mostrarToast('sucesso', 'Criado!', 'Novo card inserido na coluna.');
          };

          window.confirmarDeletarCard = function(cardId) {
              document.getElementById('deleteCardId').value = cardId;
              modalDeletarCardObj.show();
          };
          window.executarDeletarCard = function() {
              const id = document.getElementById('deleteCardId').value;
              window.ultimoCardDeletadoPorMim = Date.now();
              window.playUIFeedback('delete');
              
              // FEEDBACK VISUAL: Transforma o card atual num spinner transparente antes de sumir
              const cardEl = document.querySelector('.kanban-card[data-id="' + id + '"]');
              if (cardEl) {
                  cardEl.style.opacity = '0.5';
                  cardEl.innerHTML = '<div class="d-flex justify-content-center align-items-center py-2">' + window.getAppleSpinner(1) + '</div>';
              }

              socket.emit('deletar_card', { id: id, usuario: NOME_USUARIO });
              modalDeletarCardObj.hide();
              mostrarToast('sucesso', 'Excluído!', 'O card e os seus anexos foram apagados.');
              
              if (cardAbertoId == id) { cardAbertoId = null; }
          };

          window.confirmarDeletarColuna = function(colunaId) {
              document.getElementById('deleteColunaId').value = colunaId;
              modalDeletarColunaObj.show();
          };
          window.executarDeletarColuna = function() {
              const id = document.getElementById('deleteColunaId').value;
              window.ultimaColunaDeletadaPorMim = Date.now();
              window.playUIFeedback('delete');
              socket.emit('deletar_coluna', id); 
              modalDeletarColunaObj.hide();
              mostrarToast('sucesso', 'Removido!', 'A coluna e os cards foram apagados.');
          };

          // ==========================================
          // UPLOAD AJAX EM BACKGROUND (SILENCIOSO)
          // ==========================================
          window.handleUploadDireto = async function(input) {
              if(!uploadCardAtualId || input.files.length === 0) return;

              const formData = new FormData();
              for (let i = 0; i < input.files.length; i++) {
                  formData.append("anexo", input.files[i]);
              }

              try {
                  const response = await fetch('/kanban/anexos/' + uploadCardAtualId, { method: 'POST', body: formData });
                  if(response.ok) {
                      mostrarToast('sucesso', 'Upload Concluído', 'Ficheiros anexados ao card.');
                      
                      try {
                          const resHtml = await fetch(window.location.href);
                          const textHtml = await resHtml.text();
                          const parser = new DOMParser();
                          const doc = parser.parseFromString(textHtml, 'text/html');
                          
                          const newDataInput = doc.getElementById('kanban-data-input');
                          if (newDataInput && newDataInput.value) {
                              colunasDados = JSON.parse(newDataInput.value);
                              renderizarKanban();
                              if (cardAbertoId) abrirModalCard(cardAbertoId); 
                          }
                      } catch(e) {
                          console.log("Erro ao atualizar dados da página", e);
                      }
                  } else {
                      mostrarToast('erro', 'Erro', 'Falha ao processar o envio dos ficheiros.');
                  }
              } catch (error) {
                  mostrarToast('erro', 'Falha na Rede', 'Verifique a sua ligação à internet.');
              }
          };

          // ==========================================
          // WEBSOCKETS (TEMPO REAL)
          // ==========================================
          
          socket.on('kanban_automacoes_atualizadas', (dados) => {
              if (dados && String(dados.espacoId) === String(${espacoAtual.id}) && dados.automacoes) {
                  automacoesWorkspace = dados.automacoes;
                  atualizarBadgeAutomacoes();
              }
          });

          socket.on('motoristas:update', (usersList) => {
              renderizarUsuariosOnline(usersList);
          });

          socket.on('webhook_omie_recebido', (dados) => {
              if (dados && dados.resumo) {
                  window.playUIFeedback('popup');
                  window.dispararNotificacaoGlobal('sucesso', 'Sincronização Omie', dados.resumo);
              }
          });

          socket.on('nova_etiqueta_criada', (etiqueta) => {
              etiquetasDados.push(etiqueta);
              renderizarListaEtiquetas();
              renderizarDropdownEtiquetasModal();
          });

          socket.on('etiqueta_deletada_global', (id) => {
              etiquetasDados = etiquetasDados.filter(e => e.id != id);
              renderizarListaEtiquetas();
              renderizarDropdownEtiquetasModal();
              renderizarKanban();
          });

          socket.on('coluna_criada', (coluna) => {
              if (Date.now() - (window.ultimaColunaCriadaPorMim || 0) > 2000) {
                  window.playUIFeedback('create');
              }
              coluna.cards = [];
              colunasDados.push(coluna);
              renderizarKanban();
          });

          socket.on('coluna_deletada', (colunaId) => {
              if (Date.now() - (window.ultimaColunaDeletadaPorMim || 0) > 2000) {
                  window.playUIFeedback('delete');
              }
              colunasDados = colunasDados.filter(c => c.id != colunaId);
              renderizarKanban();
          });

          socket.on('cor_coluna_atualizada', (dados) => { aplicarCorColunaVisualmente(dados.colunaId, dados.cor); });

          socket.on('titulo_coluna_atualizado', (dados) => {
              const colIndex = colunasDados.findIndex(c => c.id == dados.colunaId);
              if (colIndex > -1) colunasDados[colIndex].titulo = dados.titulo;
              const colDiv = document.querySelector('.kanban-column[data-id="' + dados.colunaId + '"]');
              if (colDiv) {
                  const titleSpan = colDiv.querySelector('.column-title-inline');
                  if (titleSpan && document.activeElement !== titleSpan) titleSpan.innerText = dados.titulo;
              }
          });

          socket.on('card_criado', (card) => {
                document.querySelectorAll('.skeleton-card-spinner').forEach(el => el.remove());
                
                const colTarget = colunasDados.find(c => c.id == card.coluna_id);
                const colNome = colTarget ? colTarget.titulo : '';

              if (Date.now() - (window.ultimoCardCriadoPorMim || 0) > 2000) {
                  if (!card.isOmie) {
                      window.playUIFeedback('popup');
                      let userTxt = card.usuario ? card.usuario : 'Um colega';
                      window.dispararNotificacaoGlobal('sucesso', 'Novo Card', userTxt + ' adicionou a tarefa "' + (card.titulo || 'Sem Título') + '" na coluna "' + colNome + '".');
                  }
              }

              if (!card.isOmie && card.usuario) {
                  registrarEditorNoCard(card, card.usuario);
              }
              if(colTarget) colTarget.cards.push(card);
              renderizarKanban();

              const novoCardEl = document.querySelector('.kanban-card[data-id="' + card.id + '"]');
              if (novoCardEl) {
                  novoCardEl.classList.add('kanban-card-rubber-in');
                  novoCardEl.addEventListener('animationend', function() {
                      novoCardEl.classList.remove('kanban-card-rubber-in');
                  }, { once: true });

                  // Rolar ecrã para a nova tarefa se foi o próprio usuário que criou
                  if (Date.now() - (window.ultimoCardCriadoPorMim || 0) <= 2000) {
                      novoCardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }
              }
          });

          socket.on('card_movido', (dados) => {
              console.log('[RASTREIO KANBAN] Socket card_movido recebido | Card #' + dados.cardId + ' -> Coluna "' + dados.nomeColuna + '" (ID: ' + dados.novaColunaId + ') por ' + (dados.usuario || 'N/A'));
              let movedCard = null;
              let oldColName = "";
              for (const col of colunasDados) {
                  const idx = col.cards.findIndex(c => c.id == dados.cardId);
                  if (idx > -1) { 
                      movedCard = col.cards.splice(idx, 1)[0]; 
                      oldColName = col.titulo;
                      break; 
                  }
              }

              if (Date.now() - (window.ultimoCardMovidoPorMim || 0) > 2000) {
                  window.playUIFeedback('move');
                  if (movedCard && dados.usuario && dados.usuario !== NOME_USUARIO) {
                      window.dispararNotificacaoGlobal('sucesso', 'Card Movido', dados.usuario + ' moveu o card "' + (movedCard.titulo || 'Sem Título') + '" para "' + dados.nomeColuna + '".');
                  }
              }
              
              if (movedCard) {
                  movedCard.coluna_id = dados.novaColunaId;
                  if (dados.usuario) registrarEditorNoCard(movedCard, dados.usuario);
                  const newCol = colunasDados.find(c => c.id == dados.novaColunaId);
                  if(newCol) newCol.cards.splice(dados.novaOrdem, 0, movedCard);
              }
              
              if (cardAbertoId == dados.cardId) {
                  const selectColuna = document.getElementById('modalCardColunaSelect');
                  if (selectColuna) {
                      selectColuna.value = dados.novaColunaId;
                      selectColuna.dataset.originalCol = dados.novaColunaId;
                  }
              }
              
              renderizarKanban();
          });
          
          socket.on('colunas_reordenadas', (dados) => {
              if (dados.espacoId == ${espacoAtual.id}) {
                  // Só reordena se a ordem atual do cliente for diferente da ordem do servidor
                  // para evitar saltos estranhos no ecrã de quem já fez a ação localmente
                  let needsUpdate = false;
                  for (let i = 0; i < dados.novaOrdemIds.length; i++) {
                      const currentId = colunasDados[i] ? colunasDados[i].id : -1;
                      if (currentId != dados.novaOrdemIds[i]) {
                          needsUpdate = true;
                          break;
                      }
                  }
                  
                  if (needsUpdate) {
                      const novasColunas = [];
                      dados.novaOrdemIds.forEach(id => {
                          const col = colunasDados.find(c => c.id == id);
                          if(col) novasColunas.push(col);
                      });
                      
                      // Mantém as colunas que eventualmente não estavam na array enviada no fim
                      colunasDados.forEach(col => {
                          if (!novasColunas.some(c => c.id == col.id)) {
                              novasColunas.push(col);
                          }
                      });
                      
                      colunasDados = novasColunas;
                      renderizarKanban();
                  }
              }
          });

          socket.on('card_atualizado', (dados) => {
              let isStatusChange = false;
              let isConcluidoStatus = false;
              let cardOriginalTitle = 'Uma tarefa';
              
              for (const col of colunasDados) {
                  const idx = col.cards.findIndex(c => c.id == dados.id);
                  if (idx > -1) {
                      const c = col.cards[idx];
                      cardOriginalTitle = c.titulo || 'Sem Título';
                      if (c.concluido !== dados.concluido) {
                          isStatusChange = true;
                          isConcluidoStatus = dados.concluido;
                      }

                      c.titulo = dados.titulo;
                      c.descricao = dados.descricao;
                      c.concluido = dados.concluido;
                      c.prazo = dados.prazo;
                      c.prioridade = dados.prioridade;
                      if (dados.etiquetas !== undefined) {
                          c.etiquetas = (Array.isArray(dados.etiquetas) ? dados.etiquetas : []).map(t => {
                              if (t && typeof t === 'object' && t.nome !== undefined) return t;
                              const tagId = (t && typeof t === 'object') ? t.id : t;
                              const tagObj = etiquetasDados.find(e => String(e.id) === String(tagId));
                              return tagObj || { id: parseInt(tagId, 10), nome: '', cor: '#6c757d' };
                          });
                      }
                      if (dados.percas_pintura !== undefined) c.percas_pintura = dados.percas_pintura;
                      if (dados.percas_corte !== undefined) c.percas_corte = dados.percas_corte;
                      if (dados.usuario) registrarEditorNoCard(c, dados.usuario);

                      console.log('[RASTREIO KANBAN] Socket card_atualizado Card #' + dados.id + ' | Local: "' + col.titulo + '" (' + col.id + ') | DB: ' + (dados.coluna_id || 'N/A') + ' | Por: ' + (dados.usuario || 'N/A'));

                      // Sincroniza com a coluna real do banco caso a memória local estivesse defasada
                      if (dados.coluna_id && String(col.id) !== String(dados.coluna_id)) {
                          const colCorreta = colunasDados.find(x => String(x.id) === String(dados.coluna_id));
                          if (colCorreta) {
                              console.warn('[RASTREIO KANBAN] Corrigindo coluna local do Card #' + dados.id + ': "' + col.titulo + '" -> "' + colCorreta.titulo + '"');
                              col.cards.splice(idx, 1);
                              c.coluna_id = colCorreta.id;
                              colCorreta.cards.push(c);
                          }
                      }
                      break;
                  }
              }
              
              if (isStatusChange && (Date.now() - (window.ultimoCardAtualizadoPorMim || 0) > 2000)) {
                  window.playUIFeedback(isConcluidoStatus ? 'check' : 'uncheck');
                  
                  const statusTxt = isConcluidoStatus ? 'concluiu' : 'desmarcou';
                  const userTxt = dados.usuario ? dados.usuario : 'Um colega';
                  window.dispararNotificacaoGlobal('sucesso', 'Status Atualizado', userTxt + ' ' + statusTxt + ' a tarefa "' + cardOriginalTitle + '".');
              }
              
              if (cardAbertoId == dados.id) {
                  if (document.activeElement.id !== 'modalCardTitulo') document.getElementById('modalCardTitulo').innerText = window.decodeHtmlEntities(dados.titulo);
                  if (document.activeElement.id !== 'modalCardDescricao') {
                      const descElModal = document.getElementById('modalCardDescricao');
                      descElModal.innerHTML = dados.descricao || '';
                      descElModal.querySelectorAll('input[type="checkbox"]').forEach(cb => {
                          cb.removeAttribute('disabled');
                          cb.style.cursor = 'pointer';
                          const parent = cb.parentElement;
                          if (cb.checked) {
                              parent.style.textDecoration = 'line-through';
                              parent.style.opacity = '0.5';
                          } else {
                              parent.style.textDecoration = 'none';
                              parent.style.opacity = '1';
                          }
                      });
                      autoLinkify(descElModal);
                  }
                  document.getElementById('modalCardStatus').checked = !!dados.concluido;
                  
                  const prazoInput = document.getElementById('modalCardPrazo');
                  if(prazoInput) {
                      if (dados.prazo) {
                          prazoInput.value = String(dados.prazo).slice(0, 10);
                      } else {
                          prazoInput.value = '';
                      }
                  }

                  const prioridadeSelect = document.getElementById('modalCardPrioridade');
                  if (prioridadeSelect && dados.prioridade) {
                      prioridadeSelect.value = dados.prioridade;
                  }

                  if (dados.percas_pintura !== undefined || dados.percas_corte !== undefined) {
                      const containerPintura = document.getElementById('containerPercasPintura');
                      const containerCorte = document.getElementById('containerPercasCorte');
                      if(containerPintura) containerPintura.innerHTML = '';
                      if(containerCorte) containerCorte.innerHTML = '';

                      let pp = []; try { pp = typeof dados.percas_pintura === 'string' ? JSON.parse(dados.percas_pintura) : (dados.percas_pintura || []); } catch(e){}
                      let pc = []; try { pc = typeof dados.percas_corte === 'string' ? JSON.parse(dados.percas_corte) : (dados.percas_corte || []); } catch(e){}

                      (pp || []).forEach(p => adicionarLinhaPerca('Pintura', p));
                      (pc || []).forEach(p => adicionarLinhaPerca('Corte', p));
                  }
                  
                  if (dados.etiquetas !== undefined) {
                      const tagIds = dados.etiquetas.map(t => typeof t === 'object' ? t.id : t);
                      document.querySelectorAll('.tag-checkbox').forEach(cb => {
                          cb.checked = tagIds.includes(parseInt(cb.value));
                      });
                      atualizarEtiquetasVisualCardModal();
                  }
              }
              renderizarKanban();
          });

          socket.on('card_deletado', (payload) => {
              const cardId = typeof payload === 'object' ? payload.id : payload;
              const usuarioAcao = typeof payload === 'object' && payload.usuario ? payload.usuario : 'Um colega';
              
              // Se a flag silencioso estiver presente, não disparamos aviso visual global (usado na transferência)
              const silencioso = typeof payload === 'object' && payload.silencioso;

              let deletedCardTitle = 'Uma tarefa';
              let deletedColName = 'uma coluna';

              for (const col of colunasDados) {
                  const c = col.cards.find(x => x.id == cardId);
                  if (c) { 
                      deletedCardTitle = c.titulo || 'Sem Título'; 
                      deletedColName = col.titulo || '';
                      break; 
                  }
              }

              if (!silencioso && (Date.now() - (window.ultimoCardDeletadoPorMim || 0) > 2000)) {
                  window.playUIFeedback('delete');
                  window.dispararNotificacaoGlobal('erro', 'Card Excluído', usuarioAcao + ' excluiu o card "' + deletedCardTitle + '" da coluna "' + deletedColName + '".');
              }

              for (const col of colunasDados) {
                  col.cards = col.cards.filter(c => c.id != cardId);
              }
              if (cardAbertoId == cardId) { modalCardDetalhesObj.hide(); cardAbertoId = null; }
              renderizarKanban();
          });
      </script>
  </body>
  </html>
  `;
}

module.exports = kanbanView;