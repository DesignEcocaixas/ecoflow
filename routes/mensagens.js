// routes/mensagens.js
const express = require("express");
const router = express.Router();
const db = require("../db");
const fs = require("fs");
const path = require("path");

const { uploadMensagens } = require("../config/uploadConfig");

// ROTINA AUTOMÁTICA: DESATIVAR MENSAGENS EXPIRADAS
function desativarMensagensExpiradas() {
    const query = `
        UPDATE notificacoes_globais 
        SET status = 'INATIVA' 
        WHERE status = 'ATIVA' 
        AND data_fim IS NOT NULL 
        AND data_fim < CURRENT_DATE()
    `;
    db.query(query, (err, results) => {
        if (err) {
            console.error("Erro ao verificar/desativar mensagens expiradas:", err);
        } else if (results && results.affectedRows > 0) {
            console.log(`[Sistema] ${results.affectedRows} mensagem(ns) desativada(s) automaticamente por expiração do prazo.`);
        }
    });
}

// Executa a limpeza assim que o servidor liga, e depois a cada 1 hora
desativarMensagensExpiradas();
setInterval(desativarMensagensExpiradas, 1000 * 60 * 60);

// ROTAS PARA MENSAGENS DO SISTEMA

// CADASTRAR NOVA MENSAGEM
router.post("/notificacoes/global/nova", uploadMensagens.single('imagem_notificacao'), (req, res) => {
    if (!req.session.user || req.session.user.tipo_usuario !== 'admin') {
        return res.status(401).send("Acesso negado");
    }

    const { titulo_notificacao, mensagem_notificacao, data_inicio, data_fim } = req.body;
    const imagem = req.file ? req.file.filename : null;

    db.query("UPDATE notificacoes_globais SET status = 'INATIVA' WHERE status = 'ATIVA'", (errDesativa) => {
        if (errDesativa) console.error("Erro ao desativar notificações antigas:", errDesativa);

        const query = "INSERT INTO notificacoes_globais (titulo, mensagem, imagem, status, data_inicio, data_fim) VALUES (?, ?, ?, 'ATIVA', ?, ?)";
        db.query(query, [titulo_notificacao, mensagem_notificacao, imagem, data_inicio || null, data_fim || null], (err) => {
            if (err) {
                console.error("Erro ao inserir notificação global:", err);
                return res.status(500).send("Erro interno");
            }
            res.redirect("/configuracoes?sucesso=1");
        });
    });
});

// DESATIVAR MENSAGEM MANUALMENTE
router.post("/notificacoes/global/desativar/:id", (req, res) => {
    if (!req.session.user || req.session.user.tipo_usuario !== 'admin') {
        return res.status(401).send("Acesso negado");
    }

    const notifId = req.params.id;

    db.query("UPDATE notificacoes_globais SET status = 'INATIVA' WHERE id = ?", [notifId], (err) => {
        if (err) {
            console.error("Erro ao desativar notificação:", err);
            return res.status(500).send("Erro interno");
        }
        res.redirect("/configuracoes?excluido=1");
    });
});

// EDITAR MENSAGEM
router.post("/notificacoes/global/editar/:id", uploadMensagens.single('imagem_notificacao'), (req, res) => {
    if (!req.session.user || req.session.user.tipo_usuario !== 'admin') {
        return res.status(401).send("Acesso negado");
    }

    const notifId = req.params.id;
    const { titulo_notificacao, mensagem_notificacao, status_notificacao, data_inicio, data_fim } = req.body;

    // Lógica para se alterar a imagem ou manter a antiga
    if (req.file) {
        const novaImagem = req.file.filename;
        const query = "UPDATE notificacoes_globais SET titulo = ?, mensagem = ?, status = ?, imagem = ?, data_inicio = ?, data_fim = ? WHERE id = ?";
        const params = [titulo_notificacao, mensagem_notificacao, status_notificacao, novaImagem, data_inicio || null, data_fim || null, notifId];

        // 1. Busca a imagem antiga no banco para apagá-la fisicamente do servidor
        db.query("SELECT imagem FROM notificacoes_globais WHERE id = ?", [notifId], (errSel, results) => {
            if (!errSel && results.length > 0 && results[0].imagem) {
                const caminhoFisico = path.join(__dirname, "..", "uploads", results[0].imagem);
                if (fs.existsSync(caminhoFisico)) {
                    fs.unlinkSync(caminhoFisico); // Apaga a foto velha
                }
            }

            // 2. Continua com a atualização no banco de dados
            if (status_notificacao === 'ATIVA') {
                db.query("UPDATE notificacoes_globais SET status = 'INATIVA' WHERE id != ?", [notifId], () => {
                    db.query(query, params, (err) => {
                        if (err) return res.status(500).send("Erro interno");
                        res.redirect("/configuracoes?editado=1");
                    });
                });
            } else {
                db.query(query, params, (err) => {
                    if (err) return res.status(500).send("Erro interno");
                    res.redirect("/configuracoes?editado=1");
                });
            }
        });
    } else {
        // Atualiza sem alterar a imagem
        const query = "UPDATE notificacoes_globais SET titulo = ?, mensagem = ?, status = ?, data_inicio = ?, data_fim = ? WHERE id = ?";
        const params = [titulo_notificacao, mensagem_notificacao, status_notificacao, data_inicio || null, data_fim || null, notifId];

        if (status_notificacao === 'ATIVA') {
            db.query("UPDATE notificacoes_globais SET status = 'INATIVA' WHERE id != ?", [notifId], () => {
                db.query(query, params, (err) => {
                    if (err) return res.status(500).send("Erro interno");
                    res.redirect("/configuracoes?editado=1");
                });
            });
        } else {
            db.query(query, params, (err) => {
                if (err) return res.status(500).send("Erro interno");
                res.redirect("/configuracoes?editado=1");
            });
        }
    }
});

