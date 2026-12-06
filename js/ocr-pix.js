// =========================================================================
// OCR DE COMPROVANTE PIX & CADASTRO MANUAL DE PAGAMENTO / CRÉDITO (v2)
// =========================================================================

function parseValorPixBR_(val) {
  if (typeof parseNumeroBR === 'function') return parseNumeroBR(val);
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const limpo = String(val || '').trim().replace(/R\$/gi, '').replace(/\s+/g, '');
  if (!limpo) return 0;
  if (limpo.includes(',')) {
    const num = parseFloat(limpo.replace(/\./g, '').replace(',', '.'));
    return isNaN(num) ? 0 : num;
  }
  const num = parseFloat(limpo);
  return isNaN(num) ? 0 : num;
}

function obterMinhasPendenciasOrdenadas_(idPreferencial) {
  if (!state.user) return [];
  const meuUid = String(state.user.id_usuario || '').trim();

  // state.participacoes vem do mais recente para o mais antigo; invertendo quita primeiro as mais antigas
  const abertas = [...(state.participacoes || [])]
    .reverse()
    .filter(p => {
      if (String(p.id_usuario || '').trim() !== meuUid) return false;
      const dev = parseValorPixBR_(p.valor_devido);
      const pag = parseValorPixBR_(p.valor_pago);
      return Number((dev - pag).toFixed(2)) > 0;
    })
    .map(p => {
      const dev = parseValorPixBR_(p.valor_devido);
      const pag = parseValorPixBR_(p.valor_pago);
      const saldo = Math.max(0, Number((dev - pag).toFixed(2)));
      const rod = (state.rodadas || []).find(r => String(r.id_rodada) === String(p.id_rodada));
      const titulo = rod
        ? (typeof obterTituloPadraoRodada_ === 'function' ? obterTituloPadraoRodada_(rod) : rod.descricao)
        : (String(p.id_rodada || '').startsWith('COTA_FIXA_')
            ? `Cota Fixa (${String(p.fracao_cota || 1).replace('.', ',')} cota${Number(p.fracao_cota) === 1 ? '' : 's'})`
            : p.id_rodada);
      return { ...p, saldo, titulo };
    });

  if (idPreferencial) {
    const idx = abertas.findIndex(p => String(p.id_participacao) === String(idPreferencial));
    if (idx > 0) {
      const [pref] = abertas.splice(idx, 1);
      abertas.unshift(pref);
    }
  }
  return abertas;
}

function validarValorDepositoComemorativo_(valorInformado) {
  const sit = typeof obterMinhaSituacaoComemorativo_ === 'function' ? obterMinhaSituacaoComemorativo_() : null;
  if (!sit) return { comemorativo: false, ok: true };

  const val = Number(parseValorPixBR_(valorInformado).toFixed(2));
  const { valorCota, minhaCota, valorDevido, valorPago, saldoAberto } = sit;
  const cotaTxt = String(minhaCota).replace('.', ',');

  if (minhaCota <= 0 || valorDevido <= 0) {
    return {
      comemorativo: true,
      ok: false,
      sit,
      mensagem: 'Você ainda não definiu sua quantidade de cotas neste bolão comemorativo. Escolha suas cotas no card acima primeiro.'
    };
  }

  if (saldoAberto <= 0) {
    return {
      comemorativo: true,
      ok: false,
      sit,
      mensagem: `Suas ${cotaTxt} cota(s) (${formatBRL(valorDevido)}) já estão quitadas! Se quiser comprar mais cotas, aumente a quantidade no card acima antes de informar o pagamento.`
    };
  }

  if (val <= 0) {
    return {
      comemorativo: true,
      ok: false,
      sit,
      mensagem: `Informe exatamente ${formatBRL(saldoAberto)} para quitar suas ${cotaTxt} cota(s).`
    };
  }

  if (Math.abs(val - saldoAberto) > 0.01) {
    const totalComEstePag = Number((valorPago + val).toFixed(2));
    const cotasEquiv = valorCota > 0 ? totalComEstePag / valorCota : 0;
    const ehMultiploInteiro = cotasEquiv >= 1 && Math.abs(cotasEquiv - Math.round(cotasEquiv)) < 0.001;
    const dica = ehMultiploInteiro
      ? ` Dica: esse depósito fecha exatamente <strong>${Math.round(cotasEquiv)} cota(s)</strong> (${formatBRL(totalComEstePag)}) — altere suas cotas acima para ${Math.round(cotasEquiv)} se quiser comprar essa quantidade.`
      : '';

    return {
      comemorativo: true,
      ok: false,
      sit,
      mensagem: `O valor informado (<strong>${formatBRL(val)}</strong>) não bate com o saldo das suas cotas (<strong>${formatBRL(saldoAberto)}</strong> — ${cotaTxt} cota(s) × ${formatBRL(valorCota)}). Ajuste o valor do depósito ou altere sua quantidade de cotas.${dica}`
    };
  }

  return {
    comemorativo: true,
    ok: true,
    sit,
    mensagem: `✅ Valor exato! <strong>${formatBRL(val)}</strong> quita suas <strong>${cotaTxt} cota(s)</strong> neste bolão comemorativo.`
  };
}

