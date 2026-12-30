// views/controlePagamentosView.js
const menuLateral = require("./menuLateral");
const termosComponent = require("./termosComponent");

function controlePagamentosView(usuario, colaboradores = [], pagamentos = [], cadernos = [], filtros = {}, paginacao = {}, taxas = {}) {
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

  // Lógica do número de WhatsApp e aplicação da máscara
  let rawWpp = String(taxas.num_wpp_pagamentos || "7196785385").replace(/\D/g, "");
  if (rawWpp.startsWith("55") && rawWpp.length >= 12) rawWpp = rawWpp.substring(2);
  const wppPhone = rawWpp;
  const wppPhoneLink = "55" + rawWpp;

  const applyMaskPhone = (v) => {
    if (!v) return "";
    v = String(v).replace(/\D/g, "");
    if (v.length > 11) v = v.slice(0, 11);
    if (v.length > 10) return v.replace(/^(\d{2})(\d{1})(\d{4})(\d{4}).*/, "($1) $2 $3-$4");
    if (v.length > 6) return v.replace(/^(\d{2})(\d{4})(\d{0,4}).*/, "($1) $2-$3");
    if (v.length > 2) return v.replace(/^(\d{2})(\d{0,5})/, "($1) $2");
    if (v.length > 0) return v.replace(/^(\d*)/, "($1");
    return v;
  };

  const fmtData = (d) => {
    try {
      if (!d) return "-";
      const dt = new Date(d);
      return new Date(dt.getTime() + Math.abs(dt.getTimezoneOffset() * 60000)).toLocaleDateString("pt-BR");
    } catch {
      return d || "-";
    }
  };

  const fmtDataHora = (d) => {
    try {
      if (!d) return "-";
      const dt = new Date(d);
      return dt.toLocaleDateString("pt-BR") + " " + dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    } catch {
      return d || "-";
    }
  };

  const fmtMoeda = (n) =>
    Number(n || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const abreviarNome = (nome) => {
    if (!nome) return "";
    const partes = nome.trim().split(" ");
    if (partes.length <= 1) return nome;
    return partes[0] + " " + partes[partes.length - 1];
  };

  // Query strings preservando todos os filtros ativos
  const qsParams = [];
  if (filtros.data_inicio) qsParams.push(`data_inicio=${encodeURIComponent(filtros.data_inicio)}`);
  if (filtros.data_fim) qsParams.push(`data_fim=${encodeURIComponent(filtros.data_fim)}`);
  if (filtros.colaborador) qsParams.push(`colaborador=${encodeURIComponent(filtros.colaborador)}`);
  if (filtros.caderno_inicio) qsParams.push(`caderno_inicio=${encodeURIComponent(filtros.caderno_inicio)}`);
  if (filtros.caderno_fim) qsParams.push(`caderno_fim=${encodeURIComponent(filtros.caderno_fim)}`);

  const baseQueryString = qsParams.length > 0 ? "&" + qsParams.join("&") : "";
  const excelQueryString = qsParams.length > 0 ? "?" + qsParams.join("&") : "";

  const getTierValueNode = (qtd, tipo) => {
    if (qtd <= 0) return 0;
    if (tipo === "mot") {
      if (qtd <= 6) return Number(taxas.mot_t1 || 80);
      if (qtd <= 9) return Number(taxas.mot_t2 || 95);
      return Number(taxas.mot_t3 || 110);
    } else {
      if (qtd <= 6) return Number(taxas.aju_t1 || 55);
      if (qtd <= 9) return Number(taxas.aju_t2 || 65);
      return Number(taxas.aju_t3 || 75);
    }
  };

  const getColabData = (nomeBusca) => {
    if (!nomeBusca) return null;
    const colab = colaboradores.find((c) => String(c.nome || "").toLowerCase() === String(nomeBusca).toLowerCase().trim());
    if (colab) {
      return {
        ...colab,
        pix: colab.pix || "Não cadastrado",
        banco: colab.banco || "Não cadastrado",
        cpf: colab.cpf || "Não cadastrado",
        fotoUrl: colab.foto
          ? `/uploads/${colab.foto}`
          : `https://ui-avatars.com/api/?name=${encodeURIComponent(colab.nome)}&background=1f1f1f&color=08c068`,
      };
    }
    return {
      nome: nomeBusca,
      id: "",
      pix: "Não cadastrado",
      banco: "Não cadastrado",
      cpf: "Não cadastrado",
      tipo_usuario: "motorista",
      fotoUrl: `https://ui-avatars.com/api/?name=${encodeURIComponent(nomeBusca)}&background=222&color=6c757d`,
    };
  };

  // Monta dados completos das rotas para renderização dinâmica no modal de Rotas & Serviços
  const rotasEstruturadas = cadernos.map((c) => {
    const mot = getColabData(c.motorista) || {
      nome: "Não informado",
      id: "",
      pix: "Não cadastrado",
      banco: "Não cadastrado",
      cpf: "Não cadastrado",
      tipo_usuario: "motorista",
      fotoUrl: "https://ui-avatars.com/api/?name=M&background=222&color=6c757d",
    };
    const temAjudante = Boolean(c.ajudante && String(c.ajudante).trim() !== "");
    const aju = temAjudante ? getColabData(c.ajudante) : null;

    const isMotAvulso = mot.tipo_usuario === "motorista_avulso";
    const isMotNormal = !isMotAvulso;

    const pagMot = pagamentos.find((p) => String(p.caderno_id) === String(c.id) && String(p.colaborador_id) === String(mot.id));
    const isMotPago = c.mot_status === "PAGO" || (pagMot && pagMot.status === "PAGO");
    const valorMotCalc =
      c.mot_valor !== null && c.mot_valor !== undefined
        ? parseFloat(c.mot_valor)
        : pagMot
        ? parseFloat(pagMot.valor_total)
        : getTierValueNode(c.qtd_entregas, "mot");

    let isAjuPago = true;
    let valorAjuCalc = 0;
    if (temAjudante && aju) {
      const pagAju = pagamentos.find((p) => String(p.caderno_id) === String(c.id) && String(p.colaborador_id) === String(aju.id));
      isAjuPago = c.aju_status === "PAGO" || (pagAju && pagAju.status === "PAGO");
      valorAjuCalc =
        c.aju_valor !== null && c.aju_valor !== undefined
          ? parseFloat(c.aju_valor)
          : pagAju
          ? parseFloat(pagAju.valor_total)
          : getTierValueNode(c.qtd_entregas, "aju");
    }

    const motResolvido = isMotNormal || isMotPago;
    let statusRota = "pendente";
    if (motResolvido && isAjuPago) {
      statusRota = "quitada";
    } else if (motResolvido || (temAjudante && isAjuPago)) {
      statusRota = "parcial";
    }

    const cidadesLista =
      c.entregas && c.entregas.length > 0
        ? [...new Set(c.entregas.map((e) => e.cidade).filter((cid) => cid && String(cid).trim() !== ""))]
        : [];

    return {
      id: c.id,
      data_formatada: fmtData(c.data_criacao),
      data_hora: fmtDataHora(c.data_criacao),
      veiculo_modelo: c.veiculo_modelo || "Não informado",
      qtd_entregas: Number(c.qtd_entregas || 0),
      status_rota: statusRota,
      cidades: cidadesLista.join(", "),
      motorista: {
        id: mot.id || "",
        nome: mot.nome,
        nome_curto: abreviarNome(mot.nome),
        foto: mot.fotoUrl,
        tipo_usuario: mot.tipo_usuario,
        is_normal: isMotNormal,
        is_pago: Boolean(isMotPago),
        valor: Number(valorMotCalc || 0),
        pix: mot.pix,
        banco: mot.banco,
        cpf: mot.cpf,
      },
      ajudante: temAjudante && aju
        ? {
            id: aju.id || "",
            nome: aju.nome,
            nome_curto: abreviarNome(aju.nome),
            foto: aju.fotoUrl,
            tipo_usuario: aju.tipo_usuario,
            is_pago: Boolean(isAjuPago),
            valor: Number(valorAjuCalc || 0),
            pix: aju.pix,
            banco: aju.banco,
            cpf: aju.cpf,
          }
        : null,
      entregas: (c.entregas || []).map((e) => ({
        local_entrega: e.local_entrega || "Sem destino",
        cidade: e.cidade || "",
        itens_pedido: e.itens_pedido || "Não especificado",
        quantidade: e.quantidade || "-",
      })),
    };
  });

  // Métricas para o Hero e Modal de Rotas
  const totalRotas = rotasEstruturadas.length;
  const rotasQuitadas = rotasEstruturadas.filter((r) => r.status_rota === "quitada").length;
  const rotasPendentesOuParciais = totalRotas - rotasQuitadas;

  const pagsPendentes = pagamentos.filter((p) => p.status !== "PAGO");
  const pagsPagos = pagamentos.filter((p) => p.status === "PAGO");
  const totalPendenteHist = pagsPendentes.reduce((acc, p) => acc + Number(p.valor_total || 0), 0);
  const totalPagoHist = pagsPagos.reduce((acc, p) => acc + Number(p.valor_total || 0), 0);

  const colaboradoresJson = safeJsonScript(
    colaboradores.map((c) => ({
      id: c.id,
      nome: c.nome,
      tipo_usuario: c.tipo_usuario,
      pix: c.pix || "Não cadastrado",
      cpf: c.cpf || "Não cadastrado",
      banco: c.banco || "Não cadastrado",
      foto: c.foto
        ? `/uploads/${c.foto}`
        : `https://ui-avatars.com/api/?name=${encodeURIComponent(c.nome)}&background=1f1f1f&color=08c068`,
    }))
  );

  const rotasJson = safeJsonScript(rotasEstruturadas);
  const taxasJson = safeJsonScript(taxas);

  const opcoesColaboradores = colaboradores
    .map(
      (c) =>
        `<option value="${c.id}">${escapeHtmlAttr(c.nome)} - ${escapeHtmlAttr((c.tipo_usuario || "").replace("_", " ").toUpperCase())}</option>`
    )
    .join("");

  const opcoesFiltroColaboradores = colaboradores
    .map(
      (c) =>
        `<option value="${c.id}" ${String(filtros.colaborador || "") === String(c.id) ? "selected" : ""}>${escapeHtmlAttr(c.nome)}</option>`
    )
    .join("");

  const modaisDinamicosExcluir = [];

  const linesPagamentos =
    pagamentos.length > 0
      ? pagamentos
          .map((p) => {
            const colab = colaboradores.find((c) => c.id === p.colaborador_id) || {};
            const foto = colab.foto
              ? `/uploads/${colab.foto}`
              : `https://ui-avatars.com/api/?name=${encodeURIComponent(p.nome_colaborador || "C")}&background=1f1f1f&color=08c068`;

            const badgeStatus =
              p.status === "PAGO"
                ? '<span class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-50 px-2 py-1" style="font-size:0.65rem;"><i class="ph-fill ph-check-circle me-1"></i> Pago</span>'
                : '<span class="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-50 px-2 py-1" style="font-size:0.65rem;"><i class="ph-fill ph-clock me-1"></i> Pendente</span>';

            const extratoViagem = p.tipo_viagem && p.tipo_viagem !== "Padrão" ? `\n*Destino Longo:* ${p.tipo_viagem}` : "";
            const extratoAlmoco = p.almoco > 0 ? `\n*Almoço:* R$ ${fmtMoeda(p.almoco)}` : "";
            const extratoAdicional = p.adicional > 0 ? `\n*Adicional:* R$ ${fmtMoeda(p.adicional)}` : "";

            let infoPagamentoHtml = "";
            if (p.pasta_id) {
              infoPagamentoHtml =
                '<div class="mt-1"><span class="badge bg-custom-dark border border-custom text-muted" style="font-size: 0.58rem;"><i class="ph ph-folder-open me-1"></i> DIARISTA</span></div>';
            } else if (p.caderno_id) {
              const cadernoOrigem = cadernos.find((cad) => String(cad.id) === String(p.caderno_id));
              const dataCaderno = cadernoOrigem ? fmtData(cadernoOrigem.data_criacao) : "Rota";

              if (p.tipo_colaborador === "ajudante") {
                infoPagamentoHtml = `<div class="mt-1"><span class="badge bg-custom-dark border border-custom text-info" style="font-size: 0.58rem;"><i class="ph ph-package me-1"></i> AJUDANTE (${dataCaderno})</span></div>`;
              } else {
                infoPagamentoHtml = `<div class="mt-1"><span class="badge bg-custom-dark border border-custom text-accent" style="font-size: 0.58rem;"><i class="ph ph-truck me-1"></i> ROTA #${p.caderno_id} (${dataCaderno})</span></div>`;
              }
            }

            const msgWppHist = `Relatório de Pagamento - Ecoflow\n\n[ Data do Serviço: ${fmtData(p.data_servico)} ]\n* Colaborador: ${p.nome_colaborador} (${(p.tipo_colaborador || "").replace("_", " ").toUpperCase()})\n* Qtd. Entregas: ${p.qtd_entregas}${extratoViagem}${extratoAlmoco}${extratoAdicional}\n\n* TOTAL A PAGAR: R$ ${fmtMoeda(p.valor_total)}\n\n* PIX: ${colab.pix || "Não cadastrado"} (${colab.banco || "Não cadastrado"})`;

            modaisDinamicosExcluir.push(`
              <div class="modal fade" id="excluirPagamentoModal${p.id}" tabindex="-1">
                <div class="modal-dialog modal-sm modal-dialog-centered">
                  <form method="POST" action="/pagamentos/excluir/${p.id}" class="modal-content border-0 shadow-lg erp-modal" onsubmit="prepararSubmissaoSimples(event, this, 'Registro Excluído!')">
                    <div class="modal-body p-4 text-center bg-custom-darker">
                      <i class="ph-fill ph-warning-circle text-danger mb-3" style="font-size: 3rem;"></i>
                      <h6 class="fw-bold text-white mb-2" style="font-size:0.9rem;">Excluir Registro?</h6>
                      <p class="text-muted mb-0" style="font-size:0.8rem;">Tem certeza que deseja apagar este pagamento de <b>${escapeHtmlAttr(p.nome_colaborador)}</b>?</p>
                    </div>
                    <div class="modal-footer bg-custom-darker border-0 justify-content-center d-flex flex-nowrap">
                      <button type="button" class="btn btn-sm btn-outline-secondary text-white w-100" data-bs-dismiss="modal">Cancelar</button>
                      <button type="submit" class="btn btn-sm btn-danger w-100 fw-bold">Excluir</button>
                    </div>
                  </form>
                </div>
              </div>
            `);

            return `
              <tr class="align-middle table-hover-row" style="height: 50px;">
                <td class="py-2 px-3">
                  <div class="d-flex align-items-center">
                    <img src="${foto}" alt="Foto" class="rounded-circle me-2 border border-custom shadow-sm" style="width: 32px; height: 32px; object-fit: cover;">
                    <div style="line-height: 1.2;">
                      <strong class="text-white d-block" style="font-size:0.82rem;">${escapeHtmlAttr(p.nome_colaborador)}</strong>
                      <span class="text-muted" style="font-size:0.64rem;">${escapeHtmlAttr((p.tipo_colaborador || "").replace("_", " ").toUpperCase())}</span>
                    </div>
                  </div>
                </td>
                <td class="text-muted py-2 px-3 fw-medium" style="font-size: 0.76rem;">
                  <div style="line-height: 1.2;">
                    <i class="ph ph-calendar-blank me-1"></i> ${fmtData(p.data_servico)}
                    ${infoPagamentoHtml}
                  </div>
                </td>
                <td class="py-2 px-3 text-center">
                  <span class="badge bg-custom-dark text-white border border-custom px-2 py-1" style="font-size:0.7rem;"><i class="ph-fill ph-package text-accent me-1"></i> ${p.qtd_entregas}</span>
                </td>
                <td class="text-accent fw-bold py-2 px-3" style="font-size:0.86rem;">R$ ${fmtMoeda(p.valor_total)}</td>
                <td class="py-2 px-3 text-center">${badgeStatus}</td>
                <td class="text-end py-2 px-3 text-nowrap">
                  ${p.comprovante ? `
                    <a href="/uploads/${p.comprovante}" target="_blank" class="btn btn-sm btn-outline-secondary border-custom text-info py-1 px-2" style="font-size: 0.74rem;" title="Ver Comprovante"><i class="ph ph-receipt"></i></a>
                  ` : ""}
                  ${p.status === "Pendente" ? `
                    <form method="POST" action="/pagamentos/baixar/${p.id}" class="d-inline" onsubmit="prepararSubmissaoSimples(event, this, 'Pagamento Efetivado!')">
                      <button type="submit" class="btn btn-sm btn-success fw-bold ms-1 py-1 px-2 text-dark" style="font-size: 0.72rem;" title="Marcar como Pago"><i class="ph-bold ph-check me-1"></i> Pagar</button>
                    </form>
                  ` : ""}
                  <a href="https://wa.me/${wppPhoneLink}?text=${encodeURIComponent(msgWppHist)}" target="_blank" class="btn btn-sm btn-outline-secondary border-custom text-accent ms-1 py-1 px-2" style="font-size: 0.74rem;" title="Enviar dados para pagamento via WhatsApp"><i class="ph ph-whatsapp-logo"></i></a>
                  <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-danger ms-1 py-1 px-2" style="font-size: 0.74rem;" onclick="bootstrap.Modal.getOrCreateInstance(document.getElementById('excluirPagamentoModal${p.id}')).show();" title="Excluir"><i class="ph ph-trash"></i></button>
                </td>
              </tr>
            `;
          })
          .join("")
      : `<tr><td colspan="6" class="text-center text-muted py-5 text-center-empty"><i class="ph ph-currency-dollar fs-1 opacity-25 mb-2 d-block"></i><p class="mb-2" style="font-size: 0.82rem;">Nenhum registro de pagamento encontrado no histórico.</p><button type="button" class="btn btn-sm btn-primary fw-bold px-3" onclick="abrirModalPagamento('', 0, 'motorista', '')"><i class="ph-bold ph-plus-circle me-1"></i> Novo Lançamento</button></td></tr>`;

  const paginacaoHtml = (() => {
    if (totalPages <= 1) return "";
    let html = `<nav class="mt-3"><ul class="pagination pagination-sm justify-content-center mb-4">`;
    html += `<li class="page-item ${page <= 1 ? "disabled" : ""}"><a class="page-link" href="/pagamentos?page=${page - 1}${baseQueryString}" onclick="navegarPagina(event, this.href)">«</a></li>`;

    let start = Math.max(1, page - 2);
    let end = Math.min(totalPages, page + 2);

    if (start > 1) {
      html += `<li class="page-item"><a class="page-link" href="/pagamentos?page=1${baseQueryString}" onclick="navegarPagina(event, this.href)">1</a></li>`;
      if (start > 2) html += `<li class="page-item disabled"><span class="page-link text-muted">...</span></li>`;
    }
    for (let i = start; i <= end; i++) {
      html += `<li class="page-item ${i === page ? "active" : ""}"><a class="page-link ${i === page ? "fw-bold" : ""}" href="/pagamentos?page=${i}${baseQueryString}" onclick="navegarPagina(event, this.href)">${i}</a></li>`;
    }
    if (end < totalPages) {
      if (end < totalPages - 1) html += `<li class="page-item disabled"><span class="page-link text-muted">...</span></li>`;
      html += `<li class="page-item"><a class="page-link" href="/pagamentos?page=${totalPages}${baseQueryString}" onclick="navegarPagina(event, this.href)">${totalPages}</a></li>`;
    }

    html += `<li class="page-item ${page >= totalPages ? "disabled" : ""}"><a class="page-link" href="/pagamentos?page=${page + 1}${baseQueryString}" onclick="navegarPagina(event, this.href)">»</a></li>`;
    html += `</ul></nav>`;
    return html;
  })();

  const menuHTML = menuLateral(user, "/pagamentos");

  return `
  <!DOCTYPE html>
  <html lang="pt-br">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Controle de Pagamentos | ERP Ecoflow</title>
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
      .pagamentos-hero {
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
      .pagamentos-hero-inner {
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
         PAINEL PRINCIPAL & TABELA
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
         MODAIS & CARDS DE ROTAS NO MODAL
      ===================================================================== */
      .erp-modal { border-radius: 10px; border: 1px solid rgba(255,255,255,0.1); background-color: #242424; color: #fff; box-shadow: 0 12px 32px rgba(0,0,0,0.55); }
      .erp-modal .modal-header { border-bottom: 1px solid rgba(255,255,255,0.08); background-color: #1b1b1b !important; }
      .erp-modal .modal-footer { border-top: 1px solid rgba(255,255,255,0.08); background-color: #1b1b1b !important; }

      .rota-stat-pill {
        background-color: #1c1c1c;
        border: 1px solid rgba(255,255,255,0.08);
        border-radius: 6px;
        padding: 10px 14px;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .rota-filter-pill {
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
      .rota-filter-pill:hover {
        border-color: rgba(8,192,104,0.45);
        color: #fff;
      }
      .rota-filter-pill.active {
        background-color: rgba(8,192,104,0.16);
        border-color: var(--accent);
        color: var(--accent);
      }

      .rota-modal-card {
        background-color: #1d1d1d;
        border: 1px solid rgba(255,255,255,0.08);
        border-left: 3px solid #ffc107;
        border-radius: 6px;
        padding: 14px;
        height: 100%;
        display: flex;
        flex-direction: column;
        gap: 10px;
        cursor: pointer;
        transition: border-color 0.18s ease, background-color 0.18s ease;
      }
      .rota-modal-card:hover {
        background-color: #222222;
        border-color: rgba(255,255,255,0.16);
      }
      .rota-modal-card.status-quitada { border-left-color: #08c068; }
      .rota-modal-card.status-parcial { border-left-color: #0dcaf0; }
      .rota-modal-card.status-pendente { border-left-color: #ffc107; }

      .rota-person-box {
        background-color: #171717;
        border: 1px solid rgba(255,255,255,0.05);
        border-radius: 5px;
        padding: 9px 10px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }

      .colab-preview-card { transition: border-color 0.2s ease, background-color 0.2s ease; border: 1px solid rgba(255,255,255,0.1) !important; background-color: #1c1c1c !important; }
      .colab-preview-card img { border: 2px solid #2a2a2a; box-shadow: 0 4px 10px rgba(0,0,0,0.3); }
      .colab-preview-card.card-pago {
        background-color: rgba(8, 192, 104, 0.08) !important;
        border-color: #08c068 !important;
      }

      .pagination .page-link { background-color: #1f1f1f; border-color: rgba(255,255,255,0.1); color: rgba(255,255,255,0.65); }
      .pagination .page-item.active .page-link { background-color: var(--accent); border-color: var(--accent); color: #151515 !important; }
      .pagination .page-link:hover { background-color: #2a2a2a; color: #fff; }
      .pagination .page-item.disabled .page-link { background-color: #171717; color: rgba(255,255,255,0.3); border-color: rgba(255,255,255,0.05); }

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
        .pagamentos-hero { padding: 18px; }
        .hero-title { font-size: 1.25rem; }
        .hero-kpi-grid { grid-template-columns: 1fr; }
      }
      .offcanvas { background-color: #1f1f1f !important; }
    </style>
  </head>
  <body>

    <script id="colaboradoresData" type="application/json">${colaboradoresJson}</script>
    <script id="rotasData" type="application/json">${rotasJson}</script>
    <script id="taxasData" type="application/json">${taxasJson}</script>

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
      <section class="pagamentos-hero shadow-sm">
        <div class="hero-parallax-bg" id="heroParallaxBg" aria-hidden="true"></div>
        <div class="hero-gradient-mask" aria-hidden="true"></div>

        <div class="pagamentos-hero-inner">
          <div class="d-flex align-items-start justify-content-between flex-wrap gap-3">
            <div class="d-flex align-items-start gap-3">
              <button class="btn btn-sm btn-outline-secondary border-custom d-md-none mt-1" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebarMenu">
                <i class="ph ph-list text-white"></i>
              </button>
              <div>
                <span class="hero-eyebrow"><i class="ph-fill ph-currency-dollar"></i> Financeiro · Logística</span>
                <h1 class="hero-title">Controle de Pagamentos</h1>
                <p class="hero-subtitle">Acompanhe cadernos de entrega, diárias por faixa, viagens longas e fechamentos avulsos.</p>
              </div>
            </div>

            <div class="d-flex align-items-center flex-wrap gap-2">
              <button type="button" class="btn btn-sm btn-primary fw-bold px-3 shadow-sm" data-bs-toggle="modal" data-bs-target="#modalRotasServicos">
                <i class="ph-bold ph-path me-1"></i> Rotas / Serviços
                <span class="badge bg-dark text-accent ms-1" style="font-size: 0.65rem;" id="badgeHeroRotas">${rotasPendentesOuParciais > 0 ? rotasPendentesOuParciais + " pend." : totalRotas}</span>
              </button>
              <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-white fw-semibold px-3" onclick="abrirModalPagamento('', 0, 'motorista', '')">
                <i class="ph-bold ph-plus-circle text-accent me-1"></i> Lançamento Avulso
              </button>
              <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-accent fw-semibold px-3" onclick="prepararModalWhatsApp()" title="Relatório de Cobrança (WhatsApp)">
                <i class="ph-fill ph-whatsapp-logo me-1"></i> Cobrança
              </button>
              <a href="/pagamentos/exportar-excel${excelQueryString}" target="_blank" onclick="window.ignorarSkeletonMenu = true; setTimeout(function(){ if(typeof ocultarSkeletonGlobais === 'function') ocultarSkeletonGlobais(); }, 1000);" class="btn btn-sm btn-outline-secondary border-custom text-white px-3" title="Exportar para Excel">
                <i class="ph ph-file-xls text-accent me-1"></i> Excel
              </a>
              <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-white px-3" data-bs-toggle="modal" data-bs-target="#modalConfigTaxas" title="Configurar Diárias e Adicionais">
                <i class="ph ph-sliders-horizontal me-1"></i> Valores
              </button>
            </div>
          </div>

          <div class="hero-kpi-grid">
            <div class="hero-kpi-card" style="cursor:pointer;" data-bs-toggle="modal" data-bs-target="#modalRotasServicos" title="Abrir Rotas e Serviços">
              <div>
                <span class="hero-kpi-label">Rotas</span>
                <span class="hero-kpi-value">${totalRotas} rota(s)</span>
                <span class="hero-kpi-sub">${rotasPendentesOuParciais} pendente(s) · ${rotasQuitadas} quitada(s)</span>
              </div>
              <span class="hero-kpi-icon text-accent"><i class="ph-fill ph-truck"></i></span>
            </div>

            <div class="hero-kpi-card">
              <div>
                <span class="hero-kpi-label">Pendentes</span>
                <span class="hero-kpi-value text-warning">${pagsPendentes.length}</span>
                <span class="hero-kpi-sub">R$ ${fmtMoeda(totalPendenteHist)}</span>
              </div>
              <span class="hero-kpi-icon text-warning"><i class="ph-fill ph-clock"></i></span>
            </div>

            <div class="hero-kpi-card">
              <div>
                <span class="hero-kpi-label">Pagos</span>
                <span class="hero-kpi-value text-accent">${pagsPagos.length}</span>
                <span class="hero-kpi-sub">R$ ${fmtMoeda(totalPagoHist)}</span>
              </div>
              <span class="hero-kpi-icon text-accent"><i class="ph-fill ph-check-circle"></i></span>
            </div>

            <div class="hero-kpi-card" style="cursor:pointer;" data-bs-toggle="modal" data-bs-target="#modalConfigTaxas" title="Configurar Taxas">
              <div>
                <span class="hero-kpi-label">Valores diárias</span>
                <span class="hero-kpi-value">R$ ${fmtMoeda(taxas.mot_t1 || 80)} / R$ ${fmtMoeda(taxas.aju_t1 || 55)}</span>
                <span class="hero-kpi-sub">Almoço: R$ ${fmtMoeda(taxas.val_almoco || 25)} · Clique p/ editar</span>
              </div>
              <span class="hero-kpi-icon text-info"><i class="ph-fill ph-sliders-horizontal"></i></span>
            </div>
          </div>
        </div>
      </section>

      <!-- PAINEL PRINCIPAL: HISTÓRICO DE PAGAMENTOS -->
      <section class="section-panel shadow-sm" id="tabelaContainer">
        <div class="section-toolbar d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div>
            <h6 class="fw-bold text-white mb-0" style="font-size: 0.9rem;">
              <i class="ph-fill ph-clock-counter-clockwise text-accent me-2"></i> Histórico de Pagamentos Lançados
            </h6>
            <span class="text-muted" style="font-size: 0.72rem;">Filtre por colaborador ou período, baixe comprovantes e envie resumos pelo WhatsApp.</span>
          </div>

          <form id="formFiltro" class="d-flex align-items-center gap-2 flex-wrap" method="GET" action="/pagamentos" onsubmit="prepararBuscaSimples(event, this, 'Filtros Aplicados!')">
            <input type="hidden" name="caderno_inicio" value="${escapeHtmlAttr(filtros.caderno_inicio || "")}">
            <input type="hidden" name="caderno_fim" value="${escapeHtmlAttr(filtros.caderno_fim || "")}">

            <select name="colaborador" class="form-select form-select-sm shadow-sm" style="width: auto; min-width: 175px;" onchange="prepararBuscaSimples(null, document.getElementById('formFiltro'), 'Filtro de colaborador aplicado!')">
              <option value="">Todos os colaboradores</option>
              ${opcoesFiltroColaboradores}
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
                <th class="py-2 px-3">Colaborador</th>
                <th class="py-2 px-3">Data do Serviço</th>
                <th class="py-2 px-3 text-center">Entregas</th>
                <th class="py-2 px-3">Valor Total</th>
                <th class="py-2 px-3 text-center">Status</th>
                <th class="py-2 px-3 text-end">Ações</th>
              </tr>
            </thead>
            <tbody class="border-top-0">
              ${linesPagamentos}
            </tbody>
          </table>
        </div>
      </section>

      ${paginacaoHtml}

      <button type="button" class="btn-flutuante" data-bs-toggle="modal" data-bs-target="#modalInstrucoesPagamentos" title="Instruções de Uso">
        <i class="ph ph-question"></i>
      </button>
    </div>

    <!-- MODAL: ROTAS & SERVIÇOS (CARDS MOVIDOS PARA MODAL NO PADRÃO DIARISTAS) -->
    <div class="modal fade" id="modalRotasServicos" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable" style="max-width: 1040px;">
        <div class="modal-content erp-modal shadow-lg border-0">
          <div class="modal-header text-white border-0 py-3 px-4">
            <div>
              <h6 class="modal-title fw-bold mb-0" style="font-size: 0.94rem;">
                <i class="ph-fill ph-path text-accent me-2"></i> Rotas & Serviços
              </h6>
              <span class="text-muted" style="font-size: 0.72rem;">Cadernos de entrega, valores automáticos por faixa e pagamento rápido</span>
            </div>
            <div class="d-flex align-items-center gap-2 ms-auto">
              <button type="button" class="btn btn-sm btn-primary fw-bold px-3 shadow-sm" onclick="abrirCobrancaDasRotas()">
                <i class="ph-fill ph-whatsapp-logo me-1"></i> Cobrança
              </button>
              <button type="button" class="btn-close btn-close-white ms-1" data-bs-dismiss="modal"></button>
            </div>
          </div>

          <div class="modal-body p-4 bg-custom-dark">
            <!-- Resumo das Rotas -->
            <div class="row g-2 mb-3">
              <div class="col-12 col-sm-4">
                <div class="rota-stat-pill">
                  <div>
                    <span class="text-muted d-block" style="font-size: 0.68rem; text-transform: uppercase;">Total de Rotas</span>
                    <strong class="text-white" style="font-size: 1.05rem;" id="statRotasTotal">${totalRotas}</strong>
                  </div>
                  <i class="ph-fill ph-truck text-accent fs-4 opacity-75"></i>
                </div>
              </div>
              <div class="col-6 col-sm-4">
                <div class="rota-stat-pill">
                  <div>
                    <span class="text-muted d-block" style="font-size: 0.68rem; text-transform: uppercase;">Pendentes</span>
                    <strong class="text-warning" style="font-size: 1.05rem;" id="statRotasPendentes">${rotasPendentesOuParciais}</strong>
                  </div>
                  <i class="ph-fill ph-clock text-warning fs-4 opacity-75"></i>
                </div>
              </div>
              <div class="col-6 col-sm-4">
                <div class="rota-stat-pill">
                  <div>
                    <span class="text-muted d-block" style="font-size: 0.68rem; text-transform: uppercase;">Rotas Quitadas</span>
                    <strong class="text-accent" style="font-size: 1.05rem;" id="statRotasQuitadas">${rotasQuitadas}</strong>
                  </div>
                  <i class="ph-fill ph-check-circle text-accent fs-4 opacity-75"></i>
                </div>
              </div>
            </div>

            <!-- Barra de Filtros: Período no Servidor + Busca Local + Status -->
            <div class="bg-custom-darker border border-custom rounded p-3 mb-3">
              <div class="row g-2 align-items-center">
                <div class="col-12 col-lg-5">
                  <div class="input-group input-group-sm">
                    <span class="input-group-text border-custom border-end-0"><i class="ph ph-magnifying-glass text-muted"></i></span>
                    <input type="text" class="form-control border-start-0 border-end-0" id="buscaRotasModal" placeholder="Buscar rota #, motorista, ajudante, veículo ou cidade..." oninput="renderizarRotasModal()">
                    <button class="btn btn-outline-secondary border-custom border-start-0 text-danger" type="button" onclick="limparBuscaRotasModal()" title="Limpar busca"><i class="ph ph-x"></i></button>
                  </div>
                </div>
                <div class="col-12 col-lg-7">
                  <form id="formFiltroCadernos" class="d-flex align-items-center justify-content-lg-end gap-2 mb-0 flex-wrap" method="GET" action="/pagamentos" onsubmit="prepararBuscaSimples(event, this, 'Rotas filtradas!', true)">
                    <input type="hidden" name="data_inicio" value="${escapeHtmlAttr(filtros.data_inicio || "")}">
                    <input type="hidden" name="data_fim" value="${escapeHtmlAttr(filtros.data_fim || "")}">
                    <input type="hidden" name="colaborador" value="${escapeHtmlAttr(filtros.colaborador || "")}">
                    <div class="input-group input-group-sm shadow-sm" style="flex-wrap: nowrap; width: auto;">
                      <span class="input-group-text border-custom d-none d-sm-inline-flex"><i class="ph ph-calendar"></i></span>
                      <input type="date" name="caderno_inicio" class="form-control" value="${filtros.caderno_inicio || ""}" title="Data Inicial Rotas">
                      <span class="input-group-text border-custom">até</span>
                      <input type="date" name="caderno_fim" class="form-control" value="${filtros.caderno_fim || ""}" title="Data Final Rotas">
                      <button type="submit" class="btn btn-primary px-3" title="Filtrar Período"><i class="ph ph-funnel"></i></button>
                      <button type="button" class="btn btn-outline-secondary border-custom px-2 text-danger bg-custom-darker" onclick="limparFiltrosCadernos()" title="Limpar Período"><i class="ph ph-eraser"></i></button>
                    </div>
                  </form>
                </div>
              </div>

              <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mt-2 pt-2 border-top border-custom">
                <div class="d-flex align-items-center flex-wrap gap-1" id="filtrosStatusRotas">
                  <button type="button" class="rota-filter-pill active" data-status="todas" onclick="setFiltroStatusRota('todas', this)">Todas</button>
                  <button type="button" class="rota-filter-pill" data-status="pendente" onclick="setFiltroStatusRota('pendente', this)">Pendentes</button>
                  <button type="button" class="rota-filter-pill" data-status="parcial" onclick="setFiltroStatusRota('parcial', this)">Parciais</button>
                  <button type="button" class="rota-filter-pill" data-status="quitada" onclick="setFiltroStatusRota('quitada', this)">Quitadas</button>
                </div>
                <span class="text-muted" style="font-size: 0.72rem;" id="contadorFiltradoRotas">Exibindo ${totalRotas} rota(s)</span>
              </div>
            </div>

            <!-- Grid de Cards de Rotas -->
            <div class="row g-3" id="gridRotasModal"></div>
          </div>

          <div class="modal-footer border-0 py-2 px-4 d-flex justify-content-between">
            <span class="text-muted d-none d-sm-inline" style="font-size: 0.72rem;">Clique em qualquer card para ver os destinos e itens entregues na rota.</span>
            <button type="button" class="btn btn-sm btn-outline-secondary text-white px-4 fw-bold" data-bs-dismiss="modal">Fechar</button>
          </div>
        </div>
      </div>
    </div>

    <!-- MODAL DINÂMICO: DETALHES DA ROTA -->
    <div class="modal fade" id="modalDetalheRota" tabindex="-1">
      <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content erp-modal shadow-lg border-0">
          <div class="modal-header text-white border-0 py-3 px-4">
            <div>
              <h6 class="modal-title fw-bold text-white mb-0" style="font-size: 0.92rem;">
                <i class="ph-fill ph-path text-accent me-2"></i> Detalhes da Rota #<span id="detalheRotaId"></span>
              </h6>
              <span class="text-muted" style="font-size:0.74rem;"><i class="ph ph-calendar-check me-1"></i> <span id="detalheRotaData"></span></span>
            </div>
            <button type="button" class="btn-close btn-close-white" onclick="voltarParaRotasModal('modalDetalheRota')"></button>
          </div>
          <div class="modal-body p-4 bg-custom-dark">
            <div class="text-muted fw-bold text-uppercase mb-2" style="font-size: 0.68rem; letter-spacing: 0.06em;">Equipe & Transporte</div>
            <div class="row g-2 mb-4" id="detalheRotaEquipe"></div>

            <div class="bg-custom-darker p-3 border border-custom rounded">
              <div class="d-flex justify-content-between align-items-center border-bottom border-custom pb-2 mb-3">
                <span class="fw-bold text-white" style="font-size: 0.84rem;"><i class="ph-fill ph-map-pin text-accent me-1"></i> Destinos da Rota</span>
                <span class="badge border border-custom text-accent" style="background-color: rgba(8,192,104,0.1);" id="detalheRotaQtdBadge">0 Locais</span>
              </div>
              <div id="detalheRotaEntregas"></div>
            </div>
          </div>
          <div class="modal-footer border-0 d-flex justify-content-between">
            <button type="button" class="btn btn-sm btn-outline-secondary text-white px-3" onclick="voltarParaRotasModal('modalDetalheRota')">
              <i class="ph ph-arrow-left me-1"></i> Voltar às Rotas
            </button>
            <button type="button" class="btn btn-sm btn-primary fw-bold px-4" data-bs-dismiss="modal">Fechar</button>
          </div>
        </div>
      </div>
    </div>

    <!-- MODAL INSTRUÇÕES -->
    <div class="modal fade" id="modalInstrucoesPagamentos" tabindex="-1">
      <div class="modal-dialog modal-dialog-centered modal-lg modal-dialog-scrollable">
        <div class="modal-content erp-modal shadow-lg border-0">
          <div class="modal-header text-white border-0">
            <h6 class="modal-title fw-bold" style="font-size: 0.88rem;"><i class="ph-fill ph-info text-accent me-2"></i> Instruções de Uso - Pagamentos</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4 bg-custom-dark text-sm">
            <h6 class="fw-bold text-white border-bottom border-custom pb-2" style="font-size: 0.82rem;"><i class="ph-fill ph-currency-dollar text-accent me-2"></i> Como funciona este módulo?</h6>
            <p class="text-muted mb-4" style="font-size: 0.78rem;">Este módulo centraliza o controle, lançamento e acompanhamento de pagamentos de rotas e serviços avulsos (<strong>Ajudantes, Diaristas e Motoristas Avulsos</strong>).</p>

            <div class="row g-3">
              <div class="col-12 col-md-6">
                <div class="bg-custom-darker p-3 rounded border border-custom h-100">
                  <h6 class="fw-bold text-white mb-2" style="font-size:0.78rem;"><i class="ph-fill ph-path text-accent me-1"></i> Rotas</h6>
                  <p class="text-muted mb-0" style="font-size:0.74rem;">Abra o botão <strong>Rotas / Serviços</strong> no topo para visualizar os cadernos de entrega, filtrar por período/status e lançar pagamentos diretamente para motoristas avulsos e ajudantes.</p>
                </div>
              </div>
              <div class="col-12 col-md-6">
                <div class="bg-custom-darker p-3 rounded border border-custom h-100">
                  <h6 class="fw-bold text-white mb-2" style="font-size:0.78rem;"><i class="ph-fill ph-sliders-horizontal text-warning me-1"></i> Cálculo por Faixas</h6>
                  <p class="text-muted mb-0" style="font-size:0.74rem;">O valor é calculado automaticamente conforme a quantidade de entregas (1-6, 7-9, 10-15). Ajuste as faixas, viagens longas e almoço a qualquer momento em <strong>Valores</strong>.</p>
                </div>
              </div>
              <div class="col-12 col-md-6">
                <div class="bg-custom-darker p-3 rounded border border-custom h-100">
                  <h6 class="fw-bold text-white mb-2" style="font-size:0.78rem;"><i class="ph-fill ph-user-check text-info me-1"></i> Efetivos vs. Avulsos</h6>
                  <p class="text-muted mb-0" style="font-size:0.74rem;">Motoristas efetivos aparecem com o valor riscado e não geram cobrança avulsa. Apenas perfis definidos como <strong>Motorista Avulso</strong> ou <strong>Ajudante</strong> entram no fechamento de rota.</p>
                </div>
              </div>
              <div class="col-12 col-md-6">
                <div class="bg-custom-darker p-3 rounded border border-custom h-100">
                  <h6 class="fw-bold text-white mb-2" style="font-size:0.78rem;"><i class="ph-fill ph-whatsapp-logo text-accent me-1"></i> Cobrança & Excel</h6>
                  <p class="text-muted mb-0" style="font-size:0.74rem;">Use <strong>Cobrança</strong> para gerar o texto consolidado do WhatsApp selecionando os colaboradores desejados, ou <strong>Excel</strong> para exportar a planilha conforme os filtros ativos.</p>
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

    <!-- MODAL: PREVIEW DA MENSAGEM DE COBRANÇA WHATSAPP -->
    <div class="modal fade" id="modalMensagemPeriodo" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered modal-lg modal-dialog-scrollable">
        <div class="modal-content erp-modal shadow-lg border-0">
          <div class="modal-header text-white border-custom">
            <div>
              <h6 class="modal-title fw-bold mb-0" style="font-size: 0.9rem;"><i class="ph-fill ph-whatsapp-logo text-accent me-2"></i> Relatório de Cobrança · Motoristas & Ajudantes</h6>
              <span class="text-muted" style="font-size: 0.72rem;" id="periodoRelatorioTexto">Todo o período</span>
            </div>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-0 bg-custom-dark d-flex flex-column h-100">
            <div class="p-3 bg-custom-darker border-bottom border-custom">
              <p class="text-muted mb-0" style="font-size: 0.76rem; line-height: 1.4;">
                Marque os colaboradores que deseja incluir no relatório do WhatsApp. Você pode ajustar o texto antes de enviar.
              </p>
            </div>
            <div class="row g-0 flex-grow-1" style="min-height: 390px;">
              <div class="col-12 col-md-5 border-end border-custom p-3 bg-custom-darker overflow-auto" id="containerCheckboxesWpp" style="max-height: 52vh;"></div>

              <div class="col-12 col-md-7 p-3 bg-custom-dark d-flex flex-column" style="max-height: 52vh;">
                <div class="mb-3">
                  <label class="form-label text-white-50 fw-bold mb-1" style="font-size: 0.74rem;"><i class="ph ph-phone text-accent me-1"></i> Número do WhatsApp (Destino)</label>
                  <div class="input-group input-group-sm">
                    <input type="text" id="inputWppDestino" name="num_wpp_pagamentos" class="form-control" value="${applyMaskPhone(wppPhone)}" placeholder="(00) 9 0000-0000" oninput="this.value = maskPhone(this.value)">
                    <button class="btn btn-outline-secondary border-custom text-accent fw-bold px-3" type="button" onclick="salvarNumeroWpp()" title="Salvar como padrão"><i class="ph-fill ph-floppy-disk me-1"></i> Salvar</button>
                  </div>
                </div>

                <div class="d-flex justify-content-between align-items-center mb-2">
                  <h6 class="fw-bold text-muted mb-0" style="font-size: 0.74rem;"><i class="ph ph-note-pencil me-1"></i> Pré-visualização da mensagem</h6>
                  <button type="button" class="btn btn-sm btn-outline-secondary border-custom py-0 px-2" onclick="copiarPreview()"><i class="ph ph-copy me-1"></i> Copiar</button>
                </div>
                <textarea id="previewTextoWpp" class="form-control flex-grow-1 p-3" style="font-family: monospace; font-size: 0.75rem; line-height: 1.5; resize: none;"></textarea>
              </div>
            </div>
          </div>
          <div class="modal-footer border-custom p-3">
            <button type="button" class="btn btn-sm btn-outline-secondary px-3" data-bs-dismiss="modal">Cancelar</button>
            <button type="button" class="btn btn-sm btn-success fw-bold text-dark px-4" onclick="dispararMensagemSelecionados()"><i class="ph-fill ph-paper-plane-tilt me-1"></i> Gerar Mensagem</button>
          </div>
        </div>
      </div>
    </div>

    <!-- MODAL: CONFIGURAR VALORES / TAXAS -->
    <div class="modal fade" id="modalConfigTaxas" tabindex="-1">
      <div class="modal-dialog modal-dialog-centered">
        <form method="POST" action="/configuracoes/taxas" class="modal-content erp-modal shadow-lg border-0" onsubmit="prepararSubmissaoSimples(event, this, 'Taxas Salvas no Banco!')">
          <div class="modal-header text-white border-0">
            <h6 class="modal-title fw-bold" style="font-size: 0.88rem;"><i class="ph-fill ph-sliders-horizontal text-accent me-2"></i> Configurar Diárias e Adicionais</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body p-4 bg-custom-dark" style="max-height: 70vh; overflow-y: auto;">
            <h6 class="fw-bold text-accent border-bottom border-custom pb-2 mb-3" style="font-size: 0.78rem;">Valor Motoristas</h6>
            <div class="row g-2 mb-4">
              <div class="col-4">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.7rem;">1 a 6 Entregas</label>
                <input type="number" step="0.01" name="mot_t1" class="form-control form-control-sm text-center" value="${taxas.mot_t1 || 80.0}" required>
              </div>
              <div class="col-4">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.7rem;">7 a 9 Entregas</label>
                <input type="number" step="0.01" name="mot_t2" class="form-control form-control-sm text-center" value="${taxas.mot_t2 || 95.0}" required>
              </div>
              <div class="col-4">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.7rem;">10 a 15 Entregas</label>
                <input type="number" step="0.01" name="mot_t3" class="form-control form-control-sm text-center" value="${taxas.mot_t3 || 110.0}" required>
              </div>
            </div>

            <h6 class="fw-bold text-info border-bottom border-custom pb-2 mb-3" style="font-size: 0.78rem;">Valor Ajudantes</h6>
            <div class="row g-2 mb-4">
              <div class="col-4">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.7rem;">1 a 6 Entregas</label>
                <input type="number" step="0.01" name="aju_t1" class="form-control form-control-sm text-center" value="${taxas.aju_t1 || 55.0}" required>
              </div>
              <div class="col-4">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.7rem;">7 a 9 Entregas</label>
                <input type="number" step="0.01" name="aju_t2" class="form-control form-control-sm text-center" value="${taxas.aju_t2 || 65.0}" required>
              </div>
              <div class="col-4">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.7rem;">10 a 15 Entregas</label>
                <input type="number" step="0.01" name="aju_t3" class="form-control form-control-sm text-center" value="${taxas.aju_t3 || 75.0}" required>
              </div>
            </div>

            <h6 class="fw-bold text-warning border-bottom border-custom pb-2 mb-3" style="font-size: 0.78rem;">Viagens Longas & Almoço</h6>
            <div class="row g-2">
              <div class="col-6">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.7rem;">Sul da Bahia</label>
                <input type="number" step="0.01" name="vl_sulbahia" class="form-control form-control-sm text-center" value="${taxas.vl_sulbahia || 200.0}" required>
              </div>
              <div class="col-6">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.7rem;">Aracaju</label>
                <input type="number" step="0.01" name="vl_aracaju1" class="form-control form-control-sm text-center" value="${taxas.vl_aracaju1 || 160.0}" required>
              </div>
              <div class="col-6">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.7rem;">Aracaju Extra</label>
                <input type="number" step="0.01" name="vl_aracaju2" class="form-control form-control-sm text-center" value="${taxas.vl_aracaju2 || 200.0}" required>
              </div>
              <div class="col-6">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.7rem;">Capim Grosso</label>
                <input type="number" step="0.01" name="vl_capimgrosso" class="form-control form-control-sm text-center" value="${taxas.vl_capimgrosso || 200.0}" required>
              </div>
              <div class="col-12 mt-3">
                <label class="form-label text-white fw-bold mb-1" style="font-size:0.74rem;">Valor Almoço (R$)</label>
                <input type="number" step="0.01" name="val_almoco" id="inputValorAlmocoBase" class="form-control form-control-sm" value="${taxas.val_almoco || 25.0}" required>
              </div>
            </div>
          </div>
          <div class="modal-footer border-0 d-flex flex-nowrap">
            <button type="button" class="btn btn-sm btn-outline-secondary text-white w-100" data-bs-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-primary w-100 fw-bold">Salvar</button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL: LANÇAR PAGAMENTO -->
    <div class="modal fade" id="novoPagamentoModal" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <form id="formNovoPagamento" method="POST" action="/pagamentos/novo" enctype="multipart/form-data" class="modal-content erp-modal shadow-lg border-0" onsubmit="prepararSubmissaoSimples(event, this, 'Pagamento Registrado!')">
          <input type="hidden" name="caderno_id" id="cadernoIdInput" value="">
          <input type="hidden" id="tipoColabOculto" value="">

          <div class="modal-header border-0 text-white">
            <h6 class="modal-title fw-bold" style="font-size: 0.88rem;"><i class="ph-fill ph-currency-dollar text-accent me-2"></i> Lançar Diária / Entregas</h6>
            <button type="button" class="btn-close btn-close-white" onclick="fecharModalPagamento()"></button>
          </div>
          <div class="modal-body p-4 bg-custom-dark">
            <div class="mb-3">
              <label class="form-label text-muted fw-bold mb-1" style="font-size:0.74rem;">Selecione o Colaborador</label>
              <select name="colaborador_id" id="selectColaborador" class="form-select form-select-sm" required onchange="atualizarPreviewColab(true)">
                <option value="" selected disabled>Escolha na lista...</option>
                ${opcoesColaboradores}
              </select>
            </div>

            <div id="previewCard" class="colab-preview-card p-3 rounded mb-3 d-none">
              <div class="d-flex align-items-center">
                <img id="prevFoto" src="" alt="Foto" class="rounded-circle me-3" style="width: 48px; height: 48px; object-fit: cover;">
                <div>
                  <h6 id="prevNome" class="fw-bold text-white mb-0" style="font-size: 0.88rem;">Nome</h6>
                  <span id="prevTipo" class="badge bg-custom-darker border border-custom text-muted mt-1" style="font-size:0.6rem;">TIPO</span>
                </div>
              </div>
              <div class="mt-2 pt-2 border-top border-custom row g-2 text-muted" style="font-size:0.74rem;">
                <div class="col-6"><strong>CPF:</strong> <span id="prevCpf" class="text-white"></span></div>
                <div class="col-6"><strong>Banco:</strong> <span id="prevBanco" class="text-white"></span></div>
                <div class="col-12 text-accent fw-bold"><strong>PIX:</strong> <span id="prevPix"></span></div>
              </div>
            </div>

            <div class="row g-2 bg-custom-darker p-3 rounded border border-custom">
              <div class="col-12 col-md-6">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.74rem;">Data</label>
                <input type="date" name="data_servico" class="form-control form-control-sm" required value="${new Date().toISOString().split("T")[0]}">
              </div>
              <div class="col-12 col-md-6">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.74rem;">Adicional (R$)</label>
                <input type="number" step="0.01" name="adicional" id="valorAdicional" class="form-control form-control-sm text-center fw-bold text-accent" placeholder="0.00" oninput="calcularValor()">
              </div>
              <div class="col-12 mt-2">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.74rem;">Observação</label>
                <input type="text" name="observacao" id="observacaoInput" class="form-control form-control-sm" placeholder="Descrição opcional (ex: Ajuda de custo, hora extra...)">
              </div>

              <div class="col-12 border-top border-custom pt-2 mt-3">
                <h6 class="fw-bold text-white mb-2" style="font-size: 0.78rem;">Cálculo do Serviço</h6>

                <div id="containerViagemLonga" style="display: none;">
                  <div class="form-check form-switch mb-2">
                    <input class="form-check-input" type="checkbox" name="is_viagem_longa" id="switchViagemLonga" value="sim" onchange="toggleViagemLonga(this)">
                    <label class="form-check-label fw-bold text-warning" for="switchViagemLonga" style="font-size:0.74rem;">Marcar como Viagem Longa</label>
                  </div>
                  <div class="mb-3 d-none" id="divDestinoLonga">
                    <select name="destino_longa" id="selectDestinoLonga" class="form-select form-select-sm" onchange="calcularValor()">
                      <option value="sulbahia">Sul da Bahia (R$ ${fmtMoeda(taxas.vl_sulbahia)})</option>
                      <option value="aracaju1">Aracaju (R$ ${fmtMoeda(taxas.vl_aracaju1)})</option>
                      <option value="aracaju2">Aracaju Extra (R$ ${fmtMoeda(taxas.vl_aracaju2)})</option>
                      <option value="capimgrosso">Capim Grosso (R$ ${fmtMoeda(taxas.vl_capimgrosso)})</option>
                    </select>
                  </div>
                </div>

                <div class="mb-2" id="divQtdEntregas">
                  <label class="form-label text-muted fw-bold mb-1" style="font-size:0.74rem;">Qtd. Entregas</label>
                  <input type="number" name="qtd_entregas" id="qtdEntregas" class="form-control form-control-sm text-center fw-bold" value="0" min="0" oninput="calcularValor()">
                  <div class="form-text text-muted" style="font-size: 0.65rem;">A quantidade é salva no histórico mesmo quando marcada Viagem Longa.</div>
                </div>

                <div class="form-check form-switch mt-2">
                  <input class="form-check-input" type="checkbox" name="is_almoco" id="switchAlmoco" value="sim" onchange="toggleAlmoco()">
                  <label class="form-check-label fw-bold text-white" for="switchAlmoco" style="font-size:0.74rem;">Adicionar Almoço (R$ ${fmtMoeda(taxas.val_almoco)})</label>
                  <input type="hidden" name="valor_almoco_bd" id="valorAlmocoOculto" value="${taxas.val_almoco}">
                </div>
              </div>

              <div class="col-12 mt-3 pt-3 border-top border-custom text-center">
                <span class="text-muted d-block mb-1" style="font-size:0.72rem;">Valor Total a Pagar</span>
                <h4 class="fw-bold text-accent mb-0" id="valorTotalVisor">R$ 0,00</h4>
                <input type="hidden" name="valor_total" id="valorTotalInput" value="0.00">
              </div>

              <div class="col-12 mt-2 text-center pt-2">
                <div class="form-check form-switch d-inline-block">
                  <input class="form-check-input" type="checkbox" name="ja_pago" id="jaPagoSwitch" value="sim" onchange="togglePagoState(this)">
                  <label class="form-check-label fw-bold text-white" for="jaPagoSwitch" style="font-size:0.78rem;">Já efetuei o pagamento (PIX)</label>
                </div>
              </div>

              <div class="col-12 mt-3 p-3 bg-custom-dark rounded border border-custom" id="comprovanteContainer" style="opacity: 0.4; pointer-events: none; transition: opacity 0.2s ease;">
                <label class="form-label text-muted fw-bold mb-1" style="font-size:0.74rem;"><i class="ph ph-paperclip me-1"></i> Anexar Comprovante</label>
                <input type="file" name="comprovante" id="fileComprovante" class="form-control form-control-sm" accept="image/*,.pdf">
                <div class="form-text text-muted" style="font-size: 0.65rem;">Ative a opção acima para anexar o comprovante.</div>
              </div>
            </div>
          </div>
          <div class="modal-footer border-0 d-flex flex-nowrap">
            <button type="button" class="btn btn-sm btn-outline-secondary text-white w-100" onclick="fecharModalPagamento()">Cancelar</button>
            <button type="submit" id="btnSubmitPagamento" class="btn btn-sm btn-primary w-100 fw-bold"><i class="ph-fill ph-floppy-disk me-1"></i> Lançar ao Histórico</button>
          </div>
        </form>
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
      let listaDB = JSON.parse(document.getElementById('colaboradoresData').textContent || '[]');
      let rotasDB = JSON.parse(document.getElementById('rotasData').textContent || '[]');
      let TAXAS = JSON.parse(document.getElementById('taxasData').textContent || '{}');

      let NUMERO_WPP_SAVED = "${wppPhone}";
      let filtroStatusRotaAtual = 'todas';
      let retornoParaRotasAposPagamento = false;
      let preFiltroWppGlobais = {};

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
      // UTILITÁRIOS (MÁSCARAS E MOEDA)
      // =======================================================================
      function fmtMoedaJs(v) {
        return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      }

      function maskPhone(v) {
        v = String(v || '').replace(/\\D/g, '');
        if (v.length > 11) v = v.slice(0, 11);
        if (v.length > 10) return v.replace(/^(\\d{2})(\\d{1})(\\d{4})(\\d{4}).*/, '($1) $2 $3-$4');
        if (v.length > 6) return v.replace(/^(\\d{2})(\\d{4})(\\d{0,4}).*/, '($1) $2-$3');
        if (v.length > 2) return v.replace(/^(\\d{2})(\\d{0,5})/, '($1) $2');
        if (v.length > 0) return v.replace(/^(\\d*)/, '($1');
        return v;
      }

      function getTierValue(qtd, tipo) {
        if (qtd <= 0) return 0;
        if (tipo === 'mot') {
          if (qtd <= 6) return Number(TAXAS.mot_t1 || 80);
          if (qtd <= 9) return Number(TAXAS.mot_t2 || 95);
          return Number(TAXAS.mot_t3 || 110);
        } else {
          if (qtd <= 6) return Number(TAXAS.aju_t1 || 55);
          if (qtd <= 9) return Number(TAXAS.aju_t2 || 65);
          return Number(TAXAS.aju_t3 || 75);
        }
      }

      async function salvarNumeroWpp() {
        const input = document.getElementById('inputWppDestino');
        if (!input) return;
        const numeroLimpo = input.value.replace(/\\D/g, '');
        if (numeroLimpo.length < 10) {
          mostrarToast('erro', 'Aviso', 'Número de WhatsApp inválido.');
          return;
        }
        try {
          const formData = new URLSearchParams();
          formData.append('num_wpp_pagamentos', numeroLimpo);
          const response = await fetch('/configuracoes/taxas', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: formData.toString()
          });
          if (response.ok) {
            NUMERO_WPP_SAVED = numeroLimpo;
            mostrarToast('sucesso', 'Salvo!', 'Número de WhatsApp padrão atualizado com sucesso.');
          } else {
            mostrarToast('erro', 'Erro', 'Falha ao salvar no banco.');
          }
        } catch (e) {
          mostrarToast('erro', 'Conexão', 'Erro ao salvar o número.');
        }
      }

      // =======================================================================
      // MODAL DE ROTAS & SERVIÇOS (FILTROS, CARDS E DETALHES)
      // =======================================================================
      function setFiltroStatusRota(status, btn) {
        filtroStatusRotaAtual = status;
        document.querySelectorAll('#filtrosStatusRotas .rota-filter-pill').forEach(el => el.classList.remove('active'));
        if (btn) btn.classList.add('active');
        renderizarRotasModal();
      }

      function limparBuscaRotasModal() {
        const input = document.getElementById('buscaRotasModal');
        if (input) {
          input.value = '';
          input.focus();
        }
        renderizarRotasModal();
      }

      function limparFiltrosCadernos() {
        const form = document.getElementById('formFiltroCadernos');
        if (form) {
          form.querySelectorAll('input[type="date"]').forEach(i => { i.value = ''; });
          prepararBuscaSimples(null, form, 'Filtro de rotas limpo!', true);
        }
      }

      function enviarWppIndividualRota(rotaId, isAjudante) {
        const rota = rotasDB.find(r => String(r.id) === String(rotaId));
        if (!rota) return;

        const pessoa = isAjudante ? rota.ajudante : rota.motorista;
        if (!pessoa) return;

        const papel = isAjudante ? 'Ajudante' : 'Motorista';
        const valor = pessoa.is_pago ? pessoa.valor : getTierValue(rota.qtd_entregas, isAjudante ? 'aju' : 'mot');
        const msg =
          '*Pagamento de Serviço (Ecoflow)*\\n\\n' +
          '*Colaborador:* ' + pessoa.nome + ' (' + papel + ')\\n' +
          '*Data:* ' + rota.data_formatada + '\\n' +
          '*Qtd. Entregas:* ' + rota.qtd_entregas + '\\n' +
          '*Valor a Pagar:* R$ ' + fmtMoedaJs(valor) + '\\n\\n' +
          '*Dados Bancários:*\\n' +
          '*PIX:* ' + (pessoa.pix || 'Não cadastrado') + '\\n' +
          '*Banco:* ' + (pessoa.banco || 'Não cadastrado') + '\\n' +
          '*CPF:* ' + (pessoa.cpf || 'Não cadastrado');

        let num = String(NUMERO_WPP_SAVED || '').replace(/\\D/g, '');
        if (num && !num.startsWith('55') && num.length <= 11) num = '55' + num;
        window.open('https://wa.me/' + num + '?text=' + encodeURIComponent(msg), '_blank');
      }

      function iniciarPagamentoDaRota(rotaId, isAjudante) {
        const rota = rotasDB.find(r => String(r.id) === String(rotaId));
        if (!rota) return;
        const pessoa = isAjudante ? rota.ajudante : rota.motorista;
        if (!pessoa || !pessoa.id) return;

        retornoParaRotasAposPagamento = true;
        const rotasEl = document.getElementById('modalRotasServicos');
        const inst = bootstrap.Modal.getInstance(rotasEl);
        if (inst) inst.hide();

        setTimeout(() => {
          abrirModalPagamento(pessoa.id, rota.qtd_entregas, isAjudante ? 'ajudante' : 'motorista', rota.id, true);
        }, 240);
      }

      function abrirDetalheRota(rotaId) {
        const rota = rotasDB.find(r => String(r.id) === String(rotaId));
        if (!rota) return;

        document.getElementById('detalheRotaId').innerText = rota.id;
        document.getElementById('detalheRotaData').innerText = rota.data_hora;
        document.getElementById('detalheRotaQtdBadge').innerText = rota.qtd_entregas + ' Locais';

        const ajuFoto = rota.ajudante
          ? rota.ajudante.foto
          : 'https://ui-avatars.com/api/?name=Ajudante&background=222&color=6c757d';
        const ajuNome = rota.ajudante ? rota.ajudante.nome : 'Nenhum';

        document.getElementById('detalheRotaEquipe').innerHTML =
          '<div class="col-12 col-md-4">' +
            '<div class="p-3 bg-custom-darker border border-custom rounded h-100 d-flex align-items-center gap-3">' +
              '<img src="' + window.escapeHtmlAttr(rota.motorista.foto) + '" class="rounded-circle border border-custom flex-shrink-0" style="width: 40px; height: 40px; object-fit: cover;">' +
              '<div class="min-w-0">' +
                '<span class="text-muted d-block" style="font-size: 0.66rem;">Motorista</span>' +
                '<strong class="text-white d-block text-truncate" style="font-size: 0.82rem;" title="' + window.escapeHtmlAttr(rota.motorista.nome) + '">' + window.escapeHtmlAttr(rota.motorista.nome) + '</strong>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="col-12 col-md-4">' +
            '<div class="p-3 bg-custom-darker border border-custom rounded h-100 d-flex align-items-center gap-3">' +
              '<img src="' + window.escapeHtmlAttr(ajuFoto) + '" class="rounded-circle border border-custom flex-shrink-0" style="width: 40px; height: 40px; object-fit: cover;">' +
              '<div class="min-w-0">' +
                '<span class="text-muted d-block" style="font-size: 0.66rem;">Ajudante</span>' +
                '<strong class="text-white d-block text-truncate" style="font-size: 0.82rem;" title="' + window.escapeHtmlAttr(ajuNome) + '">' + window.escapeHtmlAttr(ajuNome) + '</strong>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="col-12 col-md-4">' +
            '<div class="p-3 bg-custom-darker border border-custom rounded h-100 d-flex align-items-center gap-3">' +
              '<div class="rounded-circle bg-custom-dark border border-custom d-flex justify-content-center align-items-center flex-shrink-0" style="width: 40px; height: 40px;">' +
                '<i class="ph-fill ph-truck text-accent"></i>' +
              '</div>' +
              '<div class="min-w-0">' +
                '<span class="text-muted d-block" style="font-size: 0.66rem;">Veículo Utilizado</span>' +
                '<strong class="text-white d-block text-truncate" style="font-size: 0.82rem;" title="' + window.escapeHtmlAttr(rota.veiculo_modelo) + '">' + window.escapeHtmlAttr(rota.veiculo_modelo) + '</strong>' +
              '</div>' +
            '</div>' +
          '</div>';

        const entregasEl = document.getElementById('detalheRotaEntregas');
        if (rota.entregas && rota.entregas.length > 0) {
          entregasEl.innerHTML = rota.entregas.map((e, idx) =>
            '<div class="border-bottom border-custom pb-2 mb-2">' +
              '<div class="fw-bold text-white d-flex align-items-center flex-wrap gap-2 mb-1">' +
                '<span class="badge bg-custom-dark border border-custom text-muted">' + (idx + 1) + '</span>' +
                '<span style="font-size: 0.84rem;">' + window.escapeHtmlAttr(e.local_entrega) + '</span>' +
                (e.cidade ? '<span class="badge" style="background-color:#08c068; color:#151515; font-size:0.62rem;">' + window.escapeHtmlAttr(e.cidade) + '</span>' : '') +
              '</div>' +
              '<div class="text-muted ms-4 ps-1" style="font-size: 0.74rem;">' +
                '<div><i class="ph ph-package me-1 opacity-75"></i> <strong>Itens:</strong> ' + window.escapeHtmlAttr(e.itens_pedido) + '</div>' +
                '<div><i class="ph ph-stack me-1 opacity-75"></i> <strong>Qtd:</strong> ' + window.escapeHtmlAttr(e.quantidade) + '</div>' +
              '</div>' +
            '</div>'
          ).join('');
        } else {
          entregasEl.innerHTML = '<div class="text-muted small py-3 text-center">Nenhuma entrega detalhada encontrada para esta rota.</div>';
        }

        const rotasEl = document.getElementById('modalRotasServicos');
        const inst = bootstrap.Modal.getInstance(rotasEl);
        if (inst) inst.hide();

        setTimeout(() => {
          bootstrap.Modal.getOrCreateInstance(document.getElementById('modalDetalheRota')).show();
        }, 240);
      }

      function voltarParaRotasModal(idModalAtual) {
        const atual = bootstrap.Modal.getInstance(document.getElementById(idModalAtual));
        if (atual) atual.hide();
        setTimeout(() => {
          renderizarRotasModal();
          bootstrap.Modal.getOrCreateInstance(document.getElementById('modalRotasServicos')).show();
        }, 240);
      }

      function abrirCobrancaDasRotas() {
        const rotasEl = document.getElementById('modalRotasServicos');
        const inst = bootstrap.Modal.getInstance(rotasEl);
        if (inst) inst.hide();
        setTimeout(() => prepararModalWhatsApp(), 240);
      }

      function renderizarRotasModal() {
        const grid = document.getElementById('gridRotasModal');
        if (!grid) return;

        const termo = (document.getElementById('buscaRotasModal')?.value || '').trim().toLowerCase();

        const total = rotasDB.length;
        const quitadas = rotasDB.filter(r => r.status_rota === 'quitada').length;
        const pendentes = total - quitadas;

        const statTotal = document.getElementById('statRotasTotal');
        const statPend = document.getElementById('statRotasPendentes');
        const statQuit = document.getElementById('statRotasQuitadas');
        if (statTotal) statTotal.textContent = String(total);
        if (statPend) statPend.textContent = String(pendentes);
        if (statQuit) statQuit.textContent = String(quitadas);

        const filtradas = rotasDB.filter(r => {
          if (filtroStatusRotaAtual !== 'todas' && r.status_rota !== filtroStatusRotaAtual) return false;
          if (termo) {
            const alvo = [
              '#' + r.id,
              r.data_formatada,
              r.veiculo_modelo,
              r.cidades,
              r.motorista ? r.motorista.nome : '',
              r.ajudante ? r.ajudante.nome : ''
            ].join(' ').toLowerCase();
            if (!alvo.includes(termo)) return false;
          }
          return true;
        });

        const contador = document.getElementById('contadorFiltradoRotas');
        if (contador) contador.textContent = 'Exibindo ' + filtradas.length + ' de ' + total + ' rota(s)';

        if (filtradas.length === 0) {
          grid.innerHTML =
            '<div class="col-12 text-center text-muted py-5">' +
              '<i class="ph ph-path fs-1 opacity-25 d-block mb-2"></i>' +
              '<p class="mb-0" style="font-size:0.82rem;">Nenhuma rota encontrada para os filtros selecionados.</p>' +
            '</div>';
          return;
        }

        grid.innerHTML = filtradas.map(r => {
          const mot = r.motorista;
          const aju = r.ajudante;
          const valorMot = mot.is_pago ? mot.valor : getTierValue(r.qtd_entregas, 'mot');

          let statusBadge = '<span class="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-50" style="font-size:0.62rem;">PENDENTE</span>';
          if (r.status_rota === 'quitada') {
            statusBadge = '<span class="badge bg-success bg-opacity-10 text-accent border border-success border-opacity-50" style="font-size:0.62rem;">QUITADA</span>';
          } else if (r.status_rota === 'parcial') {
            statusBadge = '<span class="badge bg-info bg-opacity-10 text-info border border-info border-opacity-50" style="font-size:0.62rem;">PARCIAL</span>';
          }

          let blocoMotAcao = '';
          if (mot.is_normal) {
            blocoMotAcao =
              '<div class="text-end flex-shrink-0">' +
                '<div class="text-muted fw-bold text-decoration-line-through" style="font-size:0.74rem;">R$ ' + fmtMoedaJs(valorMot) + '</div>' +
                '<span class="badge bg-custom-dark border border-custom text-muted mt-1" style="font-size:0.6rem;">Efetivo</span>' +
              '</div>';
          } else {
            const btnMotPagar = mot.is_pago
              ? '<button type="button" class="btn btn-sm btn-success fw-bold text-dark opacity-75 py-0 px-2" style="font-size:0.66rem;" disabled><i class="ph-bold ph-check me-1"></i>Pago</button>'
              : '<button type="button" class="btn btn-sm btn-primary fw-bold py-0 px-2" style="font-size:0.66rem;" onclick="event.stopPropagation(); iniciarPagamentoDaRota(' + r.id + ', 0)"' + (mot.id ? '' : ' disabled') + '>Pagar</button>';

            blocoMotAcao =
              '<div class="text-end flex-shrink-0">' +
                '<div class="text-accent fw-bold mb-1" style="font-size:0.78rem;">R$ ' + fmtMoedaJs(valorMot) + '</div>' +
                '<div class="d-flex align-items-center justify-content-end gap-1">' +
                  '<button type="button" class="btn btn-sm btn-outline-secondary border-custom text-accent py-0 px-1" style="font-size:0.74rem;" onclick="event.stopPropagation(); enviarWppIndividualRota(' + r.id + ', 0)" title="Enviar via WhatsApp"><i class="ph ph-whatsapp-logo"></i></button>' +
                  btnMotPagar +
                '</div>' +
              '</div>';
          }

          let blocoAjuHtml = '';
          if (aju) {
            const valorAju = aju.is_pago ? aju.valor : getTierValue(r.qtd_entregas, 'aju');
            const btnAjuPagar = aju.is_pago
              ? '<button type="button" class="btn btn-sm btn-success fw-bold text-dark opacity-75 py-0 px-2" style="font-size:0.66rem;" disabled><i class="ph-bold ph-check me-1"></i>Pago</button>'
              : '<button type="button" class="btn btn-sm btn-primary fw-bold py-0 px-2" style="font-size:0.66rem;" onclick="event.stopPropagation(); iniciarPagamentoDaRota(' + r.id + ', 1)"' + (aju.id ? '' : ' disabled') + '>Pagar</button>';

            blocoAjuHtml =
              '<div class="rota-person-box">' +
                '<div class="d-flex align-items-center gap-2 min-w-0">' +
                  '<img src="' + window.escapeHtmlAttr(aju.foto) + '" class="rounded-circle border border-custom flex-shrink-0" style="width: 34px; height: 34px; object-fit: cover;">' +
                  '<div class="min-w-0">' +
                    '<div class="d-flex align-items-center gap-1">' +
                      '<strong class="text-white text-truncate" style="font-size:0.78rem;" title="' + window.escapeHtmlAttr(aju.nome) + '">' + window.escapeHtmlAttr(aju.nome_curto) + '</strong>' +
                      '<span class="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-25 flex-shrink-0" style="font-size:0.55rem;">AJUDANTE</span>' +
                    '</div>' +
                    '<span class="text-muted d-block text-truncate" style="font-size:0.65rem;"><i class="ph ph-currency-circle-dollar text-accent me-1"></i>' + (aju.pix !== 'Não cadastrado' ? 'PIX OK' : 'Sem PIX') + '</span>' +
                  '</div>' +
                '</div>' +
                '<div class="text-end flex-shrink-0">' +
                  '<div class="text-accent fw-bold mb-1" style="font-size:0.78rem;">R$ ' + fmtMoedaJs(valorAju) + '</div>' +
                  '<div class="d-flex align-items-center justify-content-end gap-1">' +
                    '<button type="button" class="btn btn-sm btn-outline-secondary border-custom text-accent py-0 px-1" style="font-size:0.74rem;" onclick="event.stopPropagation(); enviarWppIndividualRota(' + r.id + ', 1)" title="Enviar via WhatsApp"><i class="ph ph-whatsapp-logo"></i></button>' +
                    btnAjuPagar +
                  '</div>' +
                '</div>' +
              '</div>';
          }

          return '<div class="col-12 col-lg-6">' +
            '<div class="rota-modal-card status-' + r.status_rota + '" onclick="abrirDetalheRota(' + r.id + ')">' +
              '<div class="d-flex align-items-start justify-content-between gap-2">' +
                '<div class="min-w-0">' +
                  '<div class="d-flex align-items-center gap-2 flex-wrap">' +
                    '<strong class="text-white" style="font-size:0.86rem;"><i class="ph-fill ph-book-open text-accent me-1"></i>Rota #' + r.id + '</strong>' +
                    statusBadge +
                  '</div>' +
                  '<span class="text-muted d-block mt-1" style="font-size:0.68rem;">' + window.escapeHtmlAttr(r.data_hora) + ' · ' + window.escapeHtmlAttr(r.veiculo_modelo) + '</span>' +
                '</div>' +
                '<span class="badge bg-custom-darker border border-custom text-white px-2 py-1 flex-shrink-0" style="font-size:0.68rem;"><i class="ph-fill ph-package text-accent me-1"></i>' + r.qtd_entregas + ' locais</span>' +
              '</div>' +

              '<div class="d-flex flex-column gap-2">' +
                '<div class="rota-person-box">' +
                  '<div class="d-flex align-items-center gap-2 min-w-0">' +
                    '<img src="' + window.escapeHtmlAttr(mot.foto) + '" class="rounded-circle border border-custom flex-shrink-0" style="width: 34px; height: 34px; object-fit: cover;">' +
                    '<div class="min-w-0">' +
                      '<div class="d-flex align-items-center gap-1">' +
                        '<strong class="text-white text-truncate" style="font-size:0.78rem;" title="' + window.escapeHtmlAttr(mot.nome) + '">' + window.escapeHtmlAttr(mot.nome_curto) + '</strong>' +
                        '<span class="badge bg-custom-dark border border-custom text-muted flex-shrink-0" style="font-size:0.55rem;">MOTORISTA</span>' +
                      '</div>' +
                      (mot.is_normal ? '<span class="text-muted d-block" style="font-size:0.65rem;">Mensalista / Efetivo</span>' : '<span class="text-muted d-block text-truncate" style="font-size:0.65rem;"><i class="ph ph-currency-circle-dollar text-accent me-1"></i>' + (mot.pix !== 'Não cadastrado' ? 'PIX OK' : 'Sem PIX') + '</span>') +
                    '</div>' +
                  '</div>' +
                  blocoMotAcao +
                '</div>' +
                blocoAjuHtml +
              '</div>' +

              '<div class="d-flex align-items-center justify-content-between gap-2 mt-auto pt-2 border-top border-custom" style="font-size:0.7rem;">' +
                '<span class="text-muted text-truncate" title="' + window.escapeHtmlAttr(r.cidades || 'Sem cidades registradas') + '"><i class="ph ph-map-pin me-1"></i>' + window.escapeHtmlAttr(r.cidades || 'Ver destinos da rota') + '</span>' +
                '<span class="text-accent fw-semibold flex-shrink-0">Detalhes <i class="ph ph-arrow-right ms-1"></i></span>' +
              '</div>' +
            '</div>' +
          '</div>';
        }).join('');
      }

      // =======================================================================
      // MODAL DE LANÇAMENTO DE PAGAMENTO
      // =======================================================================
      function toggleViagemLonga(checkbox) {
        const divDestino = document.getElementById('divDestinoLonga');
        const switchAlmoco = document.getElementById('switchAlmoco');

        if (checkbox.checked) {
          divDestino.classList.remove('d-none');
          switchAlmoco.checked = true;
        } else {
          divDestino.classList.add('d-none');
          switchAlmoco.checked = false;
        }
        calcularValor();
      }

      function toggleAlmoco() {
        calcularValor();
      }

      function calcularValor() {
        const qtd = parseInt(document.getElementById('qtdEntregas').value, 10) || 0;
        const tipoColabInput = document.getElementById('tipoColabOculto').value;
        const isLonga = document.getElementById('switchViagemLonga') && document.getElementById('switchViagemLonga').checked;
        const hasAlmoco = document.getElementById('switchAlmoco') && document.getElementById('switchAlmoco').checked;
        const adicional = parseFloat(document.getElementById('valorAdicional').value) || 0;

        let base = 0;

        if (tipoColabInput === 'motorista') {
          if (isLonga) {
            const destino = document.getElementById('selectDestinoLonga').value;
            if (destino === 'sulbahia') base = Number(TAXAS.vl_sulbahia || 200);
            else if (destino === 'aracaju1') base = Number(TAXAS.vl_aracaju1 || 160);
            else if (destino === 'aracaju2') base = Number(TAXAS.vl_aracaju2 || 200);
            else if (destino === 'capimgrosso') base = Number(TAXAS.vl_capimgrosso || 200);
          } else {
            base = getTierValue(qtd, 'mot');
          }
        } else if (tipoColabInput === 'ajudante') {
          base = getTierValue(qtd, 'aju');
        }

        let total = base;
        if (hasAlmoco) total += Number(TAXAS.val_almoco || 25);
        total += adicional;

        document.getElementById('valorTotalVisor').innerText = 'R$ ' + fmtMoedaJs(total);
        document.getElementById('valorTotalInput').value = total.toFixed(2);
      }

      function abrirModalPagamento(colabId, qtdEntregas, tipoColab, cadernoId, veioDasRotas = false) {
        retornoParaRotasAposPagamento = Boolean(veioDasRotas);

        const select = document.getElementById('selectColaborador');
        const inputQtd = document.getElementById('qtdEntregas');
        const inputCaderno = document.getElementById('cadernoIdInput');
        const inputTipo = document.getElementById('tipoColabOculto');
        const inputAdicional = document.getElementById('valorAdicional');
        const inputObs = document.getElementById('observacaoInput');

        const chkPago = document.getElementById('jaPagoSwitch');
        const chkLonga = document.getElementById('switchViagemLonga');
        const chkAlmoco = document.getElementById('switchAlmoco');
        const fileInput = document.getElementById('fileComprovante');
        const containerLonga = document.getElementById('containerViagemLonga');
        const divDestino = document.getElementById('divDestinoLonga');

        if (chkPago) { chkPago.checked = false; togglePagoState(chkPago); }
        if (fileInput) fileInput.value = '';
        if (chkLonga) chkLonga.checked = false;
        if (chkAlmoco) chkAlmoco.checked = false;
        if (inputAdicional) inputAdicional.value = '';
        if (inputObs) inputObs.value = '';
        divDestino.classList.add('d-none');

        select.value = colabId || '';
        inputQtd.value = qtdEntregas || 0;
        inputCaderno.value = cadernoId || '';
        inputTipo.value = tipoColab;

        containerLonga.style.display = tipoColab === 'motorista' ? 'block' : 'none';

        atualizarPreviewColab(false);
        calcularValor();

        bootstrap.Modal.getOrCreateInstance(document.getElementById('novoPagamentoModal')).show();
      }

      function fecharModalPagamento() {
        const modal = bootstrap.Modal.getInstance(document.getElementById('novoPagamentoModal'));
        if (modal) modal.hide();

        if (retornoParaRotasAposPagamento) {
          retornoParaRotasAposPagamento = false;
          setTimeout(() => {
            renderizarRotasModal();
            bootstrap.Modal.getOrCreateInstance(document.getElementById('modalRotasServicos')).show();
          }, 240);
        }
      }

      function togglePagoState(checkbox) {
        const previewCard = document.getElementById('previewCard');
        const submitBtn = document.getElementById('btnSubmitPagamento');
        const compContainer = document.getElementById('comprovanteContainer');

        if (checkbox.checked) {
          if (previewCard && !previewCard.classList.contains('d-none')) previewCard.classList.add('card-pago');
          if (submitBtn) {
            submitBtn.innerHTML = '<i class="ph-bold ph-check me-1"></i> Confirmar como Pago';
            submitBtn.classList.replace('btn-primary', 'btn-success');
          }
          if (compContainer) {
            compContainer.style.opacity = '1';
            compContainer.style.pointerEvents = 'auto';
          }
        } else {
          if (previewCard) previewCard.classList.remove('card-pago');
          if (submitBtn) {
            submitBtn.innerHTML = '<i class="ph-fill ph-floppy-disk me-1"></i> Lançar ao Histórico';
            submitBtn.classList.replace('btn-success', 'btn-primary');
          }
          if (compContainer) {
            compContainer.style.opacity = '0.4';
            compContainer.style.pointerEvents = 'none';
            document.getElementById('fileComprovante').value = '';
          }
        }
      }

      function atualizarPreviewColab(recalcularTipo = false) {
        const select = document.getElementById('selectColaborador');
        const previewCard = document.getElementById('previewCard');
        if (!select || !select.value) {
          if (previewCard) previewCard.classList.add('d-none');
          return;
        }

        const colab = listaDB.find(c => String(c.id) === String(select.value));
        if (colab) {
          document.getElementById('prevFoto').src = colab.foto;
          document.getElementById('prevNome').innerText = colab.nome;
          document.getElementById('prevTipo').innerText = String(colab.tipo_usuario || '').replace('_', ' ').toUpperCase();
          document.getElementById('prevCpf').innerText = colab.cpf;
          document.getElementById('prevBanco').innerText = colab.banco;
          document.getElementById('prevPix').innerText = colab.pix;
          previewCard.classList.remove('d-none');

          if (recalcularTipo && !document.getElementById('cadernoIdInput').value) {
            const novoTipo = colab.tipo_usuario === 'ajudante' ? 'ajudante' : 'motorista';
            document.getElementById('tipoColabOculto').value = novoTipo;
            document.getElementById('containerViagemLonga').style.display = novoTipo === 'motorista' ? 'block' : 'none';
            calcularValor();
          }

          const isChecked = document.getElementById('jaPagoSwitch').checked;
          previewCard.classList.toggle('card-pago', isChecked);
        }
      }

      // =======================================================================
      // MODAL DE COBRANÇA WHATSAPP (PERÍODO)
      // =======================================================================
      function prepararModalWhatsApp() {
        let listaRotas = [...rotasDB];

        const dtInicioStr = document.querySelector('#formFiltroCadernos input[name="caderno_inicio"]')?.value || '';
        const dtFimStr = document.querySelector('#formFiltroCadernos input[name="caderno_fim"]')?.value || '';

        let textoPeriodo = 'Todo o período';
        if (dtInicioStr && dtFimStr) {
          textoPeriodo = dtInicioStr.split('-').reverse().join('/') + ' até ' + dtFimStr.split('-').reverse().join('/');
        } else if (dtInicioStr) {
          textoPeriodo = 'A partir de ' + dtInicioStr.split('-').reverse().join('/');
        } else if (dtFimStr) {
          textoPeriodo = 'Até ' + dtFimStr.split('-').reverse().join('/');
        }
        const spanPeriodo = document.getElementById('periodoRelatorioTexto');
        if (spanPeriodo) spanPeriodo.innerText = 'Período: ' + textoPeriodo;

        if (dtInicioStr) {
          listaRotas = listaRotas.filter(r => {
            if (!r.data_formatada || r.data_formatada === '-') return false;
            const p = r.data_formatada.split('/');
            return p.length === 3 ? (p[2] + '-' + p[1] + '-' + p[0]) >= dtInicioStr : true;
          });
        }
        if (dtFimStr) {
          listaRotas = listaRotas.filter(r => {
            if (!r.data_formatada || r.data_formatada === '-') return false;
            const p = r.data_formatada.split('/');
            return p.length === 3 ? (p[2] + '-' + p[1] + '-' + p[0]) <= dtFimStr : true;
          });
        }

        if (listaRotas.length === 0) {
          mostrarToast('erro', 'Atenção', 'Nenhuma rota encontrada neste filtro para gerar relatório.');
          return;
        }

        const fmtM = (v) => {
          const str = Number(v).toFixed(2).replace('.', ',');
          return str.replace(/\\B(?=(\\d{3})+(?!\\d))/g, '.');
        };

        preFiltroWppGlobais = {};

        listaRotas.forEach(r => {
          if (r.motorista && !r.motorista.is_normal) {
            const mot = r.motorista;
            const valMot = getTierValue(r.qtd_entregas, 'mot');
            if (!preFiltroWppGlobais[mot.nome]) {
              preFiltroWppGlobais[mot.nome] = {
                tipo: 'Motorista',
                rotas: [],
                registros: [],
                total: 0,
                pix: mot.pix,
                banco: mot.banco,
                cpf: mot.cpf
              };
            }
            preFiltroWppGlobais[mot.nome].rotas.push('Rota #' + r.id + '  |  ' + r.data_formatada);
            preFiltroWppGlobais[mot.nome].registros.push('- ' + r.data_formatada + ' - R$ ' + fmtM(valMot));
            preFiltroWppGlobais[mot.nome].total += valMot;
          }

          if (r.ajudante) {
            const aju = r.ajudante;
            const valAju = getTierValue(r.qtd_entregas, 'aju');
            if (!preFiltroWppGlobais[aju.nome]) {
              preFiltroWppGlobais[aju.nome] = {
                tipo: 'Ajudante',
                rotas: [],
                registros: [],
                total: 0,
                pix: aju.pix,
                banco: aju.banco,
                cpf: aju.cpf
              };
            }
            preFiltroWppGlobais[aju.nome].rotas.push('Rota #' + r.id + '  |  ' + r.data_formatada);
            preFiltroWppGlobais[aju.nome].registros.push('- ' + r.data_formatada + ' - R$ ' + fmtM(valAju));
            preFiltroWppGlobais[aju.nome].total += valAju;
          }
        });

        const nomes = Object.keys(preFiltroWppGlobais);
        if (nomes.length === 0) {
          mostrarToast('erro', 'Atenção', 'Nenhum pagamento avulso gerado para este período.');
          return;
        }

        const containerCheckboxes = document.getElementById('containerCheckboxesWpp');
        containerCheckboxes.innerHTML = nomes.map((nome, index) => {
          const d = preFiltroWppGlobais[nome];
          return '<div class="form-check form-switch mb-2 p-2 bg-custom-dark rounded border border-custom d-flex justify-content-between align-items-center" style="padding-left:0.65rem;">' +
            '<div class="min-w-0">' +
              '<label class="form-check-label text-white fw-bold d-block text-truncate" for="chk_wpp_' + index + '" style="font-size:0.8rem; cursor:pointer;">' + window.escapeHtmlAttr(nome) + '</label>' +
              '<span class="badge bg-custom-darker border border-custom text-muted mt-1" style="font-size:0.56rem;">' + d.tipo.toUpperCase() + ' · R$ ' + fmtM(d.total) + '</span>' +
            '</div>' +
            '<input class="form-check-input ms-2 flex-shrink-0" type="checkbox" id="chk_wpp_' + index + '" value="' + window.escapeHtmlAttr(nome) + '" checked onchange="atualizarPreviewWpp()" style="width: 32px; height: 16px; cursor: pointer;">' +
          '</div>';
        }).join('');

        atualizarPreviewWpp();
        bootstrap.Modal.getOrCreateInstance(document.getElementById('modalMensagemPeriodo')).show();
      }

      function atualizarPreviewWpp() {
        const checkboxes = document.querySelectorAll('input[id^="chk_wpp_"]:checked');
        const nomesAtivos = Array.from(checkboxes).map(cb => cb.value);
        const previewTextarea = document.getElementById('previewTextoWpp');

        if (nomesAtivos.length === 0) {
          previewTextarea.value = 'Selecione pelo menos um colaborador para gerar a mensagem.';
          return;
        }

        const fmtM = (v) => {
          const str = Number(v).toFixed(2).replace('.', ',');
          return str.replace(/\\B(?=(\\d{3})+(?!\\d))/g, '.');
        };

        const dtInicioStr = document.querySelector('#formFiltroCadernos input[name="caderno_inicio"]')?.value || '';
        const dtFimStr = document.querySelector('#formFiltroCadernos input[name="caderno_fim"]')?.value || '';
        let textoPeriodo = 'Todo o período';
        if (dtInicioStr && dtFimStr) textoPeriodo = dtInicioStr.split('-').reverse().join('/') + ' até ' + dtFimStr.split('-').reverse().join('/');
        else if (dtInicioStr) textoPeriodo = 'A partir de ' + dtInicioStr.split('-').reverse().join('/');
        else if (dtFimStr) textoPeriodo = 'Até ' + dtFimStr.split('-').reverse().join('/');

        const linhasMsg = [];
        linhasMsg.push('*Relatório de Pagamentos Motoristas/Ajudantes - Ecoflow*');
        linhasMsg.push('_Período: ' + textoPeriodo + '_');
        linhasMsg.push('');

        nomesAtivos.forEach(nome => {
          const d = preFiltroWppGlobais[nome];
          if (!d) return;
          linhasMsg.push('📌 *[' + d.tipo + ': ' + nome + ']*');
          d.rotas.forEach(r => linhasMsg.push('• ' + r));
          linhasMsg.push('');
          linhasMsg.push('*Resumo de Registros:*');
          d.registros.forEach(r => linhasMsg.push('• ' + r.replace('>', '-')));
          linhasMsg.push('*Dados Bancários:*');
          linhasMsg.push('PIX: ' + (d.pix || 'Não cadastrado'));
          linhasMsg.push('Banco: ' + (d.banco || 'Não cadastrado'));
          linhasMsg.push('CPF: ' + (d.cpf || 'Não cadastrado'));
          linhasMsg.push('*TOTAL A PAGAR: R$ ' + fmtM(d.total) + '*');
          linhasMsg.push('');
          linhasMsg.push('----------------------------------------');
          linhasMsg.push('');
        });

        previewTextarea.value = linhasMsg.join('\\n');
      }

      function copiarPreview() {
        const textElement = document.getElementById('previewTextoWpp');
        if (!textElement || textElement.value.includes('Selecione pelo menos um colaborador')) return;
        navigator.clipboard.writeText(textElement.value)
          .then(() => mostrarToast('sucesso', 'Copiado!', 'Mensagem copiada para a área de transferência.'))
          .catch(() => mostrarToast('erro', 'Erro', 'Não foi possível copiar o texto.'));
      }

      function dispararMensagemSelecionados() {
        const textElement = document.getElementById('previewTextoWpp');
        const inputWpp = document.getElementById('inputWppDestino');
        if (!textElement || textElement.value.includes('Selecione pelo menos um colaborador')) {
          mostrarToast('erro', 'Aviso', 'A mensagem está vazia.');
          return;
        }

        let numeroDestino = inputWpp ? inputWpp.value.replace(/\\D/g, '') : NUMERO_WPP_SAVED;
        if (!numeroDestino) {
          mostrarToast('erro', 'Aviso', 'Informe um número de WhatsApp válido.');
          return;
        }
        if (!numeroDestino.startsWith('55') && numeroDestino.length <= 11) {
          numeroDestino = '55' + numeroDestino;
        }

        window.open('https://wa.me/' + numeroDestino + '?text=' + encodeURIComponent(textElement.value), '_blank');
        bootstrap.Modal.getInstance(document.getElementById('modalMensagemPeriodo'))?.hide();
      }

      // =======================================================================
      // SKELETON LOADERS, TOASTS & AJAX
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
          new bootstrap.Toast(toastEl, { autohide: true, delay: 5000 }).show();
        }
      }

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
            <td class="py-2 px-3 text-center"><div class="skeleton-dark skeleton-text-view" style="width: 55px; margin: 0 auto; height: 12px;"></div></td>
            <td class="py-2 px-3"><div class="skeleton-dark skeleton-text-view" style="width: 85px; margin: 0; height: 12px;"></div></td>
            <td class="py-2 px-3 text-center"><div class="skeleton-dark skeleton-text-view" style="width: 75px; margin: 0 auto; height: 12px;"></div></td>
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
                    <th class="py-2 px-3">Colaborador</th>
                    <th class="py-2 px-3">Data do Serviço</th>
                    <th class="py-2 px-3 text-center">Entregas</th>
                    <th class="py-2 px-3">Valor Total</th>
                    <th class="py-2 px-3 text-center">Status</th>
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

      let isSubmitting = false;

      async function prepararBuscaSimples(event, form, titleMsg, manterModalRotas = false) {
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

            // Atualiza inputs de data do filtro de rotas sem destruir o modal se ele estiver aberto
            const newFormCad = doc.getElementById('formFiltroCadernos');
            const oldFormCad = document.getElementById('formFiltroCadernos');
            if (newFormCad && oldFormCad) {
              oldFormCad.innerHTML = newFormCad.innerHTML;
            }

            atualizarModaisDinamicos(doc, manterModalRotas);
            atualizarParallaxHero(true);
            renderizarRotasModal();

            window.history.pushState({}, '', url);
            mostrarToast('sucesso', 'Busca Concluída!', titleMsg);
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
          form.querySelectorAll('input[type="date"], select').forEach(el => { el.value = ''; });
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

            atualizarModaisDinamicos(doc, false);
            atualizarParallaxHero(true);
            renderizarRotasModal();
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

      async function prepararSubmissaoSimples(event, form, titleMsg) {
        event.preventDefault();
        if (!form.checkValidity()) { form.reportValidity(); return; }
        if (isSubmitting) return;

        const reabrirRotas = form.id === 'formNovoPagamento' && retornoParaRotasAposPagamento;
        retornoParaRotasAposPagamento = false;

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

            atualizarModaisDinamicos(doc, false);
            atualizarParallaxHero(true);
            renderizarRotasModal();

            form.reset();
            const prevCard = document.getElementById('previewCard');
            if (prevCard) {
              prevCard.classList.add('d-none');
              prevCard.classList.remove('card-pago');
            }
            const valorVisor = document.getElementById('valorTotalVisor');
            if (valorVisor) valorVisor.innerText = 'R$ 0,00';

            if (reabrirRotas) {
              setTimeout(() => {
                renderizarRotasModal();
                bootstrap.Modal.getOrCreateInstance(document.getElementById('modalRotasServicos')).show();
              }, 220);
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

      function atualizarModaisDinamicos(doc, preservarModalRotas = false) {
        const staticModals = [
          'sidebarMenu',
          'modalFotoPerfil',
          'modalMeuPerfil',
          'modalInstrucoesPagamentos',
          'modalMensagemPeriodo',
          'modalConfigTaxas',
          'novoPagamentoModal',
          'modalDetalheRota'
        ];
        if (preservarModalRotas) staticModals.push('modalRotasServicos');

        document.querySelectorAll('.modal').forEach(m => {
          if (!staticModals.includes(m.id)) m.remove();
        });
        doc.querySelectorAll('.modal').forEach(m => {
          if (!staticModals.includes(m.id)) document.body.appendChild(m.cloneNode(true));
        });

        const newColabData = doc.getElementById('colaboradoresData');
        if (newColabData) listaDB = JSON.parse(newColabData.textContent || '[]');

        const newRotasData = doc.getElementById('rotasData');
        if (newRotasData) rotasDB = JSON.parse(newRotasData.textContent || '[]');

        const newTaxasData = doc.getElementById('taxasData');
        if (newTaxasData) TAXAS = JSON.parse(newTaxasData.textContent || '{}');
      }

      document.addEventListener('DOMContentLoaded', () => {
        iniciarParallaxHero();
        renderizarRotasModal();
      });

      document.addEventListener('show.bs.modal', (e) => {
        if (e.target && e.target.id === 'modalRotasServicos') {
          renderizarRotasModal();
        }
      });
    </script>
  </body>
  </html>
  `;
}

module.exports = controlePagamentosView;