// DELETAR MENSAGEM
router.post("/notificacoes/global/deletar/:id", (req, res) => {
    if (!req.session.user || req.session.user.tipo_usuario !== 'admin') {
        return res.status(401).send("Acesso negado");
    }

    const notifId = req.params.id;

    // Busca o nome do arquivo para excluí-lo fisicamente
    db.query("SELECT imagem FROM notificacoes_globais WHERE id = ?", [notifId], (errSel, results) => {
        if (!errSel && results.length > 0 && results[0].imagem) {
            const caminhoFisico = path.join(__dirname, "..", "uploads", results[0].imagem);
            if (fs.existsSync(caminhoFisico)) {
                fs.unlinkSync(caminhoFisico); // Apaga a foto ao deletar a mensagem
            }
        }

        db.query("DELETE FROM notificacoes_globais WHERE id = ?", [notifId], (err) => {
            if (err) {
                console.error("Erro ao deletar notificação:", err);
                return res.status(500).send("Erro interno");
            }
            res.redirect("/configuracoes?excluido=1");
        });
    });
});

// CONFIGURAÇÃO DAS UNIDADES E CHAVES OMIE
const EMPRESAS_OMIE = {
    [process.env.OMIE_ECO_CMC_APP_KEY]: {
        nome: "ECO CMC",
        secret: process.env.OMIE_ECO_CMC_APP_SECRET
    },
    [process.env.OMIE_ECO_BA_APP_KEY]: {
        nome: "ECO BA",
        secret: process.env.OMIE_ECO_BA_APP_SECRET
    }
};