function montarHtmlSimulacaoDistribuicao_(valorInformado) {
  const val = Number(parseValorPixBR_(valorInformado).toFixed(2));

  // Regra exclusiva para bolões COMEMORATIVOS com cota fixa
  const validComem = validarValorDepositoComemorativo_(val);
  if (validComem.comemorativo) {
    const cls = validComem.ok ? 'alert-ok' : 'alert-err';
    return `<div class="alert ${cls}" style="margin-top:0;">${validComem.mensagem}</div>`;
  }

  if (val <= 0) {
    return '<span class="muted">Informe um valor maior que R$ 0,00 para simular o lançamento.</span>';
  }

  const prefId = state.pendenciaSelecionada ? state.pendenciaSelecionada.id_participacao : '';
  const abertas = obterMinhasPendenciasOrdenadas_(prefId);

  let restante = val;
  let totalAbatido = 0;
  const detalhes = [];

  abertas.forEach(p => {
    if (restante <= 0) return;
    const aplicar = Math.min(restante, p.saldo);
    if (aplicar > 0) {
      totalAbatido = Number((totalAbatido + aplicar).toFixed(2));
      restante = Math.max(0, Number((restante - aplicar).toFixed(2)));
      const quitou = aplicar >= p.saldo;
      detalhes.push(`${quitou ? 'Quita' : 'Abate'} ${formatBRL(aplicar)} na rodada <strong>${escapeHtml(p.titulo)}</strong>`);
    }
  });

  if (totalAbatido > 0 && restante > 0) {
    return `<div class="alert alert-ok" style="margin-top:0;">
      💸 <strong>${formatBRL(totalAbatido)}</strong> abate pendências (${detalhes.join('; ')}) + <strong>${formatBRL(restante)}</strong> vira <strong>crédito disponível</strong> para as próximas rodadas.
    </div>`;
  }
  if (totalAbatido > 0) {
    return `<div class="alert alert-ok" style="margin-top:0;">
      💸 ${detalhes.join(' • ')}.
    </div>`;
  }
  return `<div class="alert alert-ok" style="margin-top:0;">
    💰 <strong>${formatBRL(restante)}</strong> será adicionado como <strong>crédito disponível</strong> neste bolão e descontado automaticamente nas próximas rodadas.
  </div>`;
}

function resetarCamposLeitor_() {
  state.arquivoAtual = null;
  state.ocrPixPendente = null;

  const inpOcr = document.getElementById('arquivoComprovante');
  if (inpOcr) inpOcr.value = '';
  const inpManArq = document.getElementById('pagManualArquivo');
  if (inpManArq) inpManArq.value = '';

  const inpOcrVal = document.getElementById('ocrPagValor');
  if (inpOcrVal) inpOcrVal.value = '';
  const inpOcrTx = document.getElementById('ocrPagTxId');
  if (inpOcrTx) inpOcrTx.value = '';

  document.getElementById('leitorProgressoWrap')?.classList.add('hidden');
  document.getElementById('leitorConfirmacaoWrap')?.classList.add('hidden');
  document.getElementById('detalhesTextoBruto')?.classList.add('hidden');

  const resEl = document.getElementById('leitorResultado');
  if (resEl) resEl.innerHTML = '';
  const sugEl = document.getElementById('boxSugestaoPosUpload');
  if (sugEl) {
    sugEl.innerHTML = '';
    sugEl.classList.add('hidden');
  }
  const splitEl = document.getElementById('ocrPagSplitPreview');
  if (splitEl) splitEl.innerHTML = '';
}

function abrirLeitor(idParticipacao) {
  const p = (state.participacoes || []).find(item => String(item.id_participacao) === String(idParticipacao));
  if (!p) {
    abrirLeitorCredito();
    return;
  }

  const rod = (state.rodadas || []).find(r => String(r.id_rodada) === String(p.id_rodada));
  const saldo = Math.max(0, Number((parseValorPixBR_(p.valor_devido) - parseValorPixBR_(p.valor_pago)).toFixed(2)));
  const titulo = rod
    ? (typeof obterTituloPadraoRodada_ === 'function' ? obterTituloPadraoRodada_(rod) : rod.descricao)
    : p.id_rodada;

  state.pendenciaSelecionada = { ...p, saldo, titulo };
  resetarCamposLeitor_();

  const resumoEl = document.getElementById('leitorResumo');
  if (resumoEl) {
    resumoEl.innerHTML = `Pendência selecionada: <strong>Rodada ${escapeHtml(titulo)}</strong> • Saldo em aberto: <strong style="color:#f87171;">${formatBRL(saldo)}</strong>. Se enviar um valor maior, a diferença vira crédito automático.`;
  }

  const manVal = document.getElementById('pagManualValor');
  if (manVal) manVal.value = saldo > 0 ? saldo.toFixed(2).replace('.', ',') : '';
  const manData = document.getElementById('pagManualData');
  if (manData) manData.value = typeof hojeISO_ === 'function' ? hojeISO_() : '';
  const manObs = document.getElementById('pagManualObs');
  if (manObs) manObs.value = '';

  trocarModoLeitorPag('ocr');
  atualizarPreviewPagManual();

  const box = document.getElementById('boxLeitor');
  if (box) {
    box.classList.remove('hidden');
    setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
  }
}

