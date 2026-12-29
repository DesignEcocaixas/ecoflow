// views/clientesView.js
const menuLateral = require("./menuLateral");
const termosComponent = require("./termosComponent");

function clientesView(usuario, clientesHistorico = []) {
  const termosHTML = termosComponent(usuario);
  const user = usuario || { nome: "Usuário", tipo_usuario: "admin" };

  const escapeAttr = (str) =>
    String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  const escapeHtml = (str) =>
    String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  const listaClientes = Array.isArray(clientesHistorico) ? clientesHistorico : [];
  const totalClientes = listaClientes.length;
  const totalMapeados = listaClientes.filter((c) => c.coordenadas && String(c.coordenadas).trim() !== "").length;
  const totalNaoMapeados = totalClientes - totalMapeados;
  const totalComArte = listaClientes.filter((c) => Boolean(c.arte)).length;

  const modaisEdicaoExclusaoClientes = listaClientes.length > 0
    ? listaClientes.map((c, i) => {
        const logoSrc = c.logo
          ? `/uploads/${c.logo}`
          : `https://ui-avatars.com/api/?name=${encodeURIComponent(c.nome)}&background=2a2a2a&color=08c068`;
        const arteSrc = c.arte ? `/uploads/${c.arte}` : null;
        const contatoFmt = c.contato || "";
        const contatoSecundarioFmt = c.contato_secundario || "";

        return `
      <div class="modal fade" id="editarClienteModal${i}" tabindex="-1">
        <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable" style="max-width: 540px;">
          <form method="POST" action="/caderno-entregas/clientes/editar" enctype="multipart/form-data" class="modal-content shadow-lg erp-modal" onsubmit="prepararSubmissaoArquivos(event, this, 'Cliente Atualizado!')">
            <input type="hidden" name="nomeOriginal" value="${escapeAttr(c.nome)}">

            <div class="modal-header bg-custom-darker text-white border-0">
              <h6 class="modal-title fw-bold" style="font-size: 0.85rem;"><i class="fa-solid fa-pen-to-square me-2 text-warning"></i> Editar Dados de ${escapeHtml(c.nome)}</h6>
              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
            </div>

            <div class="modal-body p-4 bg-custom-dark text-sm">
              <div class="d-flex align-items-start gap-3 mb-3">
                <div class="text-center flex-shrink-0">
                  <label class="form-label text-white-50 fw-bold mb-2 d-block" style="font-size:0.75rem;">Logo</label>
                  <div class="upload-box-square border-custom position-relative shadow-sm m-0" onclick="document.getElementById('inputLogoEdit${i}').click()">
                    <img id="previewLogoEdit${i}" src="${escapeAttr(logoSrc)}" alt="Logo">
                    <div class="upload-overlay d-flex align-items-center justify-content-center"><span>Alterar</span></div>
                  </div>
                  <input type="file" name="logo" id="inputLogoEdit${i}" class="d-none" accept="image/*" onchange="previewImage(this, 'previewLogoEdit${i}', 'removerLogoFlag${i}')">
                  <input type="hidden" name="removerLogo" id="removerLogoFlag${i}" value="false">
                  ${c.logo ? `<button type="button" class="btn btn-sm btn-link text-danger p-0 mt-2 text-decoration-none w-100" style="font-size: 0.7rem;" data-nome="${encodeURIComponent(c.nome)}" onclick="removerLogoEdit(${i}, 'previewLogoEdit${i}', this.dataset.nome)"><i class="fa-solid fa-trash me-1"></i>Remover</button>` : ""}
                </div>

                <div class="flex-grow-1">
                  <div class="mb-2">
                    <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Cliente</label>
                    <input type="text" name="nomeNovo" class="form-control form-control-sm shadow-sm" value="${escapeAttr(c.nome)}" required>
                  </div>
                  <div class="row g-2">
                    <div class="col-6">
                      <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;"><i class="fa-brands fa-whatsapp text-accent me-1"></i>Contato Principal</label>
                      <input type="text" name="contato" class="form-control form-control-sm shadow-sm" value="${escapeAttr(contatoFmt)}" placeholder="(00) 0 0000-0000" oninput="mascaraTelefone(this)" maxlength="16">
                    </div>
                    <div class="col-6">
                      <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;"><i class="fa-brands fa-whatsapp text-accent me-1"></i>Contato Secundário</label>
                      <input type="text" name="contato_secundario" class="form-control form-control-sm shadow-sm" value="${escapeAttr(contatoSecundarioFmt)}" placeholder="(00) 0 0000-0000" oninput="mascaraTelefone(this)" maxlength="16">
                    </div>
                  </div>
                </div>
              </div>

              <div class="row g-2">
                <div class="col-12">
                  <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Link do Google Maps</label>
                  <input type="url" name="link_endereco" class="form-control form-control-sm shadow-sm" value="${escapeAttr(c.link_endereco || "")}" placeholder="https://maps.app.goo.gl/..." oninput="extrairCoordenadasAoColar(this)">
                </div>
                <div class="col-12">
                  <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;"><i class="fa-solid fa-location-crosshairs text-accent me-1"></i> Coordenadas Exatas (Opcional)</label>
                  <input type="text" name="coordenadas" class="form-control form-control-sm shadow-sm" value="${escapeAttr(c.coordenadas || "")}" placeholder="Ex: -12.6974, -38.3241">
                </div>
              </div>

              <div class="mt-4">
                <hr class="border-custom my-1">
                <label class="form-label text-white fw-bold mt-2 mb-2 d-block" style="font-size:0.8rem;"><i class="fa-solid fa-palette text-accent me-1"></i> Arte / Layout de Embalagem</label>

                <div class="bg-custom-darker rounded border border-custom position-relative overflow-hidden shadow-sm w-100">
                  <div class="w-100 bg-custom-dark d-flex align-items-center justify-content-center position-relative" style="min-height: 160px;">
                    <div id="placeholderArteEdit${i}" class="position-absolute top-50 start-50 translate-middle text-white-50 text-center z-0 ${arteSrc ? "d-none" : ""}">
                      <i class="fa-solid fa-image-slash fa-2x mb-2 d-block"></i><span class="small">Sem Arte</span>
                    </div>
                    <img id="previewArteEdit${i}" src="${escapeAttr(arteSrc || "")}" class="w-100 position-relative z-1 ${arteSrc ? "" : "d-none"}" style="height: auto; max-height: 160px; object-fit: cover; object-position: top; transition: max-height 0.4s ease;">
                  </div>

                  <div class="position-absolute bottom-0 start-0 w-100 z-2" style="height: 120px; background: linear-gradient(to bottom, rgba(34,34,34,0) 0%, rgba(34,34,34,1) 100%); pointer-events: none;"></div>

                  <div class="position-absolute bottom-0 start-0 w-100 p-3 d-flex align-items-end justify-content-between z-3">
                    <div>
                      <span class="text-white fw-bold d-block" style="font-size: 0.8rem; text-shadow: 0px 2px 4px rgba(0,0,0,0.8);">Upload de Arte</span>
                      <span class="text-white-50 d-block" style="font-size: 0.65rem; text-shadow: 0px 2px 4px rgba(0,0,0,0.8);">Formato JPG ou PNG</span>
                    </div>
                    <div class="d-flex gap-2">
                      ${arteSrc ? `<a href="${escapeAttr(arteSrc)}" target="_blank" class="btn btn-sm btn-outline-secondary text-white border-custom bg-custom-darker shadow-sm" title="Abrir em Nova Guia"><i class="fa-solid fa-up-right-from-square"></i></a>` : ""}
                      <button type="button" id="btnExpandirArteEdit${i}" class="btn btn-sm btn-outline-secondary text-white border-custom bg-custom-darker shadow-sm ${arteSrc ? "" : "d-none"}" onclick="toggleExpandirImagem('previewArteEdit${i}', this)">
                        <i class="fa-solid fa-chevron-down me-1"></i> Expandir
                      </button>
                      <button type="button" class="btn btn-sm btn-success fw-bold text-dark shadow-sm" onclick="document.getElementById('inputArteEdit${i}').click()"><i class="fa-solid fa-upload me-1"></i> Alterar</button>
                    </div>
                    <input type="file" name="arte" id="inputArteEdit${i}" class="d-none" accept="image/*" onchange="previewArte(this, 'previewArteEdit${i}', 'placeholderArteEdit${i}', 'btnExpandirArteEdit${i}')">
                  </div>
                </div>
              </div>
            </div>

            <div class="modal-footer bg-custom-darker border-0 d-flex flex-nowrap gap-2">
              <button type="button" class="btn btn-sm btn-outline-secondary text-white w-100" data-bs-dismiss="modal">Cancelar</button>
              <button type="submit" class="btn btn-sm btn-primary w-100 fw-bold text-dark"><i class="fa-solid fa-save me-1"></i> Salvar</button>
            </div>
          </form>
        </div>
      </div>

      <div class="modal fade" id="excluirClienteModal${i}" tabindex="-1">
        <div class="modal-dialog modal-sm modal-dialog-centered">
          <form method="POST" action="/caderno-entregas/clientes/excluir" class="modal-content shadow-lg erp-modal" onsubmit="prepararSubmissaoSimples(event, this, 'Cliente Excluído!')">
            <input type="hidden" name="nome" value="${escapeAttr(c.nome)}">
            <div class="modal-body text-center p-4 bg-custom-dark">
              <i class="fa-solid fa-triangle-exclamation fa-2x text-danger mb-3"></i>
              <h6 class="mb-2 fw-bold text-white" style="font-size: 0.9rem;">Excluir Cliente?</h6>
              <p class="text-white-50 mb-0" style="font-size:0.75rem;"><strong>${escapeHtml(c.nome)}</strong> será removido permanentemente, assim como sua arte e logo cadastrados.</p>
            </div>
            <div class="modal-footer justify-content-center bg-custom-darker border-0 d-flex flex-nowrap gap-2">
              <button type="button" class="btn btn-sm btn-outline-secondary text-white w-100" data-bs-dismiss="modal">Cancelar</button>
              <button type="submit" class="btn btn-sm btn-danger w-100 fw-bold">Sim, Excluir</button>
            </div>
          </form>
        </div>
      </div>
      `;
      }).join("")
    : "";

  const menuHTML = menuLateral(user, "/clientes");
  const dadosClientesJSON = JSON.stringify(listaClientes).replace(/</g, "\\u003c");

  const modalVisualizarImagemHTML = `
    <div class="modal fade" id="modalVisualizarImagem" tabindex="-1" style="z-index: 2060;" aria-hidden="true">
      <div class="modal-dialog modal-fullscreen" style="background-color: rgba(0,0,0,0.85);">
        <div class="modal-content bg-transparent border-0 shadow-none position-relative w-100 h-100 d-flex align-items-center justify-content-center" data-bs-dismiss="modal">
          <button type="button" class="btn-close btn-close-white position-absolute" style="top: 25px; left: 25px; z-index: 2070; opacity: 1;" aria-label="Fechar" data-bs-dismiss="modal"></button>
          <img id="imagemAmpliadaModal" src="" class="img-fluid shadow-lg rounded" style="max-height: 85vh; max-width: 90vw; object-fit: contain;" onclick="event.stopPropagation();">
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
    <title>Clientes | Ecoflow</title>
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

      .bg-custom-dark { background-color: #262626 !important; }
      .bg-custom-darker { background-color: #202020 !important; }
      .border-custom { border-color: rgba(255,255,255,0.08) !important; border-width: 1px; }
      .text-accent { color: #08c068 !important; }
      .text-muted { color: rgba(255,255,255,0.52) !important; }

      .btn-primary, .btn-success { background-color: #08c068; border-color: #08c068; color: #1f1f1f; }
      .btn-primary:hover, .btn-success:hover, .btn-primary:active, .btn-success:active { background-color: #06a055 !important; border-color: #06a055 !important; color: #ffffff !important; }
      .btn-outline-secondary { color: rgba(255,255,255,0.72); border-color: rgba(255,255,255,0.2); }
      .btn-outline-secondary:hover { background-color: rgba(255,255,255,0.1); color: #fff; border-color: rgba(255,255,255,0.35); }

      .form-control, .form-select, .input-group-text { background-color: #1c1c1c; border: 1px solid rgba(255,255,255,0.11); color: #fff; font-size: 0.8rem; }
      .form-control:focus, .form-select:focus { background-color: #222222; border-color: #08c068; color: #fff; box-shadow: 0 0 0 0.2rem rgba(8, 192, 104, 0.22); }
      .form-control::placeholder, .form-select::placeholder, input::placeholder, textarea::placeholder { color: rgba(255, 255, 255, 0.42) !important; opacity: 1 !important; }

      /* =====================================================================
         HERO CLIENTES (DEGRADÊ EMERALD + GRADE DE MAPA COM PARALLAX)
      ===================================================================== */
      .clientes-hero {
          position: sticky;
          top: 0;
          z-index: 1;
          min-height: 285px;
          overflow: hidden;
          padding: 22px 28px 54px 28px;
          display: flex;
          flex-direction: column;
          background: linear-gradient(
              180deg,
              #0b2b1d 0%,
              #10231b 42%,
              #17201c 74%,
              #1f1f1f 100%
          );
      }

      .clientes-hero-bg {
          position: absolute;
          inset: 0;
          z-index: 1;
          pointer-events: none;
          will-change: transform;
          overflow: hidden;
      }

      .clientes-hero-grid {
          position: absolute;
          inset: -25%;
          background-image:
              linear-gradient(rgba(8, 192, 104, 0.09) 1px, transparent 1px),
              linear-gradient(90deg, rgba(8, 192, 104, 0.09) 1px, transparent 1px);
          background-size: 46px 46px;
          transform: perspective(520px) rotateX(48deg) rotateZ(-8deg);
          transform-origin: center 75%;
          opacity: 0.6;
      }

      .clientes-hero-glow {
          position: absolute;
          top: -90px;
          right: 5%;
          width: 520px;
          height: 360px;
          background: radial-gradient(circle, rgba(8, 192, 104, 0.25) 0%, rgba(8, 192, 104, 0.05) 45%, transparent 72%);
      }

      .clientes-hero-pins {
          position: absolute;
          inset: 0;
      }

      .hero-map-pin {
          position: absolute;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 34px;
          height: 34px;
          border-radius: 50%;
          background: rgba(8, 192, 104, 0.14);
          border: 1px solid rgba(8, 192, 104, 0.35);
          color: #7ef2b6;
          font-size: 0.85rem;
          box-shadow: 0 0 24px rgba(8, 192, 104, 0.22);
      }
      .hero-map-pin.pin-1 { top: 22%; right: 14%; opacity: 0.75; }
      .hero-map-pin.pin-2 { top: 48%; right: 27%; width: 28px; height: 28px; font-size: 0.72rem; opacity: 0.55; }
      .hero-map-pin.pin-3 { top: 30%; right: 38%; width: 24px; height: 24px; font-size: 0.65rem; opacity: 0.4; }
      .hero-map-pin.pin-4 { top: 56%; right: 8%; width: 30px; height: 30px; font-size: 0.75rem; opacity: 0.5; }

      .clientes-hero-scrim {
          position: absolute;
          inset: 0;
          z-index: 2;
          pointer-events: none;
          background:
              linear-gradient(
                  90deg,
                  rgba(12, 18, 15, 0.9) 0%,
                  rgba(12, 18, 15, 0.62) 45%,
                  rgba(12, 18, 15, 0.18) 80%,
                  rgba(12, 18, 15, 0.48) 100%
              ),
              linear-gradient(
                  180deg,
                  rgba(10, 32, 22, 0.35) 0%,
                  rgba(15, 21, 18, 0.1) 45%,
                  rgba(31, 31, 31, 0.72) 84%,
                  #1f1f1f 100%
              );
      }

      .clientes-hero-inner {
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
          font-size: clamp(1.7rem, 2.8vw, 2.35rem);
          font-weight: 800;
          letter-spacing: -0.6px;
          line-height: 1.1;
          color: #ffffff;
          text-shadow: 0 4px 18px rgba(0, 0, 0, 0.5);
      }

      .hero-subtitle {
          font-size: 0.82rem;
          color: rgba(255, 255, 255, 0.76);
          text-shadow: 0 2px 10px rgba(0, 0, 0, 0.5);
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

      .hero-pill-warn {
          background: rgba(255, 193, 7, 0.14);
          border-color: rgba(255, 193, 7, 0.35);
          color: #ffd561;
      }

      /* Camada inferior que desliza sobre o Hero */
      .clientes-body-sheet {
          position: relative;
          z-index: 10;
          background-color: #1f1f1f;
          margin-top: -22px;
          padding-top: 16px;
          min-height: calc(100vh - 260px);
      }

      .clientes-body-sheet::before {
          content: "";
          position: absolute;
          left: 0;
          right: 0;
          bottom: 100%;
          height: 76px;
          background: linear-gradient(
              180deg,
              rgba(31, 31, 31, 0) 0%,
              rgba(31, 31, 31, 0.38) 40%,
              rgba(31, 31, 31, 0.84) 76%,
              #1f1f1f 100%
          );
          pointer-events: none;
          z-index: 10;
      }

      .clientes-body-container {
          position: relative;
          z-index: 11;
          padding: 0 24px 32px 24px;
      }

      /* Tabela Compacta */
      .table { --bs-table-bg: transparent; --bs-table-color: #fff; --bs-table-hover-bg: rgba(255,255,255,0.05); --bs-table-hover-color: #fff; color: #fff; margin-bottom: 0; }
      .table thead th {
          background-color: #1c1c1c !important;
          color: rgba(255,255,255,0.58) !important;
          border-bottom: 1px solid rgba(255,255,255,0.09) !important;
          font-weight: 700;
          font-size: 0.72rem;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          white-space: nowrap;
      }
      .table tbody td {
          border-bottom: 1px solid rgba(255,255,255,0.05) !important;
          background-color: transparent !important;
          color: #fff !important;
          padding-top: 0.42rem !important;
          padding-bottom: 0.42rem !important;
      }
      .table-hover-row { transition: background-color 0.16s ease; }
      .table-hover-row:hover > td { background-color: rgba(255,255,255,0.05) !important; color: #fff !important; }

      .whatsapp-link {
          color: rgba(255, 255, 255, 0.78);
          text-decoration: none;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: color 0.16s ease;
          white-space: nowrap;
      }
      .whatsapp-link:hover { color: #08c068; }

      .badge-status-mapa {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 0.68rem;
          font-weight: 600;
          padding: 3px 9px;
          border-radius: 999px;
          white-space: nowrap;
      }
      .badge-mapeado {
          background: rgba(8, 192, 104, 0.14);
          border: 1px solid rgba(8, 192, 104, 0.38);
          color: #7ef2b6;
      }
      .badge-nao-mapeado {
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.14);
          color: rgba(255, 255, 255, 0.56);
      }

      /* Modals */
      .erp-modal { border-radius: 8px; border: 1px solid rgba(255,255,255,0.1); background-color: #262626; color: #fff; box-shadow: 0 16px 40px rgba(0,0,0,0.6); overflow: hidden; }
      .erp-modal .modal-header { padding: 14px 20px; border-bottom: 1px solid rgba(255,255,255,0.08) !important; background-color: #1f1f1f !important; }
      .erp-modal .modal-footer { padding: 12px 20px; border-top: 1px solid rgba(255,255,255,0.08) !important; background-color: #1f1f1f !important; }

      .upload-box-square { width: 115px; height: 115px; border-radius: 8px; overflow: hidden; background: #1f1f1f; border: 2px dashed rgba(8,192,104,0.4); cursor: pointer; }
      .upload-box-square img { width: 100%; height: 100%; object-fit: cover; }
      .upload-overlay { position: absolute; bottom: 0; left: 0; right: 0; height: 35%; background: rgba(0,0,0,0.75); font-size: 0.7rem; font-weight: bold; opacity: 0; transition: opacity 0.2s; }
      .upload-box-square:hover .upload-overlay { opacity: 1; }

      .pagination .page-link { background-color: #202020; border-color: rgba(255,255,255,0.1); color: rgba(255,255,255,0.7); cursor: pointer; }
      .pagination .page-item.active .page-link { background-color: #08c068; border-color: #08c068; color: #1f1f1f !important; font-weight: bold; }
      .pagination .page-link:hover { background-color: #2a2a2a; color: #fff; }
      .pagination .page-item.disabled .page-link { background-color: #1a1a1a; color: rgba(255,255,255,0.25); border-color: rgba(255,255,255,0.05); }

      .toast { transform: translateX(120%); transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1); }
      .toast.showing, .toast.show { transform: translateX(0); }
      .toast-timer { height: 4px; background: #08c068; width: 100%; position: absolute; bottom: 0; left: 0; transform-origin: left; }
      @keyframes shrinkToast { from { width: 100%; } to { width: 0%; } }

      .skeleton-dark {
          background: linear-gradient(90deg, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.08) 50%, rgba(255,255,255,0.04) 75%) !important;
          background-size: 200% 100% !important;
          animation: skeleton-loading-view 1.5s infinite linear !important;
          border-radius: 8px;
          color: transparent !important;
          border-color: transparent !important;
          box-shadow: none !important;
          pointer-events: none;
      }
      .skeleton-dark * { visibility: hidden !important; }
      @keyframes skeleton-loading-view {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
      }

      @media (max-width: 767.98px) {
          body { flex-direction: column; }
          .sidebar { display: none; }
          .content { width: 100%; padding: 0; }
          .clientes-hero {
              position: relative;
              top: auto;
              min-height: 230px;
              padding: 16px 16px 38px 16px;
          }
          .hero-map-pin.pin-3, .hero-map-pin.pin-4 { display: none; }
          .hero-title { font-size: 1.45rem; }
          .hero-pill { font-size: 0.7rem; padding: 4px 9px; }
          .clientes-body-sheet { margin-top: -12px; padding-top: 12px; min-height: auto; }
          .clientes-body-sheet::before { height: 42px; }
          .clientes-body-container { padding: 0 14px 24px 14px; }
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
        <h5 class="offcanvas-title ms-2" style="font-size: 0.9rem;"><i class="fa-solid fa-bars text-white-50 me-2"></i> Menu</h5>
        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="offcanvas"></button>
      </div>
      <div class="offcanvas-body">
        <div class="text-center mb-4 mt-2"><img src="/img/logo.png" class="img-fluid" style="max-width:140px;"></div>
        ${menuHTML}
      </div>
    </div>

    <div class="content">
      <!-- HERO CLIENTES COM PARALLAX -->
      <section class="clientes-hero">
        <div class="clientes-hero-bg" aria-hidden="true">
          <div class="clientes-hero-grid"></div>
          <div class="clientes-hero-glow"></div>
          <div class="clientes-hero-pins">
            <span class="hero-map-pin pin-1"><i class="fa-solid fa-location-dot"></i></span>
            <span class="hero-map-pin pin-2"><i class="fa-solid fa-location-crosshairs"></i></span>
            <span class="hero-map-pin pin-3"><i class="fa-solid fa-route"></i></span>
            <span class="hero-map-pin pin-4"><i class="fa-solid fa-store"></i></span>
          </div>
        </div>
        <div class="clientes-hero-scrim"></div>

        <div class="clientes-hero-inner">
          <div class="d-flex align-items-center justify-content-between gap-2">
            <button class="btn btn-sm btn-outline-secondary border-custom d-md-none" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebarMenu" style="background: rgba(0,0,0,0.45);">
              <i class="fa-solid fa-bars text-white"></i>
            </button>
          </div>

          <div class="mt-auto pt-3 pt-md-4">
            <h1 class="hero-title mb-1">Clientes & Locais</h1>
            <p class="hero-subtitle mb-0">Base de dados para preenchimento automático de rotas e embalagens</p>

            <div class="hero-meta-bar">
              <span class="hero-pill hero-pill-accent">
                <i class="fa-solid fa-users me-1"></i> ${totalClientes} cliente(s)
              </span>
              <span class="hero-pill">
                <i class="fa-solid fa-location-dot me-1 text-accent"></i> ${totalMapeados} mapeado(s)
              </span>
              ${
                totalNaoMapeados > 0
                  ? `<span class="hero-pill hero-pill-warn">
                       <i class="fa-solid fa-triangle-exclamation me-1"></i> ${totalNaoMapeados} não mapeado(s)
                     </span>`
                  : ""
              }
              <span class="hero-pill d-none d-sm-inline-flex">
                <i class="fa-solid fa-palette me-1 text-info"></i> ${totalComArte} com arte
              </span>
            </div>

            <div class="d-flex align-items-center flex-wrap gap-2 mt-3">
              <button class="btn btn-sm btn-success shadow-sm fw-bold text-dark px-3 py-2 d-inline-flex align-items-center" style="font-size: 0.8rem;" data-bs-toggle="modal" data-bs-target="#novoClienteModal">
                <i class="fa-solid fa-user-plus me-1"></i> Novo Cliente
              </button>
              <button class="btn btn-sm btn-outline-warning shadow-sm fw-bold px-3 py-2 d-inline-flex align-items-center" style="font-size: 0.8rem; background: rgba(15, 19, 17, 0.55); backdrop-filter: blur(6px);" data-bs-toggle="modal" data-bs-target="#migracaoModal" title="Sincronizar clientes antigos">
                <i class="fa-solid fa-satellite-dish me-1"></i> Sincronizar GPS
              </button>
              <a href="/caderno-entregas/clientes/exportar-excel" target="_blank" class="btn btn-sm btn-outline-success shadow-sm fw-bold px-3 py-2 d-inline-flex align-items-center" style="font-size: 0.8rem; background: rgba(15, 19, 17, 0.55); backdrop-filter: blur(6px);">
                <i class="fa-solid fa-file-excel me-1"></i> Relatório
              </a>
            </div>
          </div>
        </div>
      </section>

      <!-- CONTEÚDO PRINCIPAL (DESLIZA SOBRE O HERO) -->
      <div class="clientes-body-sheet">
        <div class="clientes-body-container">

          <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3" id="toolbarClientes">
            <div class="input-group input-group-sm shadow-sm flex-grow-1" style="max-width: 520px;" id="searchBarClientes">
              <span class="input-group-text bg-custom-darker border-end-0 border-custom"><i class="fa-solid fa-magnifying-glass text-white-50"></i></span>
              <input type="text" id="searchInputClientes" class="form-control border-start-0 border-end-0 border-custom bg-custom-darker text-white" placeholder="Pesquisar por nome, cidade, telefone ou status..." oninput="filtrarClientesPaginado(1)">
              <button class="btn btn-outline-secondary bg-custom-darker border-custom border-start-0 text-danger" type="button" onclick="limparBuscaClientes()" title="Limpar"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <span id="resumoRegistrosText" class="text-white-50 ms-auto" style="font-size: 0.75rem;">Exibindo registros...</span>
          </div>

          <div class="table-responsive bg-custom-darker rounded border border-custom shadow-sm mb-3" style="min-height: 460px; border-radius: 8px !important;" id="tabelaContainer">
            <table class="table table-sm align-middle mb-0" style="font-size: 0.8rem;">
              <thead>
                <tr>
                  <th class="py-2 px-3">Nome / Pizzaria</th>
                  <th class="py-2 px-3">Telefone / WhatsApp</th>
                  <th class="py-2 px-3">Cidade</th>
                  <th class="py-2 px-3">Localização</th>
                  <th class="py-2 px-3">Cadastro</th>
                  <th class="py-2 px-3 text-end">Ações</th>
                </tr>
              </thead>
              <tbody id="tabelaClientesBody"></tbody>
            </table>
          </div>

          <div id="paginacaoClientesContainer" class="d-flex flex-column align-items-center justify-content-center mt-3 gap-2 text-white-50 small w-100">
            <nav><ul class="pagination pagination-sm mb-0 shadow-sm" id="listaPaginasUl"></ul></nav>
          </div>

        </div>
      </div>
    </div>

    <div class="modal fade" id="novoClienteModal" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable" style="max-width: 540px;">
        <form method="POST" action="/caderno-entregas/clientes/novo" enctype="multipart/form-data" class="modal-content shadow-lg erp-modal" onsubmit="prepararSubmissaoArquivos(event, this, 'Cliente Cadastrado!')">
          <div class="modal-header bg-custom-darker text-white border-0">
            <h6 class="modal-title fw-bold" style="font-size: 0.85rem;"><i class="fa-solid fa-user-plus me-2 text-accent"></i> Cadastrar Novo Cliente</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>

          <div class="modal-body p-4 bg-custom-dark text-sm">
            <div class="d-flex align-items-start gap-3 mb-3">
              <div class="text-center flex-shrink-0">
                <label class="form-label text-white-50 fw-bold mb-2 d-block" style="font-size:0.75rem;">Logo</label>
                <div class="upload-box-square border-custom position-relative shadow-sm m-0" onclick="document.getElementById('inputLogoNovo').click()">
                  <img id="previewLogoNovo" src="https://ui-avatars.com/api/?name=Novo+Cliente&background=1f1f1f&color=08c068" alt="Novo">
                  <div class="upload-overlay d-flex align-items-center justify-content-center"><span>Escolher</span></div>
                </div>
                <input type="file" name="logo" id="inputLogoNovo" class="d-none" accept="image/*" onchange="previewImage(this, 'previewLogoNovo')">
              </div>

              <div class="flex-grow-1">
                <div class="mb-2">
                  <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Cliente</label>
                  <input type="text" name="nome" class="form-control form-control-sm shadow-sm" required placeholder="Ex: Pizzaria Bella Napoli">
                </div>
                <div class="row g-2">
                  <div class="col-6">
                    <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;"><i class="fa-brands fa-whatsapp text-accent me-1"></i>Contato Principal</label>
                    <input type="text" name="contato" class="form-control form-control-sm shadow-sm" placeholder="(00) 0 0000-0000" oninput="mascaraTelefone(this)" maxlength="16">
                  </div>
                  <div class="col-6">
                    <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;"><i class="fa-brands fa-whatsapp text-accent me-1"></i>Contato Secundário</label>
                    <input type="text" name="contato_secundario" class="form-control form-control-sm shadow-sm" placeholder="(00) 0 0000-0000" oninput="mascaraTelefone(this)" maxlength="16">
                  </div>
                </div>
              </div>
            </div>

            <div class="row g-2">
              <div class="col-12">
                <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;">Link do Google Maps</label>
                <input type="url" name="link_endereco" class="form-control form-control-sm shadow-sm" placeholder="https://maps.app.goo.gl/..." oninput="extrairCoordenadasAoColar(this)">
              </div>
              <div class="col-12">
                <label class="form-label text-white-50 fw-bold mb-1" style="font-size:0.75rem;"><i class="fa-solid fa-location-crosshairs text-accent me-1"></i> Coordenadas (Opcional)</label>
                <input type="text" name="coordenadas" class="form-control form-control-sm shadow-sm" placeholder="Lat, Lng">
              </div>
            </div>

            <div class="mt-4">
              <hr class="border-custom my-1">
              <label class="form-label text-white fw-bold mt-2 mb-2 d-block" style="font-size:0.8rem;"><i class="fa-solid fa-palette text-accent me-1"></i> Arte / Embalagem da Caixa</label>
              <div class="bg-custom-darker rounded border border-custom position-relative overflow-hidden shadow-sm w-100">
                <div class="w-100 bg-custom-dark d-flex align-items-center justify-content-center position-relative" style="min-height: 160px;">
                  <div id="placeholderArteNovo" class="position-absolute top-50 start-50 translate-middle text-white-50 text-center z-0">
                    <i class="fa-solid fa-image-slash fa-2x mb-2 d-block"></i><span class="small">Sem Arte</span>
                  </div>
                  <img id="previewArteNovo" src="" class="w-100 position-relative z-1 d-none" style="height: auto; max-height: 160px; object-fit: cover; object-position: top; transition: max-height 0.4s ease;">
                </div>

                <div class="position-absolute bottom-0 start-0 w-100 z-2" style="height: 120px; background: linear-gradient(to bottom, rgba(34,34,34,0) 0%, rgba(34,34,34,1) 100%); pointer-events: none;"></div>

                <div class="position-absolute bottom-0 start-0 w-100 p-3 d-flex align-items-end justify-content-between z-3">
                  <div>
                    <span class="text-white fw-bold d-block" style="font-size: 0.8rem; text-shadow: 0px 2px 4px rgba(0,0,0,0.8);">Upload de Arte</span>
                    <span class="text-white-50 d-block" style="font-size: 0.65rem; text-shadow: 0px 2px 4px rgba(0,0,0,0.8);">Formato JPG ou PNG</span>
                  </div>
                  <div class="d-flex gap-2">
                    <button type="button" id="btnExpandirArteNovo" class="btn btn-sm btn-outline-secondary text-white border-custom bg-custom-darker shadow-sm d-none" onclick="toggleExpandirImagem('previewArteNovo', this)">
                      <i class="fa-solid fa-chevron-down me-1"></i> Expandir
                    </button>
                    <button type="button" class="btn btn-sm btn-success fw-bold text-dark shadow-sm" onclick="document.getElementById('inputArteNovo').click()"><i class="fa-solid fa-upload me-1"></i> Selecionar Arquivo</button>
                  </div>
                  <input type="file" name="arte" id="inputArteNovo" class="d-none" accept="image/*" onchange="previewArte(this, 'previewArteNovo', 'placeholderArteNovo', 'btnExpandirArteNovo')">
                </div>
              </div>
            </div>
          </div>

          <div class="modal-footer bg-custom-darker border-0 d-flex flex-nowrap gap-2">
            <button type="button" class="btn btn-sm btn-outline-secondary text-white w-100" data-bs-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-primary w-100 fw-bold text-dark"><i class="fa-solid fa-check me-1"></i> Cadastrar</button>
          </div>
        </form>
      </div>
    </div>

    <div class="modal fade" id="migracaoModal" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable" style="max-width: 520px;">
        <div class="modal-content erp-modal shadow-lg">
          <div class="modal-header bg-custom-darker text-white border-0">
            <h6 class="modal-title fw-bold" style="font-size: 0.85rem;"><i class="fa-solid fa-satellite-dish me-2 text-warning"></i> Sincronizar Coordenadas</h6>
            <button type="button" class="btn-close btn-close-white" onclick="fecharMigracao()"></button>
          </div>
          <div class="modal-body p-4 bg-custom-dark text-center" id="migracaoStartScreen">
            <i class="fa-solid fa-satellite-dish fa-2x text-warning mb-3"></i>
            <h6 class="fw-bold text-white mb-2" style="font-size: 0.9rem;">Atualizar Clientes Antigos?</h6>
            <p class="text-white-50 small mb-0">O sistema varrerá todos os clientes em busca de coordenadas exatas e cidades correspondentes através do Google Maps.</p>
          </div>
          <div class="modal-body p-0 bg-custom-darker" id="migracaoProcessScreen" style="display: none; height: 400px;">
            <iframe id="iframeMigracao" src="about:blank" style="width: 100%; height: 100%; border: none; background: #2a2a2a;"></iframe>
          </div>
          <div class="modal-footer bg-custom-darker border-0 p-3">
            <div class="d-flex gap-2 w-100">
              <button type="button" class="btn btn-sm btn-warning fw-bold text-dark w-50" onclick="iniciarMigracao()"><i class="fa-solid fa-rotate me-1"></i> Sincronizar</button>
              <button type="button" class="btn btn-sm btn-outline-secondary text-white fw-bold w-50" onclick="fecharMigracao()">Fechar</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="toast-container position-fixed bottom-0 end-0 p-4" style="z-index: 2050;">
      <div id="sucessoToast" class="toast shadow-lg border-0 bg-custom-darker text-white overflow-hidden position-relative" style="border: 1px solid rgba(8,192,104,0.3) !important;" role="alert">
        <div class="toast-header bg-transparent border-bottom-0 pb-0 pt-3 px-3 text-white d-flex justify-content-between">
          <div><i class="fa-solid fa-circle-check fs-5 me-2 text-accent" id="sucessoIcon"></i><strong class="fs-6" id="sucessoTitulo">Concluído!</strong></div>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast"></button>
        </div>
        <div class="toast-body pt-1 pb-4 px-3 position-relative"><p class="text-white mb-0" style="font-size:0.8rem; opacity: 0.8;" id="sucessoSub">Sucesso.</p></div>
        <div class="toast-timer position-absolute bottom-0 start-0" id="sucessoTimer" style="display: none; height: 4px; background: #08c068;"></div>
      </div>
      <div id="erroToast" class="toast shadow-lg border-0 bg-custom-darker text-white overflow-hidden position-relative" style="border: 1px solid rgba(220,53,69,0.3) !important;" role="alert">
        <div class="toast-header bg-transparent border-bottom-0 pb-0 pt-3 px-3 text-white d-flex justify-content-between">
          <div><i class="fa-solid fa-circle-xmark fs-5 me-2 text-danger"></i><strong class="fs-6" id="erroTitulo">Erro!</strong></div>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast"></button>
        </div>
        <div class="toast-body pt-1 pb-4 px-3 position-relative"><p class="text-white mb-0" style="font-size:0.8rem; opacity: 0.8;" id="erroSub">Ocorreu um erro.</p></div>
        <div class="toast-timer position-absolute bottom-0 start-0 bg-danger" id="erroTimer" style="display: none; height: 4px;"></div>
      </div>
    </div>

    ${modaisEdicaoExclusaoClientes}
    ${modalVisualizarImagemHTML}
    ${termosHTML}

    <script type="application/json" id="dadosClientesJson">${dadosClientesJSON}</script>
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
    <script>
      let isSubmitting = false;
      let todosClientesDB = [];
      let paginaAtual = 1;
      const limitePorPagina = 14;

      function carregarClientesDoDom(docRef) {
          const alvo = docRef || document;
          const jsonEl = alvo.getElementById('dadosClientesJson');
          if (!jsonEl) return false;
          try {
              todosClientesDB = JSON.parse(jsonEl.textContent || '[]');
              return true;
          } catch (e) {
              console.error('Erro ao ler JSON de clientes:', e);
              return false;
          }
      }
      carregarClientesDoDom(document);

      function escapeHtmlFront(str) {
          return String(str || '')
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;');
      }

      function escapeAttrFront(str) {
          return escapeHtmlFront(str)
              .replace(/"/g, '&quot;')
              .replace(/'/g, '&#39;');
      }

      function abrirImagemAmpliada(src) {
          const img = document.getElementById('imagemAmpliadaModal');
          if (img && src) img.src = src;
      }

      // =======================================================================
      // PARALLAX DO HERO
      // =======================================================================
      function initParallaxHero() {
          const contentEl = document.querySelector('.content');
          if (!contentEl) return;

          let ticking = false;
          const aplicarParallax = () => {
              ticking = false;
              const hero = contentEl.querySelector('.clientes-hero');
              const heroInner = contentEl.querySelector('.clientes-hero-inner');
              const heroBg = contentEl.querySelector('.clientes-hero-bg');
              if (!hero || !heroInner) return;

              if (window.innerWidth < 768) {
                  heroInner.style.transform = '';
                  heroInner.style.opacity = '';
                  if (heroBg) heroBg.style.transform = '';
                  return;
              }

              const scrollTop = contentEl.scrollTop;
              const heroHeight = hero.offsetHeight || 285;
              const progress = Math.min(1, Math.max(0, scrollTop / heroHeight));

              heroInner.style.transform =
                  'translate3d(0, ' + Math.round(-scrollTop * 0.22) + 'px, 0) scale(' + (1 - progress * 0.04).toFixed(4) + ')';
              heroInner.style.opacity = Math.max(0.12, 1 - progress * 0.85).toFixed(3);

              if (heroBg) {
                  heroBg.style.transform =
                      'translate3d(0, ' + Math.round(scrollTop * 0.16) + 'px, 0) scale(' + (1 + progress * 0.05).toFixed(4) + ')';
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
      // FUNÇÃO: EXPANDIR IMAGEM INLINE
      // =======================================================================
      function toggleExpandirImagem(imgId, btnElement) {
          const img = document.getElementById(imgId);
          if (!img) return;

          if (img.style.maxHeight === '160px' || img.style.maxHeight === '') {
              img.style.maxHeight = '2500px';
              btnElement.innerHTML = '<i class="fa-solid fa-chevron-up me-1"></i> Recolher';
          } else {
              img.style.maxHeight = '160px';
              btnElement.innerHTML = '<i class="fa-solid fa-chevron-down me-1"></i> Expandir';
          }
      }

      // =======================================================================
      // MÁSCARA AUTOMÁTICA DE TELEFONE/WHATSAPP
      // =======================================================================
      function mascaraTelefone(input) {
          let v = input.value.replace(/\\D/g, '');
          if (v.length > 11) v = v.slice(0, 11);

          if (v.length > 10) {
              v = v.replace(/^(\\d{2})(\\d{1})(\\d{4})(\\d{4})$/, '($1) $2 $3-$4');
          } else if (v.length > 6) {
              v = v.replace(/^(\\d{2})(\\d{4})(\\d{0,4})/, '($1) $2-$3');
          } else if (v.length > 2) {
              v = v.replace(/^(\\d{2})(\\d{0,5})/, '($1) $2');
          } else if (v.length > 0) {
              v = v.replace(/^(\\d{0,2})/, '($1');
          }
          input.value = v;
      }

      // =======================================================================
      // SKELETON LOADING
      // =======================================================================
      function mostrarSkeletonGlobais() {
          const tableContainer = document.getElementById('tabelaContainer');
          if (!tableContainer || document.getElementById('skeleton-temp-container')) return;

          const skeletonHTML = \`
          <div id="skeleton-temp-container" class="w-100">
              <div class="skeleton-dark mb-3" style="width: 100%; height: 38px;"></div>
              <div class="skeleton-dark" style="width: 100%; height: 460px;"></div>
          </div>\`;

          const toolbar = document.getElementById('toolbarClientes');
          const paginacao = document.getElementById('paginacaoClientesContainer');

          if (toolbar) toolbar.style.display = 'none';
          if (paginacao) paginacao.style.display = 'none';
          tableContainer.style.display = 'none';

          tableContainer.insertAdjacentHTML('beforebegin', skeletonHTML);
      }

      function ocultarSkeletonGlobais() {
          const tempSkeleton = document.getElementById('skeleton-temp-container');
          if (tempSkeleton) tempSkeleton.remove();

          const tableContainer = document.getElementById('tabelaContainer');
          const toolbar = document.getElementById('toolbarClientes');
          const paginacao = document.getElementById('paginacaoClientesContainer');

          if (tableContainer) tableContainer.style.display = 'block';
          if (toolbar) toolbar.style.display = 'flex';
          if (paginacao) paginacao.style.display = 'flex';
      }

      mostrarSkeletonGlobais();
      window.addEventListener('load', () => {
          ocultarSkeletonGlobais();
          initParallaxHero();
      });
      window.addEventListener('beforeunload', mostrarSkeletonGlobais);

      function previewImage(input, imgId, flagId) {
          if (input.files && input.files[0]) {
              const reader = new FileReader();
              reader.onload = e => document.getElementById(imgId).src = e.target.result;
              reader.readAsDataURL(input.files[0]);

              if (flagId) {
                  const flagInput = document.getElementById(flagId);
                  if (flagInput) flagInput.value = 'false';
              }
          }
      }

      function removerLogoEdit(idx, imgId, clientNameRaw) {
          const flagInput = document.getElementById('removerLogoFlag' + idx);
          if (flagInput) flagInput.value = 'true';

          const fileInput = document.getElementById('inputLogoEdit' + idx);
          if (fileInput) fileInput.value = '';

          const img = document.getElementById(imgId);
          if (img) {
              const nomeDecode = decodeURIComponent(clientNameRaw || 'Cliente');
              img.src = \`https://ui-avatars.com/api/?name=\${encodeURIComponent(nomeDecode)}&background=1f1f1f&color=08c068\`;
          }
      }

      function previewArte(input, imgId, placeholderId, btnExpandirId) {
          if (input.files && input.files[0]) {
              const reader = new FileReader();
              reader.onload = e => {
                  const img = document.getElementById(imgId);
                  const placeholder = document.getElementById(placeholderId);
                  const btnExpandir = document.getElementById(btnExpandirId);

                  img.src = e.target.result;
                  img.classList.remove('d-none');
                  if (placeholder) placeholder.classList.add('d-none');

                  if (btnExpandir) {
                      btnExpandir.classList.remove('d-none');
                      img.style.maxHeight = '160px';
                      btnExpandir.innerHTML = '<i class="fa-solid fa-chevron-down me-1"></i> Expandir';
                  }
              };
              reader.readAsDataURL(input.files[0]);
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
              new bootstrap.Toast(toastEl, { autohide: true, delay: 5000 }).show();
          }
      }

      document.addEventListener("DOMContentLoaded", () => {
          filtrarClientesPaginado(1);
          initParallaxHero();

          const urlParams = new URLSearchParams(window.location.search);
          if (urlParams.has('sucessoCliente')) {
              mostrarToast('sucesso', 'Concluído!', 'Cliente atualizado com sucesso');
              const url = new URL(window.location.href);
              url.searchParams.delete('sucessoCliente');
              window.history.replaceState({}, document.title, url.toString());
          }
      });

      function formatarDataCadastro(dataStr) {
          if (!dataStr) return { curta: '', completa: '' };
          const dt = new Date(dataStr);
          if (isNaN(dt.getTime())) return { curta: '', completa: '' };
          const dia = String(dt.getDate()).padStart(2, '0');
          const mes = String(dt.getMonth() + 1).padStart(2, '0');
          const ano = dt.getFullYear();
          const hora = String(dt.getHours()).padStart(2, '0');
          const min = String(dt.getMinutes()).padStart(2, '0');
          return {
              curta: dia + '/' + mes + '/' + ano,
              completa: dia + '/' + mes + '/' + ano + ' às ' + hora + ':' + min
          };
      }

      function filtrarClientesPaginado(pg = 1) {
          const termo = (document.getElementById("searchInputClientes").value || "").toLowerCase().trim();

          const clientesFiltrados = todosClientesDB.filter(c => {
              const nm = (c.nome || "").toLowerCase();
              const cid = (c.cidade || "").toLowerCase();
              const tel = (c.contato || "").toLowerCase();
              const dataCad = formatarDataCadastro(c.criado_em).curta.toLowerCase();
              const statusMapa = (c.coordenadas && String(c.coordenadas).trim() !== "") ? "mapeado" : "nao mapeado não mapeado";
              return nm.includes(termo) || cid.includes(termo) || tel.includes(termo) || dataCad.includes(termo) || statusMapa.includes(termo);
          });

          const totalRegistros = clientesFiltrados.length;
          const totalPaginas = Math.max(1, Math.ceil(totalRegistros / limitePorPagina));

          paginaAtual = pg;
          if (paginaAtual > totalPaginas) paginaAtual = totalPaginas;
          if (paginaAtual < 1) paginaAtual = 1;

          const inicio = (paginaAtual - 1) * limitePorPagina;
          const fim = inicio + limitePorPagina;
          const paginaItens = clientesFiltrados.slice(inicio, fim);

          renderizarTabelaClientes(paginaItens);
          renderizarControlesPaginacao(totalPaginas, totalRegistros, inicio + 1, Math.min(fim, totalRegistros));
      }

      function renderizarTabelaClientes(itens) {
          const tbody = document.getElementById("tabelaClientesBody");
          if (!tbody) return;

          if (itens.length === 0) {
              tbody.innerHTML = \`
                <tr>
                    <td colspan="6" class="text-center text-white-50 py-5">
                        <i class="fa-solid fa-users-slash fa-2x opacity-25 mb-3 d-block"></i>
                        <span style="font-size: 0.8rem;">Nenhum cliente encontrado.</span>
                    </td>
                </tr>
              \`;
              return;
          }

          tbody.innerHTML = itens.map(c => {
              const idxOriginal = todosClientesDB.findIndex(dbItem => dbItem.nome === c.nome);
              const logoSrc = c.logo
                  ? \`/uploads/\${c.logo}\`
                  : \`https://ui-avatars.com/api/?name=\${encodeURIComponent(c.nome)}&background=2a2a2a&color=08c068\`;

              const contatoFmt = (c.contato || '').trim();
              const digitosTel = contatoFmt.replace(/\\D/g, '');
              const whatsNum = digitosTel ? (digitosTel.startsWith('55') ? digitosTel : '55' + digitosTel) : '';
              const telefoneHtml = contatoFmt
                  ? (whatsNum
                      ? \`<a href="https://wa.me/\${whatsNum}" target="_blank" class="whatsapp-link" onclick="event.stopPropagation();" title="Abrir conversa no WhatsApp"><i class="fa-brands fa-whatsapp text-accent" style="font-size: 0.95rem;"></i><span>\${escapeHtmlFront(contatoFmt)}</span></a>\`
                      : \`<span class="whatsapp-link"><i class="fa-brands fa-whatsapp text-accent" style="font-size: 0.95rem;"></i><span>\${escapeHtmlFront(contatoFmt)}</span></span>\`)
                  : '<span class="text-white-50 opacity-50">-</span>';

              const isMapeado = Boolean(c.coordenadas && String(c.coordenadas).trim() !== '');
              const statusMapaHtml = isMapeado
                  ? '<span class="badge-status-mapa badge-mapeado"><i class="fa-solid fa-location-crosshairs"></i> Mapeado</span>'
                  : '<span class="badge-status-mapa badge-nao-mapeado"><i class="fa-solid fa-location-dot opacity-50"></i> Não mapeado</span>';

              const badgeArteInline = c.arte
                  ? '<span class="badge bg-info bg-opacity-25 text-info border border-info border-opacity-25 ms-2 flex-shrink-0" style="font-size: 0.6rem;" title="Possui arte cadastrada"><i class="fa-solid fa-image me-1"></i>Arte</span>'
                  : '';

              const dataCadObj = formatarDataCadastro(c.criado_em);
              const cadastroHtml = dataCadObj.curta
                  ? \`<span class="text-white-50 text-nowrap" style="font-size: 0.76rem;" title="Cadastrado em \${escapeAttrFront(dataCadObj.completa)}"><i class="fa-regular fa-calendar me-1 text-accent opacity-75"></i>\${dataCadObj.curta}</span>\`
                  : '<span class="text-white-50 opacity-50">-</span>';

              return \`
                <tr class="cliente-row-filtro table-hover-row" data-bs-toggle="modal" data-bs-target="#editarClienteModal\${idxOriginal}" style="cursor: pointer;">
                    <td class="px-3">
                        <div class="d-flex align-items-center" style="min-width: 0;">
                            <img src="\${escapeAttrFront(logoSrc)}"
                                 data-src="\${escapeAttrFront(logoSrc)}"
                                 alt="\${escapeAttrFront(c.nome)}"
                                 class="rounded-circle me-2 border border-custom shadow-sm flex-shrink-0"
                                 style="width: 30px; height: 30px; object-fit: cover; cursor: zoom-in;"
                                 data-bs-toggle="modal"
                                 data-bs-target="#modalVisualizarImagem"
                                 onclick="event.stopPropagation(); abrirImagemAmpliada(this.dataset.src);">
                            <span class="fw-semibold text-white text-truncate" style="font-size: 0.83rem;">\${escapeHtmlFront(c.nome)}</span>
                            \${badgeArteInline}
                        </div>
                    </td>
                    <td class="px-3" style="font-size: 0.78rem;">
                        \${telefoneHtml}
                    </td>
                    <td class="px-3">
                        \${c.cidade ? \`<span class="badge text-dark fw-semibold" style="background-color: #08c068; font-size: 0.65rem;">\${escapeHtmlFront(c.cidade)}</span>\` : '<span class="badge bg-secondary bg-opacity-50 text-white-50" style="font-size: 0.65rem;">Sem cidade</span>'}
                    </td>
                    <td class="px-3">
                        \${statusMapaHtml}
                    </td>
                    <td class="px-3">
                        \${cadastroHtml}
                    </td>
                    <td class="text-end px-3">
                        <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-danger shadow-sm py-1 px-2" data-bs-toggle="modal" data-bs-target="#excluirClienteModal\${idxOriginal}" onclick="event.stopPropagation();" title="Excluir cliente">
                            <i class="fa-solid fa-trash" style="font-size: 0.72rem;"></i>
                        </button>
                    </td>
                </tr>
              \`;
          }).join("");
      }

      function renderizarControlesPaginacao(totalPaginas, totalRegistros, exibInicio, exibFim) {
          const ul = document.getElementById("listaPaginasUl");
          const infoText = document.getElementById("resumoRegistrosText");

          if (infoText) {
              infoText.innerText = totalRegistros > 0 ? \`Exibindo \${exibInicio} - \${exibFim} de \${totalRegistros} clientes\` : "0 registros encontrados";
          }

          if (!ul) return;
          if (totalPaginas <= 1) { ul.innerHTML = ""; return; }

          let liHtml = \`<li class="page-item \${paginaAtual === 1 ? 'disabled' : ''}"><a class="page-link" onclick="filtrarClientesPaginado(\${paginaAtual - 1})">«</a></li>\`;

          const addBotaoPagina = (num) => {
              liHtml += \`<li class="page-item \${paginaAtual === num ? 'active' : ''}"><a class="page-link" onclick="filtrarClientesPaginado(\${num})">\${num}</a></li>\`;
          };

          const addReticencias = () => {
              liHtml += \`<li class="page-item disabled"><a class="page-link">...</a></li>\`;
          };

          const maxBotoesVisiveis = 5;

          if (totalPaginas <= maxBotoesVisiveis + 2) {
              for (let i = 1; i <= totalPaginas; i++) addBotaoPagina(i);
          } else {
              addBotaoPagina(1);
              if (paginaAtual > 3) addReticencias();

              let limInf = Math.max(2, paginaAtual - 1);
              let limSup = Math.min(totalPaginas - 1, paginaAtual + 1);

              if (paginaAtual <= 2) limSup = 3;
              if (paginaAtual >= totalPaginas - 1) limInf = totalPaginas - 2;

              for (let i = limInf; i <= limSup; i++) addBotaoPagina(i);

              if (paginaAtual < totalPaginas - 2) addReticencias();
              addBotaoPagina(totalPaginas);
          }

          liHtml += \`<li class="page-item \${paginaAtual === totalPaginas ? 'disabled' : ''}"><a class="page-link" onclick="filtrarClientesPaginado(\${paginaAtual + 1})">»</a></li>\`;
          ul.innerHTML = liHtml;
      }

      function limparBuscaClientes() {
          const input = document.getElementById("searchInputClientes");
          input.value = "";
          filtrarClientesPaginado(1);
          input.focus();
      }

      function extrairCoordenadasAoColar(inputElement) {
          const container = inputElement.closest('form');
          if (!container) return;
          const inputCoords = container.querySelector('input[name="coordenadas"]');
          if (!inputCoords) return;

          const url = inputElement.value;
          if (!url) return;

          let match = url.match(/!3d(-?\\d+\\.\\d+)!4d(-?\\d+\\.\\d+)/) || url.match(/query=(-?\\d+\\.\\d+),(-?\\d+\\.\\d+)/) || url.match(/@(-?\\d+\\.\\d+),(-?\\d+\\.\\d+)/);
          if (match && match.length >= 3) {
              inputCoords.value = match[1] + ", " + match[2];
              inputCoords.style.transition = "all 0.3s";
              inputCoords.style.backgroundColor = "rgba(8,192,104,0.15)";
              setTimeout(() => inputCoords.style.backgroundColor = "", 1500);
          }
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

      function atualizarTelaClientesAjax(html, form, titleMsg, manterPagina) {
          const doc = new DOMParser().parseFromString(html, 'text/html');

          // 1. Atualiza o array em memória com a lista já reordenada pelo banco
          carregarClientesDoDom(doc);
          const novoJsonEl = doc.getElementById('dadosClientesJson');
          const atualJsonEl = document.getElementById('dadosClientesJson');
          if (novoJsonEl && atualJsonEl) {
              atualJsonEl.textContent = novoJsonEl.textContent;
          }

          // 2. Atualiza os contadores do Hero sem mexer no scroll ou parallax
          const novaMetaBar = doc.querySelector('.hero-meta-bar');
          const atualMetaBar = document.querySelector('.hero-meta-bar');
          if (novaMetaBar && atualMetaBar) {
              atualMetaBar.innerHTML = novaMetaBar.innerHTML;
          }

          // 3. Substitui apenas os modais dinâmicos de edição/exclusão
          const staticModals = [
              'novoClienteModal',
              'migracaoModal',
              'modalVisualizarImagem',
              'sidebarMenu',
              'modalFotoPerfil',
              'modalMeuPerfil',
              'modalTermos'
          ];
          document.querySelectorAll('.modal').forEach(m => {
              if (!staticModals.includes(m.id)) m.remove();
          });
          doc.querySelectorAll('.modal').forEach(m => {
              if (!staticModals.includes(m.id)) document.body.appendChild(m.cloneNode(true));
          });

          // 4. Limpa o formulário de Novo Cliente quando ele for o enviado
          if (form && form.closest('#novoClienteModal')) {
              form.reset();
              const imgLogo = document.getElementById('previewLogoNovo');
              if (imgLogo) {
                  imgLogo.src = 'https://ui-avatars.com/api/?name=Novo+Cliente&background=1f1f1f&color=08c068';
              }
              const imgArte = document.getElementById('previewArteNovo');
              const phArte = document.getElementById('placeholderArteNovo');
              const btnExp = document.getElementById('btnExpandirArteNovo');
              if (imgArte) {
                  imgArte.src = '';
                  imgArte.style.maxHeight = '160px';
                  imgArte.classList.add('d-none');
              }
              if (phArte) phArte.classList.remove('d-none');
              if (btnExp) {
                  btnExp.classList.add('d-none');
                  btnExp.innerHTML = '<i class="fa-solid fa-chevron-down me-1"></i> Expandir';
              }
          }

          // 5. Re-renderiza a tabela e paginação preservando a busca ativa
          filtrarClientesPaginado(manterPagina ? paginaAtual : 1);
          mostrarToast('sucesso', 'Concluído!', titleMsg || 'Operação concluída com sucesso.');
      }

      async function prepararSubmissaoArquivos(event, form, titleMsg) {
          event.preventDefault();
          if (!form.checkValidity()) { form.reportValidity(); return; }
          if (isSubmitting) return;

          const modalEl = form.closest('.modal');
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
              const formData = new FormData(form);
              const response = await fetch(form.action, {
                  method: form.method || 'POST',
                  body: formData
              });

              if (response.ok) {
                  const html = await response.text();
                  atualizarTelaClientesAjax(html, form, titleMsg, false);
              } else {
                  mostrarToast('erro', 'Erro', 'Falha ao salvar os dados ou arte do cliente.');
              }
          } catch (err) {
              console.error(err);
              mostrarToast('erro', 'Falha de Conexão', 'Verifique a sua internet e tente novamente.');
          } finally {
              isSubmitting = false;
              ocultarSkeletonGlobais();
          }
      }

      async function prepararSubmissaoSimples(event, form, titleMsg) {
          event.preventDefault();
          if (!form.checkValidity()) { form.reportValidity(); return; }
          if (isSubmitting) return;

          const modalEl = form.closest('.modal');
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
              const formData = new URLSearchParams(new FormData(form));

              const response = await fetch(form.action, {
                  method: form.method || 'POST',
                  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                  body: formData.toString()
              });

              if (response.ok) {
                  const html = await response.text();
                  atualizarTelaClientesAjax(html, form, titleMsg, true);
              } else {
                  mostrarToast('erro', 'Erro', 'Não foi possível concluir a exclusão no servidor.');
              }
          } catch (err) {
              console.error(err);
              mostrarToast('erro', 'Falha de Conexão', 'Verifique a sua internet e tente novamente.');
          } finally {
              isSubmitting = false;
              ocultarSkeletonGlobais();
          }
      }
    </script>
    <script src="/script/checkLogin.js"></script>
  </body>
  </html>
  `;
}

module.exports = clientesView;