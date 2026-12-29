const express = require("express");
const router = express.Router();
const db = require("../db");
const axios = require("axios");
const pdfkit = require("pdfkit"); 
const fs = require("fs");
const path = require("path");
const ExcelJS = require("exceljs");
const multer = require("multer");
const pdfParseLib = require("pdf-parse");
const { uploadClientes } = require("../config/uploadConfig");

const uploadPdfMemoria = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
            return cb(null, true);
        }
        cb(new Error('Envie apenas arquivos PDF.'));
    }
});

async function extrairTextoPdf(buffer) {
    if (typeof pdfParseLib === 'function') {
        const res = await pdfParseLib(buffer, {
            pagerender: (pageData) => {
                return pageData.getTextContent({
                    normalizeWhitespace: false,
                    disableCombineTextItems: false
                }).then((textContent) => {
                    let lastY = null;
                    let text = '';
                    for (const item of textContent.items) {
                        const str = item.str || '';
                        if (!str) continue;
                        const y = item.transform[5];
                        if (lastY === null || Math.abs(lastY - y) <= 2) {
                            text += (text && !text.endsWith(' ') && !text.endsWith('\n') ? ' ' : '') + str;
                        } else {
                            text += '\n' + str;
                        }
                        lastY = y;
                    }
                    return text;
                });
            }
        });
        return res.text || '';
    }
    if (pdfParseLib && typeof pdfParseLib.PDFParse === 'function') {
        const parser = new pdfParseLib.PDFParse({ data: buffer });
        try {
            const res = await parser.getText();
            return res.text || '';
        } finally {
            if (typeof parser.destroy === 'function') await parser.destroy();
        }
    }
    throw new Error('Biblioteca pdf-parse incompatível.');
}

const { enviarMensagem } = require("../services/whatsappService");

const {
    obterLocalizacao,
    otimizarRotaGoogleAPI,
    obterCidadeDasCoordenadas
} = require("../services/mapsService");