function abrirLeitorCredito() {
  state.pendenciaSelecionada = null;
  resetarCamposLeitor_();

  const sitComem = typeof obterMinhaSituacaoComemorativo_ === 'function' ? obterMinhaSituacaoComemorativo_() : null;
  const resumoEl = document.getElementById('leitorResumo');
  const manVal = document.getElementById('pagManualValor');
  const manData = document.getElementById('pagManualData');
  const manObs = document.getElementById('pagManualObs');

  if (sitComem) {
    if (sitComem.partFixa) {
      state.pendenciaSelecionada = {
        ...sitComem.partFixa,
        saldo: sitComem.saldoAberto,
        titulo: `Cota Fixa (${String(sitComem.minhaCota).replace('.', ',')} cota(s))`
      };
    }

    const cotaTxt = String(sitComem.minhaCota).replace('.', ',');
    if (resumoEl) {
      if (sitComem.saldoAberto > 0) {
        resumoEl.innerHTML = `Bolão Comemorativo (${escapeHtml(cotaTxt)} cota(s) × ${formatBRL(sitComem.valorCota)} = <strong>${formatBRL(sitComem.valorDevido)}</strong>). ` +
          `Valor exato a depositar: <strong style="color:#f87171;">${formatBRL(sitComem.saldoAberto)}</strong>.`;
      } else {
        resumoEl.innerHTML = `Suas <strong>${escapeHtml(cotaTxt)} cota(s)</strong> (${formatBRL(sitComem.valorDevido)}) já estão quitadas! ` +
          `Para adquirir mais cotas, aumente a quantidade no card acima primeiro.`;
      }
    }
    if (manVal) manVal.value = sitComem.saldoAberto > 0 ? sitComem.saldoAberto.toFixed(2).replace('.', ',') : '';
  } else {
    const abertas = obterMinhasPendenciasOrdenadas_('');
    const totalDivida = Number(abertas.reduce((acc, p) => acc + p.saldo, 0).toFixed(2));
    const credDisp = Number(state.meuCreditoDisponivel || 0);

    if (resumoEl) {
      if (totalDivida > 0) {
        resumoEl.innerHTML = `Total em aberto neste bolão: <strong style="color:#f87171;">${formatBRL(totalDivida)}</strong>${credDisp > 0 ? ` • Crédito atual: <strong style="color:#34d399;">${formatBRL(credDisp)}</strong>` : ''}. O valor enviado quita suas pendências primeiro e qualquer excedente fica como <strong>crédito disponível</strong>.`;
      } else {
        resumoEl.innerHTML = `Você não tem pendências em aberto${credDisp > 0 ? ` (crédito atual: <strong style="color:#34d399;">${formatBRL(credDisp)}</strong>)` : ''}. Cadastre um comprovante ou valor manual para adicionar <strong>crédito antecipado</strong> neste bolão.`;
      }
    }
    if (manVal) manVal.value = '';
  }

  if (manData) manData.value = typeof hojeISO_ === 'function' ? hojeISO_() : '';
  if (manObs) manObs.value = '';

  trocarModoLeitorPag('ocr');
  atualizarPreviewPagManual();

  const box = document.getElementById('boxLeitor');
  if (box) {
    box.classList.remove('hidden');
    setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
  }
}

function fecharLeitor() {
  document.getElementById('boxLeitor')?.classList.add('hidden');
  state.pendenciaSelecionada = null;
  state.arquivoAtual = null;
  state.ocrPixPendente = null;
}

function trocarModoLeitorPag(modo) {
  const ehManual = modo === 'manual';
  state.modoLeitorPag = ehManual ? 'manual' : 'ocr';

  document.getElementById('btnModoPagOcr')?.classList.toggle('active', !ehManual);
  document.getElementById('btnModoPagManual')?.classList.toggle('active', ehManual);
  document.getElementById('blocoPagOcr')?.classList.toggle('hidden', ehManual);
  document.getElementById('blocoPagManual')?.classList.toggle('hidden', !ehManual);

  const resEl = document.getElementById('leitorResultado');
  if (resEl) resEl.innerHTML = '';

  if (ehManual) atualizarPreviewPagManual();
  else atualizarPreviewSplitOcr();
}