// FUNÇÃO AUXILIAR: DECODIFICAR ENTIDADES HTML RETORNADAS PELA API DO OMIE
function decodificarEntidadesOmie(str) {
    if (!str) return "";
    return String(str)
        .replace(/&apos;|&#0?39;/gi, "'")
        .replace(/&quot;|&#0?34;/gi, '"')
        .replace(/&amp;/gi, "&");
}

// =========================================================================
// HELPERS: SNAPSHOT E MERGE CIRÚRGICO DE OBSERVAÇÕES/ITENS DO OMIE
// =========================================================================
let tabelaSnapshotOmieCriada = false;

async function garantirTabelaSnapshotOmie(dbPromise) {
    if (tabelaSnapshotOmieCriada) return;
    await dbPromise.query(`
        CREATE TABLE IF NOT EXISTS kanban_omie_snapshots (
            card_id INT PRIMARY KEY,
            snapshot_json LONGTEXT NOT NULL,
            atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
    `);
    tabelaSnapshotOmieCriada = true;
}

async function buscarSnapshotOmie(dbPromise, cardId) {
    await garantirTabelaSnapshotOmie(dbPromise);
    const [rows] = await dbPromise.query("SELECT snapshot_json FROM kanban_omie_snapshots WHERE card_id = ?", [cardId]);
    if (!rows || rows.length === 0) return null;
    try {
        return JSON.parse(rows[0].snapshot_json);
    } catch {
        return null;
    }
}

async function salvarSnapshotOmie(dbPromise, cardId, snapshot) {
    await garantirTabelaSnapshotOmie(dbPromise);
    await dbPromise.query(
        `INSERT INTO kanban_omie_snapshots (card_id, snapshot_json)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE snapshot_json = VALUES(snapshot_json)`,
        [cardId, JSON.stringify(snapshot)]
    );
}

function escapeHtmlOmie(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function escapeRegexOmie(str) {
    return String(str ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizarTextoComparacao(str) {
    return decodificarEntidadesOmie(String(str ?? ""))
        .replace(/<[^>]*>/g, " ")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .replace(/\s+/g, " ")
        .trim();
}

function extrairSnapshotPedidoOmie(pedido) {
    const det = Array.isArray(pedido?.det) ? pedido.det : [];
    const contadores = {};

    const itens = det.map((item, idx) => {
        const codItem = item?.ide?.codigo_item;
        const codProd = item?.produto?.codigo_produto || item?.produto?.codigo || `idx${idx}`;
        let key;

        if (codItem !== undefined && codItem !== null && String(codItem).trim() !== "") {
            key = String(codItem).trim();
        } else {
            contadores[codProd] = (contadores[codProd] || 0) + 1;
            key = `${codProd}_${contadores[codProd]}`;
        }

        return {
            key,
            descricao: decodificarEntidadesOmie(item?.produto?.descricao || "").trim(),
            quantidade: item?.produto?.quantidade ?? "",
            obs_item: decodificarEntidadesOmie(item?.observacao?.obs_item || "").trim()
        };
    });

    const obs_venda = decodificarEntidadesOmie(
        pedido?.observacoes && pedido.observacoes.obs_venda ? pedido.observacoes.obs_venda : ""
    ).trim();

    return { obs_venda, itens };
}

function renderizarBlocoObsGeralOmie(obsGeral) {
    if (!obsGeral) return "";
    const obsHtml = escapeHtmlOmie(obsGeral).replace(/\r?\n/g, "<br>");
    return `<div data-omie-obs-titulo="1" style="font-weight:bold; margin-bottom:5px; color: #ffc107;"><i class="fa-solid fa-circle-exclamation"></i> OBSERVAÇÕES DO PEDIDO</div>` +
           `<div data-omie-obs-geral="1" style="margin-bottom:15px; padding: 10px; background: rgba(255,193,7,0.1); border-left: 3px solid #ffc107; border-radius: 4px; font-size: 0.85rem;">${obsHtml}</div>`;
}

function renderizarLinhaItemOmie(item) {
    const keyAttr = escapeHtmlOmie(item.key);
    const descHtml = escapeHtmlOmie(item.descricao);
    const qtdHtml = escapeHtmlOmie(item.quantidade);
    const obsHtml = item.obs_item ? ` - ${escapeHtmlOmie(item.obs_item)}` : "";
    return `<div data-omie-item="${keyAttr}" style="margin-bottom: 6px;"><input type="checkbox" disabled> <span data-omie-desc="${keyAttr}">${descHtml}</span> <b data-omie-qtd="${keyAttr}">x ${qtdHtml}</b><span data-omie-obs-item="${keyAttr}">${obsHtml}</span></div>`;
}

function montarDescricaoInicialOmie(snapshot) {
    let html = "";
    if (snapshot.obs_venda) {
        html += renderizarBlocoObsGeralOmie(snapshot.obs_venda);
    }
    html += `<div style="font-weight:bold; margin-bottom:10px;">ITENS DO PEDIDO</div>`;
    snapshot.itens.forEach(item => {
        html += renderizarLinhaItemOmie(item);
    });
    return html;
}

function localizarDivItemNoHtml(html, key, descricoesFallback = [], blocosJaUsados = new Set()) {
    // 1. Procura pelo marcador exato data-omie-item
    const regexByKey = new RegExp(`<div\\b[^>]*data-omie-item=["']${escapeRegexOmie(key)}["'][^>]*>[\\s\\S]*?<\\/div>`, "i");
    const matchKey = html.match(regexByKey);
    if (matchKey) return matchKey[0];

    // 2. Fallback para cards antigos (sem data-omie-item): busca a <div> de checkbox com a descrição correspondente
    const todasDivs = html.match(/<div\b[^>]*>[\s\S]*?<\/div>/gi) || [];
    const alvosNorm = descricoesFallback.map(d => normalizarTextoComparacao(d)).filter(Boolean);

    for (const alvo of alvosNorm) {
        for (const divHtml of todasDivs) {
            if (blocosJaUsados.has(divHtml)) continue;
            if (!/<input\b[^>]*type=["']?checkbox["']?/i.test(divHtml)) continue;
            if (normalizarTextoComparacao(divHtml).includes(alvo)) {
                return divHtml;
            }
        }
    }
    return null;
}

function atualizarObsGeralNoHtml(htmlAtual, prevObs, currObs) {
    const novoObsHtml = escapeHtmlOmie(currObs).replace(/\r?\n/g, "<br>");
    const regexMarcado = /(<div\b[^>]*data-omie-obs-geral=["']1["'][^>]*>)([\s\S]*?)(<\/div>)/i;
    const regexAntigo = /(<div\b[^>]*border-left:\s*3px\s+solid\s+#ffc107[^>]*>)([\s\S]*?)(<\/div>)/i;
    const regexAlvo = regexMarcado.test(htmlAtual) ? regexMarcado : (regexAntigo.test(htmlAtual) ? regexAntigo : null);

    if (regexAlvo) {
        return htmlAtual.replace(regexAlvo, (full, openTag, inner, closeTag) => {
            const openComAttr = /data-omie-obs-geral=/i.test(openTag)
                ? openTag
                : openTag.replace(/^<div\b/i, '<div data-omie-obs-geral="1"');

            if (prevObs) {
                const prevHtml = escapeHtmlOmie(prevObs).replace(/\r?\n/g, "<br>");
                const regexPrev = new RegExp(escapeRegexOmie(prevHtml), "i");
                if (regexPrev.test(inner)) {
                    const innerAtualizado = inner.replace(regexPrev, () => novoObsHtml);
                    return `${openComAttr}${innerAtualizado}${closeTag}`;
                }
            }
            return `${openComAttr}${novoObsHtml}${closeTag}`;
        });
    }

    if (currObs) {
        return renderizarBlocoObsGeralOmie(currObs) + htmlAtual;
    }
    return htmlAtual;
}

function extrairDivsCheckbox(html) {
    const todasDivs = String(html || "").match(/<div\b[^>]*>[\s\S]*?<\/div>/gi) || [];
    return todasDivs.filter(d => /<input\b[^>]*type=["']?checkbox["']?/i.test(d));
}

function contarCheckboxesMarcados(html) {
    const inputs = String(html || "").match(/<input\b[^>]*>/gi) || [];
    return inputs.filter(tag => /type=["']?checkbox["']?/i.test(tag) && /\bchecked\b/i.test(tag)).length;
}

function extrairBlocoObsGeralRaw(html) {
    const s = String(html || "");
    const m1 = s.match(/<div\b[^>]*data-omie-obs-geral=["']1["'][^>]*>[\s\S]*?<\/div>/i);
    if (m1) return m1[0];
    const m2 = s.match(/<div\b[^>]*border-left:\s*3px\s+solid\s+#ffc107[^>]*>[\s\S]*?<\/div>/i);
    return m2 ? m2[0] : null;
}

function auditarPreservacaoOmie(htmlAntes, htmlDepois, blocosAlvoAlterados, obsGeralAlterada, modoMerge, partesAlteradas) {
    const itensAntes = extrairDivsCheckbox(htmlAntes);
    const naoAlteradosAntes = itensAntes.filter(div => !blocosAlvoAlterados.has(div));
    const preservadosCount = naoAlteradosAntes.filter(div => htmlDepois.includes(div)).length;
    const demaisItensIntactos = preservadosCount === naoAlteradosAntes.length;

    const checkedAntes = contarCheckboxesMarcados(htmlAntes);
    const checkedDepois = contarCheckboxesMarcados(htmlDepois);
    const checkboxesPreservados = checkedDepois >= checkedAntes;

    const riscadosAntes = (String(htmlAntes || "").match(/line-through/gi) || []).length;
    const riscadosDepois = (String(htmlDepois || "").match(/line-through/gi) || []).length;

    let obsGeralIntacta = true;
    if (!obsGeralAlterada) {
        const obsAntesRaw = extrairBlocoObsGeralRaw(htmlAntes);
        if (obsAntesRaw) {
            obsGeralIntacta = htmlDepois.includes(obsAntesRaw);
        }
    }

    const tudoPreservado = demaisItensIntactos && checkboxesPreservados && obsGeralIntacta;

    return {
        origem_alteracao: "OMIE",
        modo_merge: modoMerge,
        observacao_alterada: partesAlteradas.length > 0 && htmlAntes !== htmlDepois,
        partes_alteradas: partesAlteradas,
        preservacao: {
            formatacao_e_demais_itens_preservados: tudoPreservado,
            demais_itens_intactos: demaisItensIntactos,
            demais_itens_preservados: `${preservadosCount}/${naoAlteradosAntes.length}`,
            checkboxes_marcados_antes: checkedAntes,
            checkboxes_marcados_depois: checkedDepois,
            checkboxes_preservados: checkboxesPreservados,
            itens_riscados_antes: riscadosAntes,
            itens_riscados_depois: riscadosDepois,
            obs_geral_intacta: obsGeralIntacta
        }
    };
}

function aplicarMergeDescricaoOmie(dbDescAtual, snapshotAnterior, snapshotAtual) {
    if (!dbDescAtual || !dbDescAtual.trim()) {
        const htmlInicial = montarDescricaoInicialOmie(snapshotAtual);
        const partes = [{ parte: "descricao_completa", acao: "inicializada", antes: "", depois: "Criada a partir do Omie" }];
        return {
            html: htmlInicial,
            alteracoes: ["Descrição inicializada via Omie"],
            auditoria: auditarPreservacaoOmie("", htmlInicial, new Set(), true, "inicial", partes)
        };
    }

    let htmlAtual = dbDescAtual;
    const alteracoes = [];
    const partesAlteradas = [];
    const blocosUsados = new Set();
    const blocosAlvoAlterados = new Set();
    let obsGeralAlterada = false;

    // -----------------------------------------------------------------
    // CASO 1: CARD JÁ POSSUI SNAPSHOT (MERGE CIRÚRGICO 3-WAY)
    // -----------------------------------------------------------------
    if (snapshotAnterior && Array.isArray(snapshotAnterior.itens)) {
        if (snapshotAtual.obs_venda !== (snapshotAnterior.obs_venda || "")) {
            htmlAtual = atualizarObsGeralNoHtml(htmlAtual, snapshotAnterior.obs_venda || "", snapshotAtual.obs_venda);
            obsGeralAlterada = true;
            alteracoes.push("Observação geral do pedido");
            partesAlteradas.push({
                parte: "observacao_geral",
                antes: snapshotAnterior.obs_venda || "(vazio)",
                depois: snapshotAtual.obs_venda || "(removida)"
            });
        }

        const mapaPrev = new Map(snapshotAnterior.itens.map(it => [it.key, it]));
        const chavesAtuais = new Set(snapshotAtual.itens.map(it => it.key));

        for (const curr of snapshotAtual.itens) {
            const prev = mapaPrev.get(curr.key);

            if (!prev) {
                const blocoExistente = localizarDivItemNoHtml(htmlAtual, curr.key, [curr.descricao], blocosUsados);
                if (!blocoExistente) {
                    htmlAtual += renderizarLinhaItemOmie(curr);
                    alteracoes.push(`Item adicionado (${curr.descricao})`);
                    partesAlteradas.push({
                        parte: "item_adicionado",
                        item_key: curr.key,
                        item: curr.descricao,
                        antes: null,
                        depois: `${curr.descricao} x ${curr.quantidade}${curr.obs_item ? " - " + curr.obs_item : ""}`
                    });
                }
                continue;
            }

            const mudouDesc = curr.descricao !== prev.descricao;
            const mudouQtd = String(curr.quantidade) !== String(prev.quantidade);
            const mudouObs = curr.obs_item !== prev.obs_item;

            if (!mudouDesc && !mudouQtd && !mudouObs) {
                continue;
            }

            const blocoOriginal = localizarDivItemNoHtml(htmlAtual, curr.key, [prev.descricao, curr.descricao], blocosUsados);
            if (!blocoOriginal) continue;

            blocosUsados.add(blocoOriginal);
            blocosAlvoAlterados.add(blocoOriginal);
            let blocoEditado = blocoOriginal;
            const keyAttr = escapeHtmlOmie(curr.key);

            if (!/data-omie-item=/i.test(blocoEditado)) {
                blocoEditado = blocoEditado.replace(/^<div\b/i, () => `<div data-omie-item="${keyAttr}"`);
            }

            if (mudouDesc) {
                const regexSpanDesc = new RegExp(`(<span\\b[^>]*data-omie-desc=["']${escapeRegexOmie(curr.key)}["'][^>]*>)[\\s\\S]*?(<\\/span>)`, "i");
                if (regexSpanDesc.test(blocoEditado)) {
                    blocoEditado = blocoEditado.replace(regexSpanDesc, (_, a, b) => `${a}${escapeHtmlOmie(curr.descricao)}${b}`);
                } else if (prev.descricao) {
                    const regexPrevDesc = new RegExp(escapeRegexOmie(escapeHtmlOmie(prev.descricao)), "i");
                    blocoEditado = blocoEditado.replace(regexPrevDesc, () => escapeHtmlOmie(curr.descricao));
                }
                alteracoes.push(`Descrição do item (${curr.descricao})`);
                partesAlteradas.push({
                    parte: "item_descricao",
                    item_key: curr.key,
                    antes: prev.descricao,
                    depois: curr.descricao
                });
            }

            if (mudouQtd) {
                const regexQtdTag = new RegExp(`(<b\\b[^>]*data-omie-qtd=["']${escapeRegexOmie(curr.key)}["'][^>]*>)[\\s\\S]*?(<\\/b>)`, "i");
                if (regexQtdTag.test(blocoEditado)) {
                    blocoEditado = blocoEditado.replace(regexQtdTag, (_, a, b) => `${a}x ${escapeHtmlOmie(curr.quantidade)}${b}`);
                } else {
                    const regexPrevQtd = new RegExp(`(<(?:b|strong)\\b[^>]*>)\\s*x\\s*${escapeRegexOmie(String(prev.quantidade))}\\s*(<\\/(?:b|strong)>)`, "i");
                    if (regexPrevQtd.test(blocoEditado)) {
                        blocoEditado = blocoEditado.replace(regexPrevQtd, () => `<b data-omie-qtd="${keyAttr}">x ${escapeHtmlOmie(curr.quantidade)}</b>`);
                    }
                }
                alteracoes.push(`Quantidade do item (${curr.descricao})`);
                partesAlteradas.push({
                    parte: "item_quantidade",
                    item_key: curr.key,
                    item: curr.descricao,
                    antes: String(prev.quantidade),
                    depois: String(curr.quantidade)
                });
            }

            if (mudouObs) {
                const novoObsConteudo = curr.obs_item ? ` - ${escapeHtmlOmie(curr.obs_item)}` : "";
                const regexSpanObs = new RegExp(`(<span\\b[^>]*data-omie-obs-item=["']${escapeRegexOmie(curr.key)}["'][^>]*>)[\\s\\S]*?(<\\/span>)`, "i");

                if (regexSpanObs.test(blocoEditado)) {
                    blocoEditado = blocoEditado.replace(regexSpanObs, (_, a, b) => `${a}${novoObsConteudo}${b}`);
                } else if (prev.obs_item) {
                    const prevObsEsc = escapeHtmlOmie(prev.obs_item);
                    const regexComTraco = new RegExp(`\\s*-\\s*${escapeRegexOmie(prevObsEsc)}`, "i");
                    const regexSemTraco = new RegExp(escapeRegexOmie(prevObsEsc), "i");
                    if (regexComTraco.test(blocoEditado)) {
                        blocoEditado = blocoEditado.replace(regexComTraco, () => `<span data-omie-obs-item="${keyAttr}">${novoObsConteudo}</span>`);
                    } else if (regexSemTraco.test(blocoEditado)) {
                        blocoEditado = blocoEditado.replace(regexSemTraco, () => escapeHtmlOmie(curr.obs_item));
                    } else if (curr.obs_item) {
                        blocoEditado = blocoEditado.replace(/<\/div>\s*$/i, () => `<span data-omie-obs-item="${keyAttr}">${novoObsConteudo}</span></div>`);
                    }
                } else if (curr.obs_item) {
                    blocoEditado = blocoEditado.replace(/<\/div>\s*$/i, () => `<span data-omie-obs-item="${keyAttr}">${novoObsConteudo}</span></div>`);
                }
                alteracoes.push(`Observação do item (${curr.descricao})`);
                partesAlteradas.push({
                    parte: "item_observacao",
                    item_key: curr.key,
                    item: curr.descricao,
                    antes: prev.obs_item || "(vazio)",
                    depois: curr.obs_item || "(removida)"
                });
            }

            if (blocoEditado !== blocoOriginal) {
                htmlAtual = htmlAtual.replace(blocoOriginal, () => blocoEditado);
            }
        }

        for (const prev of snapshotAnterior.itens) {
            if (!chavesAtuais.has(prev.key)) {
                const blocoRemovido = localizarDivItemNoHtml(htmlAtual, prev.key, [prev.descricao], blocosUsados);
                if (blocoRemovido) {
                    blocosAlvoAlterados.add(blocoRemovido);
                    const jaConcluido = /checked/i.test(blocoRemovido);
                    if (jaConcluido) {
                        if (!/\[REMOVIDO NO OMIE\]/i.test(blocoRemovido)) {
                            const blocoMarcado = blocoRemovido.replace(/<\/div>\s*$/i, () => ` <span style="color:#dc3545; font-weight:bold;">[REMOVIDO NO OMIE]</span></div>`);
                            htmlAtual = htmlAtual.replace(blocoRemovido, () => blocoMarcado);
                            alteracoes.push(`Item marcado como removido (${prev.descricao})`);
                            partesAlteradas.push({
                                parte: "item_removido_ja_concluido",
                                item_key: prev.key,
                                item: prev.descricao,
                                antes: prev.descricao,
                                depois: "[REMOVIDO NO OMIE] (checkbox preservado)"
                            });
                        }
                    } else {
                        htmlAtual = htmlAtual.replace(blocoRemovido, () => "");
                        alteracoes.push(`Item removido (${prev.descricao})`);
                        partesAlteradas.push({
                            parte: "item_removido",
                            item_key: prev.key,
                            item: prev.descricao,
                            antes: prev.descricao,
                            depois: null
                        });
                    }
                }
            }
        }

        return {
            html: htmlAtual,
            alteracoes,
            auditoria: auditarPreservacaoOmie(dbDescAtual, htmlAtual, blocosAlvoAlterados, obsGeralAlterada, "3-way (com snapshot)", partesAlteradas)
        };
    }

    // -----------------------------------------------------------------
    // CASO 2: CARD ANTIGO (SEM SNAPSHOT AINDA) — MODO CONSERVADOR
    // -----------------------------------------------------------------
    if (snapshotAtual.obs_venda) {
        const obsNorm = normalizarTextoComparacao(snapshotAtual.obs_venda);
        if (obsNorm && !normalizarTextoComparacao(htmlAtual).includes(obsNorm)) {
            htmlAtual = atualizarObsGeralNoHtml(htmlAtual, "", snapshotAtual.obs_venda);
            obsGeralAlterada = true;
            alteracoes.push("Observação geral adicionada");
            partesAlteradas.push({
                parte: "observacao_geral",
                antes: "(não constava)",
                depois: snapshotAtual.obs_venda
            });
        }
    }

    for (const curr of snapshotAtual.itens) {
        const blocoOriginal = localizarDivItemNoHtml(htmlAtual, curr.key, [curr.descricao], blocosUsados);
        if (blocoOriginal) {
            blocosUsados.add(blocoOriginal);
            let blocoEditado = blocoOriginal;
            const keyAttr = escapeHtmlOmie(curr.key);

            if (!/data-omie-item=/i.test(blocoEditado)) {
                blocoEditado = blocoEditado.replace(/^<div\b/i, () => `<div data-omie-item="${keyAttr}"`);
            }

            if (curr.obs_item) {
                const obsNorm = normalizarTextoComparacao(curr.obs_item);
                if (obsNorm && !normalizarTextoComparacao(blocoEditado).includes(obsNorm)) {
                    blocosAlvoAlterados.add(blocoOriginal);
                    blocoEditado = blocoEditado.replace(
                        /<\/div>\s*$/i,
                        () => `<span data-omie-obs-item="${keyAttr}"> - ${escapeHtmlOmie(curr.obs_item)}</span></div>`
                    );
                    alteracoes.push(`Observação incluída no item (${curr.descricao})`);
                    partesAlteradas.push({
                        parte: "item_observacao",
                        item_key: curr.key,
                        item: curr.descricao,
                        antes: "(não constava)",
                        depois: curr.obs_item
                    });
                }
            }

            if (blocoEditado !== blocoOriginal) {
                if (!blocosAlvoAlterados.has(blocoOriginal)) blocosAlvoAlterados.add(blocoOriginal);
                htmlAtual = htmlAtual.replace(blocoOriginal, () => blocoEditado);
            }
        } else {
            htmlAtual += renderizarLinhaItemOmie(curr);
            alteracoes.push(`Item adicionado (${curr.descricao})`);
            partesAlteradas.push({
                parte: "item_adicionado",
                item_key: curr.key,
                item: curr.descricao,
                antes: null,
                depois: `${curr.descricao} x ${curr.quantidade}${curr.obs_item ? " - " + curr.obs_item : ""}`
            });
        }
    }

    return {
        html: htmlAtual,
        alteracoes,
        auditoria: auditarPreservacaoOmie(dbDescAtual, htmlAtual, blocosAlvoAlterados, obsGeralAlterada, "conservador (sem snapshot)", partesAlteradas)
    };
}

// FUNÇÃO AUXILIAR: BUSCAR PEDIDO E CLIENTE NO OMIE
async function buscarDetalhesOmie(appKey, appSecret, idPedido, idCliente) {
    try {
        // 1. Busca os Itens e Detalhes do Pedido
        const reqPedido = await fetch("https://app.omie.com.br/api/v1/produtos/pedido/", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                call: "ConsultarPedido",
                app_key: appKey,
                app_secret: appSecret,
                param: [{ codigo_pedido: idPedido }]
            })
        });
        const jsonPedido = await reqPedido.json();

        // 2. Busca o Nome do Cliente
        const reqCliente = await fetch("https://app.omie.com.br/api/v1/geral/clientes/", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                call: "ConsultarCliente",
                app_key: appKey,
                app_secret: appSecret,
                param: [{ codigo_cliente_omie: idCliente }]
            })
        });
        const jsonCliente = await reqCliente.json();

        return {
            pedido: jsonPedido.pedido_venda_produto || null,
            cliente: jsonCliente || {}
        };
    } catch (error) {
        console.error("❌ Erro na API do Omie:", error);
        return null;
    }
}

// WEBHOOK OMIE - ROTA ÚNICA E UNIFICADA
router.post("/webhook/omie/pedidos", async (req, res) => {
    const payload = req.body;
    const io = req.app.get("io");
    const dbPromise = db.promise();

    // SALVAR O LOG NO BANCO DE DADOS
    try {
        const topicoStr = payload.topic || (payload.ping ? 'PING' : 'DESCONHECIDO');
        const appKeyStr = payload.appKey || 'N/A';
        const payloadJsonStr = JSON.stringify(payload);

        await dbPromise.query(
            "INSERT INTO webhook_logs (topico, app_key, payload) VALUES (?, ?, ?)",
            [topicoStr, appKeyStr, payloadJsonStr]
        );
    } catch (logErr) {
        console.error("Erro ao salvar log do webhook no banco de dados:", logErr);
    }

    if (io) {
        io.emit("webhook_omie_recebido", { payload: payload });
    }

    if (payload && payload.ping) return res.status(200).json({ message: "pong" });
    if (!payload || !payload.topic || !payload.event) return res.status(200).send("OK");

    const event = payload.event;
    const appKey = payload.appKey;

    const empresaConfig = EMPRESAS_OMIE[appKey];
    if (!empresaConfig) {
        return res.status(200).send("OK");
    }

    const ETAPA_GATILHO = "20";
    const registrarRastreio = req.app.get("registrarRastreioCard");
    const logRastreioOmie = async (tipo, resumo, detalhes = {}) => {
        if (registrarRastreio) {
            await registrarRastreio(tipo, resumo, { empresa: empresaConfig.nome, topico_omie: payload.topic, ...detalhes }, empresaConfig.nome);
        } else {
            console.log(`[RASTREIO:${tipo}] ${resumo}`);
        }
    };

    try {
        console.log(`[RASTREIO OMIE] Webhook recebido | Tópico: ${payload.topic} | Empresa: ${empresaConfig.nome} | Pedido: #${event.numeroPedido || 'N/A'} | Etapa: ${event.etapa || 'N/A'}`);

        // AÇÃO 1: ETAPA ALTERADA -> CRIAR NOVO CARD
        if (payload.topic === "VendaProduto.EtapaAlterada" && event.etapa === ETAPA_GATILHO) {

            const [jaExiste] = await dbPromise.query(
                `SELECT kc.id, kc.titulo, kc.coluna_id, kcol.titulo AS coluna_nome
                 FROM kanban_cards kc
                 LEFT JOIN kanban_colunas kcol ON kcol.id = kc.coluna_id
                 WHERE kc.titulo LIKE ?`,
                [`${event.numeroPedido} - %`]
            );
            const existenteEmpresa = jaExiste.find(c => (c.titulo || '').includes(empresaConfig.nome)) || jaExiste[0];
            if (existenteEmpresa) {
                await logRastreioOmie(
                    "OMIE_IGNORADO",
                    `Pedido #${event.numeroPedido} já existe -> Card #${existenteEmpresa.id} mantido em "${existenteEmpresa.coluna_nome}"`,
                    { pedido: event.numeroPedido, card_id: existenteEmpresa.id, coluna_id: existenteEmpresa.coluna_id, coluna_nome: existenteEmpresa.coluna_nome }
                );
                return res.status(200).send("OK");
            }

            const dados = await buscarDetalhesOmie(appKey, empresaConfig.secret, event.idPedido, event.idCliente);
            if (!dados || !dados.pedido) return res.status(200).send("OK");

            const cli = dados.cliente;
            const clienteNome = decodificarEntidadesOmie(cli.nome_fantasia || cli.razao_social || "Cliente Desconhecido");
            const autor = decodificarEntidadesOmie(payload.author && payload.author.name ? payload.author.name.toUpperCase() : "SISTEMA");

            const tituloCard = `${event.numeroPedido} - ${clienteNome} - (${autor}) - ${empresaConfig.nome}`;

            let prazo = null;
            if (dados.pedido.cabecalho.data_previsao) {
                prazo = dados.pedido.cabecalho.data_previsao.split('/').reverse().join('-');
            }

            const snapshotInicial = extrairSnapshotPedidoOmie(dados.pedido);
            const descricaoCard = montarDescricaoInicialOmie(snapshotInicial);

            const [col] = await dbPromise.query("SELECT id FROM kanban_colunas WHERE titulo LIKE '%Pedidos%' LIMIT 1");
            const colunaId = col.length > 0 ? col[0].id : 1;

            const [insert] = await dbPromise.query(
                "INSERT INTO kanban_cards (coluna_id, titulo, descricao, ordem, prazo, concluido, prioridade) VALUES (?, ?, ?, 999, ?, 0, 'normal')",
                [colunaId, tituloCard, descricaoCard, prazo]
            );

            await salvarSnapshotOmie(dbPromise, insert.insertId, snapshotInicial);
            await dbPromise.query("INSERT INTO kanban_historico (card_id, acao, usuario) VALUES (?, 'Criado via Omie Webhook', 'Omie')", [insert.insertId]);
            await logRastreioOmie(
                "OMIE_CRIADO",
                `Card #${insert.insertId} criado via Omie ("${tituloCard}") na coluna ID ${colunaId}`,
                { pedido: event.numeroPedido, card_id: insert.insertId, titulo: tituloCard, coluna_id: colunaId, prazo }
            );

            if (io) {
                const [rows] = await dbPromise.query("SELECT * FROM kanban_cards WHERE id = ?", [insert.insertId]);
                const novoCard = rows[0];
                novoCard.isOmie = true; // Flag pro frontend suprimir o "Novo Card" generico
                io.emit("card_criado", novoCard);
                
                // Dispara aviso em tempo real pro usuario
                io.emit("webhook_omie_recebido", {
                    resumo: `O pedido #${event.numeroPedido} (${clienteNome}) foi importado com sucesso!`,
                    status: "Sucesso",
                    payload: payload
                });
            }
        }

       // AÇÃO 2: PEDIDO ALTERADO -> ATUALIZAR PRAZO E DESCRIÇÃO NO KANBAN
        if (payload.topic === "VendaProduto.Alterada") {
            const idPedido = event.idPedido;
            const numeroPedido = event.numeroPedido;

            // 1. Busca o card junto com o nome da coluna atual (evitando colisão com % no início)
            const [cardsExistentes] = await dbPromise.query(
                `SELECT kc.*, kcol.titulo AS coluna_nome
                 FROM kanban_cards kc
                 LEFT JOIN kanban_colunas kcol ON kcol.id = kc.coluna_id
                 WHERE kc.titulo LIKE ?`,
                [`${numeroPedido} - %`]
            );

            const cardAlvo = cardsExistentes.find(c => (c.titulo || '').includes(empresaConfig.nome)) || cardsExistentes[0];

            if (!cardAlvo) {
                console.log(`[RASTREIO OMIE] VendaProduto.Alterada para pedido #${numeroPedido} (${empresaConfig.nome}), mas nenhum card correspondente foi encontrado.`);
            } else {
                console.log(`[RASTREIO OMIE] Pedido #${numeroPedido} encontrado -> Card #${cardAlvo.id} | Coluna atual no DB: "${cardAlvo.coluna_nome}" (ID: ${cardAlvo.coluna_id})`);

                // 2. Busca os dados atualizados na API do Omie
                const dadosCompletos = await buscarDetalhesOmie(appKey, empresaConfig.secret, idPedido, event.idCliente);

                if (dadosCompletos && dadosCompletos.pedido) {
                    const dataPrevisao = dadosCompletos.pedido.cabecalho.data_previsao;
                    let prazoFormatado = null;
                    if (dataPrevisao) {
                        const partes = dataPrevisao.split('/');
                        if (partes.length === 3) prazoFormatado = `${partes[2]}-${partes[1]}-${partes[0]}`;
                    }

                    const snapshotAnterior = await buscarSnapshotOmie(dbPromise, cardAlvo.id);
                    const snapshotAtual = extrairSnapshotPedidoOmie(dadosCompletos.pedido);
                    const dbDesc = cardAlvo.descricao || "";

                    const resultadoMerge = aplicarMergeDescricaoOmie(dbDesc, snapshotAnterior, snapshotAtual);
                    const novaDescricao = resultadoMerge.html;

                    // Atualiza o snapshot com o estado atual do Omie
                    await salvarSnapshotOmie(dbPromise, cardAlvo.id, snapshotAtual);

                    const prazoBancoStr = cardAlvo.prazo ? new Date(cardAlvo.prazo).toISOString().split('T')[0] : null;
                    const mudouPrazo = prazoFormatado !== prazoBancoStr;
                    const mudouDescricao = resultadoMerge.alteracoes.length > 0 && novaDescricao !== dbDesc;

                    if (mudouPrazo || mudouDescricao) {
                        await dbPromise.query(
                            "UPDATE kanban_cards SET prazo = ?, descricao = ? WHERE id = ?",
                            [prazoFormatado, mudouDescricao ? novaDescricao : dbDesc, cardAlvo.id]
                        );

                        if (resultadoMerge.alteracoes.length > 0) {
                            console.log(`[RASTREIO OMIE] Merge cirúrgico Card #${cardAlvo.id} -> ${resultadoMerge.alteracoes.join(' | ')}`);
                        }

                        // Reconfirma o registro no banco após o UPDATE para rastreio
                        const [[cardCompleto]] = await dbPromise.query(
                            `SELECT kc.*, kcol.titulo AS coluna_nome
                             FROM kanban_cards kc
                             LEFT JOIN kanban_colunas kcol ON kcol.id = kc.coluna_id
                             WHERE kc.id = ?`,
                            [cardAlvo.id]
                        );

                        let msgHistorico = `Pedido atualizado via Omie`;
                        if (mudouPrazo && !mudouDescricao) msgHistorico = `Prazo atualizado via Omie`;
                        else if (mudouDescricao && !mudouPrazo) msgHistorico = `Itens/Observações atualizados via Omie`;

                        await dbPromise.query("INSERT INTO kanban_historico (card_id, acao, usuario) VALUES (?, ?, 'Omie')", [cardAlvo.id, msgHistorico]);

                        const pres = resultadoMerge.auditoria.preservacao;
                        const statusPreservacao = pres.formatacao_e_demais_itens_preservados
                            ? `PRESERVADOS (${pres.demais_itens_preservados} itens, ${pres.checkboxes_marcados_depois} checks)`
                            : `ALERTA (${pres.demais_itens_preservados} itens, checks ${pres.checkboxes_marcados_antes}->${pres.checkboxes_marcados_depois})`;

                        await logRastreioOmie(
                            "OMIE_ATUALIZADO",
                            `[OMIE] Card #${cardCompleto.id} ("${cardCompleto.titulo}") | Obs. alterada: ${mudouDescricao ? 'SIM' : 'NÃO'} (${resultadoMerge.alteracoes.length > 0 ? resultadoMerge.alteracoes.join('; ') : (mudouPrazo ? 'Apenas Prazo' : 'Nenhuma')}) | Formatação/Demais itens: ${statusPreservacao} | Coluna: "${cardCompleto.coluna_nome || cardCompleto.coluna_id}"`,
                            {
                                origem_alteracao: "OMIE",
                                pedido: numeroPedido,
                                card_id: cardCompleto.id,
                                titulo: cardCompleto.titulo,
                                coluna_id: cardCompleto.coluna_id,
                                coluna_nome: cardCompleto.coluna_nome,
                                mudou_prazo: mudouPrazo,
                                prazo_antes: prazoBancoStr,
                                prazo_depois: prazoFormatado,
                                auditoria_observacao: resultadoMerge.auditoria
                            }
                        );

                        if (io) {
                            const [tagsArray] = await dbPromise.query("SELECT etiqueta_id FROM kanban_cards_etiquetas WHERE card_id = ?", [cardAlvo.id]);
                            const tagIds = tagsArray.map(t => t.etiqueta_id);

                            const payloadSocket = {
                                id: cardCompleto.id,
                                coluna_id: cardCompleto.coluna_id,
                                coluna_nome: cardCompleto.coluna_nome,
                                titulo: cardCompleto.titulo,
                                descricao: cardCompleto.descricao,
                                concluido: cardCompleto.concluido,
                                prazo: cardCompleto.prazo,
                                prioridade: cardCompleto.prioridade,
                                percas_pintura: cardCompleto.percas_pintura,
                                percas_corte: cardCompleto.percas_corte,
                                etiquetas: tagIds,
                                usuario: "Omie",
                                isOmie: true
                            };

                            io.emit("card_atualizado", payloadSocket);

                            io.emit("webhook_omie_recebido", {
                                resumo: `Pedido #${numeroPedido} atualizado (${cardCompleto.coluna_nome || 'mantido na coluna'})`,
                                status: "Sucesso",
                                payload: payload
                            });
                        }
                    } else {
                        await logRastreioOmie(
                            "OMIE_SEM_MUDANCA",
                            `[OMIE] Card #${cardAlvo.id} ("${cardAlvo.titulo}") | Obs. alterada: NÃO | Formatação/Demais itens: 100% PRESERVADOS | Coluna: "${cardAlvo.coluna_nome}"`,
                            {
                                origem_alteracao: "OMIE",
                                pedido: numeroPedido,
                                card_id: cardAlvo.id,
                                coluna_id: cardAlvo.coluna_id,
                                coluna_nome: cardAlvo.coluna_nome,
                                auditoria_observacao: resultadoMerge.auditoria
                            }
                        );
                    }
                }
            }
        }

        // AÇÃO 3: PEDIDO EXCLUÍDO -> EXCLUIR CARD DO KANBAN
        if (payload.topic === "VendaProduto.Excluida") {
            const numeroPedido = event.numeroPedido || event.numero_pedido;

            if (!numeroPedido) {
                console.log(`[RASTREIO OMIE] VendaProduto.Excluida recebido sem numeroPedido (${empresaConfig.nome}).`);
            } else {
                const [cardsExistentes] = await dbPromise.query(
                    `SELECT kc.id, kc.titulo, kc.coluna_id, kcol.titulo AS coluna_nome
                     FROM kanban_cards kc
                     LEFT JOIN kanban_colunas kcol ON kcol.id = kc.coluna_id
                     WHERE kc.titulo LIKE ?`,
                    [`${numeroPedido} - %`]
                );

                const cardAlvo = cardsExistentes.find(c => (c.titulo || '').includes(empresaConfig.nome)) || cardsExistentes[0];

                if (!cardAlvo) {
                    console.log(`[RASTREIO OMIE] Pedido #${numeroPedido} (${empresaConfig.nome}) excluído no Omie, mas nenhum card correspondente foi encontrado no Kanban.`);
                } else {
                    // 1. Remove arquivos físicos dos anexos do card (se houver)
                    const [anexos] = await dbPromise.query("SELECT nome_arquivo FROM kanban_anexos WHERE card_id = ?", [cardAlvo.id]);
                    for (const anexo of anexos) {
                        if (anexo.nome_arquivo) {
                            const caminhoFisico = path.join(__dirname, "..", "uploads", anexo.nome_arquivo);
                            if (fs.existsSync(caminhoFisico)) fs.unlinkSync(caminhoFisico);
                        }
                    }

                    // 2. Remove o card e seus vínculos no banco
                    await garantirTabelaSnapshotOmie(dbPromise);
                    await dbPromise.query("DELETE FROM kanban_omie_snapshots WHERE card_id = ?", [cardAlvo.id]);
                    await dbPromise.query("DELETE FROM kanban_anexos WHERE card_id = ?", [cardAlvo.id]);
                    await dbPromise.query("DELETE FROM kanban_historico WHERE card_id = ?", [cardAlvo.id]);
                    await dbPromise.query("DELETE FROM kanban_cards_etiquetas WHERE card_id = ?", [cardAlvo.id]);
                    await dbPromise.query("DELETE FROM kanban_cards WHERE id = ?", [cardAlvo.id]);

                    await dbPromise.query(
                        "INSERT INTO notificacoes (mensagem, tipo) VALUES (?, 'kanban')",
                        [`Omie excluiu o card "${cardAlvo.titulo}" (pedido #${numeroPedido} excluído no Omie)`]
                    );

                    await logRastreioOmie(
                        "OMIE_EXCLUIDO",
                        `Card #${cardAlvo.id} ("${cardAlvo.titulo}") excluído via Omie | Estava em "${cardAlvo.coluna_nome || 'N/A'}"`,
                        { pedido: numeroPedido, card_id: cardAlvo.id, titulo: cardAlvo.titulo, coluna_id: cardAlvo.coluna_id, coluna_nome: cardAlvo.coluna_nome }
                    );

                    // 3. Remove em tempo real no quadro aberto e notifica
                    if (io) {
                        io.emit("card_deletado", {
                            id: cardAlvo.id,
                            usuario: "Omie",
                            silencioso: true
                        });

                        io.emit("webhook_omie_recebido", {
                            resumo: `Pedido #${numeroPedido} excluído no Omie — card removido do Kanban.`,
                            status: "Sucesso",
                            payload: payload
                        });
                    }
                }
            }
        }

    } catch (error) {
        console.error("Erro no processamento do Webhook Omie:", error);
    }

    return res.status(200).send("OK");
});

// BUSCAR O HISTÓRICO DE LOGS (EXIBIR NA TELA DE CONFIGURAÇÕES)
router.get("/webhook/omie/logs", async (req, res) => {
    try {
        // Traz os últimos 100 eventos registrados (webhooks + rastreio de cards), do mais recente para o mais antigo
        const [logs] = await db.promise().query("SELECT * FROM webhook_logs ORDER BY id DESC LIMIT 100");
        res.json({ success: true, logs });
    } catch (error) {
        console.error("Erro ao buscar logs do webhook:", error);
        res.status(500).json({ success: false, error: "Erro ao buscar logs" });
    }
});

module.exports = router;