// =========================================================================
// HELPER: EXTRAÇÃO E AGRUPAMENTO DE MODELOS DE CAIXAS (TOP 5 E RELATÓRIO)
// =========================================================================
function removerAcentosStr(str) {
    return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function parseItemCaixaCaderno(rawStr, fallbackQtd = null) {
    let texto = String(rawStr || '').trim();
    if (!texto || texto === '-') return null;

    let qtd = null;
    const matchParen = texto.match(/\(\s*x?\s*(\d+)\s*x?\s*\)/i);
    if (matchParen) {
        qtd = parseInt(matchParen[1], 10);
        texto = texto.replace(matchParen[0], ' ');
    } else {
        const matchFim = texto.match(/(?:^|\s)(?:x\s*(\d+)|(\d+)\s*x)\s*$/i);
        if (matchFim) {
            qtd = parseInt(matchFim[1] || matchFim[2], 10);
            texto = texto.replace(matchFim[0], ' ');
        }
    }

    if (qtd === null) {
        qtd = (fallbackQtd !== null && fallbackQtd > 0) ? fallbackQtd : 1;
    }
    if (!qtd || qtd <= 0) return null;

    const textoNorm = texto
        .replace(/\b(PERSON|PERS)\./gi, '$1 ')
        .replace(/\bCX\./gi, 'CX ');

    const semAcento = removerAcentosStr(textoNorm).toUpperCase().replace(/[-–/|]+/g, ' ');

    const isOffset = /(^|\s)(OFF\s*SET|OFFSET)(?=\s|$)/.test(semAcento);

    let personalizacao = 'Não informado';
    if (isOffset) {
        personalizacao = 'Offset';
    } else if (
        /(^|\s)(PERSONALIZAD[AO]S?|PERSONALIZACAO|PERSON|PERS|IMPRESS[AO]S?)(?=\s|$)/.test(semAcento) ||
        /\b\d+\s*COR(ES)?\b/.test(semAcento)
    ) {
        personalizacao = 'Personalizada';
    } else if (/(^|\s)(LIS[AO]S?)(?=\s|$)/.test(semAcento)) {
        personalizacao = 'Lisa';
    }

    let material = 'Não informado';
    if (isOffset) {
        material = 'Branca';
    } else if (/(^|\s)(BRANC[AO]S?|BR)(?=\s|$)/.test(semAcento)) {
        material = 'Branca';
    } else if (/(^|\s)(PARD[AO]S?|KRAFT)(?=\s|$)/.test(semAcento)) {
        material = 'Parda';
    }

    const tipoCaixa = /(^|\s)(SEPARAD[AO]S?)(?=\s|$)/.test(semAcento) ? 'Separada' : 'Conjugada';

    const removerTermos = (t, grupo) => t.replace(new RegExp(`(^|\\s)(?:${grupo})(?=\\s|$)`, 'gi'), ' ');

    let modelo = textoNorm.toUpperCase().replace(/[-–/|]+/g, ' ').replace(/\(\s*\)/g, ' ');
    modelo = modelo.replace(/^(CX|CAIXAS?)\s+(DE\s+|PARA\s+)?/i, '');
    modelo = removerTermos(modelo, 'CX|CAIXAS?');
    modelo = removerTermos(modelo, 'OFF\\s*SET|OFFSET');
    modelo = removerTermos(modelo, 'BRANC[AO]S?|BR|PARD[AO]S?|KRAFT');
    modelo = removerTermos(modelo, 'PERSONALIZAD[AO]S?|PERSONALIZA[CÇ][AÃ]O|PERSON|PERS|LIS[AO]S?|IMPRESS[AO]S?');
    modelo = removerTermos(modelo, 'SEPARAD[AO]S?|CONJUGAD[AO]S?');
    modelo = modelo.replace(/\bCOM\s+\d+\s*COR(ES)?\b/gi, ' ');
    modelo = modelo.replace(/\b\d+\s*COR(ES)?\b/gi, ' ');
    modelo = modelo.replace(/\bOITAVAD[AO]S?\b/gi, 'OTV');
    modelo = modelo.replace(/\bALCA\b/gi, 'ALÇA');

    if (/\b(OTV|SMART|RETANGULAR|QUADRADA|BROTO|HEXAGONAL|AL[CÇ]A|MALETA|BOLO)\b/i.test(modelo)) {
        modelo = modelo.replace(/\b(DE\s+)?PIZZAS?\b/gi, ' ');
    }

    modelo = modelo.replace(/\s+/g, ' ').trim();
    if (!modelo) modelo = textoNorm.toUpperCase().replace(/\s+/g, ' ').trim() || 'OUTROS';

    return {
        modelo,
        modeloChave: removerAcentosStr(modelo).toUpperCase(),
        tipoCaixa,
        material,
        personalizacao,
        qtd
    };
}

async function obterPeriodosDisponiveisTop5() {
    const baseWhere = `
        i.itens_pedido IS NOT NULL
        AND TRIM(i.itens_pedido) != ''
        AND TRIM(i.itens_pedido) != '-'
        AND c.data_criacao IS NOT NULL
    `;

    const [mesesRows] = await db.promise().query(`
        SELECT DISTINCT DATE_FORMAT(c.data_criacao, '%Y-%m') AS ym
        FROM caderno_entregas c
        INNER JOIN caderno_entregas_itens i ON i.caderno_id = c.id
        WHERE ${baseWhere}
        ORDER BY ym DESC
    `);

    const [anosRows] = await db.promise().query(`
        SELECT DISTINCT YEAR(c.data_criacao) AS ano
        FROM caderno_entregas c
        INNER JOIN caderno_entregas_itens i ON i.caderno_id = c.id
        WHERE ${baseWhere}
        ORDER BY ano DESC
    `);

    const nomesMeses = [
        'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];

    const agora = new Date();
    const anoAtual = String(agora.getFullYear());
    const mesAtualYm = `${anoAtual}-${String(agora.getMonth() + 1).padStart(2, '0')}`;

    const meses = mesesRows
        .filter(r => r.ym && /^\d{4}-\d{2}$/.test(r.ym))
        .map(r => {
            const [ano, mesStr] = r.ym.split('-');
            const mesIdx = parseInt(mesStr, 10) - 1;
            const nomeMes = nomesMeses[mesIdx] || mesStr;
            return { value: r.ym, label: `${nomeMes} / ${ano}` };
        });

    // Garante que o mês atual apareça no seletor mesmo antes da primeira entrega do mês
    if (!meses.some(m => m.value === mesAtualYm)) {
        const nomeMesAtual = nomesMeses[agora.getMonth()] || String(agora.getMonth() + 1).padStart(2, '0');
        meses.push({ value: mesAtualYm, label: `${nomeMesAtual} / ${anoAtual}` });
        meses.sort((a, b) => b.value.localeCompare(a.value));
    }

    const anos = anosRows
        .filter(r => r.ano)
        .map(r => {
            const anoStr = String(r.ano);
            return { value: anoStr, label: anoStr };
        });

    return { meses, anos, mesAtualYm, anoAtual };
}

async function obterTop5ModelosCadernos(opcoes = {}) {
    const agora = new Date();
    const mesAtualFallback = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}`;
    const { modo = 'mes', valor = '' } = opcoes;
    const where = ["i.itens_pedido IS NOT NULL", "TRIM(i.itens_pedido) != ''", "TRIM(i.itens_pedido) != '-'"];
    const params = [];

    if (modo === 'ano' && /^\d{4}$/.test(String(valor))) {
        where.push("YEAR(c.data_criacao) = ?");
        params.push(parseInt(valor, 10));
    } else {
        const ymAlvo = /^\d{4}-\d{2}$/.test(String(valor)) ? String(valor) : mesAtualFallback;
        where.push("DATE_FORMAT(c.data_criacao, '%Y-%m') = ?");
        params.push(ymAlvo);
    }

    const [rows] = await db.promise().query(`
        SELECT i.itens_pedido, i.quantidade
        FROM caderno_entregas_itens i
        INNER JOIN caderno_entregas c ON c.id = i.caderno_id
        WHERE ${where.join(" AND ")}
    `, params);

    const mapa = new Map();
    let totalGeral = 0;

    rows.forEach(row => {
        const partes = String(row.itens_pedido)
            .split(/\s*(?:,(?!\d)|;|\r?\n|\|)\s*/)
            .map(p => p.trim())
            .filter(Boolean);

        const matchQtdLinha = String(row.quantidade || '').match(/\d+/);
        const qtdLinha = matchQtdLinha ? parseInt(matchQtdLinha[0], 10) : null;

        partes.forEach(parte => {
            const parsed = parseItemCaixaCaderno(parte, partes.length === 1 ? qtdLinha : null);
            if (!parsed) return;

            const chave = `${parsed.modeloChave}|${parsed.tipoCaixa}|${parsed.material}`;
            if (!mapa.has(chave)) {
                mapa.set(chave, {
                    modelo: parsed.modelo,
                    tipo: parsed.tipoCaixa,
                    material: parsed.material,
                    quantidade: 0
                });
            }
            mapa.get(chave).quantidade += parsed.qtd;
            totalGeral += parsed.qtd;
        });
    });

    const ordenados = Array.from(mapa.values()).sort((a, b) => {
        if (b.quantidade !== a.quantidade) return b.quantidade - a.quantidade;
        return a.modelo.localeCompare(b.modelo, 'pt-BR');
    });

    return {
        itens: ordenados.slice(0, 5),
        totalGeral
    };
}

//------------------------------------------------------------------------------ROTAS PARA CADERNOS------------------------------------------------------------------------------

//LISTAR CADERNOS
router.get("/caderno-entregas", async (req, res) => {
    if (!req.session.user) return res.redirect("/login");

    const [[dbConfig]] = await db.promise().query("SELECT valor FROM configuracoes WHERE chave = 'whatsapp_avisos_ativo'");
    req.session.whatsappAtivo = dbConfig ? dbConfig.valor === 'true' : true;

    try {
        const page = parseInt(req.query.page || "1", 10);
        const limit = 12;
        const offset = (page - 1) * limit;
        const { data_inicio, data_fim } = req.query;

        let where = [];
        let params = [];

        if (data_inicio) { where.push("DATE(data_criacao) >= ?"); params.push(data_inicio); }
        if (data_fim) { where.push("DATE(data_criacao) <= ?"); params.push(data_fim); }

        const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
        const countQuery = `SELECT COUNT(*) AS total FROM caderno_entregas ${whereSql}`;
        const [countResult] = await db.promise().query(countQuery, params);

        const total = countResult[0].total;
        const totalPages = Math.max(1, Math.ceil(total / limit));

        const queryParams = [...params, limit, offset];
        const [cadernos] = await db.promise().query(`
            SELECT c.*, v.modelo as veiculo_modelo 
            FROM caderno_entregas c
            LEFT JOIN veiculos v ON c.veiculo_id = v.id
            ${whereSql}
            ORDER BY c.data_criacao DESC LIMIT ? OFFSET ?
        `, queryParams);

        for (let c of cadernos) {
            const [itens] = await db.promise().query(`
                SELECT i.*, ch.coordenadas 
                FROM caderno_entregas_itens i
                LEFT JOIN clientes_historico ch ON i.local_entrega = ch.nome
                WHERE i.caderno_id = ?
                ORDER BY i.id ASC
            `, [c.id]);
            c.entregas = itens;
        }

        const [veiculos] = await db.promise().query("SELECT id, modelo, foto FROM veiculos ORDER BY modelo ASC");

        const [clientesDB] = await db.promise().query("SELECT nome, link_endereco, coordenadas, cidade, logo, arte, contato FROM clientes_historico ORDER BY nome ASC");

        const [itensCatalogo] = await db.promise().query("SELECT nome FROM itens_catalogo ORDER BY nome ASC");

        const [colaboradores] = await db.promise().query("SELECT id, nome, tipo_usuario, foto FROM usuarios WHERE tipo_usuario IN ('motorista', 'motorista_avulso', 'ajudante', 'diarista', 'logistica') ORDER BY nome ASC");

        const periodosTop5 = await obterPeriodosDisponiveisTop5();
        const top5ModoReq = req.query.top5_modo === 'ano' ? 'ano' : 'mes';
        let top5ValorReq = req.query.top5_valor || '';

        if (top5ModoReq === 'ano') {
            if (!top5ValorReq) {
                const temAnoAtual = periodosTop5.anos.some(a => a.value === periodosTop5.anoAtual);
                top5ValorReq = temAnoAtual ? periodosTop5.anoAtual : (periodosTop5.anos[0]?.value || periodosTop5.anoAtual);
            }
        } else if (!top5ValorReq) {
            top5ValorReq = periodosTop5.mesAtualYm;
        }

        const top5Resultado = await obterTop5ModelosCadernos({
            modo: top5ModoReq,
            valor: top5ValorReq
        });

        const top5Caixas = {
            ...top5Resultado,
            modo: top5ModoReq,
            valor: top5ValorReq,
            meses: periodosTop5.meses,
            anos: periodosTop5.anos
        };

        res.send(require('../views/cadernoEntregasView')(
            req,
            cadernos,
            veiculos,
            clientesDB,
            { page, totalPages, total },
            { data_inicio, data_fim },
            itensCatalogo,
            colaboradores,
            top5Caixas
        ));
    } catch (error) {
        console.error("Erro no Caderno de Entregas:", error);
        res.status(500).send("Erro interno ao carregar cadernos.");
    }
});

// ROTA JSON: ATUALIZAR TOP 5 MODELOS DE CAIXAS POR MÊS / ANO
router.get("/caderno-entregas/top5-caixas", async (req, res) => {
    if (!req.session.user) return res.status(401).json({ success: false, message: "Não autorizado." });

    try {
        const agora = new Date();
        const modo = req.query.modo === 'ano' ? 'ano' : 'mes';
        const valor = req.query.valor || (
            modo === 'ano'
                ? String(agora.getFullYear())
                : `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}`
        );

        const resultado = await obterTop5ModelosCadernos({ modo, valor });

        res.json({ success: true, ...resultado, modo, valor });
    } catch (error) {
        console.error("[ERRO TOP 5 CAIXAS]:", error);
        res.status(500).json({ success: false, message: "Erro ao carregar Top 5." });
    }
});

let colunaAtualizadoEmClientesVerificada = false;
let orderByClientesSql = "ORDER BY atualizado_em DESC, nome ASC";

async function garantirColunaAtualizadoEmClientes() {
    if (colunaAtualizadoEmClientesVerificada) return orderByClientesSql;
    try {
        const [cols] = await db.promise().query(
            `SELECT COLUMN_NAME
             FROM INFORMATION_SCHEMA.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = 'clientes_historico'`
        );
        const nomesCols = new Set((cols || []).map((c) => c.COLUMN_NAME));

        if (!nomesCols.has("atualizado_em")) {
            await db.promise().query(
                "ALTER TABLE clientes_historico ADD COLUMN atualizado_em TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
            );
        }

        if (!nomesCols.has("criado_em")) {
            await db.promise().query(
                "ALTER TABLE clientes_historico ADD COLUMN criado_em TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP"
            );
            nomesCols.add("criado_em");
        }

        if (nomesCols.has("id")) {
            orderByClientesSql = "ORDER BY atualizado_em DESC, id DESC";
        } else {
            orderByClientesSql = "ORDER BY atualizado_em DESC, criado_em DESC, nome ASC";
        }

        colunaAtualizadoEmClientesVerificada = true;
    } catch (err) {
        console.error("Erro ao verificar/criar coluna atualizado_em em clientes_historico:", err);
    }
    return orderByClientesSql;
}

// =========================================================================
// 1. ROTA GET: TELA DE GESTÃO DE CLIENTES
// =========================================================================
router.get("/clientes", async (req, res) => {
    if (!req.session.user) return res.redirect("/login");

    try {
        const orderBySql = await garantirColunaAtualizadoEmClientes();
        const [clientesDB] = await db.promise().query(
            `SELECT nome, contato, contato_secundario, cidade, coordenadas, link_endereco, logo, arte, criado_em, atualizado_em
             FROM clientes_historico
             ${orderBySql}`
        );
        res.send(require('../views/clientesView')(req.session.user, clientesDB || []));
    } catch (error) {
        console.error("Erro ao carregar tela de Clientes:", error);
        res.status(500).send("Erro interno.");
    }
});

// =========================================================================
// ROTA GET: EXPORTAR RELATÓRIO EXCEL DE CLIENTES
// =========================================================================
router.get("/caderno-entregas/clientes/exportar-excel", async (req, res) => {
    if (!req.session.user) return res.redirect("/login");

    try {
        const orderBySql = await garantirColunaAtualizadoEmClientes();

        const [clientes] = await db.promise().query(`
            SELECT nome, contato, contato_secundario, cidade, coordenadas, link_endereco, arte, criado_em, atualizado_em
            FROM clientes_historico
            ${orderBySql}
        `);

        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Clientes");

        sheet.columns = [
            { header: "CLIENTE", key: "nome", width: 32 },
            { header: "WHATSAPP / CONTATO", key: "contato", width: 20 },
            { header: "CONTATO SECUNDÁRIO", key: "contato_secundario", width: 20 },
            { header: "CIDADE", key: "cidade", width: 22 },
            { header: "LOCALIZAÇÃO", key: "status_mapa", width: 16 },
            { header: "COORDENADAS", key: "coordenadas", width: 24 },
            { header: "LINK GOOGLE MAPS", key: "link_endereco", width: 42 },
            { header: "ARTE CADASTRADA", key: "arte", width: 18 },
            { header: "DATA DE CADASTRO", key: "criado_em", width: 20 },
            { header: "ÚLTIMA ATUALIZAÇÃO", key: "atualizado_em", width: 22 }
        ];

        sheet.getRow(1).eachCell((cell) => {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0D5749" } };
            cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
            cell.alignment = { horizontal: "center", vertical: "middle" };
        });
        sheet.getRow(1).height = 24;

        (clientes || []).forEach((c) => {
            const mapeado = Boolean(c.coordenadas && String(c.coordenadas).trim() !== "");
            const criadoFmt = c.criado_em
                ? new Date(c.criado_em).toLocaleDateString("pt-BR")
                : "-";
            const atualizadoFmt = c.atualizado_em
                ? new Date(c.atualizado_em).toLocaleString("pt-BR")
                : "-";

            const row = sheet.addRow({
                nome: c.nome || "-",
                contato: c.contato || "-",
                contato_secundario: c.contato_secundario || "-",
                cidade: c.cidade || "Sem cidade",
                status_mapa: mapeado ? "Mapeado" : "Não mapeado",
                coordenadas: c.coordenadas || "-",
                link_endereco: c.link_endereco || "-",
                arte: c.arte ? "Sim" : "Não",
                criado_em: criadoFmt,
                atualizado_em: atualizadoFmt
            });

            row.getCell("status_mapa").alignment = { horizontal: "center", vertical: "middle" };
            row.getCell("arte").alignment = { horizontal: "center", vertical: "middle" };
            row.getCell("criado_em").alignment = { horizontal: "center", vertical: "middle" };
            row.getCell("atualizado_em").alignment = { horizontal: "center", vertical: "middle" };
        });

        sheet.eachRow((row) => {
            row.eachCell((cell) => {
                cell.border = {
                    top: { style: "thin" },
                    left: { style: "thin" },
                    bottom: { style: "thin" },
                    right: { style: "thin" }
                };
            });
        });

        const dataHoje = new Date().toLocaleDateString("pt-BR").replace(/\//g, "-");
        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        res.setHeader("Content-Disposition", `attachment; filename=Relatorio_Clientes_${dataHoje}.xlsx`);

        await workbook.xlsx.write(res);
        res.end();
    } catch (error) {
        console.error("[ERRO EXPORTAR CLIENTES EXCEL]:", error);
        res.status(500).send("Erro ao gerar relatório de clientes.");
    }
});

//CADASTRAR CADERNO
router.post("/caderno-entregas/novo", async (req, res) => {
    if (!req.session.user) return res.redirect("/login");
    const { motorista, ajudante, veiculo_id, local, link, itens_pedido, quantidade, valor_aberto } = req.body;

    try {
        const [result] = await db.promise().query(
            "INSERT INTO caderno_entregas (motorista, ajudante, veiculo_id, status) VALUES (?, ?, ?, 'Pendente')",
            [motorista, ajudante || null, veiculo_id || null]
        );
        const cadernoId = result.insertId;

        if (local) {
            const locais = Array.isArray(local) ? local : [local];
            const links = Array.isArray(link) ? link : [link];
            const itens = Array.isArray(itens_pedido) ? itens_pedido : [itens_pedido];
            const quantidades = Array.isArray(quantidade) ? quantidade : [quantidade];
            const valores = Array.isArray(valor_aberto) ? valor_aberto : [valor_aberto];
            const coordsForm = Array.isArray(req.body.coordenadas_rota) ? req.body.coordenadas_rota : [req.body.coordenadas_rota];

            let entregasParaProcessar = [];
            for (let i = 0; i < locais.length; i++) {
                const nomeCli = locais[i].trim();
                const linkCli = links[i] || null;
                let coordCli = (coordsForm[i] && coordsForm[i].trim() !== '') ? coordsForm[i].trim() : null;

                if (nomeCli !== '') {
                    if (!coordCli && linkCli) {
                        const localizacaoResolvida = await obterLocalizacao(nomeCli, linkCli);
                        if (localizacaoResolvida && /^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(localizacaoResolvida.trim())) {
                            coordCli = localizacaoResolvida.trim();
                        }
                    }

                    let cidadeCli = null;
                    if (coordCli) {
                        cidadeCli = await obterCidadeDasCoordenadas(coordCli);
                    }

                    await db.promise().query(`
                        INSERT INTO clientes_historico (nome, link_endereco, coordenadas, cidade) VALUES (?, ?, ?, ?) 
                        ON DUPLICATE KEY UPDATE 
                            link_endereco = COALESCE(?, link_endereco),
                            coordenadas = COALESCE(?, coordenadas),
                            cidade = COALESCE(?, cidade)
                    `, [nomeCli, linkCli, coordCli, cidadeCli, linkCli, coordCli, cidadeCli]);

                    entregasParaProcessar.push({
                        nome: nomeCli,
                        link: linkCli,
                        itens: itens[i] || null,
                        qtd: quantidades[i] && quantidades[i].trim() !== '' ? parseInt(quantidades[i], 10) : null,
                        valor: valores[i] && valores[i].trim() !== '' ? parseFloat(valores[i]) : null,
                        queryLocation: coordCli || await obterLocalizacao(nomeCli, linkCli)
                    });
                }
            }

            const rotaFinal = await otimizarRotaGoogleAPI(entregasParaProcessar);

            for (let item of rotaFinal) {
                await db.promise().query(
                    "INSERT INTO caderno_entregas_itens (caderno_id, local_entrega, link_endereco, itens_pedido, quantidade, valor_aberto) VALUES (?, ?, ?, ?, ?, ?)",
                    [cadernoId, item.nome, item.link, item.itens, item.qtd, item.valor]
                );
            }
        }

        return res.redirect("/caderno-entregas?cadernoCriado=" + cadernoId);

    } catch (error) {
        console.error("Erro ao salvar caderno:", error);
        res.status(500).send("Erro ao salvar.");
    }
});

//EDITAR CADERNO
router.post("/caderno-entregas/editar/:id", async (req, res) => {
    if (!req.session.user) return res.redirect("/login");
    const cadernoId = req.params.id;
    const { motorista, ajudante, veiculo_id } = req.body;

    const forceArray = (val) => Array.isArray(val) ? val : (val ? [val] : []);

    const ids = forceArray(req.body['id[]'] || req.body.id);
    const locais = forceArray(req.body['local[]'] || req.body.local);
    const links = forceArray(req.body['link[]'] || req.body.link);
    const itensPedido = forceArray(req.body['itens_pedido[]'] || req.body.itens_pedido);
    const quantidades = forceArray(req.body['quantidade[]'] || req.body.quantidade);
    const valoresAbertos = forceArray(req.body['valor_aberto[]'] || req.body.valor_aberto);
    const coordsForm = forceArray(req.body['coordenadas_rota[]'] || req.body.coordenadas_rota);

    try {
        await db.promise().query("UPDATE caderno_entregas SET motorista = ?, ajudante = ?, veiculo_id = ? WHERE id = ?", [motorista, ajudante || null, veiculo_id || null, cadernoId]);

        if (locais.length === 0) {
            await db.promise().query("DELETE FROM caderno_entregas_itens WHERE caderno_id = ?", [cadernoId]);
            return res.redirect("/caderno-entregas");
        }

        const [itensAntigos] = await db.promise().query("SELECT id, status FROM caderno_entregas_itens WHERE caderno_id = ?", [cadernoId]);
        const statusMap = {};
        itensAntigos.forEach(item => {
            statusMap[item.id] = item.status || 'Pendente';
        });

        let entregasParaProcessar = [];

        for (let i = 0; i < locais.length; i++) {
            const nomeCli = locais[i].trim();
            const linkCli = links[i] || null;
            let coordCli = (coordsForm[i] && coordsForm[i].trim() !== '') ? coordsForm[i].trim() : null;
            const entregaId = ids[i];

            let currentStatus = (entregaId && statusMap[entregaId]) ? statusMap[entregaId] : 'Pendente';

            if (nomeCli !== '') {
                if (!coordCli && linkCli) {
                    const localizacaoResolvida = await obterLocalizacao(nomeCli, linkCli);
                    if (localizacaoResolvida && /^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(localizacaoResolvida.trim())) {
                        coordCli = localizacaoResolvida.trim();
                    }
                }

                let cidadeCli = null;
                if (coordCli) {
                    cidadeCli = await obterCidadeDasCoordenadas(coordCli);
                }

                await db.promise().query(`
                    INSERT INTO clientes_historico (nome, link_endereco, coordenadas, cidade) 
                    VALUES (?, ?, ?, ?) 
                    ON DUPLICATE KEY UPDATE 
                        link_endereco = COALESCE(?, link_endereco),
                        coordenadas = COALESCE(?, coordenadas),
                        cidade = COALESCE(?, cidade)
                `, [nomeCli, linkCli, coordCli, cidadeCli, linkCli, coordCli, cidadeCli]);

                entregasParaProcessar.push({
                    nome: nomeCli,
                    link: linkCli,
                    itens: itensPedido[i] || null,
                    qtd: quantidades[i] && quantidades[i].trim() !== '' ? parseInt(quantidades[i], 10) : null,
                    valor: valoresAbertos[i] && valoresAbertos[i].trim() !== '' ? parseFloat(valoresAbertos[i]) : null,
                    queryLocation: coordCli || await obterLocalizacao(nomeCli, linkCli),
                    status: currentStatus
                });
            }
        }

        const rotaFinal = await otimizarRotaGoogleAPI(entregasParaProcessar);

        await db.promise().query("DELETE FROM caderno_entregas_itens WHERE caderno_id = ?", [cadernoId]);

        for (let item of rotaFinal) {
            await db.promise().query(
                "INSERT INTO caderno_entregas_itens (caderno_id, local_entrega, link_endereco, itens_pedido, quantidade, valor_aberto, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
                [cadernoId, item.nome, item.link, item.itens, item.qtd, item.valor, item.status]
            );
        }

        res.redirect("/caderno-entregas");

    } catch (error) {
        console.error("\n[ERRO FATAL AO EDITAR CADERNO E OTIMIZAR]:", error);
        res.status(500).send("Erro interno ao tentar editar e re-otimizar o caderno.");
    }
});

//EXCLUIR CADERNO
router.post("/caderno-entregas/excluir/:id", async (req, res) => {
    if (!req.session.user) return res.redirect("/login");

    const { id } = req.params;

    try {
        await db.promise().query("DELETE FROM caderno_entregas WHERE id = ?", [id]);

        res.redirect("/caderno-entregas");
    } catch (error) {
        console.error("[ERRO AO EXCLUIR CADERNO]:", error);
        res.status(500).send("Erro interno ao tentar excluir o caderno de entregas.");
    }
});

// =========================================================================
// ROTA POST: CADASTRAR NOVO CLIENTE
// =========================================================================
router.post("/caderno-entregas/clientes/novo", uploadClientes.fields([{ name: 'logo', maxCount: 1 }, { name: 'arte', maxCount: 1 }]), async (req, res) => {
    if (!req.session.user) return res.redirect("/login");
    let { nome, link_endereco, coordenadas, contato, contato_secundario } = req.body;

    const logoFile = req.files && req.files['logo'] ? "clientes/" + req.files['logo'][0].filename : null;
    const arteFile = req.files && req.files['arte'] ? "clientes/" + req.files['arte'][0].filename : null;

    try {
        await garantirColunaAtualizadoEmClientes();
        if (nome && nome.trim() !== '') {
            if ((!coordenadas || coordenadas.trim() === '') && link_endereco && link_endereco.trim() !== '') {
                const localizacaoResolvida = await obterLocalizacao(nome, link_endereco);
                if (localizacaoResolvida && /^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(localizacaoResolvida.trim())) {
                    coordenadas = localizacaoResolvida.trim();
                }
            }

            let cidadeCli = null;
            if (coordenadas && coordenadas.trim() !== '') {
                cidadeCli = await obterCidadeDasCoordenadas(coordenadas.trim());
            }

            await db.promise().query(`
                INSERT INTO clientes_historico (nome, link_endereco, coordenadas, cidade, contato, contato_secundario, logo, arte, atualizado_em) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP) 
                ON DUPLICATE KEY UPDATE 
                    link_endereco = COALESCE(?, link_endereco), 
                    coordenadas = COALESCE(?, coordenadas),
                    cidade = COALESCE(?, cidade),
                    contato = COALESCE(?, contato),
                    contato_secundario = COALESCE(?, contato_secundario),
                    logo = COALESCE(?, logo),
                    arte = COALESCE(?, arte),
                    atualizado_em = CURRENT_TIMESTAMP
            `, [
                nome.trim(),
                link_endereco || null,
                coordenadas || null,
                cidadeCli || null,
                contato || null,
                contato_secundario || null,
                logoFile,
                arteFile,
                link_endereco || null,
                coordenadas || null,
                cidadeCli || null,
                contato || null,
                contato_secundario || null,
                logoFile,
                arteFile
            ]);
        }

        res.redirect("/clientes?sucessoCliente=1");

    } catch (error) {
        console.error("[ERRO AO CADASTRAR CLIENTE]:", error);
        res.status(500).send("Erro interno ao tentar salvar o cliente.");
    }
});

// =========================================================================
// ROTA POST: EDITAR CLIENTE EXISTENTE
// =========================================================================
router.post("/caderno-entregas/clientes/editar", uploadClientes.fields([{ name: 'logo', maxCount: 1 }, { name: 'arte', maxCount: 1 }]), async (req, res) => {
    if (!req.session.user) return res.redirect("/login");

    let { nomeOriginal, nomeNovo, link_endereco, coordenadas, contato, contato_secundario, removerLogo } = req.body;

    const novoLogo = req.files && req.files['logo'] ? "clientes/" + req.files['logo'][0].filename : null;
    const novaArte = req.files && req.files['arte'] ? "clientes/" + req.files['arte'][0].filename : null;

    try {
        await garantirColunaAtualizadoEmClientes();
        if (nomeOriginal && nomeNovo) {

            if ((!coordenadas || coordenadas.trim() === '') && link_endereco && link_endereco.trim() !== '') {
                const localizacaoResolvida = await obterLocalizacao(nomeNovo, link_endereco);
                if (localizacaoResolvida && /^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(localizacaoResolvida.trim())) {
                    coordenadas = localizacaoResolvida.trim();
                }
            }

            const [[clienteAntigo]] = await db.promise().query("SELECT logo, arte FROM clientes_historico WHERE nome = ?", [nomeOriginal.trim()]);
            const fs = require('fs');
            const path = require('path');

            let sql = "UPDATE clientes_historico SET nome = ?, link_endereco = ?, coordenadas = ?, contato = ?, contato_secundario = ?, atualizado_em = CURRENT_TIMESTAMP";
            let params = [nomeNovo.trim(), link_endereco || null, coordenadas || null, contato || null, contato_secundario || null];

            if (novoLogo) {
                sql += ", logo = ?"; params.push(novoLogo);
            } else if (removerLogo === 'true') {
                sql += ", logo = NULL";
                if (clienteAntigo && clienteAntigo.logo) {
                    const p = path.join(__dirname, "..", "uploads", clienteAntigo.logo);
                    if (fs.existsSync(p)) fs.unlinkSync(p);
                }
            }

            if (novaArte) {
                sql += ", arte = ?"; params.push(novaArte);
            }

            sql += " WHERE nome = ?";
            params.push(nomeOriginal.trim());

            await db.promise().query(sql, params);

            if (nomeOriginal.trim() !== nomeNovo.trim()) {
                await db.promise().query("UPDATE caderno_entregas_itens SET local_entrega = ? WHERE local_entrega = ?", [nomeNovo.trim(), nomeOriginal.trim()]);
            }
        }

        res.redirect("/clientes?sucessoCliente=1");

    } catch (error) {
        console.error("[ERRO AO EDITAR CLIENTE]:", error);
        res.status(500).send("Erro interno ao tentar atualizar o cliente.");
    }
});

// =========================================================================
// ROTA POST: EXCLUIR CLIENTE
// =========================================================================
router.post("/caderno-entregas/clientes/excluir", async (req, res) => {
    if (!req.session.user) return res.redirect("/login");
    const { nome } = req.body;

    try {
        if (nome) {
            const [[cli]] = await db.promise().query("SELECT logo, arte FROM clientes_historico WHERE nome = ?", [nome.trim()]);
            if (cli) {
                const fs = require('fs');
                const path = require('path');
                if (cli.logo) {
                    const p = path.join(__dirname, "..", "uploads", cli.logo);
                    if (fs.existsSync(p)) fs.unlinkSync(p);
                }
                if (cli.arte) {
                    const p = path.join(__dirname, "..", "uploads", cli.arte);
                    if (fs.existsSync(p)) fs.unlinkSync(p);
                }
            }
            await db.promise().query("DELETE FROM clientes_historico WHERE nome = ?", [nome.trim()]);
        }

        res.redirect("/clientes?sucessoCliente=1");

    } catch (error) {
        console.error("[ERRO AO EXCLUIR CLIENTE]:", error);
        res.status(500).send("Erro interno ao tentar excluir o cliente.");
    }
});

router.get("/caderno-entregas/iniciar-rota/:id", async (req, res) => {
    const { id } = req.params;

    try {
        const [itens] = await db.promise().query(`
            SELECT 
                i.local_entrega, 
                i.itens_pedido, 
                i.quantidade, 
                i.valor_aberto, 
                ch.coordenadas, 
                ch.contato,
                ch.contato_secundario 
            FROM caderno_entregas_itens i
            LEFT JOIN clientes_historico ch ON i.local_entrega = ch.nome
            WHERE i.caderno_id = ?
            ORDER BY i.id ASC
        `, [id]);

        if (itens.length === 0) {
            return res.status(404).send("Nenhuma rota encontrada para este caderno.");
        }

        const paradasUrl = itens.map(e => {
            if (e.coordenadas && e.coordenadas.trim() !== '') {
                return encodeURIComponent(e.coordenadas.trim().replace(/\s/g, ''));
            }
            return encodeURIComponent(e.local_entrega + ", Camaçari, BA");
        }).join('/');

        const baseDirUrl = "https://www" + ".google.com/maps/dir//";
        const urlMaps = baseDirUrl + paradasUrl;

        (async () => {
            try {
                const [[configWhats]] = await db.promise().query(
                    "SELECT valor FROM configuracoes WHERE chave = 'whatsapp_avisos_ativo'"
                );
                const avisosAtivosNoBanco = configWhats ? configWhats.valor === 'true' : true;

                if (!avisosAtivosNoBanco) {
                    console.log(`[ROTA #${id}] 🛑 Disparos via WhatsApp cancelados: Funcionalidade desativada globalmente.`);
                    return;
                }

                const whatsappService = require("../services/whatsappService");
                console.log(`[ROTA #${id}] Verificando conexão do WhatsApp para iniciar disparos...`);

                let tentatives = 0;
                while (!whatsappService.verificarReady() && tentatives < 10) {
                    console.log(`[ROTA #${id}] Aguardando sincronização com WhatsApp Web... (Tentativa ${tentatives + 1}/10)`);
                    await new Promise(resolve => setTimeout(resolve, 2000));
                    tentatives++;
                }

                if (!whatsappService.verificarReady()) {
                    console.log(`[ROTA #${id}] ❌ Disparo cancelado: Instância do WhatsApp indisponível no momento.`);
                    return;
                }

                console.log(`[ROTA #${id}] Conexão validada! Iniciando laço de envio para ${itens.length} locais...`);

                for (let i = 0; i < itens.length; i++) {
                    const cliente = itens[i];

                    const contatosValidos = [];
                    if (cliente.contato && cliente.contato.trim() !== '') {
                        contatosValidos.push(cliente.contato.trim());
                    }
                    if (cliente.contato_secundario && cliente.contato_secundario.trim() !== '') {
                        contatosValidos.push(cliente.contato_secundario.trim());
                    }

                    if (contatosValidos.length === 0) {
                        console.log(`[ROTA #${id}] ⚠️ Nenhum contato encontrado para: ${cliente.local_entrega}. Pulando...`);
                        continue;
                    }

                    let listaItensFormatada = '';
                    const itensTexto = cliente.itens_pedido || '';

                    if (itensTexto.trim() !== '' && itensTexto.trim() !== '-') {
                        const partesItens = itensTexto.split(',');

                        partesItens.forEach(itemStr => {
                            if (itemStr.trim()) {
                                listaItensFormatada += `• ${itemStr.trim()}\n`;
                            }
                        });
                    } else {
                        listaItensFormatada = '-\n';
                    }

                    const valorNum = parseFloat(cliente.valor_aberto || 0);
                    const valorFmt = valorNum.toLocaleString('pt-BR', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                    });

                    const mensagem = `Olá, *${(cliente.local_entrega || '').toUpperCase()}*! 👋\nAqui é o *Setor de Relacionamento* da Eco Caixas. 📦\nSeu pedido está na rota para entrega e, neste momento, está previsto para ser a nossa *${i + 1}ª parada*.\n\n*📋 Itens do pedido:*\n${listaItensFormatada}\n*🔢 Quantidade Total:* ${cliente.quantidade || '-'}\n\n*💰 Valor a Receber:* R$ ${valorFmt}\n\nEste é um aviso automático para que você acompanhe o andamento da entrega. Como toda operação logística, o roteiro poderá sofrer alterações por motivos operacionais, trânsito ou outras situações imprevistas.\nAgradecemos pela confiança e seguimos à disposição. Até breve!`;

                    for (let numero of contatosValidos) {
                        const disparou = await whatsappService.enviarMensagem(numero, mensagem, cliente.local_entrega);

                        await db.promise().query(`
                            INSERT INTO whatsapp_logs_envio (caderno_id, cliente, contato, sucesso) 
                            VALUES (?, ?, ?, ?)
                        `, [id, cliente.local_entrega, numero, disparou ? 1 : 0]);

                        await new Promise(resolve => setTimeout(resolve, 2500));
                    }
                }
                
                await db.promise().query(
                    "UPDATE caderno_entregas SET whatsapp_ativo = 0 WHERE id = ?",
                    [id]
                );
                
                console.log(`[ROTA #${id}] Processo de segundo plano finalizado com sucesso! Caderno marcado como concluído.`);
            } catch (errAsync) {
                console.error(`[ROTA #${id}] Erro no processamento assíncrono do WhatsApp:`, errAsync);
            }
        })();

        return res.redirect(urlMaps);

    } catch (error) {
        console.error("Erro ao iniciar rota e disparar mensagens:", error);
        res.status(500).send("Erro interno ao iniciar a rota.");
    }
});