// =========================================================================
// EXTRAÇÃO LOCAL DE TEXTO DO COMPROVANTE (PDF.js / TESSERACT.js)
// =========================================================================
async function extrairTextoPDFComprovante_(file, onProg) {
  if (!window.pdfjsLib) throw new Error('PDF.js não carregado.');
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise;

  let texto = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    if (typeof onProg === 'function') onProg(0.2 + (i / pdf.numPages) * 0.6);
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    let lastY = null;
    let linha = [];
    content.items.forEach(item => {
      const y = item.transform ? Math.round(item.transform[5]) : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
        texto += linha.join(' ') + '\n';
        linha = [];
      }
      linha.push(item.str);
      lastY = y;
    });
    if (linha.length) texto += linha.join(' ') + '\n';
  }

  if (texto.replace(/\s+/g, '').length >= 25) {
    return texto;
  }

  // Fallback: PDF escaneado como imagem -> renderiza página 1 e roda OCR
  const page1 = await pdf.getPage(1);
  const vp = page1.getViewport({ scale: 2.2 });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(vp.width);
  canvas.height = Math.round(vp.height);
  await page1.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
  return await rodarOcrImagemPix_(canvas, onProg);
}

function prepararCanvasComprovantePix_(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1600;
        const escala = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas);
      };
      img.onerror = () => reject(new Error('Não foi possível abrir a imagem do comprovante.'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Falha ao ler arquivo do comprovante.'));
    reader.readAsDataURL(file);
  });
}

async function rodarOcrImagemPix_(canvasOuFile, onProg) {
  if (!window.Tesseract) throw new Error('Tesseract OCR não carregado.');
  const res = await Tesseract.recognize(canvasOuFile, 'por', {
    logger: m => {
      if (m.status === 'recognizing text' && typeof onProg === 'function') {
        onProg(0.15 + (m.progress || 0) * 0.8);
      }
    }
  });
  return (res && res.data && res.data.text) ? res.data.text : '';
}

function analisarTextoComprovantePix_(textoBruto) {
  const texto = String(textoBruto || '');
  const norm = normalizarTexto(texto);
  const linhas = texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  // 1. Bloqueio de agendamento
  const ehAgendamento = /\b(AGENDAMENTO|PIX AGENDADO|PAGAMENTO AGENDADO|TRANSFERENCIA AGENDADA|COMPROVANTE DE AGENDAMENTO|STATUS AGENDADO|SITUACAO AGENDAD)\b/.test(norm) &&
    !/\b(EFETIVADO|CONCLUIDO|REALIZADO COM SUCESSO|PAGO COM SUCESSO)\b/.test(norm);

  // 2. Extração de valores monetários
  const valores = [];
  const regexRS = /R\s*\$\s*(\d{1,3}(?:\.\d{3})*|\d+)\s*[,.]\s*(\d{2})\b/gi;
  let m;
  while ((m = regexRS.exec(texto)) !== null) {
    const val = parseFloat(`${m[1].replace(/\./g, '')}.${m[2]}`);
    if (!isNaN(val) && val > 0 && val < 1000000) valores.push(Number(val.toFixed(2)));
  }

  // Fallback em linhas com a palavra VALOR
  if (valores.length === 0) {
    linhas.forEach(l => {
      if (!/VALOR|TOTAL|PAGO|TRANSFER/i.test(l)) return;
      const mVal = l.match(/\b(\d{1,3}(?:\.\d{3})*|\d+)\s*[,.]\s*(\d{2})\b/);
      if (mVal) {
        const val = parseFloat(`${mVal[1].replace(/\./g, '')}.${mVal[2]}`);
        if (!isNaN(val) && val > 0 && val < 1000000) valores.push(Number(val.toFixed(2)));
      }
    });
  }

  let valorPrincipal = valores.length > 0 ? valores[0] : null;
  if (state.pendenciaSelecionada && valores.length > 1) {
    const saldoAlvo = Number(state.pendenciaSelecionada.saldo || 0);
    const exato = valores.find(v => Math.abs(v - saldoAlvo) < 0.02);
    if (exato !== undefined) valorPrincipal = exato;
  }

  // 3. Extração do ID de transação / EndToEndId (E...)
  let txId = '';
  const mE2E = texto.toUpperCase().replace(/\s+/g, '').match(/E\d{8}[A-Z0-9]{15,32}/);
  if (mE2E) {
    txId = mE2E[0].slice(0, 36);
  } else {
    for (let i = 0; i < linhas.length; i++) {
      if (/(ID\s*(?:DA\s*)?TRANSA|IDENTIFICA|AUTENTICA|CONTROLE|PROTOCOLO|CODIGO\s*DA\s*OP)/i.test(linhas[i])) {
        const combinado = `${linhas[i]} ${linhas[i + 1] || ''}`;
        const mCod = combinado.match(/\b([A-Za-z0-9]{12,40})\b/);
        if (mCod && /\d/.test(mCod[1])) {
          txId = mCod[1].toUpperCase();
          break;
        }
      }
    }
  }

  // 4. Validação do recebedor / chave Pix
  const nomeRec = String((state.configPix && state.configPix.NOME_RECEBEDOR) || '').trim();
  const chavePix = String((state.configPix && state.configPix.CHAVE_PIX) || '').trim();

  let recebedorConfirmado = false;
  if (chavePix) {
    const chaveLimpa = normalizarTexto(chavePix).replace(/\s+/g, '');
    const chaveDigits = chavePix.replace(/\D/g, '');
    const textoCompact = norm.replace(/\s+/g, '');
    const textoDigits = texto.replace(/\D/g, '');
    if ((chaveLimpa.length >= 6 && textoCompact.includes(chaveLimpa)) ||
        (chaveDigits.length >= 8 && textoDigits.includes(chaveDigits))) {
      recebedorConfirmado = true;
    }
  }

  if (!recebedorConfirmado && nomeRec) {
    const tokensRec = normalizarTexto(nomeRec).split(' ').filter(t => t.length >= 3);
    if (tokensRec.length > 0) {
      const encontrados = tokensRec.filter(t => norm.includes(t)).length;
      if (encontrados >= Math.min(2, tokensRec.length) || (encontrados / tokensRec.length) >= 0.5) {
        recebedorConfirmado = true;
      }
    }
  }

  // 5. Verifica se o nome no comprovante do pagador aparece no texto (para sugerir ajuste opcional)
  let sugestaoPagador = '';
  const nomeCompAtual = String((state.user && (state.user.nome_comprovante || state.user.nome)) || '').trim();
  if (nomeCompAtual) {
    const tokensUser = normalizarTexto(nomeCompAtual).split(' ').filter(t => t.length >= 3);
    const achouUser = tokensUser.filter(t => norm.includes(t)).length;
    if (tokensUser.length > 0 && achouUser === 0) {
      for (let i = 0; i < linhas.length; i++) {
        if (/(PAGADOR|ORIGEM|DE\s*:|ENVIADO\s*POR)/i.test(linhas[i])) {
          const cand = (linhas[i].split(':')[1] || linhas[i + 1] || '').trim();
          if (cand.length >= 5 && !/\d{4,}/.test(cand)) {
            sugestaoPagador = cand.toUpperCase();
            break;
          }
        }
      }
    }
  }

  return {
    ehAgendamento,
    valor: valorPrincipal,
    valoresEncontrados: valores,
    txId,
    recebedorConfirmado,
    sugestaoPagador
  };
}