// =========================================================================
// ROTA POST: SALVAR PREFERÊNCIA DO SWITCH DE WHATSAPP GLOBAL
// =========================================================================
router.post("/caderno-entregas/config/whatsapp", async (req, res) => {
    if (!req.session.user) return res.sendStatus(401);

    const { ativo } = req.body;

    const statusTexto = (ativo === true || ativo === 'true' || ativo === 1 || ativo === '1') ? 'true' : 'false';

    try {
        await db.promise().query(
            "INSERT INTO configuracoes (chave, valor) VALUES ('whatsapp_avisos_ativo', ?) ON DUPLICATE KEY UPDATE valor = ?",
            [statusTexto, statusTexto]
        );

        req.session.whatsappAtivo = (statusTexto === 'true');

        console.log(`[CONFIG GLOBAL WHATSAPP] ⚙️ Status atualizado para: ${statusTexto}`);
        return res.sendStatus(200);
    } catch (error) {
        console.error("[ERRO SQL CONFIG GLOBAL WHATSAPP]:", error);
        return res.sendStatus(500);
    }
});

// =======================================================
// EXPORTAR RELATÓRIO EXCEL COMPLETO DOS CADERNOS (DINÂMICO E AGRUPADO)
// =======================================================
router.get('/exportar/caderno-entregas', async (req, res) => {
    if (!req.session.user) return res.redirect("/login");

    try {
        const { data_inicio, data_fim, cols } = req.query;
        
        const requestedCols = cols ? cols.split(',') : ['id', 'data', 'motorista', 'ajudante', 'veiculo', 'qtd_entregas', 'clientes', 'qtd_itens'];
        
        let where = [];
        let params = [];

        if (data_inicio) { where.push("DATE(c.data_criacao) >= ?"); params.push(data_inicio); }
        if (data_fim) { where.push("DATE(c.data_criacao) <= ?"); params.push(data_fim); }
        const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";

        const [dados] = await db.promise().query(`
            SELECT c.id, c.data_criacao, c.motorista, c.ajudante, v.modelo AS veiculo,
                   i.local_entrega, i.link_endereco, i.status AS item_status,
                   i.itens_pedido, i.quantidade, i.valor_aberto,
                   (SELECT COUNT(*) FROM caderno_entregas_itens WHERE caderno_id = c.id) as qtd_entregas
            FROM caderno_entregas c
            LEFT JOIN veiculos v ON c.veiculo_id = v.id
            LEFT JOIN caderno_entregas_itens i ON i.caderno_id = c.id
            ${whereSql}
            ORDER BY c.data_criacao ASC, c.id ASC
        `, params);

        // MAP: Agrupa os múltiplos clientes num único registro do Caderno
        const cadernosAgrupados = new Map();

        dados.forEach(row => {
            if (!cadernosAgrupados.has(row.id)) {
                cadernosAgrupados.set(row.id, {
                    id: row.id,
                    data_criacao: row.data_criacao,
                    motorista: row.motorista,
                    ajudante: row.ajudante,
                    veiculo: row.veiculo,
                    qtd_entregas: row.qtd_entregas,
                    clientes_str: [],
                    soma_total_itens: 0
                });
            }

            const c = cadernosAgrupados.get(row.id);
            
            if (row.local_entrega) {
                const matchQtd = String(row.quantidade || '').match(/\d+/);
                const qtdNum = matchQtd ? parseInt(matchQtd[0], 10) : 0;
                
                c.clientes_str.push(`${row.local_entrega} (${row.quantidade || 0})`);
                c.soma_total_itens += qtdNum;
            }
        });

        const ExcelJS = require('exceljs');
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet('Caderno de Entregas');

        // Configuração dinâmica das colunas
        const columns = [];
        if (requestedCols.includes('id')) columns.push({ header: 'ID CADERNO', key: 'id', width: 15 });
        if (requestedCols.includes('data')) columns.push({ header: 'DATA E HORA (SAÍDA)', key: 'data_criacao', width: 22 });
        if (requestedCols.includes('motorista')) columns.push({ header: 'MOTORISTA', key: 'motorista', width: 25 });
        if (requestedCols.includes('ajudante')) columns.push({ header: 'AJUDANTE', key: 'ajudante', width: 25 });
        if (requestedCols.includes('veiculo')) columns.push({ header: 'VEÍCULO', key: 'veiculo', width: 20 });
        if (requestedCols.includes('qtd_entregas')) columns.push({ header: 'TOTAL DE PARADAS (ROTA)', key: 'qtd_entregas', width: 25 });
        if (requestedCols.includes('clientes')) columns.push({ header: 'CLIENTES (QUANTIDADES)', key: 'clientes_info', width: 60 });
        if (requestedCols.includes('qtd_itens')) columns.push({ header: 'SOMA TOTAL DE ITENS', key: 'soma_itens', width: 25 });

        sheet.columns = columns;

        sheet.getRow(1).eachCell(cell => {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0D5749' } };
            cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
        });

        cadernosAgrupados.forEach(c => {
            sheet.addRow({
                id: c.id,
                data_criacao: new Date(c.data_criacao).toLocaleString('pt-BR'),
                motorista: c.motorista,
                ajudante: c.ajudante || '-',
                veiculo: c.veiculo || '-',
                qtd_entregas: c.qtd_entregas || 0,
                clientes_info: c.clientes_str.length > 0 ? c.clientes_str.join(', ') : 'Nenhum local atribuído',
                soma_itens: c.soma_total_itens
            });
        });

        sheet.eachRow(row => {
            row.eachCell(cell => {
                cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
            });
        });

        const dataHoje = new Date().toLocaleDateString('pt-BR').replace(/\//g, '-');
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=Relatorio_Cadernos_${dataHoje}.xlsx`);

        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        console.error('[ERRO EXPORTAR CADERNOS]', err);
        res.status(500).send('Erro ao gerar relatório');
    }
});

// =======================================================
// EXPORTAR RELATÓRIO DE RANKING DE CAIXAS POR PERÍODO
// =======================================================
router.get('/caderno-entregas/relatorio-caixas', async (req, res) => {
    if (!req.session.user) return res.redirect("/login");

    try {
        const { data_inicio, data_fim, material: filtroMaterial, tipo: filtroPersonalizacao, tipo_caixa: filtroTipoCaixa } = req.query;

        const where = ["i.itens_pedido IS NOT NULL", "TRIM(i.itens_pedido) != ''", "TRIM(i.itens_pedido) != '-'"];
        const params = [];

        if (data_inicio) { where.push("DATE(c.data_criacao) >= ?"); params.push(data_inicio); }
        if (data_fim) { where.push("DATE(c.data_criacao) <= ?"); params.push(data_fim); }

        const [rows] = await db.promise().query(`
            SELECT i.itens_pedido, i.quantidade, c.data_criacao
            FROM caderno_entregas_itens i
            INNER JOIN caderno_entregas c ON c.id = i.caderno_id
            WHERE ${where.join(" AND ")}
            ORDER BY c.data_criacao ASC
        `, params);

        const removerAcentos = (str) =>
            String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

        const removerTermos = (texto, grupo) =>
            texto.replace(new RegExp(`(^|\\s)(?:${grupo})(?=\\s|$)`, 'gi'), ' ');

        const parseItemCaixa = (rawStr, fallbackQtd = null) => {
            let texto = String(rawStr || '').trim();
            if (!texto || texto === '-') return null;

            // 1. Extrai quantidade do formato "(x100)", "(100)" ou "x100" no final
            let qtd = null;
            const matchParen = texto.match(/\(\s*x?\s*(\d+)\s*x?\s*\)/i);
            if (matchParen) {
                qtd = parseInt(matchParen[1], 10);
                texto = texto.replace(matchParen[0], ' ');
            } else {
                const matchFim = texto.match(/(?:^|\s)(?:x\s*(\d+)|(\d+)\s*x)\s*$/i);
                if (matchFim) {
                    qtd = parseInt(matchFim[1] || matchFim[2], 10);
                    texto = texto.replace(matchFim[0], ' ');
                }
            }

            if (qtd === null) {
                if (fallbackQtd !== null && fallbackQtd > 0) qtd = fallbackQtd;
                else qtd = 1;
            }
            if (!qtd || qtd <= 0) return null;

            // Normaliza abreviações com ponto (ex: "PERSON.", "PERS.", "CX.") para facilitar matching e limpeza
            const textoNorm = texto
                .replace(/\b(PERSON|PERS)\./gi, '$1 ')
                .replace(/\bCX\./gi, 'CX ');

            const semAcento = removerAcentos(textoNorm).toUpperCase().replace(/[-–/|]+/g, ' ');

            // 2. Identifica Offset e Personalização
            const isOffset = /(^|\s)(OFF\s*SET|OFFSET)(?=\s|$)/.test(semAcento);

            let personalizacao = 'Não informado';
            if (isOffset) {
                personalizacao = 'Offset';
            } else if (
                /(^|\s)(PERSONALIZAD[AO]S?|PERSONALIZACAO|PERSON|PERS|IMPRESS[AO]S?)(?=\s|$)/.test(semAcento) ||
                /\b\d+\s*COR(ES)?\b/.test(semAcento)
            ) {
                personalizacao = 'Personalizada';
            } else if (/(^|\s)(LIS[AO]S?)(?=\s|$)/.test(semAcento)) {
                personalizacao = 'Lisa';
            }

            // 3. Identifica Material (todos os modelos Offset são Branca)
            let material = 'Não informado';
            if (isOffset) {
                material = 'Branca';
            } else if (/(^|\s)(BRANC[AO]S?|BR)(?=\s|$)/.test(semAcento)) {
                material = 'Branca';
            } else if (/(^|\s)(PARD[AO]S?|KRAFT)(?=\s|$)/.test(semAcento)) {
                material = 'Parda';
            }

            // 4. Identifica Tipo (Separada se constar SEPARADA, senão Conjugada)
            const tipoCaixa = /(^|\s)(SEPARAD[AO]S?)(?=\s|$)/.test(semAcento) ? 'Separada' : 'Conjugada';

            // 5. Extrai e padroniza o Modelo da caixa
            let modelo = textoNorm.toUpperCase().replace(/[-–/|]+/g, ' ').replace(/\(\s*\)/g, ' ');
            modelo = modelo.replace(/^(CX|CAIXAS?)\s+(DE\s+|PARA\s+)?/i, '');
            modelo = removerTermos(modelo, 'CX|CAIXAS?');
            modelo = removerTermos(modelo, 'OFF\\s*SET|OFFSET');
            modelo = removerTermos(modelo, 'BRANC[AO]S?|BR|PARD[AO]S?|KRAFT');
            modelo = removerTermos(modelo, 'PERSONALIZAD[AO]S?|PERSONALIZA[CÇ][AÃ]O|PERSON|PERS|LIS[AO]S?|IMPRESS[AO]S?');
            modelo = removerTermos(modelo, 'SEPARAD[AO]S?|CONJUGAD[AO]S?');
            modelo = modelo.replace(/\bCOM\s+\d+\s*COR(ES)?\b/gi, ' ');
            modelo = modelo.replace(/\b\d+\s*COR(ES)?\b/gi, ' ');
            modelo = modelo.replace(/\bOITAVAD[AO]S?\b/gi, 'OTV');
            modelo = modelo.replace(/\bALCA\b/gi, 'ALÇA');

            if (/\b(OTV|SMART|RETANGULAR|QUADRADA|BROTO|HEXAGONAL|AL[CÇ]A|MALETA|BOLO)\b/i.test(modelo)) {
                modelo = modelo.replace(/\b(DE\s+)?PIZZAS?\b/gi, ' ');
            }

            modelo = modelo.replace(/\s+/g, ' ').trim();
            if (!modelo) modelo = textoNorm.toUpperCase().replace(/\s+/g, ' ').trim() || 'OUTROS';

            return {
                modelo,
                modeloChave: removerAcentos(modelo).toUpperCase(),
                tipoCaixa,
                material,
                personalizacao,
                qtd
            };
        };

        const mapaRanking = new Map();
        const mapaModelos = new Map();
        const mapaTipoCaixa = new Map();
        const mapaMaterial = new Map();
        const mapaPersonalizacao = new Map();

        rows.forEach(row => {
            const partes = String(row.itens_pedido)
                .split(/\s*(?:,(?!\d)|;|\r?\n|\|)\s*/)
                .map(p => p.trim())
                .filter(Boolean);

            const matchQtdLinha = String(row.quantidade || '').match(/\d+/);
            const qtdLinha = matchQtdLinha ? parseInt(matchQtdLinha[0], 10) : null;

            partes.forEach(parte => {
                const parsed = parseItemCaixa(parte, partes.length === 1 ? qtdLinha : null);
                if (!parsed) return;

                if (filtroMaterial && parsed.material.toLowerCase() !== filtroMaterial.toLowerCase()) return;
                if (filtroPersonalizacao && parsed.personalizacao.toLowerCase() !== filtroPersonalizacao.toLowerCase()) return;
                if (filtroTipoCaixa && parsed.tipoCaixa.toLowerCase() !== filtroTipoCaixa.toLowerCase()) return;

                const chave = `${parsed.modeloChave}|${parsed.tipoCaixa}|${parsed.material}|${parsed.personalizacao}`;
                if (!mapaRanking.has(chave)) {
                    mapaRanking.set(chave, {
                        modelo: parsed.modelo,
                        tipoCaixa: parsed.tipoCaixa,
                        material: parsed.material,
                        personalizacao: parsed.personalizacao,
                        quantidade: 0
                    });
                }
                mapaRanking.get(chave).quantidade += parsed.qtd;

                if (!mapaModelos.has(parsed.modeloChave)) {
                    mapaModelos.set(parsed.modeloChave, { modelo: parsed.modelo, quantidade: 0 });
                }
                mapaModelos.get(parsed.modeloChave).quantidade += parsed.qtd;

                mapaTipoCaixa.set(parsed.tipoCaixa, (mapaTipoCaixa.get(parsed.tipoCaixa) || 0) + parsed.qtd);
                mapaMaterial.set(parsed.material, (mapaMaterial.get(parsed.material) || 0) + parsed.qtd);
                mapaPersonalizacao.set(parsed.personalizacao, (mapaPersonalizacao.get(parsed.personalizacao) || 0) + parsed.qtd);
            });
        });

        const ranking = Array.from(mapaRanking.values()).sort((a, b) => {
            if (b.quantidade !== a.quantidade) return b.quantidade - a.quantidade;
            return a.modelo.localeCompare(b.modelo, 'pt-BR');
        });

        if (ranking.length === 0) {
            return res.send("<script>alert('Nenhum item encontrado para o período e filtros selecionados.'); window.close();</script>");
        }

        const totalGeral = ranking.reduce((acc, item) => acc + item.quantidade, 0);

        const fmtDataBr = (iso) => iso ? iso.split('-').reverse().join('/') : '';
        let periodoTexto = 'GERAL';
        if (data_inicio && data_fim) periodoTexto = `${fmtDataBr(data_inicio)} A ${fmtDataBr(data_fim)}`;
        else if (data_inicio) periodoTexto = `A PARTIR DE ${fmtDataBr(data_inicio)}`;
        else if (data_fim) periodoTexto = `ATÉ ${fmtDataBr(data_fim)}`;

        const workbook = new ExcelJS.Workbook();

        // ==========================================
        // ABA 1: RANKING DETALHADO DE CAIXAS
        // ==========================================
        const sheet = workbook.addWorksheet('Ranking de Caixas');
        sheet.columns = [
            { header: 'RANKING', key: 'pos', width: 12 },
            { header: 'MODELO DA CAIXA', key: 'modelo', width: 32 },
            { header: 'TIPO', key: 'tipoCaixa', width: 16 },
            { header: 'MATERIAL', key: 'material', width: 18 },
            { header: 'PERSONALIZAÇÃO', key: 'personalizacao', width: 20 },
            { header: 'QUANTIDADE', key: 'quantidade', width: 16 },
            { header: '% DO TOTAL', key: 'pct', width: 15 }
        ];

        sheet.insertRow(1, []);
        sheet.mergeCells('A1:G1');
        const tituloCell = sheet.getCell('A1');
        tituloCell.value = `RANKING DE CAIXAS ENTREGUES (${periodoTexto})`;
        tituloCell.font = { bold: true, size: 13, color: { argb: 'FF0D5749' } };
        tituloCell.alignment = { horizontal: 'center', vertical: 'middle' };
        tituloCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4F7F6' } };
        sheet.getRow(1).height = 30;

        sheet.getRow(2).eachCell(cell => {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0D5749' } };
            cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
        });
        sheet.getRow(2).height = 22;

        ranking.forEach((item, idx) => {
            const row = sheet.addRow({
                pos: `${idx + 1}º`,
                modelo: item.modelo,
                tipoCaixa: item.tipoCaixa,
                material: item.material,
                personalizacao: item.personalizacao,
                quantidade: item.quantidade,
                pct: totalGeral > 0 ? item.quantidade / totalGeral : 0
            });
            row.getCell('pos').alignment = { horizontal: 'center', vertical: 'middle' };
            row.getCell('tipoCaixa').alignment = { horizontal: 'center', vertical: 'middle' };
            row.getCell('material').alignment = { horizontal: 'center', vertical: 'middle' };
            row.getCell('personalizacao').alignment = { horizontal: 'center', vertical: 'middle' };
            row.getCell('quantidade').numFmt = '#,##0';
            row.getCell('quantidade').alignment = { horizontal: 'center', vertical: 'middle' };
            row.getCell('pct').numFmt = '0.00%';
            row.getCell('pct').alignment = { horizontal: 'center', vertical: 'middle' };
        });

        const totalRow = sheet.addRow({
            pos: '',
            modelo: 'TOTAL GERAL',
            tipoCaixa: '',
            material: '',
            personalizacao: '',
            quantidade: totalGeral,
            pct: 1
        });
        totalRow.eachCell(cell => {
            cell.font = { bold: true, color: { argb: 'FF0D5749' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8F5E9' } };
        });
        totalRow.getCell('quantidade').numFmt = '#,##0';
        totalRow.getCell('quantidade').alignment = { horizontal: 'center', vertical: 'middle' };
        totalRow.getCell('pct').numFmt = '0.00%';
        totalRow.getCell('pct').alignment = { horizontal: 'center', vertical: 'middle' };

        sheet.eachRow(row => {
            row.eachCell(cell => {
                cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
            });
        });

        // ==========================================
        // ABA 2: RESUMO CONSOLIDADO (TIPO / MATERIAL / PERSONALIZAÇÃO / MODELO)
        // ==========================================
        const sheetResumo = workbook.addWorksheet('Resumo Geral');
        sheetResumo.columns = [
            { width: 32 },
            { width: 16 },
            { width: 15 }
        ];

        const adicionarBlocoResumo = (tituloBloco, entradas) => {
            const rTit = sheetResumo.addRow([tituloBloco, 'QUANTIDADE', '% DO TOTAL']);
            rTit.eachCell(cell => {
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0D5749' } };
                cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
                cell.alignment = { horizontal: 'center', vertical: 'middle' };
                cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
            });

            entradas.sort((a, b) => b[1] - a[1]).forEach(([label, qtd]) => {
                const r = sheetResumo.addRow([label, qtd, totalGeral > 0 ? qtd / totalGeral : 0]);
                r.getCell(2).numFmt = '#,##0';
                r.getCell(2).alignment = { horizontal: 'center' };
                r.getCell(3).numFmt = '0.00%';
                r.getCell(3).alignment = { horizontal: 'center' };
                r.eachCell(cell => {
                    cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
                });
            });
            sheetResumo.addRow([]);
        };

        adicionarBlocoResumo('TOTAL POR TIPO', Array.from(mapaTipoCaixa.entries()));
        adicionarBlocoResumo('TOTAL POR MATERIAL', Array.from(mapaMaterial.entries()));
        adicionarBlocoResumo('TOTAL POR PERSONALIZAÇÃO', Array.from(mapaPersonalizacao.entries()));
        adicionarBlocoResumo(
            'RANKING CONSOLIDADO POR MODELO',
            Array.from(mapaModelos.values()).map(m => [m.modelo, m.quantidade])
        );

        const dataHoje = new Date().toLocaleDateString('pt-BR').replace(/\//g, '-');
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=Ranking_Caixas_${dataHoje}.xlsx`);

        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        console.error('[ERRO EXPORTAR RANKING CAIXAS]', err);
        res.status(500).send('Erro ao gerar relatório de ranking de caixas.');
    }
});