async function processarComprovante(event) {
  const file = event && event.target && event.target.files ? event.target.files[0] : null;
  if (!file) return;
  await processarComprovanteArquivo_(file, null);
}

function verificarTxIdJaRegistradoLocal_(txId) {
  const limpo = String(txId || '').trim().toUpperCase().replace(/_P\d+$/, '').replace(/_CRED$/, '');
  if (!limpo) return false;
  const dupHist = (Array.isArray(state.historicoDepositos) ? state.historicoDepositos : []).some(d => {
    if (String(d.status || 'ATIVO').toUpperCase() === 'EXCLUIDO') return false;
    const cur = String(d.id_transacao || '').trim().toUpperCase().replace(/_P\d+$/, '').replace(/_CRED$/, '');
    return Boolean(cur && cur === limpo);
  });
  if (dupHist) return true;
  const dupComp = (Array.isArray(state.comprovantes) ? state.comprovantes : []).some(c => {
    const cur = String(c.id_transacao || '').trim().toUpperCase().replace(/_P\d+$/, '').replace(/_CRED$/, '');
    return Boolean(cur && cur === limpo);
  });
  if (dupComp) return true;
  return (Array.isArray(state.creditos) ? state.creditos : []).some(c => {
    const cur = String(c.id_transacao || '').trim().toUpperCase().replace(/_P\d+$/, '').replace(/_CRED$/, '');
    return Boolean(cur && cur === limpo);
  });
}