//EXPORTAR CADERNO ENTREGAS PARA MOTORISTAS (PDF)
router.get("/caderno-entregas/pdf/:id", async (req, res) => {
    if (!req.session.user) return res.redirect("/login");

    const { id } = req.params;

    try {
        const [cadernoRows] = await db.promise().query(`
            SELECT c.*, v.modelo as veiculo_modelo 
            FROM caderno_entregas c
            LEFT JOIN veiculos v ON c.veiculo_id = v.id
            WHERE c.id = ?
        `, [id]);

        if (cadernoRows.length === 0) {
            return res.status(404).send("Caderno não encontrado.");
        }

        const caderno = cadernoRows[0];

        const [itens] = await db.promise().query(`
            SELECT i.*, ch.coordenadas, ch.cidade 
            FROM caderno_entregas_itens i
            LEFT JOIN clientes_historico ch ON i.local_entrega = ch.nome
            WHERE i.caderno_id = ? 
            ORDER BY i.id ASC
        `, [id]);

        const PDFDocument = require('pdfkit');
        const axios = require('axios');
        const fs = require('fs');
        const path = require('path');

        let linkRotaCompleta = "#";
        if (itens.length > 0) {
            linkRotaCompleta = `https://ecoflow.seteumdev.com.br/caderno-entregas/iniciar-rota/${id}`;
        }

        function extrairTamanhoDoItem(texto = '') {
            const item = String(texto).toUpperCase();
            const match = item.match(/\b(N\d{1,3}|PP\d*|P\d*|M\d*|G\d*|GG|C\d+|A\d+|L\d+|\d+\s*CM|\d+\s*MM|\d+)\b/);
            return match ? match[0].replace(/\s+/g, '') : '';
        }

        function pesoTamanho(tamanho = '') {
            const t = String(tamanho).toUpperCase().replace(/\s+/g, '');
            const ordemLetras = {
                'MINI': 1, 'PP': 2, 'PP1': 3, 'PP2': 4, 'PP3': 5,
                'P': 10, 'M': 20, 'G': 30, 'GG': 40
            };

            if (ordemLetras[t]) return ordemLetras[t];

            const numero = t.match(/\d+/);
            if (numero) return parseInt(numero[0], 10);

            return 9999;
        }

        function organizarItensPorTamanho(itensPedido = '') {
            if (!itensPedido || String(itensPedido).trim() === '') {
                return ['-'];
            }

            let texto = String(itensPedido)
                .replace(/\r/g, '')
                .replace(/\n+/g, ';')
                .replace(/\s+\+\s+/g, ';')
                .replace(/\s+\/\s+/g, ';')
                .replace(/\s*\|\s*/g, ';');

            texto = texto.replace(/,\s*(?=(CX|CAIXA|PIZZA|N\d{1,3}|PP|P\b|M\b|G\b|GG\b|RETANGULAR|QUADRADA|SMART|OITAVADA))/gi, ';');

            const lista = texto
                .split(';')
                .map(item => item.trim())
                .filter(Boolean);

            return lista.sort((a, b) => {
                const tamanhoA = extrairTamanhoDoItem(a);
                const tamanhoB = extrairTamanhoDoItem(b);

                const pesoA = pesoTamanho(tamanhoA);
                const pesoB = pesoTamanho(tamanhoB);

                if (pesoA !== pesoB) return pesoA - pesoB;
                return a.localeCompare(b, 'pt-BR');
            });
        }

        function desenharCamposRecebimento(doc, x, y) {
            doc.font('Helvetica-Bold')
                .fontSize(6.8)
                .fillColor('#333333');

            doc.text('Dinheiro [   ]', x + 42, y, { lineBreak: false });
            doc.text('Pix [   ]', x + 100, y, { lineBreak: false });
            doc.text('Cartão [   ]', x + 138, y, { lineBreak: false });
        }

        const doc = new PDFDocument({ margin: 40, size: 'A4' });

        const dataGerado = new Date().toLocaleDateString('pt-BR').replace(/\//g, '-');

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename=caderno(${dataGerado}).pdf`);
        doc.pipe(res);

        doc.rect(0, 0, 600, 15).fill('#0D5749');

        const logoPath = path.join(process.cwd(), 'public', 'img', 'logo-ecocaixas.png');
        let titleX = 40;

        if (fs.existsSync(logoPath)) {
            doc.image(logoPath, 40, 25, { width: 110 });
            titleX = 170;
        }

        doc.fillColor('#222222')
            .font('Helvetica-Bold')
            .fontSize(14)
            .text('MANIFESTO DE CARGA E ROTAS', titleX, 35);

        doc.font('Helvetica-Bold')
            .fontSize(9.5)
            .fillColor('#333333');

        let infoY = 58;
        const colLabelX = titleX;
        const colValueX = titleX + 65;

        doc.text('Motorista:', colLabelX, infoY);
        doc.font('Helvetica').fillColor('#555555').text((caderno.motorista || '').toUpperCase(), colValueX, infoY);
        infoY += 14;

        doc.font('Helvetica-Bold').fillColor('#333333').text('Ajudante:', colLabelX, infoY);
        doc.font('Helvetica').fillColor('#555555').text((caderno.ajudante || 'SEM AJUDANTE').toUpperCase(), colValueX, infoY);
        infoY += 14;

        doc.font('Helvetica-Bold').fillColor('#333333').text('Veículo:', colLabelX, infoY);
        doc.font('Helvetica').fillColor('#555555').text((caderno.veiculo_modelo || 'NÃO INFORMADO').toUpperCase(), colValueX, infoY);
        infoY += 16;

        doc.font('Helvetica-Oblique').fontSize(8).fillColor('#888888').text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, colLabelX, infoY);

        if (itens && itens.length > 0) {
            try {
                const qrUrlGeral = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(linkRotaCompleta)}`;
                const responseGeral = await axios.get(qrUrlGeral, { responseType: 'arraybuffer' });
                const qrBufferGeral = Buffer.from(responseGeral.data, 'binary');

                doc.image(qrBufferGeral, 445, 25, { width: 110, height: 110 });

                doc.font('Helvetica-Bold')
                    .fontSize(7.5)
                    .fillColor('#0D5749')
                    .text('ROTA COMPLETA NO MAPS (GPS)', 435, 140, { width: 130, align: 'center' });
            } catch (errQrGeral) {
                console.error("[Erro] Falha ao injetar QR Code Geral no PDF:", errQrGeral.mensagem);
            }
        }

        doc.rect(40, 155, 515, 30).fill('#FFF5F5');
        doc.lineWidth(1).strokeColor('#F5B7B7').rect(40, 155, 515, 30).stroke();

        doc.fillColor('#D32F2F')
            .font('Helvetica-Bold')
            .fontSize(9.5)
            .text('ORDEM DE CARREGAMENTO: CARREGUE O VEÍCULO DO ÚLTIMO PARA O PRIMEIRO ITEM', 45, 165, { align: 'center', width: 505 });

        doc.moveTo(40, 200).lineTo(555, 200).stroke('#dddddd');

        doc.fillColor('#0D5749')
            .font('Helvetica-Bold')
            .fontSize(13)
            .text('RELAÇÃO ORDENADA DE ENTREGAS', 40, 212);

        let yPosition = 237;

        for (let i = 0; i < itens.length; i++) {
            const item = itens[i];
            const itensOrganizados = organizarItensPorTamanho(item.itens_pedido);

            const alturaLinhaItem = 11;
            const alturaItens = Math.max(14, itensOrganizados.length * alturaLinhaItem);

            const qtdY = yPosition + 43 + alturaItens;
            const idY = qtdY + 30;

            const boxHeight = Math.max(108, idY - yPosition + 22);

            if (yPosition + boxHeight > doc.page.height - 45) {
                doc.addPage();
                doc.rect(0, 0, 600, 12).fill('#0D5749');
                yPosition = 40;
            }

            const itensStartY = yPosition + 35;
            const qtdStartY = yPosition + 43 + alturaItens;
            const idStartY = qtdStartY + 30;

            doc.rect(40, yPosition, 515, boxHeight).stroke('#e5e5e5');

            const cidadeFormatada = item.cidade && item.cidade.trim() !== '' ? ` (${item.cidade.trim().toUpperCase()})` : '';
            const nomeClienteFinal = `${(item.local_entrega || '').toUpperCase()}${cidadeFormatada}`;

            doc.fillColor('#111111')
                .font('Helvetica-Bold')
                .fontSize(11)
                .text(`[   ]  ${i + 1}. ${nomeClienteFinal}`, 55, yPosition + 15, {
                    width: 390,
                    lineBreak: false
                });

            doc.font('Helvetica-Bold')
                .fontSize(9)
                .fillColor('#444444')
                .text('Itens:', 55, itensStartY);

            doc.font('Helvetica')
                .fontSize(8.7)
                .fillColor('#333333');

            itensOrganizados.forEach((linha, index) => {
                doc.text(`• ${linha}`, 90, itensStartY + (index * alturaLinhaItem), {
                    width: 330,
                    lineBreak: false
                });
            });

            doc.font('Helvetica-Bold')
                .fontSize(9)
                .fillColor('#444444')
                .text('Qtd Total:', 55, qtdStartY);

            doc.font('Helvetica')
                .fillColor('#333333')
                .text((item.quantidade || '-'), 110, qtdStartY);

            if (item.valor_aberto && parseFloat(item.valor_aberto) > 0) {
                const valorFormatado = parseFloat(item.valor_aberto).toLocaleString('pt-BR', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                });

                doc.font('Helvetica-Bold')
                    .fontSize(9)
                    .fillColor('#444444')
                    .text('A Receber:', 145, qtdStartY);

                doc.font('Helvetica-Bold')
                    .fontSize(9)
                    .fillColor('#0D5749')
                    .text(`R$ ${valorFormatado}`, 202, qtdStartY);

                desenharCamposRecebimento(doc, 270, qtdStartY + 1);
            }

            doc.font('Helvetica')
                .fontSize(8)
                .fillColor('#999999')
                .text(`ID Registo: #${item.id}  |  Manifesto Base: #${id}`, 55, idStartY);

            const searchBaseUrl = "https://www" + ".google.com/maps/search/?api=1&query=";
            const targetLink = (item.coordenadas && item.coordenadas.trim() !== '')
                ? searchBaseUrl + encodeURIComponent(item.coordenadas.trim().replace(/\s/g, ''))
                : item.link_endereco;

            if (targetLink) {
                doc.font('Helvetica-Bold')
                    .fontSize(8)
                    .fillColor('#0D5749')
                    .text('Endereço ->', 385, yPosition + 45);

                try {
                    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(targetLink)}`;
                    const response = await axios.get(qrUrl, { responseType: 'arraybuffer' });
                    const qrBuffer = Buffer.from(response.data, 'binary');

                    doc.image(qrBuffer, 470, yPosition + 12, {
                        width: 70,
                        height: 70
                    });
                } catch (errorQr) {
                    console.error("Falha ao injetar QR Code individual no PDF:", errorQr.mensagem);
                    doc.fillColor('#dc3545')
                        .fontSize(8)
                        .text('[Erro QR Code]', 430, yPosition + 32);
                }
            } else {
                doc.font('Helvetica-Oblique')
                    .fontSize(8.5)
                    .fillColor('#999999')
                    .text('Nenhum link ou rota GPS associada a este destino.', 55, idStartY, {
                        align: 'right',
                        width: 490
                    });
            }

            yPosition += boxHeight + 15;
        }

        doc.end();

    } catch (error) {
        console.error('[ERRO PDF MANIFESTO]', error);
        if (!res.headersSent) {
            res.status(500).send('Erro crítico interno ao processar o PDF de impressão. Verifique os logs.');
        }
    }
});

//ATUALIZAR COORDENADAS DAS CIDADES
router.get("/caderno-entregas/migrar-coordenadas", async (req, res) => {
    if (!req.session.user) return res.redirect("/login");

    try {
        const [clientes] = await db.promise().query(`
            SELECT nome, link_endereco, coordenadas 
            FROM clientes_historico 
            WHERE link_endereco IS NOT NULL 
              AND link_endereco != '' 
              AND (coordenadas IS NULL OR coordenadas = '' OR cidade IS NULL OR cidade = '')
        `);

        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Accel-Buffering', 'no');
        res.setHeader('Connection', 'keep-alive');

        if (clientes.length === 0) {
            return res.send(`
                <div style="font-family: sans-serif; text-align: center; padding: 20px;">
                    <h3 style="color: #0D5749;">Tudo pronto!</h3>
                    <p>Não há clientes precisando de atualização de GPS ou Cidade.</p>
                </div>
            `);
        }

        res.write(' '.repeat(1024));

        res.write(`
            <style>
                body { font-family: 'Segoe UI', sans-serif; font-size: 14px; color: #333; padding: 10px; margin: 0; background: #f8f9fa; }
                .linha { margin: 5px 0; padding: 8px; border-radius: 4px; border-left: 4px solid #ccc; background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,0.05); }
                .sucesso { border-left-color: #198754; }
                .aviso { border-left-color: #ffc107; }
                .erro { border-left-color: #dc3545; }
            </style>
            <h3>Sincronizando cidades e coordenadas de ${clientes.length} clientes...</h3>
            <p>Por favor, não feche o modal até a conclusão.</p>
            <hr style="border: 1px solid #ddd;">
        `);

        let atualizados = 0;

        for (let c of clientes) {
            try {
                let coordCli = c.coordenadas;
                let atualizouAlgo = false;

                if (!coordCli || coordCli.trim() === '') {
                    const localizacaoResolvida = await obterLocalizacao(c.nome, c.link_endereco);
                    if (localizacaoResolvida && /^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(localizacaoResolvida.trim())) {
                        coordCli = localizacaoResolvida.trim();
                        atualizouAlgo = true;
                    }
                }

                if (coordCli && coordCli.trim() !== '') {
                    const cidade = await obterCidadeDasCoordenadas(coordCli);

                    await db.promise().query(
                        "UPDATE clientes_historico SET coordenadas = ?, cidade = ? WHERE nome = ?",
                        [coordCli, cidade || null, c.nome]
                    );

                    atualizados++;
                    res.write(`<div class="linha sucesso">✅ <b>${c.nome}:</b> GPS: ${coordCli} | Cidade: <b>${cidade || 'Não localizada'}</b></div>`);
                } else {
                    res.write(`<div class="linha aviso">⚠️ <b>${c.nome}:</b> Coordenada não encontrada.</div>`);
                }
            } catch (err) {
                res.write(`<div class="linha erro">❌ <b>Erro em ${c.nome}:</b> ${err.mensagem}</div>`);
            }

            res.write(`<script>window.scrollTo(0, document.body.scrollHeight);</script>`);
            await new Promise(resolve => setTimeout(resolve, 1500));
        }

        res.write(`
            <hr style="border: 1px solid #ddd;">
            <div style="text-align: center; padding: 20px 0;">
                <h4 style="color: #0D5749; margin-bottom: 5px;">Sincronização Concluída!</h4>
                <p><b>${atualizados}</b> clientes foram updated com sucesso.</p>
            </div>
            <script>window.scrollTo(0, document.body.scrollHeight);</script>
        `);
        res.end();

    } catch (error) {
        console.error("[ERRO NA MIGRAÇÃO]:", error);
        if (!res.headersSent) res.status(500).send("Erro interno ao tentar rodar a migração.");
    }
});

// =========================================================================
// ROTA POST: LER PDF(S) DE PROPOSTA/PEDIDO OMIE PARA PREENCHIMENTO DO CADERNO
// =========================================================================
// =========================================================================
// ROTA POST: LER PDF(S) DE PROPOSTA/PEDIDO OMIE PARA PREENCHIMENTO DO CADERNO
// =========================================================================
router.post("/caderno-entregas/ler-pdf", uploadPdfMemoria.array("pdfs", 20), async (req, res) => {
    if (!req.session.user) return res.status(401).json({ success: false, message: "Não autorizado." });
    if (!req.files || req.files.length === 0) {
        return res.status(400).json({ success: false, message: "Nenhum arquivo PDF enviado." });
    }

    const normalizar = (str) =>
        String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

    const parseNumeroBr = (str) => {
        const limpo = String(str || '').replace(/\./g, '').replace(',', '.');
        const num = parseFloat(limpo);
        return isNaN(num) ? 0 : num;
    };

    // =====================================================================
    // MATCHING POR SIMILARIDADE: CLIENTES (clientes_historico)
    // =====================================================================
    const STOPWORDS_CLIENTE = new Set([
        'DE', 'DA', 'DO', 'DOS', 'DAS', 'E', 'EM', 'NO', 'NA',
        'LTDA', 'ME', 'EPP', 'EIRELI', 'SA', 'S/A', 'CIA', 'IND', 'COM', 'SERV', 'SERVICOS', 'INDUSTRIA'
    ]);
    const GENERICOS_CLIENTE = new Set([
        'PIZZA', 'PIZZARIA', 'PIZZAS', 'RESTAURANTE', 'LANCHONETE', 'LANCHES',
        'HAMBURGUERIA', 'HAMBURGUER', 'HAMBURGER', 'BURGUER', 'BURGER',
        'DOCERIA', 'CONFEITARIA', 'PADARIA', 'PANIFICADORA', 'ESFIHARIA',
        'DELIVERY', 'EXPRESS', 'GOURMET', 'FOOD', 'BAR', 'CAFE', 'LOJA',
        'MERCADO', 'SUPERMERCADO', 'COMERCIO', 'ALIMENTOS', 'DISTRIBUIDORA',
        'SALGADOS', 'SALGADERIA', 'PASTELARIA', 'ACAI', 'SORVETERIA', 'MASSAS',
        'PLASTICOS', 'PLASTICO', 'EMBALAGENS', 'EMBALAGEM', 'PVC', 'SOLUCOES', 'PRODUTOS'
    ]);

    const prepararCliente = (nome) => {
        const base = normalizar(nome).replace(/[^A-Z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
        const palavras = base.split(' ').filter(w => w.length > 0 && !STOPWORDS_CLIENTE.has(w));
        const distintivas = palavras.filter(w => !GENERICOS_CLIENTE.has(w));
        const genericas = palavras.filter(w => GENERICOS_CLIENTE.has(w));
        const compactoFull = palavras.join('');
        const compactoDist = distintivas.length > 0 ? distintivas.join('') : compactoFull;
        return { base, palavras, distintivas, genericas, compactoFull, compactoDist };
    };

    const tokensSemelhantes = (a, b) => {
        if (a === b) return true;
        if (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a))) return true;
        if (a.length >= 5 && b.length >= 5 && Math.abs(a.length - b.length) <= 1) {
            let i = 0, j = 0, diffs = 0;
            while (i < a.length && j < b.length) {
                if (a[i] === b[j]) { i++; j++; }
                else {
                    diffs++;
                    if (diffs > 1) return false;
                    if (a.length > b.length) i++;
                    else if (b.length > a.length) j++;
                    else { i++; j++; }
                }
            }
            return (diffs + (a.length - i) + (b.length - j)) <= 1;
        }
        return false;
    };

    const encontrarMelhorCliente = (clientePdf, clientesPreparados) => {
        if (!clientePdf) return null;
        const pdfCli = prepararCliente(clientePdf);

        // 1. Match exato normalizado ou exato ignorando espaços (ex: NOVAFORMA <-> NOVA FORMA)
        const exato = clientesPreparados.find(c => c.info.base === pdfCli.base);
        if (exato) return exato.raw;

        if (pdfCli.compactoFull.length >= 4) {
            const exatoCompacto = clientesPreparados.find(c => c.info.compactoFull === pdfCli.compactoFull);
            if (exatoCompacto) return exatoCompacto.raw;
        }

        if (pdfCli.compactoDist.length >= 4) {
            const exatoDist = clientesPreparados.find(c => c.info.compactoDist === pdfCli.compactoDist);
            if (exatoDist) return exatoDist.raw;
        }

        let melhor = null;
        let melhorScore = 0;

        for (const cand of clientesPreparados) {
            const dbCli = cand.info;
            let score = 0;

            // 2. Comparação sem espaços (cobre nomes colados/separados + razão social extra)
            const cPdf = pdfCli.compactoDist;
            const cDb = dbCli.compactoDist;
            if (cPdf.length >= 5 && cDb.length >= 5) {
                const minLen = Math.min(cPdf.length, cDb.length);
                const maxLen = Math.max(cPdf.length, cDb.length);
                const ratio = minLen / maxLen;

                if (cPdf === cDb) {
                    score = Math.max(score, 1.8);
                } else if (minLen >= 6 && (cPdf.startsWith(cDb) || cDb.startsWith(cPdf))) {
                    score = Math.max(score, 0.75 + 0.25 * ratio);
                } else if (minLen >= 7 && (cPdf.includes(cDb) || cDb.includes(cPdf))) {
                    score = Math.max(score, 0.65 + 0.25 * ratio);
                }
            }

            // 3. Comparação por palavras distintivas
            if (pdfCli.distintivas.length > 0 && dbCli.distintivas.length > 0) {
                let hitsPdf = 0;
                for (const p of pdfCli.distintivas) {
                    if (dbCli.distintivas.some(d => tokensSemelhantes(p, d))) hitsPdf++;
                }
                let hitsDb = 0;
                for (const d of dbCli.distintivas) {
                    if (pdfCli.distintivas.some(p => tokensSemelhantes(d, p))) hitsDb++;
                }

                if (hitsPdf > 0 && hitsDb > 0) {
                    const falsoPositivoParcial = (pdfCli.distintivas.length >= 2 && dbCli.distintivas.length >= 2 && hitsPdf === 1 && hitsDb === 1);
                    if (!falsoPositivoParcial) {
                        const covPdf = hitsPdf / pdfCli.distintivas.length;
                        const covDb = hitsDb / dbCli.distintivas.length;
                        let tokScore = (covPdf * 0.55) + (covDb * 0.45);

                        if (pdfCli.genericas.length > 0 && dbCli.genericas.length > 0) {
                            const hitGen = pdfCli.genericas.some(g => dbCli.genericas.some(dg => tokensSemelhantes(g, dg)));
                            if (hitGen) tokScore += 0.1;
                        }

                        if (dbCli.base.includes(pdfCli.base) || pdfCli.base.includes(dbCli.base)) {
                            tokScore += 0.15;
                        }

                        score = Math.max(score, tokScore);
                    }
                }
            } else if (pdfCli.base.length >= 4 && (dbCli.base.includes(pdfCli.base) || pdfCli.base.includes(dbCli.base))) {
                score = Math.max(score, 0.7);
            }

            if (score > melhorScore) {
                melhorScore = score;
                melhor = cand.raw;
            }
        }

        return (melhor && melhorScore >= 0.65) ? melhor : null;
    };

    // =====================================================================
    // MATCHING POR SIMILARIDADE: ITENS DO CATÁLOGO (itens_catalogo)
    // =====================================================================
    const STOPWORDS_CATALOGO = new Set([
        'CX', 'CAIXA', 'CAIXAS', 'DE', 'DA', 'DO', 'PARA', 'COM', 'PIZZA', 'PIZZAS', 'UN', 'UNIDADE', 'CONJUGADA', 'CONJUGADO'
    ]);

    const MAPA_SINONIMOS_ITEM = {
        OITAVADA: 'OTV', OITAVADO: 'OTV', OITAVADAS: 'OTV', OIT: 'OTV', OTV: 'OTV',
        RETANGULAR: 'RETANGULAR', RET: 'RETANGULAR', RETANG: 'RETANGULAR',
        QUADRADA: 'QUADRADA', QUAD: 'QUADRADA',
        SMART: 'SMART', SMT: 'SMART',
        MALETA: 'MALETA', MAL: 'MALETA',
        ALCA: 'ALCA',
        BOLO: 'BOLO', BOLOS: 'BOLO',
        BALDE: 'BALDE', BALDES: 'BALDE',
        CALZONE: 'CALZONE', CALZONES: 'CALZONE',
        COMBO: 'COMBO', COMBOS: 'COMBO',
        FATIA: 'FATIA', FATIAS: 'FATIA',
        STUFFED: 'STUFFED',
        METRO: 'METRO',
        CESTA: 'CESTA', BASICA: 'BASICA',
        ORBI: 'ORBI',
        BIG: 'BIG',
        PERSONALIZADA: 'PERSONALIZADA', PERSONALIZADO: 'PERSONALIZADA', PERSONALIZADAS: 'PERSONALIZADA',
        PERSONALIZACAO: 'PERSONALIZADA', PERSON: 'PERSONALIZADA', PERS: 'PERSONALIZADA',
        IMPRESSA: 'PERSONALIZADA', IMPRESSO: 'PERSONALIZADA',
        LISA: 'LISA', LISO: 'LISA', LISAS: 'LISA',
        OFFSET: 'OFFSET',
        BRANCA: 'BRANCA', BRANCO: 'BRANCA', BRANCAS: 'BRANCA', BR: 'BRANCA', BCA: 'BRANCA', BRA: 'BRANCA',
        PARDA: 'PARDA', PARDO: 'PARDA', PARDAS: 'PARDA', PDA: 'PARDA', KRAFT: 'PARDA',
        SEPARADA: 'SEPARADA', SEPARADO: 'SEPARADA', SEPARADAS: 'SEPARADA', SEP: 'SEPARADA'
    };

    const PADROES_TAMANHO = [
        /\b(N(?:20|25|26|30|35|36|40|45|\d{2,3}))\b/,
        /\b(\d{4,6})\b/,                          // Códigos ORBI: 2670, 15613, 21887...
        /\b(\d+(?:,\d+)?L)\b/,                    // 1,5L, 1L
        /\b(PP[1-3])\b/,                          // PP1, PP2, PP3
        /\b(PP|GG|MINI)\b/,                       // PP, GG, MINI
        /\b([ABCG]\d)\b/,                         // A1, B1-B4, C1/C4/C5, G1/G3-G7
        /\b(L[1-2])\b/,                           // L1, L2
        /\b(0[1-5])\b/,                           // 01, 03, 04, 05
        /\b(E1)\b/,                               // E1
        /\b(\d+CM|\d+MM)\b/,                      // 70CM
        /\b([PMGC])\b/                            // P, M, G, C (Maleta C)
    ];

    const TAMANHOS_PIZZA_CM = new Set(['20CM', '25CM', '26CM', '30CM', '35CM', '36CM', '40CM', '45CM']);

    const extrairTamanhoItem = (semCoresClean) => {
        // Desempate específico para CX 70CM E1 70 cm vs CX 70CM E1 E1
        if (/\b70CM\b/.test(semCoresClean) && /\bE1\b/.test(semCoresClean)) {
            const qtdE1 = (semCoresClean.match(/\bE1\b/g) || []).length;
            const qtd70 = (semCoresClean.match(/\b70CM\b/g) || []).length;
            if (qtdE1 >= 2) return 'E1';
            if (qtd70 >= 2) return '70CM';
            return '70CM';
        }

        for (const regex of PADROES_TAMANHO) {
            const m = semCoresClean.match(regex);
            if (m) {
                const val = m[1].replace(/\s+/g, '');
                if (TAMANHOS_PIZZA_CM.has(val)) {
                    return 'N' + val.replace('CM', '');
                }
                return val;
            }
        }
        return null;
    };

    const prepararItem = (texto) => {
        const base = normalizar(texto)
            .replace(/\b(PERSON|PERS|OIT|RET|QUAD|SEP|CONJ|CX|MAL)\./g, '$1 ')
            .replace(/OFF\s*-\s*SET|OFF\s+SET/g, 'OFFSET')
            .replace(/(\d)\.(\d)\s*L\b/g, '$1,$2L')
            .replace(/(\d+(?:,\d+)?)\s+L\b/g, '$1L')
            .replace(/(\d+)\s+CM\b/g, '$1CM')
            .replace(/(\d+)\s+MM\b/g, '$1MM');

        const isOffset = /\bOFFSET\b/.test(base);
        const temCores = /\b\d+\s*COR(ES)?\b/.test(base);

        let personalizacao = null;
        if (isOffset) personalizacao = 'OFFSET';
        else if (/\b(PERSONALIZAD[AO]S?|PERSONALIZACAO|PERSON|PERS|IMPRESS[AO]S?)\b/.test(base) || temCores) {
            personalizacao = 'PERSONALIZADA';
        } else if (/\bLIS[AO]S?\b/.test(base)) {
            personalizacao = 'LISA';
        }

        let material = null;
        if (isOffset) material = 'BRANCA';
        else if (/\b(BRANC[AO]S?|BR|BCA|BRA)\b/.test(base)) material = 'BRANCA';
        else if (/\b(PARD[AO]S?|PDA|KRAFT)\b/.test(base)) material = 'PARDA';

        const separada = /\b(SEPARAD[AO]S?|SEP)\b/.test(base);

        const semCores = base
            .replace(/\bCOM\s+\d+\s*COR(ES)?\b/g, ' ')
            .replace(/\b\d+\s*COR(ES)?\b/g, ' ')
            .replace(/[^A-Z0-9,\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

        // Colapsa prefixos duplicados: "MALETA G G1" -> "MALETA G1", "MALETA C C" -> "MALETA C", "L L1" -> "L1"
        const semCoresClean = semCores.replace(/\b([ABCGL])\s+(\1\d*)\b/g, '$2');

        const tamanho = extrairTamanhoItem(semCoresClean);

        const tokens = new Set();
        semCoresClean.split(/\s+/).forEach(w => {
            if (!w) return;
            const canon = MAPA_SINONIMOS_ITEM[w] || w;
            if (!STOPWORDS_CATALOGO.has(canon)) {
                tokens.add(canon);
            }
        });

        if (material) tokens.add(material);
        if (personalizacao) tokens.add(personalizacao);
        if (tamanho) tokens.add(tamanho);
        if (separada) tokens.add('SEPARADA');

        // Remove o token sobressalente no par 70CM / E1 após desempate
        if (tamanho === '70CM' && /\b70CM\b/.test(base) && /\bE1\b/.test(base)) {
            tokens.delete('E1');
        } else if (tamanho === 'E1' && /\b70CM\b/.test(base) && /\bE1\b/.test(base)) {
            tokens.delete('70CM');
        }

        const atributosFixos = new Set([tamanho, material, personalizacao, separada ? 'SEPARADA' : null].filter(Boolean));
        const modelTokens = new Set([...tokens].filter(t => !atributosFixos.has(t)));

        return {
            nomeOriginal: texto,
            base,
            tamanho,
            material,
            personalizacao,
            separada,
            tokens,
            modelTokens
        };
    };

    const encontrarMelhorItemCatalogo = (descricaoPdf, catalogoPreparado) => {
        const pdfInfo = prepararItem(descricaoPdf);

        const exato = catalogoPreparado.find(c => c.base === pdfInfo.base);
        if (exato) return exato.nomeOriginal;

        let melhor = null;
        let melhorScore = 0;

        for (const cat of catalogoPreparado) {
            if (pdfInfo.tamanho && cat.tamanho && pdfInfo.tamanho !== cat.tamanho) continue;
            if (pdfInfo.material && cat.material && pdfInfo.material !== cat.material) continue;
            if (pdfInfo.personalizacao && cat.personalizacao && pdfInfo.personalizacao !== cat.personalizacao) continue;
            if (pdfInfo.separada !== cat.separada) continue;

            if (pdfInfo.modelTokens.size > 0 && cat.modelTokens.size > 0) {
                const temModeloEmComum = [...pdfInfo.modelTokens].some(t => cat.modelTokens.has(t));
                if (!temModeloEmComum) continue;
            }

            let intersecao = 0;
            pdfInfo.tokens.forEach(t => { if (cat.tokens.has(t)) intersecao++; });
            if (intersecao === 0) continue;

            let score = (2 * intersecao) / (pdfInfo.tokens.size + cat.tokens.size);

            if (pdfInfo.tamanho && cat.tamanho && pdfInfo.tamanho === cat.tamanho) score += 0.25;
            if (pdfInfo.material && cat.material && pdfInfo.material === cat.material) score += 0.1;
            if (pdfInfo.personalizacao && cat.personalizacao && pdfInfo.personalizacao === cat.personalizacao) score += 0.1;
            if ((pdfInfo.tamanho && !cat.tamanho) || (!pdfInfo.tamanho && cat.tamanho)) score -= 0.45;

            if (score > melhorScore) {
                melhorScore = score;
                melhor = cat;
            }
        }

        return (melhor && melhorScore >= 0.5) ? melhor.nomeOriginal : descricaoPdf;
    };
    try {
        const [clientesDB] = await db.promise().query("SELECT nome, link_endereco, coordenadas FROM clientes_historico");
        const clientesPreparados = clientesDB
            .filter(c => c.nome && c.nome.trim() !== '')
            .map(c => ({ raw: c, info: prepararCliente(c.nome) }));

        const [catalogoDB] = await db.promise().query("SELECT nome FROM itens_catalogo");
        const catalogoPreparado = catalogoDB
            .filter(i => i.nome && i.nome.trim() !== '')
            .map(i => prepararItem(i.nome.trim()));

        const pedidosExtraidos = [];

        for (const file of req.files) {
            const textoBruto = await extrairTextoPdf(file.buffer);
            const texto = textoBruto.replace(/\r/g, '');

            // 1. Número da Proposta/Pedido
            const matchNum = texto.match(/(?:Proposta|Pedido)\s*N[º°o]?\s*(\d+(?:\/\d+)?)/i);
            const numeroProposta = matchNum ? matchNum[1] : null;

            // 2. Cliente (linha logo abaixo de "Informações do Cliente") + match por similaridade
            let clienteNomePdf = '';
            const matchCli = texto.match(/Informa[cç][oõ]es do Cliente\s*\n+\s*([^\n]+)/i);
            if (matchCli) {
                clienteNomePdf = matchCli[1]
                    .replace(/\s*(Endere[cç]o|Contato|CPF|CNPJ)\s*:.*$/i, '')
                    .trim();
            }

            const clienteMatch = encontrarMelhorCliente(clienteNomePdf, clientesPreparados);

            // 3. Valor a Receber = coluna 2 (2ª parcela) da seção Vencimentos; se não existir, fica vazio
            let valorAberto = '';
            const matchVenc = texto.match(/Vencimentos[\s\S]*?(?=Outras Informa[cç][oõ]es|Local de Entrega|Gerado em|$)/i);
            if (matchVenc) {
                const matchLinhaValor = matchVenc[0].match(/Valor(?:\s*\(R\$\))?([\s\S]*)/i);
                if (matchLinhaValor) {
                    const valoresParcelas = matchLinhaValor[1].match(/\d{1,3}(?:\.\d{3})*,\d{2}/g) || [];
                    if (valoresParcelas.length >= 2) {
                        valorAberto = valoresParcelas[1];
                    }
                }
            }

            // 4. Itens da Proposta/Pedido + Quant. (resiliente a colunas com ou sem espaço)
            const itens = [];
            const matchBloco = texto.match(/Itens\s+(?:da Proposta|do Pedido)([\s\S]*?)(?:Subtotal\s*:|Total\s*:|Vencimentos)/i);

            if (matchBloco) {
                const bloco = matchBloco[1];
                const linhas = bloco.split('\n').map(l => l.trim()).filter(Boolean);

                const UNIDADES = 'UN|CX|PC|PÇ|KG|MT|PCT|FD|RL|MIL|CT|JG|KIT';
                // Aceita código com ou sem espaço antes da descrição, e unidade colada no preço unitário
                const regexLinhaComNcm = new RegExp(
                    `^([A-Z]{2,5}\\d{2,10}|[A-Z0-9._-]{2,20})\\s*(.+?)\\s*\\d{4}\\.\\d{2}\\.\\d{2}\\s*(\\d{1,3}(?:\\.\\d{3})*(?:,\\d+)?)\\s*(?:${UNIDADES})(?=\\s|\\d|$)`,
                    'i'
                );
                const regexLinhaSemNcm = new RegExp(
                    `^([A-Z]{2,5}\\d{2,10}|[A-Z0-9._-]{2,20})\\s*(.+?)\\s+(\\d{1,3}(?:\\.\\d{3})*(?:,\\d+)?)\\s*(?:${UNIDADES})\\s*\\d{1,3}(?:\\.\\d{3})*,\\d{2,4}\\s*\\d{1,3}(?:\\.\\d{3})*,\\d{2}$`,
                    'i'
                );

                for (const linha of linhas) {
                    if (/^C[oó]digo/i.test(linha)) continue;

                    const m = linha.match(regexLinhaComNcm) || linha.match(regexLinhaSemNcm);
                    if (m) {
                        const descricaoPdf = m[2].replace(/\s+/g, ' ').trim();
                        const qtd = Math.round(parseNumeroBr(m[3]));
                        if (descricaoPdf && qtd > 0) {
                            const nomeCatalogo = encontrarMelhorItemCatalogo(descricaoPdf, catalogoPreparado);
                            itens.push({ nome: nomeCatalogo, descricaoPdf, qtd });
                        }
                    }
                }

                // Fallback caso o PDF quebre código/descrição/NCM/quantidade em linhas separadas
                if (itens.length === 0) {
                    const blocoLimpo = bloco
                        .replace(/C[oó]digo[\s\S]*?Valor\s*Total\s*\(R\$\)/i, '')
                        .replace(/\n+/g, ' ')
                        .replace(/\s+/g, ' ');

                    const regexGlobal = new RegExp(
                        `\\b(PRD[A-Z0-9._-]+|[A-Z]{2,5}\\d{3,10})\\s*(.+?)\\s*\\d{4}\\.\\d{2}\\.\\d{2}\\s*(\\d{1,3}(?:\\.\\d{3})*(?:,\\d+)?)\\s*(?:${UNIDADES})(?=\\s|\\d|$)`,
                        'gi'
                    );
                    let m;
                    while ((m = regexGlobal.exec(blocoLimpo)) !== null) {
                        const descricaoPdf = m[2].replace(/\s+/g, ' ').trim();
                        const qtd = Math.round(parseNumeroBr(m[3]));
                        if (descricaoPdf && qtd > 0) {
                            const nomeCatalogo = encontrarMelhorItemCatalogo(descricaoPdf, catalogoPreparado);
                            itens.push({ nome: nomeCatalogo, descricaoPdf, qtd });
                        }
                    }
                }
            }

            console.log(`[LER PDF CADERNO] ${file.originalname} | Cliente PDF: "${clienteNomePdf}" -> DB: "${clienteMatch ? clienteMatch.nome : 'SEM MATCH'}" | Valor Col2: "${valorAberto}" | Itens: ${itens.length}`);
            itens.forEach((it, idx) => {
                console.log(`   Item ${idx + 1}: PDF="${it.descricaoPdf}" -> Catálogo="${it.nome}" | Qtd=${it.qtd}`);
            });

            pedidosExtraidos.push({
                arquivo: file.originalname,
                proposta: numeroProposta,
                cliente: clienteMatch ? clienteMatch.nome : clienteNomePdf,
                link_endereco: clienteMatch ? (clienteMatch.link_endereco || '') : '',
                coordenadas: clienteMatch ? (clienteMatch.coordenadas || '') : '',
                valor_aberto: valorAberto,
                itens: itens.map(({ nome, qtd }) => ({ nome, qtd }))
            });
        }

        res.json({ success: true, pedidos: pedidosExtraidos });
    } catch (error) {
        console.error("[ERRO LER PDF CADERNO]:", error);
        res.status(500).json({ success: false, message: "Não foi possível ler o PDF enviado." });
    }
});

module.exports = router;