async function processarComprovanteArquivo_(file, metaOrigem) {
  if (!file) return;

  if (file.size > 10 * 1024 * 1024) {
    showMsg('leitorResultado', 'Arquivo maior que 10 MB. Envie uma imagem ou PDF menor.', 'err');
    return;
  }

  state.arquivoAtual = file;
  state.ocrPixPendente = null;

  const progWrap = document.getElementById('leitorProgressoWrap');
  const progBar = document.getElementById('leitorProgressoBar');
  const progTxt = document.getElementById('leitorStatusTexto');
  const confWrap = document.getElementById('leitorConfirmacaoWrap');
  const resEl = document.getElementById('leitorResultado');
  const sugBox = document.getElementById('boxSugestaoPosUpload');

  const ehCompartilhado = Boolean(metaOrigem && metaOrigem.origem === 'compartilhar');
  const ehColado = Boolean(metaOrigem && metaOrigem.origem === 'colar');

  if (resEl) resEl.innerHTML = '';
  if (confWrap) confWrap.classList.add('hidden');
  if (sugBox) { sugBox.innerHTML = ''; sugBox.classList.add('hidden'); }
  if (progWrap) progWrap.classList.remove('hidden');
  if (progBar) progBar.style.width = '10%';
  if (progTxt) {
    progTxt.textContent = ehCompartilhado
      ? '📎 Lendo comprovante recebido do banco...'
      : (ehColado ? '📋 Lendo comprovante colado...' : 'Lendo comprovante localmente...');
  }

  try {
    const ehPdf = file.type === 'application/pdf' || String(file.name || '').toLowerCase().endsWith('.pdf');
    let texto = '';

    const onProg = p => {
      const pct = Math.min(95, Math.max(12, Math.round(p * 100)));
      if (progBar) progBar.style.width = pct + '%';
      if (progTxt) progTxt.textContent = `Extraindo dados do comprovante (${pct}%)...`;
    };

    if (ehPdf) {
      texto = await extrairTextoPDFComprovante_(file, onProg);
    } else {
      const canvas = await prepararCanvasComprovantePix_(file);
      texto = await rodarOcrImagemPix_(canvas, onProg);
    }

    const pre = document.getElementById('textoBrutoExtraido');
    if (pre) pre.textContent = texto || '(nenhum texto encontrado)';
    document.getElementById('detalhesTextoBruto')?.classList.remove('hidden');

    const analise = analisarTextoComprovantePix_(texto);

    if (analise.ehAgendamento) {
      showMsg('leitorResultado', '⛔ Comprovante de <strong>agendamento</strong> detectado. Aguarde a efetivação do Pix para registrar.', 'err');
      return;
    }

    state.ocrPixPendente = {
      file,
      analise,
      texto
    };

    const inpVal = document.getElementById('ocrPagValor');
    const inpTx = document.getElementById('ocrPagTxId');
    const infoEl = document.getElementById('ocrPagInfo');

    if (inpVal) {
      inpVal.value = analise.valor !== null
        ? analise.valor.toFixed(2).replace('.', ',')
        : (state.pendenciaSelecionada ? Number(state.pendenciaSelecionada.saldo || 0).toFixed(2).replace('.', ',') : '');
    }
    if (inpTx) inpTx.value = analise.txId || '';

    const txJaRegistrado = analise.txId ? verificarTxIdJaRegistradoLocal_(analise.txId) : false;
    const prefixoOrigem = ehCompartilhado ? '📎 Comprovante recebido do banco! ' : (ehColado ? '📋 Imagem colada! ' : '');

    if (infoEl) {
      if (txJaRegistrado) {
        infoEl.className = 'alert alert-err';
        infoEl.innerHTML = `⛔ <strong>Comprovante duplicado detectado!</strong> O ID <code>${escapeHtml(analise.txId)}</code> já foi registrado anteriormente neste bolão.`;
      } else if (analise.valor !== null && analise.recebedorConfirmado) {
        infoEl.className = 'alert alert-ok';
        infoEl.innerHTML = `✅ ${prefixoOrigem}Valor <strong>${formatBRL(analise.valor)}</strong> e recebedor confirmados.${analise.txId ? ` ID: <code>${escapeHtml(analise.txId)}</code>` : ''}`;
      } else if (analise.valor !== null) {
        infoEl.className = 'alert alert-warn';
        infoEl.innerHTML = `⚠️ Valor lido: <strong>${formatBRL(analise.valor)}</strong>, mas o nome/chave do recebedor não foi confirmado automaticamente pelo OCR. Confira os dados abaixo antes de confirmar.`;
      } else {
        infoEl.className = 'alert alert-warn';
        infoEl.innerHTML = `⚠️ Não foi possível identificar o valor automaticamente neste comprovante. Informe o valor abaixo (ou use a aba <strong>Cadastro Manual</strong>) e confirme.`;
      }
    }

    if (analise.sugestaoPagador && sugBox) {
      const sugEsc = escapeHtml(analise.sugestaoPagador);
      sugBox.innerHTML = `✨ Nome detectado no comprovante: <strong>${sugEsc}</strong>.
        <button type="button" class="btn-secondary btn-sm" style="margin-left:8px;" onclick="atualizarNomeComprovantePosUpload('${sugEsc}')">Atualizar meu nome no comprovante</button>`;
      sugBox.classList.remove('hidden');
    }

    if (confWrap) confWrap.classList.remove('hidden');
    atualizarPreviewSplitOcr();
  } catch (err) {
    showMsg('leitorResultado', 'Erro ao ler comprovante: ' + escapeHtml(err.message || err), 'err');
  } finally {
    if (progBar) progBar.style.width = '100%';
    setTimeout(() => progWrap?.classList.add('hidden'), 450);
  }
}

function atualizarPreviewSplitOcr() {
  const el = document.getElementById('ocrPagSplitPreview');
  const btn = document.getElementById('btnConfirmarOcrPag');
  const val = document.getElementById('ocrPagValor')?.value || '';
  if (el) el.innerHTML = montarHtmlSimulacaoDistribuicao_(val);
  if (btn) {
    const validComem = validarValorDepositoComemorativo_(val);
    btn.disabled = validComem.comemorativo && !validComem.ok;
  }
}

async function confirmarPagamentoOcr(confirmarDuplicidade) {
  const valor = parseValorPixBR_(document.getElementById('ocrPagValor')?.value);
  const txId = String(document.getElementById('ocrPagTxId')?.value || '').trim().toUpperCase();
  const forcarDup = confirmarDuplicidade === true;

  if (valor <= 0) {
    showMsg('leitorResultado', 'Informe um valor maior que R$ 0,00.', 'err');
    return;
  }

  const validComemOcr = validarValorDepositoComemorativo_(valor);
  if (validComemOcr.comemorativo && !validComemOcr.ok) {
    showMsg('leitorResultado', validComemOcr.mensagem, 'err');
    return;
  }

  const btn = document.getElementById('btnConfirmarOcrPag');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Salvando...';
  }
  const resEl = document.getElementById('leitorResultado');
  if (resEl) resEl.innerHTML = '';

  try {
    let arquivo_base64 = '';
    let arquivo_nome = '';
    let arquivo_mime = '';

    if (state.arquivoAtual) {
      arquivo_base64 = await arquivoParaBase64(state.arquivoAtual);
      arquivo_nome = state.arquivoAtual.name || 'comprovante.jpg';
      arquivo_mime = state.arquivoAtual.type || 'application/octet-stream';
    }

    const res = await apiPost({
      action: 'registrarPagamentoOuCredito',
      bolao_id: state.bolaoId,
      id_participacao: state.pendenciaSelecionada ? state.pendenciaSelecionada.id_participacao : '',
      valor_pago: valor,
      metodo: 'OCR',
      id_transacao: txId,
      confirmar_duplicidade: forcarDup,
      arquivo_base64,
      arquivo_nome,
      arquivo_mime
    });

    if (!res.success) {
      if (res.code === 'POSSIVEL_DUPLICIDADE' && !forcarDup) {
        const prosseguir = confirm(
          '⚠️ Possível depósito duplicado!\n\n' +
          (res.message || 'Já existe um depósito idêntico registrado hoje.') +
          '\n\nDeseja registrar mesmo assim?'
        );
        if (prosseguir) {
          if (btn) {
            btn.disabled = false;
            btn.textContent = 'Confirmar Lançamento';
          }
          return await confirmarPagamentoOcr(true);
        }
        showMsg('leitorResultado', '⚠️ Lançamento cancelado para evitar duplicidade.', 'warn');
        return;
      }
      showMsg('leitorResultado', escapeHtml(res.message || 'Não foi possível registrar o pagamento.'), 'err');
      return;
    }

    fecharLeitor();
    await carregarDashboard();
    alert(res.message || 'Lançamento registrado com sucesso!');
  } catch (err) {
    showMsg('leitorResultado', 'Erro ao enviar: ' + escapeHtml(err.message || err), 'err');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Confirmar Lançamento';
    }
  }
}

// =========================================================================
// MODO 2: CADASTRO MANUAL DE PAGAMENTO OU CRÉDITO PELO USUÁRIO
// =========================================================================
function atualizarPreviewPagManual() {
  const el = document.getElementById('pagManualPreview');
  const btn = document.getElementById('btnSalvarPagManual');
  const val = document.getElementById('pagManualValor')?.value || '';
  if (el) el.innerHTML = montarHtmlSimulacaoDistribuicao_(val);
  if (btn) {
    const validComem = validarValorDepositoComemorativo_(val);
    btn.disabled = validComem.comemorativo && !validComem.ok;
  }
}

async function salvarPagamentoManualUsuario(confirmarDuplicidade) {
  const valor = parseValorPixBR_(document.getElementById('pagManualValor')?.value);
  const dataIso = String(document.getElementById('pagManualData')?.value || '').trim();
  const dataBR = typeof dataISOParaBR_ === 'function' ? dataISOParaBR_(dataIso) : dataIso;
  const observacao = String(document.getElementById('pagManualObs')?.value || '').trim();
  const fileInput = document.getElementById('pagManualArquivo');
  const file = fileInput && fileInput.files ? fileInput.files[0] : null;
  const forcarDup = confirmarDuplicidade === true;

  if (valor <= 0) {
    showMsg('leitorResultado', 'Informe um valor maior que R$ 0,00.', 'err');
    return;
  }

  const validComemMan = validarValorDepositoComemorativo_(valor);
  if (validComemMan.comemorativo && !validComemMan.ok) {
    showMsg('leitorResultado', validComemMan.mensagem, 'err');
    return;
  }

  if (file && file.size > 10 * 1024 * 1024) {
    showMsg('leitorResultado', 'Arquivo maior que 10 MB. Selecione um arquivo menor.', 'err');
    return;
  }

  const btn = document.getElementById('btnSalvarPagManual');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Salvando...';
  }
  const resEl = document.getElementById('leitorResultado');
  if (resEl) resEl.innerHTML = '';

  try {
    let arquivo_base64 = '';
    let arquivo_nome = '';
    let arquivo_mime = '';

    if (file) {
      arquivo_base64 = await arquivoParaBase64(file);
      arquivo_nome = file.name || 'comprovante.jpg';
      arquivo_mime = file.type || 'application/octet-stream';
    }

    const res = await apiPost({
      action: 'registrarPagamentoOuCredito',
      bolao_id: state.bolaoId,
      id_participacao: state.pendenciaSelecionada ? state.pendenciaSelecionada.id_participacao : '',
      valor_pago: valor,
      metodo: 'MANUAL_USUARIO',
      data_pagamento: dataBR,
      observacao,
      confirmar_duplicidade: forcarDup,
      arquivo_base64,
      arquivo_nome,
      arquivo_mime
    });

    if (!res.success) {
      if (res.code === 'POSSIVEL_DUPLICIDADE' && !forcarDup) {
        const prosseguir = confirm(
          '⚠️ Possível depósito duplicado!\n\n' +
          (res.message || 'Já existe um depósito idêntico registrado nessa data.') +
          '\n\nDeseja registrar mesmo assim?'
        );
        if (prosseguir) {
          if (btn) {
            btn.disabled = false;
            btn.textContent = 'Salvar Pagamento / Crédito';
          }
          return await salvarPagamentoManualUsuario(true);
        }
        showMsg('leitorResultado', '⚠️ Lançamento cancelado para evitar duplicidade.', 'warn');
        return;
      }
      showMsg('leitorResultado', escapeHtml(res.message || 'Erro ao salvar lançamento.'), 'err');
      return;
    }

    fecharLeitor();
    await carregarDashboard();
    alert(res.message || 'Pagamento / crédito registrado com sucesso!');
  } catch (err) {
    showMsg('leitorResultado', 'Erro ao salvar: ' + escapeHtml(err.message || err), 'err');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Salvar Pagamento / Crédito';
    }
  }
}

async function atualizarNomeComprovantePosUpload(novoNome) {
  if (!state.user || !novoNome) return;
  try {
    const res = await apiPost({
      action: 'atualizarNomeComprovante',
      atorId: state.user.id_usuario,
      id_usuario: state.user.id_usuario,
      novo_nome_comprovante: novoNome
    });
    if (res.success) {
      state.user.nome_comprovante = novoNome;
      localStorage.setItem('bolao_ameba_user', JSON.stringify(state.user));
      const box = document.getElementById('boxSugestaoPosUpload');
      if (box) {
        box.className = 'alert alert-ok';
        box.innerHTML = `✅ ${escapeHtml(res.message || 'Nome atualizado!')}`;
      }
    }
  } catch (err) {
    alert('Erro ao atualizar nome: ' + (err.message || err));
  }
}

// =========================================================================
// RECEBIMENTO DIRETO DO BANCO (WEB SHARE TARGET) & COLAR COMPROVANTE
// =========================================================================
async function consumirComprovanteCompartilhadoPendente_() {
  const item = state.comprovanteCompartilhadoPendente;
  if (!item) return;
  state.comprovanteCompartilhadoPendente = null;

  if (state.abaAtual !== 'tabPagar' && typeof trocarAba === 'function') {
    trocarAba('tabPagar');
  }
  abrirLeitorCredito();

  if (item.erro) {
    showMsg('leitorResultado', escapeHtml(item.erro), 'warn');
    return;
  }

  if (item.file) {
    await processarComprovanteArquivo_(item.file, { ...(item.meta || {}), origem: 'compartilhar' });
    return;
  }

  const textoCompartilhado = [item.meta && item.meta.title, item.meta && item.meta.text, item.meta && item.meta.url]
    .filter(Boolean)
    .join('\n')
    .trim();

  if (textoCompartilhado) {
    const analise = analisarTextoComprovantePix_(textoCompartilhado);
    const pre = document.getElementById('textoBrutoExtraido');
    if (pre) pre.textContent = textoCompartilhado;
    document.getElementById('detalhesTextoBruto')?.classList.remove('hidden');

    if (analise.valor !== null) {
      trocarModoLeitorPag('manual');
      const manVal = document.getElementById('pagManualValor');
      const manObs = document.getElementById('pagManualObs');
      if (manVal) manVal.value = analise.valor.toFixed(2).replace('.', ',');
      if (manObs) manObs.value = analise.txId ? `Pix compartilhado (ID ${analise.txId})` : 'Pix compartilhado do banco';
      atualizarPreviewPagManual();
      showMsg('leitorResultado', `📎 Texto compartilhado lido! Valor detectado: <strong>${formatBRL(analise.valor)}</strong>. Confira e salve abaixo.`, 'ok');
    } else {
      showMsg('leitorResultado', '📎 Texto compartilhado recebido sem imagem/PDF. Informe o valor manualmente ou anexe o arquivo.', 'warn');
    }
  }
}

window.addEventListener('paste', async (e) => {
  if (!state.user || state.abaAtual !== 'tabPagar') return;
  const dt = e.clipboardData;
  if (!dt || !dt.items) return;

  let fileColado = null;
  for (let i = 0; i < dt.items.length; i++) {
    const it = dt.items[i];
    if (it.kind === 'file' && (it.type.startsWith('image/') || it.type === 'application/pdf')) {
      fileColado = it.getAsFile();
      if (fileColado) break;
    }
  }
  if (!fileColado) return;

  e.preventDefault();
  const box = document.getElementById('boxLeitor');
  if (!box || box.classList.contains('hidden')) {
    abrirLeitorCredito();
  } else {
    trocarModoLeitorPag('ocr');
  }
  await processarComprovanteArquivo_(fileColado, { origem: 'colar' });
});
