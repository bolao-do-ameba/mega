// =========================================================================
// ABAS DO MEMBRO — RESULTADO, PAGAR, JOGOS & CONCURSOS UNIFICADOS,
// RESUMO MENSAL, RANKINGS E PERFIL (COM BOLÕES QUE PARTICIPO)
// =========================================================================

function fmtDataMembro_(val, fallback = '-') {
  if (typeof formatarDataBR_ === 'function') return formatarDataBR_(val, fallback);
  return String(val || '').trim() || fallback;
}

function parseValorMembro_(val) {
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

function conferirListaJogos(jogos, resultadoObj) {
  const setSorteadas = resultadoObj
    ? new Set((resultadoObj.dezenas || []).map(d => String(d).padStart(2, '0')))
    : null;

  let senas = 0;
  let quinas = 0;
  let quadras = 0;
  let maxAcertos = 0;

  const itens = jogos.map(dezenasRaw => {
    const dezenas = dezenasRaw.map(n => String(n).padStart(2, '0'));
    let acertos = 0;
    const bolinhasHtml = dezenas.map(num => {
      const acertou = Boolean(setSorteadas && setSorteadas.has(num));
      if (acertou) acertos += 1;
      return `<span class="ball ball-sm ${acertou ? 'ball-hit' : ''}">${num}</span>`;
    }).join('');

    let rowClass = '';
    let badgeStatus = `<span class="badge badge-blue">Aguardando</span>`;

    if (setSorteadas) {
      if (acertos > maxAcertos) maxAcertos = acertos;
      if (acertos >= 6) {
        senas += 1;
        rowClass = 'jogo-row-sena';
        badgeStatus = `<span class="badge badge-gold">🎉 SENA (6)</span>`;
      } else if (acertos === 5) {
        quinas += 1;
        rowClass = 'jogo-row-quina';
        badgeStatus = `<span class="badge badge-green">🏆 QUINA (5)</span>`;
      } else if (acertos === 4) {
        quadras += 1;
        rowClass = 'jogo-row-quadra';
        badgeStatus = `<span class="badge badge-amber">🍀 QUADRA (4)</span>`;
      } else {
        badgeStatus = '';
      }
    }

    return { dezenas, acertos, bolinhasHtml, rowClass, badgeStatus };
  });

  return { itens, senas, quinas, quadras, maxAcertos, conferido: Boolean(setSorteadas) };
}

// =========================================================================
// BANNER ÚLTIMO RESULTADO + BUSCA MANUAL (ÚNICO OU INTERVALO)
// =========================================================================
function renderUltimoResultado() {
  const el = document.getElementById('conteudoUltimoResultado');
  if (!el) return;
  if (!state.resultados || state.resultados.length === 0) {
    el.innerHTML = `<span class="muted">Sem resultados ainda.</span>`;
    return;
  }

  const ult = state.resultados[0];
  const bolinhas = ult.dezenas.map(d => `<span class="ball">${d}</span>`).join('');
  const badgeStatus = ult.acumulou
    ? `<span class="badge badge-amber">ACUMULOU</span>`
    : `<span class="badge badge-green">GANHADOR NA SENA</span>`;
  const proxInfo = ult.valor_estimado_proximo > 0
    ? `Próximo (${escapeHtml(fmtDataMembro_(ult.data_proximo, '-'))}): <strong>${formatBRL(ult.valor_estimado_proximo)}</strong>`
    : '';

  const qtdHist = state.resultados.length;
  const histBadge = `<span class="muted" style="font-size:0.76rem;">Histórico: ${qtdHist} concurso${qtdHist > 1 ? 's' : ''}</span>`;

  el.innerHTML = `
    <div class="row-between">
      <div><strong>Concurso ${ult.concurso}</strong> <span class="muted">(${escapeHtml(fmtDataMembro_(ult.data_apuracao, '-'))})</span> ${badgeStatus}</div>
      <div class="toolbar-inline" style="gap:8px;">
        <span class="muted">${proxInfo}</span>
        ${histBadge}
      </div>
    </div>
    <div class="balls-wrap">${bolinhas}</div>
  `;
}

async function forcarBuscaResultado() {
  const btn = document.getElementById('btnBuscarMega');
  const concursoManual = document.getElementById('inputConcursoManual').value.trim();
  btn.disabled = true;
  btn.textContent = 'Buscando...';

  try {
    const res = await apiPost({
      action: 'buscarResultadoAgora',
      adminId: state.user.id_usuario,
      concurso: concursoManual
    });
    alert(res.message || 'Busca concluída.');
    if (res.success) {
      document.getElementById('inputConcursoManual').value = '';
      await carregarDashboard();
    }
  } catch (err) {
    alert('Erro ao buscar resultado: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = '🔄 Buscar';
  }
}

function copiarPix() {
  if (!state.configPix.CHAVE_PIX) return;
  navigator.clipboard.writeText(state.configPix.CHAVE_PIX).then(() => {
    alert('Chave Pix copiada!');
  });
}

// =========================================================================
// ABA 1: SALDO ÚNICO DO USUÁRIO NO BOLÃO (CRÉDITO OU PENDÊNCIA) + MEUS CRÉDITOS
// =========================================================================
function atualizarBotaoGrandePagar_(sitComem) {
  const btnGrande = document.getElementById('btnInformarPagamentoGrande');
  if (!btnGrande) return;

  if (sitComem) {
    if (sitComem.saldoAberto > 0) {
      btnGrande.textContent = `＋ Informar pagamento (${formatBRL(sitComem.saldoAberto)})`;
      btnGrande.disabled = false;
    } else if (sitComem.valorDevido > 0) {
      btnGrande.textContent = '✅ Cotas quitadas (aumente as cotas acima para comprar mais)';
      btnGrande.disabled = false;
    } else {
      btnGrande.textContent = '＋ Informar pagamento das cotas';
      btnGrande.disabled = false;
    }
  } else {
    btnGrande.textContent = '＋ Informar pagamento / adicionar crédito';
    btnGrande.disabled = false;
  }
}

function ajustarPassoCotaComemorativo(delta) {
  const inp = document.getElementById('inputMinhaCotaComem');
  if (!inp) return;
  const sit = typeof obterMinhaSituacaoComemorativo_ === 'function' ? obterMinhaSituacaoComemorativo_() : null;
  const minVal = sit ? Math.max(1, sit.cotaMinimaPaga || 1) : 1;
  const atual = parseValorMembro_(inp.value) || 0;
  let proximo = Number((atual + delta).toFixed(2));
  if (proximo < minVal) proximo = minVal;
  if (proximo > 100) proximo = 100;
  inp.value = String(proximo).replace('.', ',');
  atualizarPreviewMinhaCotaComem();
}

function atualizarPreviewMinhaCotaComem() {
  const inp = document.getElementById('inputMinhaCotaComem');
  const calcEl = document.getElementById('calcMinhaCotaComem');
  const btnSalvar = document.getElementById('btnSalvarMinhaCotaComem');
  const sit = typeof obterMinhaSituacaoComemorativo_ === 'function' ? obterMinhaSituacaoComemorativo_() : null;
  if (!inp || !calcEl || !sit) return;

  const novaCota = Number(parseValorMembro_(inp.value).toFixed(2));
  const novoTotal = Number((Math.max(0, novaCota) * sit.valorCota).toFixed(2));
  const novoRestante = Math.max(0, Number((novoTotal - sit.valorPago).toFixed(2)));
  const alterou = Math.abs(novaCota - sit.minhaCota) > 0.001;
  const invalida = isNaN(novaCota) || novaCota <= 0 || novaCota > 100 || (novoTotal + 0.009 < sit.valorPago);

  if (isNaN(novaCota) || novaCota <= 0) {
    calcEl.innerHTML = `<span style="color:#f87171;">Informe ao menos 1 cota (máx. 100).</span>`;
  } else if (novoTotal + 0.009 < sit.valorPago) {
    calcEl.innerHTML = `<span style="color:#f87171;">Você já pagou <strong>${formatBRL(sit.valorPago)}</strong>. O valor das cotas (${formatBRL(novoTotal)}) não pode ser menor que o já pago.</span>`;
  } else if (alterou) {
    calcEl.innerHTML = `${String(novaCota).replace('.', ',')} cota(s) × ${formatBRL(sit.valorCota)} = <strong>${formatBRL(novoTotal)}</strong>` +
      (sit.valorPago > 0 ? ` • Restante a depositar: <strong style="color:#fbbf24;">${formatBRL(novoRestante)}</strong>` : '') +
      ` <span style="color:#fbbf24;">(toque em Salvar)</span>`;
  } else {
    calcEl.innerHTML = `${String(sit.minhaCota).replace('.', ',')} cota(s) × ${formatBRL(sit.valorCota)} = <strong>${formatBRL(sit.valorDevido)}</strong>` +
      (sit.valorPago > 0 ? ` • Já pago: <strong style="color:#34d399;">${formatBRL(sit.valorPago)}</strong>` : '') +
      ` • O valor depositado deve bater exatamente com o valor em aberto.`;
  }

  if (btnSalvar) {
    btnSalvar.disabled = invalida || !alterou;
  }
}

async function salvarMinhaCotaComemorativo() {
  const inp = document.getElementById('inputMinhaCotaComem');
  const btn = document.getElementById('btnSalvarMinhaCotaComem');
  const fb = document.getElementById('feedbackMinhaCotaComem');
  const sit = typeof obterMinhaSituacaoComemorativo_ === 'function' ? obterMinhaSituacaoComemorativo_() : null;
  if (!inp || !sit) return;

  const novaCota = Number(parseValorMembro_(inp.value).toFixed(2));
  if (isNaN(novaCota) || novaCota <= 0 || novaCota > 100) {
    showMsg('feedbackMinhaCotaComem', 'Informe uma quantidade de cotas válida (entre 1 e 100).', 'err');
    return;
  }

  const novoTotal = Number((novaCota * sit.valorCota).toFixed(2));
  if (novoTotal + 0.009 < sit.valorPago) {
    showMsg('feedbackMinhaCotaComem', `Você já pagou ${formatBRL(sit.valorPago)}. Não é possível reduzir para um total menor que o valor pago.`, 'err');
    return;
  }

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Salvando...';
  }
  if (fb) fb.innerHTML = '';

  try {
    const res = await apiPost({
      action: 'alterarMinhaCotaBolao',
      bolao_id: state.bolaoId,
      nova_cota: novaCota
    });
    if (!res || !res.success) {
      throw new Error((res && res.message) || 'Não foi possível atualizar suas cotas.');
    }
    await carregarDashboard();
    showMsg('feedbackMinhaCotaComem', `✅ ${escapeHtml(res.message || 'Cotas atualizadas!')}`, 'ok');
  } catch (err) {
    showMsg('feedbackMinhaCotaComem', escapeHtml(err.message || String(err)), 'err');
  } finally {
    if (btn) {
      btn.textContent = 'Salvar cotas';
    }
    atualizarPreviewMinhaCotaComem();
  }
}

function renderCardSaldoUsuarioBolao_() {
  const card = document.getElementById('cardSaldoUsuarioBolao');
  const conteudo = document.getElementById('saldoUsuarioBolaoConteudo');
  if (!card || !conteudo || !state.user) return;

  // MODO COMEMORATIVO COM VALOR FIXO POR COTA
  const sitComem = typeof obterMinhaSituacaoComemorativo_ === 'function' ? obterMinhaSituacaoComemorativo_() : null;
  if (sitComem) {
    atualizarBotaoGrandePagar_(sitComem);
    card.classList.remove('saldo-positivo', 'saldo-negativo', 'saldo-zerado');

    const { valorCota, minhaCota, valorDevido, valorPago, saldoAberto } = sitComem;
    const meuUidComem = String(state.user.id_usuario || '').trim();
    const retrosAbertosComem = (state.participacoes || []).filter(p =>
      String(p.id_usuario || '').trim() === meuUidComem &&
      typeof ehParticipacaoDebitoRetroativo_ === 'function' &&
      ehParticipacaoDebitoRetroativo_(p) &&
      Number((parseValorMembro_(p.valor_devido) - parseValorMembro_(p.valor_pago || 0)).toFixed(2)) > 0
    );
    const saldoRetroComem = Number(
      retrosAbertosComem.reduce((acc, p) => acc + Math.max(0, parseValorMembro_(p.valor_devido) - parseValorMembro_(p.valor_pago || 0)), 0).toFixed(2)
    );
    const saldoTotalComem = Number((saldoAberto + saldoRetroComem).toFixed(2));
    if (saldoRetroComem > 0) {
      atualizarBotaoGrandePagar_({ ...sitComem, saldoAberto: saldoTotalComem });
    }
    const cotaTxt = String(minhaCota).replace('.', ',');
    const temPendencia = saldoTotalComem > 0;

    if (temPendencia) {
      card.classList.add('saldo-negativo');
    } else if (valorDevido > 0) {
      card.classList.add('saldo-positivo');
    } else {
      card.classList.add('saldo-zerado');
    }

    const tituloStatus = temPendencia
      ? '⚠️ Pendência das Cotas (Comemorativo)'
      : (valorDevido > 0 ? '✅ Cotas Quitadas (Comemorativo)' : '🎟️ Bolão Comemorativo');

    const valorDestaque = temPendencia
      ? `<div class="saldo-bolao-valor is-debt">-${formatBRL(saldoTotalComem)}</div>`
      : `<div class="saldo-bolao-valor is-ok">${formatBRL(valorPago)}</div>`;

    const badgeDireita = temPendencia
      ? `<span class="badge badge-red">${escapeHtml(cotaTxt)} cota${minhaCota === 1 ? '' : 's'} • Falta pagar</span>`
      : `<span class="badge badge-green">${escapeHtml(cotaTxt)} cota${minhaCota === 1 ? '' : 's'} • Pago</span>`;

    const listaRetroComemHtml = retrosAbertosComem.length > 0
      ? `<div class="saldo-pendencias-lista">${retrosAbertosComem.map(p => {
          const infoR = parsearInfoDebitoRetroativo_(p);
          const salR = Number((parseValorMembro_(p.valor_devido) - parseValorMembro_(p.valor_pago || 0)).toFixed(2));
          const dataFmtR = fmtDataMembro_(infoR.data, '');
          const dataTxt = dataFmtR ? ` • ${escapeHtml(dataFmtR)}` : '';
          return `
            <div class="list-item row-between">
              <div>
                <span class="badge-retro">Retroativo</span> <strong>${escapeHtml(infoR.descricao)}</strong>
                <div class="muted">Devido: ${formatBRL(p.valor_devido)} • Pago: ${formatBRL(p.valor_pago || 0)}${dataTxt}</div>
              </div>
              <div class="toolbar-inline">
                <span class="badge badge-red">Falta ${formatBRL(salR)}</span>
                <button type="button" class="btn-primary btn-sm" onclick="abrirLeitor('${p.id_participacao}')">Pagar</button>
              </div>
            </div>
          `;
        }).join('')}</div>`
      : '';

    conteudo.innerHTML = `
      <div class="saldo-bolao-head">
        <div>
          <div class="saldo-bolao-label">${tituloStatus}</div>
          ${valorDestaque}
          <div class="muted" style="margin-top:4px; font-size:0.8rem;">
            Cota fixa: <strong>${formatBRL(valorCota)}</strong> • Total: <strong>${formatBRL(valorDevido)}</strong> • Pago: <strong style="color:#34d399;">${formatBRL(valorPago)}</strong>${saldoRetroComem > 0 ? ` • Retroativo: <strong style="color:#fbbf24;">${formatBRL(saldoRetroComem)}</strong>` : ''}
          </div>
        </div>
        ${badgeDireita}
      </div>
      ${listaRetroComemHtml}

      <div class="cota-comemorativo-box">
        <div class="cota-comemorativo-row">
          <div>
            <strong style="font-size:0.9rem;">🎟️ Minhas Cotas neste Bolão</strong>
            <div class="muted" style="font-size:0.76rem;">Escolha quantas cotas deseja participar</div>
          </div>
          <div class="toolbar-inline" style="gap:8px;">
            <div class="cota-stepper">
              <button type="button" class="cota-step-btn" onclick="ajustarPassoCotaComemorativo(-1)" aria-label="Diminuir cota">−</button>
              <input id="inputMinhaCotaComem" class="cota-step-input" type="text" inputmode="decimal" value="${escapeHtml(cotaTxt)}" oninput="atualizarPreviewMinhaCotaComem()" aria-label="Quantidade de cotas" />
              <button type="button" class="cota-step-btn" onclick="ajustarPassoCotaComemorativo(1)" aria-label="Aumentar cota">+</button>
            </div>
            <button id="btnSalvarMinhaCotaComem" type="button" class="btn-primary btn-sm" onclick="salvarMinhaCotaComemorativo()" disabled>Salvar cotas</button>
          </div>
        </div>
        <div id="calcMinhaCotaComem" class="cota-comemorativo-calc"></div>
        <div id="feedbackMinhaCotaComem"></div>
      </div>
    `;

    atualizarPreviewMinhaCotaComem();
    return;
  }

  // MODO FREQUENTE (COMPORTAMENTO ORIGINAL INALTERADO)
  atualizarBotaoGrandePagar_(null);

  const meuUid = String(state.user.id_usuario || '').trim();
  const minhasAbertas = (state.participacoes || []).filter(p =>
    String(p.id_usuario || '').trim() === meuUid &&
    Number((parseValorMembro_(p.valor_devido) - parseValorMembro_(p.valor_pago || 0)).toFixed(2)) > 0
  );

  const totalPendencia = Number(
    minhasAbertas.reduce((acc, p) => {
      const sal = Math.max(0, parseValorMembro_(p.valor_devido) - parseValorMembro_(p.valor_pago || 0));
      return acc + sal;
    }, 0).toFixed(2)
  );
  const creditoDisp = Number((Number(state.meuCreditoDisponivel) || 0).toFixed(2));
  const saldoLiquido = Number((creditoDisp - totalPendencia).toFixed(2));

  card.classList.remove('saldo-positivo', 'saldo-negativo', 'saldo-zerado');

  if (saldoLiquido < 0) {
    const valorDevidoLiq = Math.abs(saldoLiquido);
    card.classList.add('saldo-negativo');

    const listaHtml = minhasAbertas.map(p => {
      const saldo = Number((parseValorMembro_(p.valor_devido) - parseValorMembro_(p.valor_pago || 0)).toFixed(2));
      const ehRetro = typeof ehParticipacaoDebitoRetroativo_ === 'function' && ehParticipacaoDebitoRetroativo_(p);
      if (ehRetro) {
        const infoR = typeof parsearInfoDebitoRetroativo_ === 'function'
          ? parsearInfoDebitoRetroativo_(p)
          : { data: '', descricao: 'Débito retroativo' };
        const dataFmtR = fmtDataMembro_(infoR.data, '');
        const dataTxt = dataFmtR ? ` • ${escapeHtml(dataFmtR)}` : '';
        return `
          <div class="list-item row-between">
            <div>
              <span class="badge-retro">Retroativo</span> <strong>${escapeHtml(infoR.descricao)}</strong>
              <div class="muted">Devido: ${formatBRL(p.valor_devido)} • Pago: ${formatBRL(p.valor_pago || 0)}${dataTxt}</div>
            </div>
            <div class="toolbar-inline">
              <span class="badge badge-red">Falta ${formatBRL(saldo)}</span>
              <button type="button" class="btn-primary btn-sm" onclick="abrirLeitor('${p.id_participacao}')">Pagar</button>
            </div>
          </div>
        `;
      }

      const rodada = (state.rodadas || []).find(r => r.id_rodada === p.id_rodada);
      const titulo = rodada
        ? (typeof obterTituloPadraoRodada_ === 'function' ? obterTituloPadraoRodada_(rodada) : rodada.descricao)
        : p.id_rodada;

      return `
        <div class="list-item row-between">
          <div>
            <strong>Rodada ${escapeHtml(titulo)}</strong>
            <div class="muted">Cota: ${String(p.fracao_cota).replace('.', ',')} • Devido: ${formatBRL(p.valor_devido)} • Pago: ${formatBRL(p.valor_pago || 0)}</div>
          </div>
          <div class="toolbar-inline">
            <span class="badge badge-red">Falta ${formatBRL(saldo)}</span>
            <button type="button" class="btn-primary btn-sm" onclick="abrirLeitor('${p.id_participacao}')">Pagar</button>
          </div>
        </div>
      `;
    }).join('');

    const notaCredito = creditoDisp > 0
      ? `<div class="muted" style="margin-top:4px; font-size:0.78rem;">Total em aberto: ${formatBRL(totalPendencia)} • Crédito disponível: ${formatBRL(creditoDisp)}</div>`
      : '';

    conteudo.innerHTML = `
      <div class="saldo-bolao-head">
        <div>
          <div class="saldo-bolao-label">⚠️ Pendência em Aberto</div>
          <div class="saldo-bolao-valor is-debt">-${formatBRL(valorDevidoLiq)}</div>
          ${notaCredito}
        </div>
        <span class="badge badge-red">${minhasAbertas.length} pendência${minhasAbertas.length > 1 ? 's' : ''}</span>
      </div>
      <div class="saldo-pendencias-lista">${listaHtml}</div>
    `;
    return;
  }

  if (saldoLiquido > 0) {
    card.classList.add('saldo-positivo');
    conteudo.innerHTML = `
      <div class="saldo-bolao-head">
        <div>
          <div class="saldo-bolao-label">💰 Crédito Disponível</div>
          <div class="saldo-bolao-valor is-ok">+${formatBRL(saldoLiquido)}</div>
          <div class="muted" style="margin-top:4px; font-size:0.8rem;">Descontado automaticamente nas próximas rodadas deste bolão.</div>
        </div>
        <span class="badge badge-green">CRÉDITO</span>
      </div>
    `;
    return;
  }

  card.classList.add('saldo-zerado');
  conteudo.innerHTML = `
    <div class="saldo-bolao-head">
      <div>
        <div class="saldo-bolao-label">✅ Saldo no Bolão</div>
        <div class="saldo-bolao-valor is-ok">${formatBRL(0)}</div>
        <div class="muted" style="margin-top:4px; font-size:0.8rem;">Tudo em dia! Se quiser adiantar um valor para as próximas rodadas, toque no botão abaixo.</div>
      </div>
      <span class="badge badge-green">EM DIA</span>
    </div>
  `;
}

function renderMinhasPendencias() {
  renderCardSaldoUsuarioBolao_();
}

function renderMeusCreditos() {
  renderCardSaldoUsuarioBolao_();

  const cardHist = document.getElementById('boxMeusCreditos');
  const listaEl = document.getElementById('listaMeusCreditos');
  if (!state.user || !cardHist || !listaEl) return;

  const meuUid = String(state.user.id_usuario || '').trim();
  const meusCreditos = (Array.isArray(state.creditos) ? state.creditos : []).filter(c =>
    String(c.id_usuario || '').trim() === meuUid
  );

  if (meusCreditos.length === 0) {
    cardHist.classList.add('hidden');
    listaEl.innerHTML = '';
    return;
  }

  cardHist.classList.remove('hidden');
  listaEl.innerHTML = meusCreditos.map(c => {
    const total = parseValorMembro_(c.valor_original);
    const disp = parseValorMembro_(c.valor_disponivel);
    const badge = disp > 0
      ? `<span class="badge badge-green">Disp. ${formatBRL(disp)}</span>`
      : `<span class="badge badge-blue">Usado</span>`;
    const link = String(c.link_comprovante || '').trim();
    const docHtml = link
      ? `<a href="${link}" target="_blank" rel="noopener noreferrer" title="Ver comprovante" class="doc-link">📄</a>`
      : '';
    const obs = String(c.observacao || '').trim();
    const metodo = String(c.metodo || 'MANUAL').toUpperCase();

    return `
      <div class="list-item row-between">
        <div>
          <strong>${formatBRL(total)}</strong> <span class="muted">(${escapeHtml(fmtDataMembro_(c.data_hora, '-'))})</span>
          <div class="muted">${escapeHtml(obs || (metodo === 'OCR' ? 'Crédito via comprovante Pix' : 'Crédito cadastrado manualmente'))}</div>
        </div>
        <div class="toolbar-inline" style="gap:6px;">
          ${docHtml}
          ${badge}
        </div>
      </div>
    `;
  }).join('');
}


// =========================================================================
// HISTÓRICO DE DEPÓSITOS — VISUALIZAR, EDITAR E APAGAR (USUÁRIO / ADMIN)
// =========================================================================
function formatarLogAlteracoesDepositoHtml_(logLista) {
  const lista = Array.isArray(logLista) ? logLista : [];
  if (lista.length <= 1) return '';

  const linhas = lista.map(ev => {
    const acao = String(ev.acao || '').toUpperCase();
    const dt = escapeHtml(fmtDataMembro_(ev.data, '-'));
    const por = escapeHtml(ev.por || 'Usuário');
    if (acao === 'CRIADO') {
      return `<li><strong>Criado</strong> em ${dt} por ${por} — ${formatBRL(ev.valor || 0)}</li>`;
    }
    if (acao === 'EDITADO') {
      const altValor = ev.valor_anterior !== undefined
        ? `de ${formatBRL(ev.valor_anterior)} para <strong>${formatBRL(ev.valor_novo)}</strong>`
        : `para <strong>${formatBRL(ev.valor_novo || 0)}</strong>`;
      return `<li><strong>Corrigido</strong> em ${dt} por ${por} — ${altValor}</li>`;
    }
    if (acao === 'EXCLUIDO') {
      return `<li><strong>Apagado</strong> em ${dt} por ${por} — valor estornado: ${formatBRL(ev.valor_anterior || 0)}</li>`;
    }
    return `<li>${escapeHtml(acao)} em ${dt} por ${por}</li>`;
  }).join('');

  return `
    <details class="deposito-audit-details">
      <summary>Histórico de alterações (${lista.length})</summary>
      <ul class="deposito-audit-list">${linhas}</ul>
    </details>
  `;
}

function montarCardDepositoItemHtml_(dep, mostrarNomeDono) {
  const status = String(dep.status || 'ATIVO').toUpperCase();
  const ehExcluido = status === 'EXCLUIDO';
  const ehEditado = status === 'EDITADO';
  const meuUid = String((state.user && state.user.id_usuario) || '').trim();
  const podeAlterar = !ehExcluido && (
    String(dep.id_usuario || '').trim() === meuUid ||
    (typeof usuarioEhAdminNoBolao === 'function' && usuarioEhAdminNoBolao())
  );

  const metodoRaw = String(dep.metodo || 'MANUAL_USUARIO').toUpperCase();
  const metodoLabel = metodoRaw === 'OCR'
    ? 'Comprovante'
    : (metodoRaw === 'MANUAL_ADMIN' ? 'Baixa Admin' : 'Manual');

  const statusBadge = ehExcluido
    ? `<span class="badge badge-red">APAGADO</span>`
    : (ehEditado ? `<span class="badge badge-amber">EDITADO</span>` : `<span class="badge badge-green">ATIVO</span>`);

  const link = String(dep.link_comprovante || '').trim();
  const docHtml = link
    ? `<a href="${link}" target="_blank" rel="noopener noreferrer" title="Ver comprovante" class="doc-link">📄</a>`
    : '';

  const idEsc = escapeHtml(dep.id_deposito);
  const botoesAcao = podeAlterar
    ? `
      <button type="button" class="btn-secondary icon-action-btn" title="Corrigir depósito" onclick="abrirModalEditarDeposito('${idEsc}')">✏️</button>
      <button type="button" class="btn-danger icon-action-btn" title="Apagar depósito" onclick="apagarDepositoUsuario('${idEsc}')">🗑️</button>
    `
    : '';

  const obsTxt = String(dep.observacao || '').trim();
  const tituloTopo = mostrarNomeDono
    ? `<strong>${escapeHtml(dep.nome_usuario || dep.id_usuario || 'Participante')}</strong>`
    : `<span class="deposito-valor ${ehExcluido ? 'is-deleted' : ''}">${formatBRL(dep.valor)}</span>`;

  const linhaValorSecundaria = mostrarNomeDono
    ? `<div class="deposito-valor ${ehExcluido ? 'is-deleted' : ''}" style="margin-top:2px;">${formatBRL(dep.valor)}</div>`
    : '';

  const infoAtualizacao = (ehEditado || ehExcluido) && dep.atualizado_em
    ? `<div class="deposito-meta">${ehExcluido ? 'Apagado' : 'Editado'} em ${escapeHtml(fmtDataMembro_(dep.atualizado_em, '-'))}${dep.editado_por ? ` por ${escapeHtml(dep.editado_por)}` : ''}</div>`
    : '';

  return `
    <div class="deposito-item ${ehExcluido ? 'is-deleted' : ''}">
      <div class="deposito-item-top">
        <div style="min-width:0; flex:1;">
          ${tituloTopo}
          ${linhaValorSecundaria}
          <div class="deposito-meta">
            ${escapeHtml(fmtDataMembro_(dep.data_deposito || dep.criado_em, '-'))} • ${escapeHtml(metodoLabel)}${obsTxt ? ` • ${escapeHtml(obsTxt)}` : ''}
          </div>
          ${infoAtualizacao}
        </div>
        <div class="deposito-actions-row">
          ${docHtml}
          ${statusBadge}
          ${botoesAcao}
        </div>
      </div>
      ${formatarLogAlteracoesDepositoHtml_(dep.log_alteracoes)}
    </div>
  `;
}

function trocarFiltroMeusDepositos(filtro, btnEl) {
  state.filtroMeusDepositos = filtro === 'ativos' ? 'ativos' : 'todos';
  document.querySelectorAll('#boxMeusDepositos .pill-btn[data-filtro]').forEach(b => {
    b.classList.toggle('active', b.dataset.filtro === state.filtroMeusDepositos);
  });
  if (btnEl) btnEl.classList.add('active');
  renderMeusDepositos();
}

function trocarEscopoDepositosAdmin(escopo, btnEl) {
  state.escopoDepositosAdmin = escopo === 'meus' ? 'meus' : 'todos';
  document.querySelectorAll('#adminFiltroDepositosWrap .pill-btn[data-escopo]').forEach(b => {
    b.classList.toggle('active', b.dataset.escopo === state.escopoDepositosAdmin);
  });
  if (btnEl) btnEl.classList.add('active');
  renderMeusDepositos();
}

function trocarUsuarioFiltroDepositosAdmin(uid) {
  state.filtroUsuarioDepositosAdmin = String(uid || '').trim();
  renderMeusDepositos();
}

function trocarFiltroResumoDepositos(filtro, btnEl) {
  state.filtroResumoDepositos = filtro === 'ativos' ? 'ativos' : 'todos';
  document.querySelectorAll('#cardResumoDepositos .pill-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.filtro === state.filtroResumoDepositos);
  });
  if (btnEl) btnEl.classList.add('active');
  renderResumoMensal();
}

function renderMeusDepositos() {
  const card = document.getElementById('boxMeusDepositos');
  const listaEl = document.getElementById('listaMeusDepositos');
  const tituloEl = document.getElementById('tituloBoxDepositos');
  const adminWrap = document.getElementById('adminFiltroDepositosWrap');
  const selWrap = document.getElementById('filtroUsuarioDepositosAdminWrap');
  const selUser = document.getElementById('filtroUsuarioDepositosAdmin');
  const badgeTotal = document.getElementById('depositosAdminTotalBadge');
  if (!state.user || !card || !listaEl) return;

  const isAdmin = typeof usuarioEhAdminNoBolao === 'function' && usuarioEhAdminNoBolao();
  const meuUid = String(state.user.id_usuario || '').trim();
  const todosBolao = Array.isArray(state.historicoDepositos) ? state.historicoDepositos : [];

  document.querySelectorAll('#boxMeusDepositos .pill-btn[data-filtro]').forEach(b => {
    b.classList.toggle('active', b.dataset.filtro === state.filtroMeusDepositos);
  });

  if (!isAdmin) {
    if (adminWrap) adminWrap.classList.add('hidden');
    if (tituloEl) tituloEl.textContent = '📜 Meus Depósitos & Histórico';

    const meusTodos = todosBolao.filter(d => String(d.id_usuario || '').trim() === meuUid);
    if (meusTodos.length === 0) {
      card.classList.add('hidden');
      listaEl.innerHTML = '';
      return;
    }

    card.classList.remove('hidden');
    const filtrados = state.filtroMeusDepositos === 'ativos'
      ? meusTodos.filter(d => String(d.status || 'ATIVO').toUpperCase() !== 'EXCLUIDO')
      : meusTodos;

    if (filtrados.length === 0) {
      listaEl.innerHTML = '<div class="muted">Nenhum depósito ativo neste filtro. Troque para <strong>Todos</strong> para ver os registros apagados.</div>';
      return;
    }

    listaEl.innerHTML = filtrados.map(d => montarCardDepositoItemHtml_(d, false)).join('');
    return;
  }

  // MODO ADMIN: vê, filtra, edita e apaga depósitos de todos os usuários do bolão
  if (todosBolao.length === 0) {
    card.classList.add('hidden');
    listaEl.innerHTML = '';
    return;
  }

  card.classList.remove('hidden');
  if (adminWrap) adminWrap.classList.remove('hidden');

  const escopo = state.escopoDepositosAdmin === 'meus' ? 'meus' : 'todos';
  document.querySelectorAll('#adminFiltroDepositosWrap .pill-btn[data-escopo]').forEach(b => {
    b.classList.toggle('active', b.dataset.escopo === escopo);
  });

  if (tituloEl) {
    tituloEl.textContent = escopo === 'todos'
      ? '📜 Depósitos do Bolão (Admin)'
      : '📜 Meus Depósitos & Histórico';
  }

  // Monta dropdown de participantes presentes no bolão / histórico
  if (selWrap) selWrap.classList.toggle('hidden', escopo !== 'todos');
  if (selUser && escopo === 'todos') {
    const mapaNomes = {};
    const contagemPorUid = {};
    (state.usuarios || []).forEach(u => {
      const uid = String(u.id_usuario || '').trim();
      if (uid) mapaNomes[uid] = String(u.nome || uid).trim();
    });
    todosBolao.forEach(d => {
      const uid = String(d.id_usuario || '').trim();
      if (!uid) return;
      if (!mapaNomes[uid]) mapaNomes[uid] = String(d.nome_usuario || uid).trim();
      contagemPorUid[uid] = (contagemPorUid[uid] || 0) + 1;
    });

    const uidsComDeposito = Object.keys(contagemPorUid).sort((a, b) =>
      String(mapaNomes[a] || a).localeCompare(String(mapaNomes[b] || b))
    );

    const filtroAtual = String(state.filtroUsuarioDepositosAdmin || '').trim();
    const filtroValido = uidsComDeposito.includes(filtroAtual) ? filtroAtual : '';
    if (filtroValido !== filtroAtual) state.filtroUsuarioDepositosAdmin = filtroValido;

    selUser.innerHTML = `<option value="">Todos os participantes (${todosBolao.length} lançamento${todosBolao.length === 1 ? '' : 's'})</option>` +
      uidsComDeposito.map(uid => {
        const qtd = contagemPorUid[uid] || 0;
        const selAttr = filtroValido === uid ? 'selected' : '';
        return `<option value="${escapeHtml(uid)}" ${selAttr}>${escapeHtml(mapaNomes[uid])} (${qtd})</option>`;
      }).join('');
  }

  let baseLista = todosBolao;
  if (escopo === 'meus') {
    baseLista = todosBolao.filter(d => String(d.id_usuario || '').trim() === meuUid);
  } else if (state.filtroUsuarioDepositosAdmin) {
    baseLista = todosBolao.filter(d => String(d.id_usuario || '').trim() === state.filtroUsuarioDepositosAdmin);
  }

  const ativosBase = baseLista.filter(d => String(d.status || 'ATIVO').toUpperCase() !== 'EXCLUIDO');
  const somaAtivos = Number(
    ativosBase.reduce((acc, d) => acc + parseValorMembro_(d.valor), 0).toFixed(2)
  );
  if (badgeTotal) {
    badgeTotal.textContent = `${formatBRL(somaAtivos)} • ${ativosBase.length} ativo${ativosBase.length === 1 ? '' : 's'}`;
  }

  const filtrados = state.filtroMeusDepositos === 'ativos' ? ativosBase : baseLista;
  if (filtrados.length === 0) {
    listaEl.innerHTML = '<div class="muted">Nenhum depósito encontrado neste filtro.</div>';
    return;
  }

  const mostrarNomeDono = escopo === 'todos';
  listaEl.innerHTML = `<div style="max-height:460px; overflow-y:auto;">` +
    filtrados.map(d => montarCardDepositoItemHtml_(d, mostrarNomeDono)).join('') +
    `</div>`;
}

function abrirModalEditarDeposito(idDeposito) {
  const dep = (Array.isArray(state.historicoDepositos) ? state.historicoDepositos : []).find(
    d => String(d.id_deposito || '').trim() === String(idDeposito || '').trim()
  );
  if (!dep) return;

  const idEl = document.getElementById('editDepId');
  const resEl = document.getElementById('editDepResumo');
  const valEl = document.getElementById('editDepValor');
  const dtEl = document.getElementById('editDepData');
  const obsEl = document.getElementById('editDepObs');
  const fbEl = document.getElementById('editDepFeedback');

  if (idEl) idEl.value = dep.id_deposito;
  if (resEl) {
    resEl.textContent = `${dep.nome_usuario || 'Participante'} • Valor atual: ${formatBRL(dep.valor)}`;
  }
  if (valEl) valEl.value = Number(dep.valor || 0).toFixed(2).replace('.', ',');
  if (dtEl) {
    dtEl.value = typeof dataBRParaISO_ === 'function' ? dataBRParaISO_(dep.data_deposito) : '';
  }
  if (obsEl) obsEl.value = dep.observacao || '';
  if (fbEl) fbEl.innerHTML = '';

  document.getElementById('editarDepositoModal')?.classList.remove('hidden');
}

function fecharModalEditarDeposito() {
  document.getElementById('editarDepositoModal')?.classList.add('hidden');
}

async function salvarEdicaoDepositoUsuario() {
  const idDep = String(document.getElementById('editDepId')?.value || '').trim();
  const valor = parseValorMembro_(document.getElementById('editDepValor')?.value);
  const dataIso = String(document.getElementById('editDepData')?.value || '').trim();
  const dataBR = typeof dataISOParaBR_ === 'function' ? dataISOParaBR_(dataIso) : dataIso;
  const observacao = String(document.getElementById('editDepObs')?.value || '').trim();

  if (!idDep) return;
  if (valor <= 0) {
    showMsg('editDepFeedback', 'Informe um valor maior que R$ 0,00.', 'err');
    return;
  }

  const btn = document.getElementById('btnSalvarEdicaoDep');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Salvando...';
  }
  showMsg('editDepFeedback', '⏳ Salvando correção e recalculando saldo...', 'warn');

  try {
    const res = await apiPost({
      action: 'editarDepositoUsuario',
      bolao_id: state.bolaoId,
      id_deposito: idDep,
      valor,
      data_deposito: dataBR,
      observacao
    });
    if (!res || !res.success) {
      throw new Error((res && res.message) || 'Não foi possível corrigir o depósito.');
    }
    fecharModalEditarDeposito();
    await carregarDashboard({ forcarNova: true });
    alert(res.message || 'Depósito corrigido com sucesso!');
  } catch (err) {
    showMsg('editDepFeedback', `❌ ${escapeHtml(err && err.message ? err.message : String(err))}`, 'err');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Salvar Correção';
    }
  }
}

async function apagarDepositoUsuario(idDeposito) {
  const dep = (Array.isArray(state.historicoDepositos) ? state.historicoDepositos : []).find(
    d => String(d.id_deposito || '').trim() === String(idDeposito || '').trim()
  );
  if (!dep) return;

  const donoNome = dep.nome_usuario ? ` de ${dep.nome_usuario}` : '';
  const msgConf = `Apagar o depósito de ${formatBRL(dep.valor)}${donoNome} (${fmtDataMembro_(dep.data_deposito, '-')})?\n\nO saldo de pendências e créditos será recalculado automaticamente e o registro ficará guardado no histórico como APAGADO.`;
  if (!confirm(msgConf)) return;

  try {
    const res = await apiPost({
      action: 'excluirDepositoUsuario',
      bolao_id: state.bolaoId,
      id_deposito: dep.id_deposito
    });
    if (!res || !res.success) {
      throw new Error((res && res.message) || 'Não foi possível apagar o depósito.');
    }
    await carregarDashboard({ forcarNova: true });
    alert(res.message || 'Depósito apagado e saldo recalculado!');
  } catch (err) {
    alert('Erro ao apagar depósito: ' + (err && err.message ? err.message : String(err)));
  }
}

function irParaPagarParticipacao(idParticipacao) {
  trocarAba('tabPagar');
  setTimeout(() => abrirLeitor(idParticipacao), 80);
}

// =========================================================================
// ABA 2 (UNIFICADA): JOGOS POR CONCURSO + CONCURSOS & RATEIOS
// =========================================================================
function renderModoMinimoComemorativo_() {
  const bolao = typeof obterBolaoAtivoLocal === 'function' ? obterBolaoAtivoLocal() : null;
  const ehComem = typeof bolaoEhComemorativo_ === 'function' && bolaoEhComemorativo_(bolao);
  const cardMin = document.getElementById('cardComemorativoMinimo');
  const pillsEl = document.getElementById('jogosRodadasFilterPills');
  const cardConc = document.getElementById('cardJogosConcursos');
  const cardRod = document.getElementById('cardRodadas');
  const btnRep = document.getElementById('btnAbrirRepetirConcurso');

  if (!ehComem) {
    cardMin?.classList.add('hidden');
    pillsEl?.classList.remove('hidden');
    cardConc?.classList.toggle('hidden', state.visaoJogosRodadas === 'rodadas');
    cardRod?.classList.toggle('hidden', state.visaoJogosRodadas === 'jogos');
    return false;
  }

  pillsEl?.classList.add('hidden');
  cardConc?.classList.add('hidden');
  cardRod?.classList.add('hidden');
  btnRep?.classList.add('hidden');

  if (!cardMin) return true;
  cardMin.classList.remove('hidden');

  const isAdmin = usuarioEhAdminNoBolao();
  const concAlvo = typeof obterConcursoAlvoBolao_ === 'function' ? obterConcursoAlvoBolao_(bolao) : '';
  const mapaIdsGrupo = obterMapaIdsGrupoPorRodada_();

  const itensJogos = [];
  const vistos = new Set();
  (state.rodadas || []).forEach(r => {
    const jogos = Array.isArray(r.jogos) ? r.jogos : [];
    if (jogos.length === 0) return;
    const concsR = obterConcursosDaRodadaLocal(r);
    if (concAlvo && concsR.length > 0 && !concsR.includes(concAlvo)) return;
    const idsGrupo = mapaIdsGrupo[String(r.id_rodada)] || String(r.id_rodada);
    jogos.forEach(dez => {
      const norm = dez.map(n => String(n).padStart(2, '0'));
      const chave = norm.join('-');
      if (vistos.has(chave)) return;
      vistos.add(chave);
      itensJogos.push({ idRodada: r.id_rodada, idsGrupo, dezenas: norm });
    });
  });

  if (!concAlvo) {
    const dicaAdmin = isAdmin
      ? `<div class="muted" style="margin-top:8px; font-size:0.82rem;">Como administrador, abra <strong>Admin → Bolões</strong> e preencha o campo <strong>Concurso Único (Mega-Sena)</strong> deste bolão.</div>`
      : '';
    cardMin.innerHTML = `
      <div class="comem-min-header">
        <div class="card-title-row" style="margin-bottom:0;">
          <h2 style="margin:0;">🎯 ${escapeHtml((bolao && bolao.nome) || 'Bolão Comemorativo')}</h2>
        </div>
        <span class="badge badge-amber">Concurso não definido</span>
      </div>
      <div class="comem-min-status">
        ⏳ Aguardando definição do concurso único deste bolão comemorativo.
        ${dicaAdmin}
      </div>
    `;
    return true;
  }

  const resultado = (state.resultados || []).find(res => String(res.concurso || '').trim() === concAlvo) || null;
  const conf = conferirListaJogos(itensJogos.map(i => i.dezenas), resultado);

  let statusHtml = '';
  const badgeTopo = `<span class="comem-min-concurso-pill">🎟️ Concurso ${escapeHtml(concAlvo)}</span>`;

  if (resultado) {
    const bolinhasRes = (resultado.dezenas || []).map(d => `<span class="ball">${escapeHtml(d)}</span>`).join('');
    const premiosBadges = [];
    if (conf.senas > 0) premiosBadges.push(`<span class="badge badge-gold">🎉 ${conf.senas} SENA</span>`);
    if (conf.quinas > 0) premiosBadges.push(`<span class="badge badge-green">🏆 ${conf.quinas} QUINA</span>`);
    if (conf.quadras > 0) premiosBadges.push(`<span class="badge badge-amber">🍀 ${conf.quadras} QUADRA</span>`);
    const btnEditRes = isAdmin
      ? `<button type="button" class="btn-secondary icon-action-btn" onclick="abrirModalEditarResultado('${escapeHtml(concAlvo)}')">✏️ Resultado</button>`
      : '';

    statusHtml = `
      <div class="comem-min-status">
        <div class="row-between" style="margin-bottom:8px;">
          <div><strong>🎱 Resultado oficial — Concurso ${escapeHtml(concAlvo)}</strong> <span class="muted">(${escapeHtml(fmtDataMembro_(resultado.data_apuracao, '-'))})</span></div>
          <div class="toolbar-inline" style="gap:6px;">
            ${premiosBadges.join('')}
            ${btnEditRes}
          </div>
        </div>
        <div class="balls-wrap" style="margin:0;">${bolinhasRes}</div>
      </div>
    `;
  } else {
    const btnLancarRes = isAdmin
      ? `<button type="button" class="btn-secondary icon-action-btn" onclick="abrirModalEditarResultado('${escapeHtml(concAlvo)}')">➕ Lançar resultado</button>`
      : '';
    statusHtml = `
      <div class="comem-min-status row-between">
        <div>⏳ <strong>Aguardando sorteio do concurso ${escapeHtml(concAlvo)}</strong>.</div>
        ${btnLancarRes}
      </div>
    `;
  }

  let jogosHtml = '';
  if (itensJogos.length > 0) {
    const linhas = conf.itens.map((c, idx) => {
      const meta = itensJogos[idx];
      const btnEdit = isAdmin
        ? `<button type="button" class="btn-secondary icon-action-btn" title="Editar jogos" onclick="abrirModalEditarRodada('${escapeHtml(meta.idsGrupo)}')">✏️</button>`
        : '';
      const dir = (c.badgeStatus || btnEdit)
        ? `<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">${c.badgeStatus || ''}${btnEdit}</div>`
        : '';
      return `
        <div class="jogo-row ${c.rowClass}">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span class="muted" style="min-width:44px; font-weight:700;">#${idx + 1}</span>
            ${c.bolinhasHtml}
          </div>
          ${dir}
        </div>
      `;
    }).join('');

    jogosHtml = `
      <div class="comem-min-jogos-wrap">
        <div class="row-between" style="margin-bottom:8px;">
          <strong style="font-size:0.9rem;">🎟️ Jogos do Concurso ${escapeHtml(concAlvo)}</strong>
          <span class="muted">${itensJogos.length} jogo${itensJogos.length > 1 ? 's' : ''}</span>
        </div>
        ${linhas}
      </div>
    `;
  } else {
    jogosHtml = `
      <div class="comem-min-jogos-wrap muted">
        Nenhum jogo cadastrado ainda para o concurso ${escapeHtml(concAlvo)}.
      </div>
    `;
  }

  cardMin.innerHTML = `
    <div class="comem-min-header">
      <div class="card-title-row" style="margin-bottom:0;">
        <h2 style="margin:0;">🎯 ${escapeHtml((bolao && bolao.nome) || 'Bolão Comemorativo')}</h2>
      </div>
      ${badgeTopo}
    </div>
    ${statusHtml}
    ${jogosHtml}
  `;
  return true;
}

function trocarVisaoJogosRodadas(visao, btnEl) {
  const modo = ['ambos', 'jogos', 'rodadas'].includes(visao) ? visao : 'ambos';
  state.visaoJogosRodadas = modo;

  document.querySelectorAll('#tabJogosRodadas .unified-top-bar .pill-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.visao === modo);
  });
  if (btnEl) btnEl.classList.add('active');

  if (renderModoMinimoComemorativo_()) return;

  document.getElementById('cardJogosConcursos')?.classList.toggle('hidden', modo === 'rodadas');
  document.getElementById('cardRodadas')?.classList.toggle('hidden', modo === 'jogos');
}

function alternarOrdemConcursos() {
  state.ordemConcursosDesc = true;
  renderJogosPorConcurso();
}

function toggleTodosConcursos(expandir) {
  document.querySelectorAll('#listaJogosPorConcurso details.concurso-accordion').forEach(d => {
    d.open = expandir;
  });
}

function obterMapaIdsGrupoPorRodada_() {
  const porChave = {};
  (state.rodadas || []).forEach(r => {
    const chave = typeof obterChaveAgrupamentoRodada_ === 'function'
      ? obterChaveAgrupamentoRodada_(r)
      : ('id_' + String(r.id_rodada || ''));
    if (!porChave[chave]) porChave[chave] = [];
    porChave[chave].push(String(r.id_rodada));
  });

  const mapa = {};
  Object.values(porChave).forEach(ids => {
    const joined = ids.join(',');
    ids.forEach(id => { mapa[id] = joined; });
  });
  return mapa;
}

function renderJogosPorConcurso() {
  if (renderModoMinimoComemorativo_()) return;
  const container = document.getElementById('listaJogosPorConcurso');
  if (!container) return;

  const isAdmin = usuarioEhAdminNoBolao();
  const mapaIdsGrupo = obterMapaIdsGrupoPorRodada_();
  const grupos = {};

  state.rodadas.forEach(r => {
    const jogos = Array.isArray(r.jogos) ? r.jogos : [];
    if (jogos.length === 0) return;

    const concursosDaRodada = obterConcursosDaRodadaLocal(r);
    const alvos = concursosDaRodada.length > 0 ? concursosDaRodada : ['__SEM_CONCURSO__'];
    const idsGrupo = mapaIdsGrupo[String(r.id_rodada)] || String(r.id_rodada);

    alvos.forEach(conc => {
      if (!grupos[conc]) {
        grupos[conc] = {
          concurso: conc,
          num: conc === '__SEM_CONCURSO__' ? -1 : parseInt(conc, 10) || 0,
          itens: []
        };
      }
      jogos.forEach(dezenas => {
        grupos[conc].itens.push({
          idRodada: r.id_rodada,
          idsGrupo,
          dezenas: dezenas.map(n => String(n).padStart(2, '0'))
        });
      });
    });
  });

  const listaGrupos = Object.values(grupos);
  const temConcursoRepetivel = listaGrupos.some(g => g.concurso !== '__SEM_CONCURSO__' && g.itens.length > 0);
  document.getElementById('btnAbrirRepetirConcurso')?.classList.toggle('hidden', !(isAdmin && temConcursoRepetivel));

  if (listaGrupos.length === 0) {
    container.innerHTML = `<p class="muted">Nenhum jogo cadastrado.</p>`;
    return;
  }

  // Sempre em ordem decrescente (concurso mais recente no topo)
  listaGrupos.sort((a, b) => {
    if (a.concurso === '__SEM_CONCURSO__') return 1;
    if (b.concurso === '__SEM_CONCURSO__') return -1;
    return b.num - a.num;
  });

  container.innerHTML = listaGrupos.map((g, gIdx) => {
    const ehValido = g.concurso !== '__SEM_CONCURSO__';
    const resultado = ehValido
      ? state.resultados.find(res => String(res.concurso).trim() === g.concurso)
      : null;

    const conf = conferirListaJogos(g.itens.map(i => i.dezenas), resultado);

    const linhasHtml = conf.itens.map((c, idx) => {
      const meta = g.itens[idx];
      const badgeStatus = ehValido ? c.badgeStatus : '';
      const btnEditJogo = isAdmin
        ? `<button type="button" class="btn-secondary icon-action-btn" title="Editar rodada e jogos" onclick="abrirModalEditarRodada('${escapeHtml(meta.idsGrupo)}')">✏️</button>`
        : '';

      const direitaHtml = (badgeStatus || btnEditJogo)
        ? `<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">${badgeStatus}${btnEditJogo}</div>`
        : '';

      return `
        <div class="jogo-row ${c.rowClass}">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span class="muted" style="min-width:44px; font-weight:700;">#${idx + 1}</span>
            ${c.bolinhasHtml}
          </div>
          ${direitaHtml}
        </div>
      `;
    }).join('');

    const badgesPremio = [];
    if (conf.senas > 0) badgesPremio.push(`<span class="badge badge-gold">🎉 ${conf.senas} SENA</span>`);
    if (conf.quinas > 0) badgesPremio.push(`<span class="badge badge-green">🏆 ${conf.quinas} QUINA</span>`);
    if (conf.quadras > 0) badgesPremio.push(`<span class="badge badge-amber">🍀 ${conf.quadras} QUADRA</span>`);
    if (!conf.conferido) {
      badgesPremio.push(`<span class="badge badge-blue">${ehValido ? 'Aguardando' : 'Sem nº'}</span>`);
    }

    const tituloConcurso = ehValido ? `Concurso ${g.concurso}` : 'Sem concurso';
    const btnEditResConc = (isAdmin && ehValido)
      ? `<div class="toolbar-inline" style="gap:6px;">
          <button type="button" class="btn-primary icon-action-btn" title="Repetir todos os jogos deste concurso em outros concursos" onclick="abrirModalRepetirConcurso('${escapeHtml(g.concurso)}')">🔁 Repetir jogos</button>
          <button type="button" class="btn-secondary icon-action-btn" onclick="abrirModalEditarResultado('${escapeHtml(g.concurso)}')">${resultado ? '✏️ Editar resultado' : '➕ Lançar resultado'}</button>
        </div>`
      : '';

    const subResultado = resultado
      ? `
        <div style="margin:10px 0;">
          <div class="row-between" style="margin-bottom:6px;">
            <span class="muted">Sorteio ${resultado.concurso} (${escapeHtml(fmtDataMembro_(resultado.data_apuracao, '-'))})</span>
            ${btnEditResConc}
          </div>
          <div class="balls-wrap" style="margin:0;">
            ${resultado.dezenas.map(d => `<span class="ball" style="width:32px; height:32px; font-size:0.84rem;">${d}</span>`).join('')}
          </div>
        </div>
      `
      : `
        <div class="row-between" style="margin:10px 0;">
          <span class="muted">${ehValido ? `Aguardando concurso ${g.concurso}.` : 'Sem concurso vinculado.'}</span>
          ${btnEditResConc}
        </div>
      `;

    return `
      <details class="concurso-accordion" ${gIdx === 0 ? 'open' : ''}>
        <summary>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="concurso-chevron">▸</span>
            <strong>${tituloConcurso}</strong>
            <span class="muted">(${g.itens.length} jogo${g.itens.length > 1 ? 's' : ''})</span>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${badgesPremio.join('')}
          </div>
        </summary>
        <div class="concurso-body">
          ${subResultado}
          ${linhasHtml}
        </div>
      </details>
    `;
  }).join('');
}

function agruparRodadasPorIntervalo_() {
  const ordem = [];
  const mapa = {};

  (state.rodadas || []).forEach(r => {
    const chave = typeof obterChaveAgrupamentoRodada_ === 'function'
      ? obterChaveAgrupamentoRodada_(r)
      : ('id_' + String(r.id_rodada || ''));

    if (!mapa[chave]) {
      const concursos = obterConcursosDaRodadaLocal(r);
      const titulo = typeof obterTituloPadraoRodada_ === 'function'
        ? obterTituloPadraoRodada_(r)
        : String(r.descricao || r.id_rodada || 'Rodada');
      const nums = concursos.map(c => parseInt(c, 10)).filter(n => !isNaN(n));
      const maxConc = nums.length > 0 ? Math.max(...nums) : -1;
      const minConc = nums.length > 0 ? Math.min(...nums) : -1;

      mapa[chave] = {
        chave,
        titulo,
        concursos,
        maxConc,
        minConc,
        data_bilhete: r.data_bilhete || '',
        valor_total: 0,
        jogos: [],
        rodadas: [],
        idsRodadas: [],
        principalId: r.id_rodada
      };
      ordem.push(mapa[chave]);
    }

    const g = mapa[chave];
    g.rodadas.push(r);
    g.idsRodadas.push(String(r.id_rodada));
    g.valor_total = Number((g.valor_total + parseValorMembro_(r.valor_total)).toFixed(2));
    if (!g.data_bilhete && r.data_bilhete) g.data_bilhete = r.data_bilhete;

    const jogosR = Array.isArray(r.jogos) ? r.jogos : [];
    jogosR.forEach(j => g.jogos.push(j));
  });

  // Sempre ordem decrescente (intervalo de concursos mais recente no topo)
  ordem.sort((a, b) => (b.maxConc - a.maxConc) || (b.minConc - a.minConc));
  return ordem;
}

function montarBlocoJogosConferencia(rodadaOuGrupo) {
  const jogos = Array.isArray(rodadaOuGrupo.jogos) ? rodadaOuGrupo.jogos : [];
  if (jogos.length === 0) {
    return '<div class="muted">Sem dezenas cadastradas nesta rodada.</div>';
  }

  const concursos = Array.isArray(rodadaOuGrupo.concursos) && rodadaOuGrupo.concursos.length > 0
    ? rodadaOuGrupo.concursos
    : obterConcursosDaRodadaLocal(rodadaOuGrupo);

  const resultadosDaRodada = concursos
    .map(c => state.resultados.find(res => String(res.concurso).trim() === String(c).trim()))
    .filter(Boolean)
    .sort((a, b) => (parseInt(b.concurso, 10) || 0) - (parseInt(a.concurso, 10) || 0));

  if (resultadosDaRodada.length === 0) {
    const conf = conferirListaJogos(jogos, null);
    return conf.itens.map((c, idx) => `
      <div class="jogo-row">
        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
          <span class="muted" style="min-width:48px;">Jogo ${idx + 1}</span>
          ${c.bolinhasHtml}
        </div>
        <div><span class="badge badge-blue">Aguardando</span></div>
      </div>
    `).join('');
  }

  const blocosPorConcurso = resultadosDaRodada.map((res, rIdx) => {
    const conf = conferirListaJogos(jogos, res);
    const linhas = conf.itens.map((c, idx) => `
      <div class="jogo-row ${c.rowClass}">
        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
          <span class="muted" style="min-width:48px;">Jogo ${idx + 1}</span>
          ${c.bolinhasHtml}
        </div>
        ${c.badgeStatus ? `<div>${c.badgeStatus}</div>` : ''}
      </div>
    `).join('');

    const bolinhasResultado = (Array.isArray(res.dezenas) ? res.dezenas : [])
      .map(d => `<span class="ball" style="width:32px; height:32px; font-size:0.84rem;">${d}</span>`)
      .join('');

    return `
      <div style="margin-top:${rIdx === 0 ? '0' : '14px'};">
        <div class="muted" style="margin-bottom:6px;">
          Concurso <strong>${res.concurso}</strong> (${escapeHtml(fmtDataMembro_(res.data_apuracao, '-'))})
        </div>
        <div class="balls-wrap" style="margin:0 0 8px;">
          ${bolinhasResultado}
        </div>
        ${linhas}
      </div>
    `;
  }).join('');

  const pendentes = concursos
    .filter(c => !resultadosDaRodada.some(r => String(r.concurso).trim() === String(c).trim()))
    .sort((a, b) => (parseInt(b, 10) || 0) - (parseInt(a, 10) || 0));
  const avisoPendentes = pendentes.length > 0
    ? `<div class="muted" style="margin-top:8px;">Aguardando sorteio: ${pendentes.join(', ')}</div>`
    : '';

  return `${blocosPorConcurso}${avisoPendentes}`;
}

function renderRodadas() {
  if (renderModoMinimoComemorativo_()) return;
  const container = document.getElementById('listaRodadas');
  if (!container) return;
  if (state.rodadas.length === 0) {
    container.innerHTML = `<p class="muted">Nenhuma rodada cadastrada.</p>`;
    return;
  }

  const isAdmin = usuarioEhAdminNoBolao();
  const grupos = agruparRodadasPorIntervalo_();

  container.innerHTML = grupos.map((g, gIdx) => {
    const dataBilheteFmt = fmtDataMembro_(g.data_bilhete, '');
    const tagDataBilhete = dataBilheteFmt ? `<span class="badge badge-green">📅 ${escapeHtml(dataBilheteFmt)}</span>` : '';
    const blocoJogos = montarBlocoJogosConferencia(g);

    const idsSet = new Set(g.idsRodadas);
    const parts = state.participacoes.filter(p => idsSet.has(String(p.id_rodada)));
    const pendentesCount = parts.filter(p => (parseValorMembro_(p.valor_devido) - parseValorMembro_(p.valor_pago)) > 0).length;
    const idsParam = escapeHtml(g.idsRodadas.join(','));

    const botoesRodadaAdmin = isAdmin
      ? `<div class="toolbar-inline" style="gap:6px;" onclick="event.stopPropagation()">
          <button type="button" class="btn-secondary icon-action-btn" onclick="event.preventDefault(); event.stopPropagation(); abrirModalPagamentosRodada('${idsParam}')">💳${pendentesCount > 0 ? ` ${pendentesCount}` : ''}</button>
          <button type="button" class="btn-secondary icon-action-btn" title="Editar rodada" onclick="event.preventDefault(); event.stopPropagation(); abrirModalEditarRodada('${idsParam}')">✏️</button>
          <button type="button" class="btn-danger icon-action-btn" title="Excluir rodada" onclick="event.preventDefault(); event.stopPropagation(); excluirRodadaAdmin('${idsParam}')" aria-label="Excluir rodada">🗑️</button>
        </div>`
      : '';

    return `
      <details class="concurso-accordion" ${gIdx === 0 ? 'open' : ''}>
        <summary>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="concurso-chevron">▸</span>
            <strong>${escapeHtml(g.titulo)}</strong>
            ${tagDataBilhete}
          </div>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="badge-gasto-rodada">${formatBRL(g.valor_total)}</span>
            ${botoesRodadaAdmin}
          </div>
        </summary>
        <div class="concurso-body">
          ${blocoJogos}
        </div>
      </details>
    `;
  }).join('');
}

async function baixaManualAdmin(idParticipacao, idUsuario, saldo) {
  if (!confirm(`Confirmar baixa manual de ${formatBRL(saldo)}?`)) return;
  try {
    const res = await apiPost({
      action: 'registrarPagamento',
      id_participacao: idParticipacao,
      id_usuario: idUsuario,
      id_transacao: '',
      valor_pago: saldo,
      metodo: 'MANUAL'
    });
    alert(res.message);
    if (res.success) {
      await carregarDashboard();
      if (typeof atualizarModalPagamentosRodadaSeAberto === 'function') {
        atualizarModalPagamentosRodadaSeAberto();
      }
    }
  } catch (err) {
    alert('Erro na baixa manual: ' + err.message);
  }
}

// =========================================================================
// ABA 3: RESUMO MENSAL & RANKINGS
// =========================================================================
function formatarLabelCurtoMes_(key, fallbackLabel) {
  const m = String(key || '').match(/^(\d{4})-(\d{2})$/);
  if (!m) return fallbackLabel || 'Sem data';
  const nomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const idx = parseInt(m[2], 10) - 1;
  if (idx < 0 || idx > 11) return fallbackLabel || key;
  return `${nomes[idx]}/${m[1].slice(-2)}`;
}

function formatarSaldoResumoHtml_(saldoNum) {
  const val = Number((Number(saldoNum) || 0).toFixed(2));
  if (val > 0) {
    return `<span class="pivot-saldo-pos">+${formatBRL(val)}</span>`;
  }
  if (val < 0) {
    return `<span class="pivot-saldo-neg">-${formatBRL(Math.abs(val))}</span>`;
  }
  return `<span class="pivot-saldo-zero">${formatBRL(0)}</span>`;
}

function calcularDadosResumoPivot_() {
  const mapaRodadaMes = {};
  const mesesMap = {};

  const garantirMes_ = infoMes => {
    const k = infoMes && infoMes.key ? infoMes.key : '0000-00';
    const lbl = infoMes && infoMes.label ? infoMes.label : 'Sem data';
    if (!mesesMap[k]) {
      mesesMap[k] = {
        key: k,
        label: lbl,
        shortLabel: formatarLabelCurtoMes_(k, lbl),
        totalConsumo: 0,
        totalPago: 0,
        totalDeve: 0,
        totalDepositoMes: 0
      };
    }
    return mesesMap[k];
  };

  (state.rodadas || []).forEach(r => {
    const infoMes = extrairChaveMes(r.data_bilhete || r.data_criacao);
    mapaRodadaMes[r.id_rodada] = infoMes;
    garantirMes_(infoMes);
  });

  const membrosMap = {};
  const garantirMembro_ = (uid, nomeFallback, cotaFallback = null) => {
    const id = String(uid || '').trim();
    if (!id) return null;
    if (!membrosMap[id]) {
      membrosMap[id] = {
        id_usuario: id,
        nome: nomeFallback || id,
        cota_padrao: cotaFallback,
        meses: {},
        totalConsumo: 0,
        totalPago: 0,
        totalDeve: 0,
        creditoDisponivel: 0,
        creditoOriginal: 0,
        totalDepositado: 0,
        saldoTotal: 0,
        _pagamentosParts: []
      };
    }
    return membrosMap[id];
  };

  const garantirCelulaMes_ = (mObj, infoMes) => {
    const mesObj = garantirMes_(infoMes);
    if (!mObj.meses[mesObj.key]) {
      mObj.meses[mesObj.key] = { consumo: 0, pago: 0, deve: 0, deposito: 0 };
    }
    return { cel: mObj.meses[mesObj.key], mesObj };
  };

  (state.usuarios || []).forEach(u => {
    const cota = u.cota_padrao !== undefined && u.cota_padrao !== '' ? Number(u.cota_padrao) : null;
    garantirMembro_(u.id_usuario, u.nome || u.id_usuario, cota);
  });

  // 1. OUT (gastos em jogos) por mês a partir das participações
  (state.participacoes || []).forEach(p => {
    const mObj = garantirMembro_(p.id_usuario, p.nome_usuario || p.id_usuario, null);
    if (!mObj) return;
    const devido = parseValorMembro_(p.valor_devido);
    const pago = parseValorMembro_(p.valor_pago);
    const saldo = Math.max(0, Number((devido - pago).toFixed(2)));

    let infoMes = mapaRodadaMes[p.id_rodada];
    if (!infoMes) {
      if (typeof ehParticipacaoDebitoRetroativo_ === 'function' && ehParticipacaoDebitoRetroativo_(p)) {
        const infoR = typeof parsearInfoDebitoRetroativo_ === 'function'
          ? parsearInfoDebitoRetroativo_(p)
          : { data: '', descricao: 'Débito retroativo' };
        infoMes = infoR.data ? extrairChaveMes(infoR.data) : { key: '0000-00', label: 'Anterior' };
      } else if (String(p.id_rodada || '').startsWith('COTA_FIXA_')) {
        const bAtual = typeof obterBolaoAtivoLocal === 'function' ? obterBolaoAtivoLocal() : null;
        const dataRef = (bAtual && bAtual.data_criacao) || p.data_pagamento || new Date().toISOString();
        infoMes = extrairChaveMes(dataRef);
      } else {
        infoMes = { key: '0000-00', label: 'Sem data' };
      }
    }
    const { cel, mesObj } = garantirCelulaMes_(mObj, infoMes);

    cel.consumo = Number((cel.consumo + devido).toFixed(2));
    cel.pago = Number((cel.pago + pago).toFixed(2));
    cel.deve = Number((cel.deve + saldo).toFixed(2));

    mObj.totalConsumo = Number((mObj.totalConsumo + devido).toFixed(2));
    mObj.totalPago = Number((mObj.totalPago + pago).toFixed(2));
    mObj.totalDeve = Number((mObj.totalDeve + saldo).toFixed(2));

    if (pago > 0) {
      const infoMesPag = p.data_pagamento ? extrairChaveMes(p.data_pagamento) : infoMes;
      mObj._pagamentosParts.push({ valor: pago, infoMes: infoMesPag });
    }

    mesObj.totalConsumo = Number((mesObj.totalConsumo + devido).toFixed(2));
    mesObj.totalPago = Number((mesObj.totalPago + pago).toFixed(2));
    mesObj.totalDeve = Number((mesObj.totalDeve + saldo).toFixed(2));
  });

  // 2. Créditos / depósitos antecipados (valor_original entra no IN do mês em que foi depositado)
  const creditos = Array.isArray(state.creditos) ? state.creditos : [];
  creditos.forEach(c => {
    const mObj = garantirMembro_(c.id_usuario, c.nome_usuario || c.id_usuario, null);
    if (!mObj) return;
    const orig = parseValorMembro_(c.valor_original);
    const disp = parseValorMembro_(c.valor_disponivel);

    mObj.creditoOriginal = Number((mObj.creditoOriginal + orig).toFixed(2));
    mObj.creditoDisponivel = Number((mObj.creditoDisponivel + disp).toFixed(2));

    if (orig > 0) {
      const infoMesCred = extrairChaveMes(c.data_hora);
      const { cel, mesObj } = garantirCelulaMes_(mObj, infoMesCred);
      cel.deposito = Number((cel.deposito + orig).toFixed(2));
      mesObj.totalDepositoMes = Number((mesObj.totalDepositoMes + orig).toFixed(2));
    }
  });

  // 3. IN (pagamentos diretos) por mês — prioriza comprovantes reais (excluindo método CREDITO)
  const comprovantes = Array.isArray(state.comprovantes) ? state.comprovantes : [];
  const temComprovantesApi = comprovantes.length > 0;

  if (temComprovantesApi) {
    comprovantes.forEach(comp => {
      const metodo = String(comp.metodo || '').trim().toUpperCase();
      if (metodo === 'CREDITO') return; // Já contabilizado no mês do depósito original em state.creditos
      const val = parseValorMembro_(comp.valor_validado);
      if (val <= 0) return;

      const mObj = garantirMembro_(comp.id_usuario, comp.nome_usuario || comp.id_usuario, null);
      if (!mObj) return;

      const infoMesComp = extrairChaveMes(comp.data_hora);
      const { cel, mesObj } = garantirCelulaMes_(mObj, infoMesComp);
      cel.deposito = Number((cel.deposito + val).toFixed(2));
      mesObj.totalDepositoMes = Number((mesObj.totalDepositoMes + val).toFixed(2));
    });
  }

  // 4. Conciliação final por membro: garante que o IN mensal cubra ajustes manuais sem comprovante
  //    e calcula Total Depositado e Saldo Total (Depositado - Gasto)
  Object.values(membrosMap).forEach(m => {
    m.totalDepositado = Number((m.totalPago + m.creditoDisponivel).toFixed(2));
    m.saldoTotal = Number((m.totalDepositado - m.totalConsumo).toFixed(2));

    const somaInRegistrado = Number(
      Object.values(m.meses).reduce((acc, cel) => acc + (cel.deposito || 0), 0).toFixed(2)
    );
    let diferencaIn = Number((m.totalDepositado - somaInRegistrado).toFixed(2));

    if (diferencaIn > 0.009) {
      // Distribui a diferença (ex: pagamento direto antes do GAS v14 ou edição manual no admin) nos meses pagos
      for (let i = 0; i < m._pagamentosParts.length && diferencaIn > 0.009; i++) {
        const item = m._pagamentosParts[i];
        const parcela = Math.min(diferencaIn, item.valor);
        const { cel, mesObj } = garantirCelulaMes_(m, item.infoMes);
        cel.deposito = Number((cel.deposito + parcela).toFixed(2));
        mesObj.totalDepositoMes = Number((mesObj.totalDepositoMes + parcela).toFixed(2));
        diferencaIn = Number((diferencaIn - parcela).toFixed(2));
      }
      if (diferencaIn > 0.009) {
        const ultimoMesKey = Object.keys(mesesMap).sort().pop();
        const infoFallback = ultimoMesKey
          ? { key: ultimoMesKey, label: mesesMap[ultimoMesKey].label }
          : { key: '0000-00', label: 'Sem data' };
        const { cel, mesObj } = garantirCelulaMes_(m, infoFallback);
        cel.deposito = Number((cel.deposito + diferencaIn).toFixed(2));
        mesObj.totalDepositoMes = Number((mesObj.totalDepositoMes + diferencaIn).toFixed(2));
      }
    }
  });

  // Ordem cronológica crescente da esquerda para a direita (mês mais recente ao lado da coluna Total)
  const meses = Object.values(mesesMap).sort((a, b) => {
    if (a.key === '0000-00') return -1;
    if (b.key === '0000-00') return 1;
    return a.key.localeCompare(b.key);
  });

  const membros = Object.values(membrosMap).sort((a, b) =>
    (a.saldoTotal - b.saldoTotal) ||
    (b.totalConsumo - a.totalConsumo) ||
    String(a.nome).localeCompare(String(b.nome))
  );

  let geralConsumo = 0;
  let geralPago = 0;
  let geralDeve = 0;
  let geralCreditoDisp = 0;
  let geralDepositado = 0;
  membros.forEach(m => {
    geralConsumo = Number((geralConsumo + m.totalConsumo).toFixed(2));
    geralPago = Number((geralPago + m.totalPago).toFixed(2));
    geralDeve = Number((geralDeve + m.totalDeve).toFixed(2));
    geralCreditoDisp = Number((geralCreditoDisp + m.creditoDisponivel).toFixed(2));
    geralDepositado = Number((geralDepositado + m.totalDepositado).toFixed(2));
  });
  const geralSaldo = Number((geralDepositado - geralConsumo).toFixed(2));

  return { meses, membros, geralConsumo, geralPago, geralDeve, geralCreditoDisp, geralDepositado, geralSaldo };
}

// Mantido como no-op para compatibilidade com chamadas legadas
function popularFiltroMesesResumo() {}

function renderResumoDepositos_() {
  const card = document.getElementById('cardResumoDepositos');
  if (card) card.classList.add('hidden');
}

function renderResumoMensal() {
  const thead = document.getElementById('tabelaResumoHead');
  const tbody = document.getElementById('tabelaResumoBody');
  const tfoot = document.getElementById('tabelaResumoFoot');
  const kpiEl = document.getElementById('resumoKpiStrip');
  const periodoEl = document.getElementById('resumoPeriodoLabel');
  if (!tbody || !kpiEl) return;

  const {
    meses,
    membros,
    geralConsumo,
    geralDeve,
    geralCreditoDisp,
    geralDepositado,
    geralSaldo
  } = calcularDadosResumoPivot_();

  if (periodoEl) {
    const txtMeses = meses.length > 0 ? `${meses.length} mês${meses.length > 1 ? 'es' : ''}` : 'Sem meses';
    const txtMembros = `${membros.length} membro${membros.length === 1 ? '' : 's'}`;
    periodoEl.textContent = `${txtMeses} • ${txtMembros}`;
  }

  kpiEl.innerHTML = `
    <div class="kpi-box">
      <div class="kpi-label">Total Gasto</div>
      <div class="kpi-value" style="color:#f87171;">${formatBRL(geralConsumo)}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Total Depositado</div>
      <div class="kpi-value" style="color:#34d399;">${formatBRL(geralDepositado)}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Crédito em Caixa</div>
      <div class="kpi-value" style="color:#38bdf8;">${formatBRL(geralCreditoDisp)}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Em Aberto</div>
      <div class="kpi-value" style="color:${geralDeve > 0 ? '#f87171' : '#34d399'};">${formatBRL(geralDeve)}</div>
    </div>
  `;

  if (thead) {
    thead.innerHTML = `
      <tr>
        <th class="col-membro">Membro</th>
        ${meses.map(m => `<th title="${escapeHtml(m.label)}">${escapeHtml(m.shortLabel)}</th>`).join('')}
        <th class="col-total">Total</th>
      </tr>
    `;
  }

  if (membros.length === 0) {
    const colSpan = meses.length + 2;
    tbody.innerHTML = `<tr><td colspan="${colSpan}" class="muted" style="text-align:left;">Nenhum membro encontrado neste bolão.</td></tr>`;
    if (tfoot) tfoot.innerHTML = '';
    renderResumoDepositos_(geralDepositado, geralCreditoDisp);
    return;
  }

  tbody.innerHTML = membros.map(u => {
    const cotaTag = (u.cota_padrao !== null && !isNaN(u.cota_padrao))
      ? `<span class="pivot-cota-tag">(${String(u.cota_padrao).replace('.', ',')}c)</span>`
      : '';

    const celulasMes = meses.map(m => {
      const cel = u.meses[m.key] || { consumo: 0, deposito: 0 };
      const outVal = Number((cel.consumo || 0).toFixed(2));
      const inVal = Number((cel.deposito || 0).toFixed(2));
      return `
        <td class="pivot-flow-cell">
          <span class="pivot-line-out ${outVal <= 0 ? 'is-zero' : ''}">OUT - ${formatBRL(outVal)}</span>
          <span class="pivot-line-in ${inVal <= 0 ? 'is-zero' : ''}">IN - ${formatBRL(inVal)}</span>
        </td>
      `;
    }).join('');

    return `
      <tr>
        <td class="col-membro" title="${escapeHtml(u.nome)}"><strong>${escapeHtml(u.nome)}</strong>${cotaTag}</td>
        ${celulasMes}
        <td class="col-total">${formatarSaldoResumoHtml_(u.saldoTotal)}</td>
      </tr>
    `;
  }).join('');

  if (tfoot) {
    const footMeses = meses.map(m => {
      const outMes = Number((m.totalConsumo || 0).toFixed(2));
      const inMes = Number((m.totalDepositoMes || 0).toFixed(2));
      return `
        <td class="pivot-flow-cell">
          <span class="pivot-line-out ${outMes <= 0 ? 'is-zero' : ''}">OUT - ${formatBRL(outMes)}</span>
          <span class="pivot-line-in ${inMes <= 0 ? 'is-zero' : ''}">IN - ${formatBRL(inMes)}</span>
        </td>
      `;
    }).join('');

    tfoot.innerHTML = `
      <tr>
        <td class="col-membro">Total Geral</td>
        ${footMeses}
        <td class="col-total">${formatarSaldoResumoHtml_(geralSaldo)}</td>
      </tr>
    `;
  }

  renderResumoDepositos_(geralDepositado, geralCreditoDisp);

  // Posiciona a rolagem horizontal no final (meses mais recentes ao lado da coluna fixa Total)
  const scrollWrap = tbody.closest('.table-pivot-scroll');
  if (scrollWrap && scrollWrap.scrollWidth > scrollWrap.clientWidth) {
    setTimeout(() => { scrollWrap.scrollLeft = scrollWrap.scrollWidth; }, 20);
  }
}

function obterDevedoresAtuaisConsolidados() {
  if (Array.isArray(state.participacoes) && state.participacoes.length > 0) {
    const nomesPorUid = {};
    (state.usuarios || []).forEach(u => {
      const uid = String(u.id_usuario || '').trim();
      if (uid) nomesPorUid[uid] = u.nome || uid;
    });
    (state.devedoresAtuais || []).forEach(d => {
      const uid = String(d.id_usuario || '').trim();
      if (uid && !nomesPorUid[uid]) nomesPorUid[uid] = d.nome || uid;
    });

    const mapa = {};
    state.participacoes.forEach(p => {
      const uid = String(p.id_usuario || '').trim();
      if (!uid) return;
      const devido = parseValorMembro_(p.valor_devido);
      const pago = parseValorMembro_(p.valor_pago);
      const saldo = Math.max(0, Number((devido - pago).toFixed(2)));
      if (saldo <= 0) return;

      if (!mapa[uid]) {
        mapa[uid] = {
          id_usuario: uid,
          nome: nomesPorUid[uid] || p.nome_usuario || uid,
          divida_atual: 0,
          rodadas_pendentes: 0
        };
      }
      mapa[uid].divida_atual = Number((mapa[uid].divida_atual + saldo).toFixed(2));
      mapa[uid].rodadas_pendentes += 1;
    });

    const consolidados = Object.values(mapa).sort((a, b) => b.divida_atual - a.divida_atual);
    state.devedoresAtuais = consolidados;
    return consolidados;
  }

  return Array.isArray(state.devedoresAtuais) ? state.devedoresAtuais : [];
}

function obterRankingHistoricoConsolidado() {
  if (Array.isArray(state.participacoes) && state.participacoes.length > 0) {
    const nomesPorUid = {};
    (state.usuarios || []).forEach(u => {
      const uid = String(u.id_usuario || '').trim();
      if (uid) nomesPorUid[uid] = u.nome || uid;
    });
    (state.rankingHistorico || []).forEach(d => {
      const uid = String(d.id_usuario || '').trim();
      if (uid && !nomesPorUid[uid]) nomesPorUid[uid] = d.nome || uid;
    });

    const mapa = {};
    state.participacoes.forEach(p => {
      const uid = String(p.id_usuario || '').trim();
      if (!uid) return;
      const devido = parseValorMembro_(p.valor_devido);
      if (devido <= 0) return;

      if (!mapa[uid]) {
        mapa[uid] = {
          id_usuario: uid,
          nome: nomesPorUid[uid] || p.nome_usuario || uid,
          historico_dividas_geradas: 0
        };
      }
      mapa[uid].historico_dividas_geradas = Number((mapa[uid].historico_dividas_geradas + devido).toFixed(2));
    });

    const consolidados = Object.values(mapa).sort((a, b) => b.historico_dividas_geradas - a.historico_dividas_geradas);
    state.rankingHistorico = consolidados;
    return consolidados;
  }

  return Array.isArray(state.rankingHistorico) ? state.rankingHistorico : [];
}

function renderRankings() {
  const elAtual = document.getElementById('rankingAtual');
  const btnCobrar = document.getElementById('btnCobrarDevedoresPush');
  const btnRetro = document.getElementById('btnAbrirDebitoRetroativo');
  const fbCobrar = document.getElementById('feedbackCobrarDevedores');
  if (!elAtual) return;

  const devedores = obterDevedoresAtuaisConsolidados();
  const isAdmin = usuarioEhAdminNoBolao();
  const temDevedores = devedores.length > 0;

  if (btnRetro) btnRetro.classList.toggle('hidden', !isAdmin);
  if (btnCobrar) btnCobrar.classList.toggle('hidden', !(isAdmin && temDevedores));
  if (fbCobrar && !temDevedores) fbCobrar.innerHTML = '';

  if (!temDevedores) {
    elAtual.innerHTML = `<div class="alert alert-ok">Ninguém devendo! 🎉</div>`;
  } else {
    elAtual.innerHTML = devedores.map((d, i) => `
      <div class="list-item row-between">
        <div>
          <strong>#${i + 1} ${escapeHtml(d.nome)}</strong>
          <div class="muted">${d.rodadas_pendentes} pendência(s)</div>
        </div>
        <span class="badge badge-red">${formatBRL(d.divida_atual)}</span>
      </div>
    `).join('');
  }
}

async function enviarPushTodosDevedores() {
  if (!usuarioEhAdminNoBolao()) return;

  const devedores = obterDevedoresAtuaisConsolidados();
  const total = devedores.length;
  if (total === 0) {
    showMsg('feedbackCobrarDevedores', 'Não há participantes devendo neste bolão.', 'ok');
    return;
  }

  const bolao = obterBolaoAtivoLocal();
  const nomeBolao = (bolao && bolao.nome) || 'este bolão';
  if (!confirm(`Enviar notificação Push de cobrança para todos os ${total} devedor(es) de "${nomeBolao}"?`)) {
    return;
  }

  const btn = document.getElementById('btnCobrarDevedoresPush');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Enviando...';
  }
  const fb = document.getElementById('feedbackCobrarDevedores');
  if (fb) fb.innerHTML = '';

  try {
    const res = await apiPost({
      action: 'notificarDevedoresAgora',
      bolao_id: state.bolaoId
    });
    if (res.success) {
      showMsg('feedbackCobrarDevedores', `✅ ${escapeHtml(res.message || 'Notificações enviadas!')}`, 'ok');
    } else {
      showMsg('feedbackCobrarDevedores', `❌ ${escapeHtml(res.message || 'Não foi possível enviar as notificações.')}`, 'err');
    }
  } catch (err) {
    showMsg('feedbackCobrarDevedores', `Erro ao enviar notificações: ${escapeHtml(err.message || err)}`, 'err');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🔔 Cobrar Todos';
    }
  }
}

// =========================================================================
// ABA 4: PERFIL — BOLÕES QUE PARTICIPO + MINHA CONTA + PERFIL
// =========================================================================
function renderMeusBoloesPerfil() {
  const alvo = document.getElementById('listaMeusBoloesPerfil');
  if (!alvo) return;

  const lista = (state.boloes || []).filter(b =>
    String(b.status_membro || '').toUpperCase() !== 'REMOVIDO'
  );

  if (lista.length === 0) {
    alvo.innerHTML = '<div class="muted">Você ainda não participa de nenhum bolão.</div>';
    return;
  }

  alvo.innerHTML = lista.map(b => {
    const idEnc = encodeURIComponent(String(b.bolao_id || ''));
    const cor = normalizarHexCor6(b.cor_tema, '#10b981');
    const statusMembro = String(b.status_membro || '').toUpperCase();
    const statusBolao = String(b.status || 'ATIVO').toUpperCase();
    const isAtivo = String(b.bolao_id) === String(state.bolaoId);
    const tipoLabel = String(b.tipo || 'FREQUENTE').toUpperCase() === 'COMEMORATIVO' ? 'Comemorativo' : 'Frequente';
    const papelLabel = statusMembro === 'APROVADO'
      ? (String(b.papel || '').toLowerCase() === 'admin_bolao' ? 'Admin' : 'Membro')
      : (statusMembro === 'PENDENTE' ? 'Aguardando aprovação' : 'Sem acesso');

    let acaoHtml = '';
    if (statusMembro === 'APROVADO') {
      acaoHtml = isAtivo
        ? `<span class="badge badge-green">ATUAL</span>`
        : `<button type="button" class="btn-primary btn-sm" onclick="trocarBolaoAtivo('${idEnc}', true)">Abrir</button>`;
    } else if (statusMembro === 'PENDENTE') {
      acaoHtml = `<button type="button" class="btn-warning btn-sm" onclick="abrirPendenteDoCarrossel('${idEnc}')">Pendente</button>`;
    } else {
      acaoHtml = `<button type="button" class="btn-secondary btn-sm" onclick="abrirModalSolicitarBolao('${idEnc}')">🔒 Solicitar</button>`;
    }

    const badgeStatusBolao = statusBolao !== 'ATIVO'
      ? ` <span class="badge badge-blue">${escapeHtml(statusBolao)}</span>`
      : '';

    return `
      <div class="bolao-perfil-card ${isAtivo ? 'active' : ''}" style="--card-accent:${escapeHtml(cor)}">
        <div style="min-width:0; flex:1;">
          <strong>🍀 ${escapeHtml(b.nome)}</strong>${badgeStatusBolao}
          <div class="muted">${tipoLabel} • ${escapeHtml(papelLabel)}</div>
        </div>
        <div>${acaoHtml}</div>
      </div>
    `;
  }).join('');
}

function trocarFiltroMinhasTransferencias(filtro, btnEl) {
  state.filtroMinhasTransferencias = filtro;
  document.querySelectorAll('#cardMinhasTransferencias .pill-btn').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  renderMinhasTransferencias();
}

function renderMinhasTransferencias() {
  const kpiEl = document.getElementById('meuResumoFinanceiro');
  const tbody = document.getElementById('tabelaMinhasTransferenciasBody');
  const statusBadge = document.getElementById('meuStatusGeralBadge');
  if (!kpiEl || !tbody || !state.user) return;

  const meuUid = String(state.user.id_usuario || '').trim();
  const todasMinhas = state.participacoes.filter(p => String(p.id_usuario || '').trim() === meuUid);

  let totalDevido = 0, totalPago = 0, totalSaldo = 0, totalDocs = 0;

  todasMinhas.forEach(p => {
    const dev = parseValorMembro_(p.valor_devido);
    const pag = parseValorMembro_(p.valor_pago);
    const sal = Math.max(0, Number((dev - pag).toFixed(2)));
    totalDevido += dev;
    totalPago += pag;
    totalSaldo += sal;
    if (Array.isArray(p.links_comprovantes)) totalDocs += p.links_comprovantes.length;
  });

  if (totalSaldo <= 0) {
    statusBadge.className = 'badge badge-green';
    statusBadge.textContent = 'EM DIA';
  } else if (totalPago > 0) {
    statusBadge.className = 'badge badge-amber';
    statusBadge.textContent = 'PARCIAL';
  } else {
    statusBadge.className = 'badge badge-red';
    statusBadge.textContent = 'PENDENTE';
  }

  kpiEl.innerHTML = `
    <div class="kpi-box">
      <div class="kpi-label">Total Cotas</div>
      <div class="kpi-value">${formatBRL(totalDevido)}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Total Pago</div>
      <div class="kpi-value" style="color:#34d399;">${formatBRL(totalPago)}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Saldo Devedor</div>
      <div class="kpi-value" style="color:${totalSaldo > 0 ? '#f87171' : '#34d399'};">${formatBRL(totalSaldo)}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Crédito</div>
      <div class="kpi-value" style="color:#34d399;">${formatBRL(state.meuCreditoDisponivel || 0)}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">Comprovantes</div>
      <div class="kpi-value">${totalDocs}</div>
    </div>
  `;

  const filtradas = todasMinhas.filter(p => {
    const dev = parseValorMembro_(p.valor_devido);
    const pag = parseValorMembro_(p.valor_pago);
    const sal = Math.max(0, Number((dev - pag).toFixed(2)));
    if (state.filtroMinhasTransferencias === 'pagas') return pag > 0;
    if (state.filtroMinhasTransferencias === 'pendentes') return sal > 0;
    return true;
  });

  if (filtradas.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="muted">Nenhuma transferência encontrada.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtradas.map(p => {
    const rodada = state.rodadas.find(r => r.id_rodada === p.id_rodada);
    const dev = parseValorMembro_(p.valor_devido);
    const pag = parseValorMembro_(p.valor_pago);
    const sal = Math.max(0, Number((dev - pag).toFixed(2)));

    const badge = sal <= 0
      ? `<span class="badge badge-green">PAGO</span>`
      : (pag > 0 ? `<span class="badge badge-amber">PARCIAL</span>` : `<span class="badge badge-red">PENDENTE</span>`);

    const links = Array.isArray(p.links_comprovantes) ? p.links_comprovantes : [];
    const docsHtml = links.length > 0
      ? links.map(url => `<a href="${url}" target="_blank" rel="noopener noreferrer" title="Ver comprovante" class="doc-link">📄</a>`).join('')
      : (sal > 0
          ? `<button class="btn-primary btn-sm" onclick="irParaPagarParticipacao('${p.id_participacao}')">Pagar</button>`
          : `<span class="muted">-</span>`);

    const ehRetro = typeof ehParticipacaoDebitoRetroativo_ === 'function' && ehParticipacaoDebitoRetroativo_(p);
    const infoRetro = ehRetro && typeof parsearInfoDebitoRetroativo_ === 'function'
      ? parsearInfoDebitoRetroativo_(p)
      : null;
    const dataExibBruta = p.data_pagamento || (infoRetro && infoRetro.data) || (rodada ? (rodada.data_bilhete || rodada.data_criacao) : '');
    const dataExib = fmtDataMembro_(dataExibBruta, '-');
    const tituloRodada = ehRetro
      ? `<span class="badge-retro">Retroativo</span> ${escapeHtml((infoRetro && infoRetro.descricao) || 'Débito retroativo')}`
      : (rodada
          ? escapeHtml(typeof obterTituloPadraoRodada_ === 'function' ? obterTituloPadraoRodada_(rodada) : rodada.descricao)
          : (String(p.id_rodada || '').startsWith('COTA_FIXA_')
              ? escapeHtml(`Cota Fixa (${String(p.fracao_cota || 1).replace('.', ',')} cota${Number(p.fracao_cota) === 1 ? '' : 's'})`)
              : escapeHtml(p.id_rodada)));

    return `
      <tr>
        <td><strong>${tituloRodada}</strong></td>
        <td class="muted">${escapeHtml(dataExib)}</td>
        <td>${formatBRL(dev)}</td>
        <td style="color:#34d399;">${formatBRL(pag)}</td>
        <td style="color:${sal > 0 ? '#f87171' : '#34d399'}; font-weight:700;">${formatBRL(sal)}</td>
        <td>${badge}</td>
        <td>${docsHtml}</td>
      </tr>
    `;
  }).join('');
}

function renderCadastroUsuarios() {
  const sel = document.getElementById('cadSelectUsuario');
  if (!sel || !state.user) return;
  const isAdmin = usuarioEhAdminNoBolao();

  let options = state.usuarios.map(u =>
    `<option value="${u.id_usuario}">${escapeHtml(u.nome)} (${u.id_usuario})</option>`
  ).join('');

  if (isAdmin) {
    options = `<option value="__NOVO__">+ Novo Usuário</option>` + options;
  }

  sel.innerHTML = options;
  sel.value = state.user.id_usuario;
  aoTrocarUsuarioCadastro();
}

function aoTrocarUsuarioCadastro() {
  const selVal = document.getElementById('cadSelectUsuario').value;
  const isAdmin = usuarioEhAdminNoBolao();
  const ehNovo = selVal === '__NOVO__';

  document.getElementById('camposCredenciaisAdmin').classList.toggle('hidden', !isAdmin);
  document.getElementById('cadNome').disabled = !isAdmin && !ehNovo;

  if (ehNovo) {
    document.getElementById('cadNome').value = '';
    document.getElementById('cadNomeComprovante').value = '';
    document.getElementById('cadTelefone').value = '';
    document.getElementById('cadSenha').value = '';
  } else {
    const u = state.usuarios.find(x => x.id_usuario === selVal);
    if (u) {
      document.getElementById('cadNome').value = u.nome || '';
      document.getElementById('cadNomeComprovante').value = u.nome_comprovante || u.nome || '';
      document.getElementById('cadTelefone').value = '';
      document.getElementById('cadSenha').value = '';
    }
  }
  document.getElementById('cadFeedback').innerHTML = '';
  atualizarSugestaoCadastro();
}

function atualizarSugestaoCadastro() {
  const nome = document.getElementById('cadNome').value.trim();
  const nomeComp = document.getElementById('cadNomeComprovante').value.trim();
  const box = document.getElementById('boxSugestaoCadastro');

  if (!nome) {
    box.classList.add('hidden');
    state.sugestaoCadastroAtual = '';
    return;
  }

  const sugerido = normalizarTexto(nome);
  const sim = calcularSimilaridade(nome, nomeComp || nome);
  state.sugestaoCadastroAtual = sugerido;

  box.classList.remove('hidden');
  box.innerHTML = `✨ <code>${escapeHtml(sugerido)}</code> • Similaridade: <strong>${Math.round(sim * 100)}%</strong>`;
}

function aplicarSugestaoCadastro() {
  if (!state.sugestaoCadastroAtual) return;
  document.getElementById('cadNomeComprovante').value = state.sugestaoCadastroAtual;
  atualizarSugestaoCadastro();
}

async function salvarUsuarioCadastro() {
  const selVal = document.getElementById('cadSelectUsuario').value;
  const ehNovo = selVal === '__NOVO__';
  const nome = document.getElementById('cadNome').value.trim();
  const nomeComprovante = document.getElementById('cadNomeComprovante').value.trim();
  const telefone = document.getElementById('cadTelefone').value.trim();
  const senha = document.getElementById('cadSenha').value.trim();

  if (ehNovo && (!nome || !telefone || !senha)) {
    showMsg('cadFeedback', 'Preencha nome, telefone e senha.', 'err');
    return;
  }

  try {
    const res = await apiPost({
      action: 'cadastrarUsuario',
      atorId: state.user.id_usuario,
      idUsuarioAlvo: ehNovo ? '' : selVal,
      nome,
      nomeComprovante: nomeComprovante || normalizarTexto(nome),
      telefone,
      senha
    });
    showMsg('cadFeedback', res.message, res.success ? 'ok' : 'err');
    if (res.success) await carregarDashboard();
  } catch (err) {
    showMsg('cadFeedback', err.message, 'err');
  }
}


// =========================================================================
// EXPORTAR / COMPARTILHAR TABELA DO RESUMO (PNG OU PDF PARA WHATSAPP)
// 100% LOCAL VIA HTML5 CANVAS + PDF BINÁRIO NATIVO (SEM CDNs EXTERNAS)
// =========================================================================
function abrirModalExportarResumo() {
  const modal = document.getElementById('exportarResumoModal');
  if (!modal) return;
  const fb = document.getElementById('exportarResumoFeedback');
  if (fb) fb.innerHTML = '';
  document.getElementById('exportarResumoWaWrap')?.classList.add('hidden');

  const btnPng = document.getElementById('btnExportarResumoPng');
  const btnPdf = document.getElementById('btnExportarResumoPdf');
  if (btnPng) btnPng.disabled = false;
  if (btnPdf) btnPdf.disabled = false;

  modal.classList.remove('hidden');
}

function fecharModalExportarResumo() {
  document.getElementById('exportarResumoModal')?.classList.add('hidden');
}

window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    fecharModalExportarResumo();
  }
});

function formatarSaldoTextoPlano_(saldoNum) {
  const val = Number((Number(saldoNum) || 0).toFixed(2));
  if (val > 0) return '+' + formatBRL(val);
  if (val < 0) return '-' + formatBRL(Math.abs(val));
  return formatBRL(0);
}

function arredondarRetanguloCanvas_(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function truncarTextoCanvas_(ctx, texto, maxLargura) {
  const s = String(texto || '');
  if (ctx.measureText(s).width <= maxLargura) return s;
  let out = s;
  while (out.length > 1 && ctx.measureText(out + '…').width > maxLargura) {
    out = out.slice(0, -1);
  }
  return out + '…';
}

function gerarCanvasResumoTabela_() {
  const dados = calcularDadosResumoPivot_();
  const {
    meses,
    membros,
    geralConsumo,
    geralDeve,
    geralCreditoDisp,
    geralDepositado,
    geralSaldo
  } = dados;

  const bolao = typeof obterBolaoAtivoLocal === 'function' ? obterBolaoAtivoLocal() : null;
  const nomeBolao = (bolao && bolao.nome) ? String(bolao.nome) : 'Bolão do Ameba';
  const corTema = typeof normalizarHexCor6 === 'function'
    ? normalizarHexCor6(bolao && bolao.cor_tema, '#10b981')
    : '#10b981';

  const agora = new Date();
  const dataGeracao = fmtDataMembro_(agora, agora.toLocaleDateString('pt-BR'));

  const pad = 28;
  const colMembroW = 195;
  const colMesW = 136;
  const colTotalW = 132;

  const larguraTabelaNatural = colMembroW + (meses.length * colMesW) + colTotalW;
  const contentW = Math.max(760, larguraTabelaNatural);
  const extraW = contentW - larguraTabelaNatural;
  const colMembroFinalW = colMembroW + extraW;

  const headerH = 74;
  const kpiH = 72;
  const gapAfterHeader = 16;
  const gapAfterKpi = 18;
  const theadH = 44;
  const rowH = 54;
  const footH = 56;
  const footerNoteH = 30;

  const linhasQtd = Math.max(1, membros.length);
  const tableH = theadH + (linhasQtd * rowH) + (membros.length > 0 ? footH : 0);

  const logicalW = contentW + (pad * 2);
  const logicalH = pad + headerH + gapAfterHeader + kpiH + gapAfterKpi + tableH + footerNoteH + pad;

  // Respeita limite seguro de área de canvas no iOS Safari (~12M px) mantendo 2x retina sempre que possível
  const maxPixels = 12000000;
  const scale = Math.min(2, Math.max(1, Math.sqrt(maxPixels / (logicalW * logicalH))));

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(logicalW * scale);
  canvas.height = Math.round(logicalH * scale);

  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  const fontBase = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';

  // Fundo principal
  ctx.fillStyle = '#0b1320';
  ctx.fillRect(0, 0, logicalW, logicalH);

  // Card principal arredondado com borda lateral na cor do bolão
  const cardX = pad - 10;
  const cardY = pad - 10;
  const cardW = logicalW - (pad - 10) * 2;
  const cardH = logicalH - (pad - 10) * 2;

  arredondarRetanguloCanvas_(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fillStyle = '#131e31';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#263859';
  ctx.stroke();

  // Faixa de destaque esquerda na cor do bolão
  ctx.save();
  arredondarRetanguloCanvas_(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.clip();
  ctx.fillStyle = corTema;
  ctx.fillRect(cardX, cardY, 6, cardH);
  ctx.restore();

  // Cabeçalho do relatório
  let cursorY = pad + 4;
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '800 22px ' + fontBase;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(truncarTextoCanvas_(ctx, 'Resumo — ' + nomeBolao, contentW - 140), pad + 6, cursorY);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 13px ' + fontBase;
  const subResumo = `${meses.length} mês${meses.length === 1 ? '' : 'es'} • ${membros.length} membro${membros.length === 1 ? '' : 's'} • Atualizado em ${dataGeracao}`;
  ctx.fillText(subResumo, pad + 6, cursorY + 32);

  // Legenda rápida no canto superior direito
  ctx.textAlign = 'right';
  ctx.font = '700 12px ' + fontBase;
  ctx.fillStyle = '#f87171';
  ctx.fillText('OUT = Gasto em jogos', pad + contentW - 4, cursorY + 6);
  ctx.fillStyle = '#34d399';
  ctx.fillText('IN = Depósito realizado', pad + contentW - 4, cursorY + 26);

  // 4 KPI Boxes
  cursorY = pad + headerH + gapAfterHeader;
  const kpiGap = 12;
  const kpiBoxW = (contentW - (kpiGap * 3)) / 4;
  const kpis = [
    { label: 'TOTAL GASTO', value: formatBRL(geralConsumo), color: '#f87171' },
    { label: 'TOTAL DEPOSITADO', value: formatBRL(geralDepositado), color: '#34d399' },
    { label: 'CRÉDITO EM CAIXA', value: formatBRL(geralCreditoDisp), color: '#38bdf8' },
    { label: 'EM ABERTO', value: formatBRL(geralDeve), color: geralDeve > 0 ? '#f87171' : '#34d399' }
  ];

  kpis.forEach((k, idx) => {
    const bx = pad + idx * (kpiBoxW + kpiGap);
    arredondarRetanguloCanvas_(ctx, bx, cursorY, kpiBoxW, kpiH, 10);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#263859';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 11px ' + fontBase;
    ctx.fillText(k.label, bx + 12, cursorY + 12);

    ctx.fillStyle = k.color;
    ctx.font = '800 18px ' + fontBase;
    ctx.fillText(k.value, bx + 12, cursorY + 34);
  });

  // Container da Tabela
  const tblX = pad;
  const tblY = cursorY + kpiH + gapAfterKpi;

  ctx.save();
  arredondarRetanguloCanvas_(ctx, tblX, tblY, contentW, tableH, 10);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.clip();

  // Cabeçalho da Tabela (THEAD)
  ctx.fillStyle = '#15253d';
  ctx.fillRect(tblX, tblY, contentW, theadH);

  ctx.textBaseline = 'middle';
  ctx.font = '800 12px ' + fontBase;
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'left';
  ctx.fillText('MEMBRO', tblX + 14, tblY + theadH / 2);

  let colX = tblX + colMembroFinalW;
  ctx.textAlign = 'right';
  meses.forEach(m => {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(String(m.shortLabel || m.label || '').toUpperCase(), colX + colMesW - 12, tblY + theadH / 2);
    colX += colMesW;
  });

  // Fundo especial da coluna Total no cabeçalho
  ctx.fillStyle = '#172a45';
  ctx.fillRect(colX, tblY, colTotalW, theadH);
  ctx.fillStyle = '#34d399';
  ctx.fillText('TOTAL', colX + colTotalW - 14, tblY + theadH / 2);

  // Linha abaixo do cabeçalho
  ctx.strokeStyle = '#263859';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(tblX, tblY + theadH);
  ctx.lineTo(tblX + contentW, tblY + theadH);
  ctx.stroke();

  // Corpo da Tabela (TBODY)
  let rowY = tblY + theadH;
  if (membros.length === 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 14px ' + fontBase;
    ctx.textAlign = 'left';
    ctx.fillText('Nenhum membro encontrado neste bolão.', tblX + 14, rowY + rowH / 2);
    rowY += rowH;
  } else {
    membros.forEach((u, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? '#0f172a' : '#131f33';
      ctx.fillRect(tblX, rowY, contentW, rowH);

      // Fundo destacado na coluna Total
      const totalColX = tblX + colMembroFinalW + (meses.length * colMesW);
      ctx.fillStyle = idx % 2 === 0 ? '#111c30' : '#152238';
      ctx.fillRect(totalColX, rowY, colTotalW, rowH);

      // Coluna Membro
      const cotaSuffix = (u.cota_padrao !== null && !isNaN(u.cota_padrao))
        ? ` (${String(u.cota_padrao).replace('.', ',')}c)`
        : '';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = '700 14px ' + fontBase;
      ctx.fillStyle = '#f1f5f9';
      ctx.fillText(truncarTextoCanvas_(ctx, String(u.nome || '') + cotaSuffix, colMembroFinalW - 22), tblX + 14, rowY + rowH / 2);

      // Colunas dos Meses (OUT vermelho em cima / IN verde embaixo)
      let cx = tblX + colMembroFinalW;
      ctx.textAlign = 'right';
      meses.forEach(m => {
        const cel = u.meses[m.key] || { consumo: 0, deposito: 0 };
        const outVal = Number((cel.consumo || 0).toFixed(2));
        const inVal = Number((cel.deposito || 0).toFixed(2));

        ctx.font = (outVal > 0 ? '700' : '600') + ' 12.5px ' + fontBase;
        ctx.fillStyle = outVal > 0 ? '#f87171' : '#64748b';
        ctx.fillText('OUT - ' + formatBRL(outVal), cx + colMesW - 12, rowY + 17);

        // Separador sutil entre OUT e IN
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx + 12, rowY + rowH / 2);
        ctx.lineTo(cx + colMesW - 12, rowY + rowH / 2);
        ctx.stroke();

        ctx.font = (inVal > 0 ? '700' : '600') + ' 12.5px ' + fontBase;
        ctx.fillStyle = inVal > 0 ? '#34d399' : '#64748b';
        ctx.fillText('IN - ' + formatBRL(inVal), cx + colMesW - 12, rowY + 38);

        cx += colMesW;
      });

      // Coluna Total (Saldo Total)
      const saldo = Number((u.saldoTotal || 0).toFixed(2));
      ctx.font = '800 14px ' + fontBase;
      ctx.fillStyle = saldo > 0 ? '#34d399' : (saldo < 0 ? '#f87171' : '#94a3b8');
      ctx.fillText(formatarSaldoTextoPlano_(saldo), totalColX + colTotalW - 14, rowY + rowH / 2);

      // Borda inferior da linha
      ctx.strokeStyle = '#223352';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tblX, rowY + rowH);
      ctx.lineTo(tblX + contentW, rowY + rowH);
      ctx.stroke();

      rowY += rowH;
    });

    // Rodapé da Tabela (Total Geral)
    ctx.fillStyle = '#142238';
    ctx.fillRect(tblX, rowY, contentW, footH);

    const totalColX = tblX + colMembroFinalW + (meses.length * colMesW);
    ctx.fillStyle = '#162942';
    ctx.fillRect(totalColX, rowY, colTotalW, footH);

    // Linha superior destacada no Total Geral
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tblX, rowY + 1);
    ctx.lineTo(tblX + contentW, rowY + 1);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '800 14px ' + fontBase;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('Total Geral', tblX + 14, rowY + footH / 2);

    let fcx = tblX + colMembroFinalW;
    ctx.textAlign = 'right';
    meses.forEach(m => {
      const outMes = Number((m.totalConsumo || 0).toFixed(2));
      const inMes = Number((m.totalDepositoMes || 0).toFixed(2));

      ctx.font = '800 12.5px ' + fontBase;
      ctx.fillStyle = outMes > 0 ? '#f87171' : '#64748b';
      ctx.fillText('OUT - ' + formatBRL(outMes), fcx + colMesW - 12, rowY + 18);

      ctx.fillStyle = inMes > 0 ? '#34d399' : '#64748b';
      ctx.fillText('IN - ' + formatBRL(inMes), fcx + colMesW - 12, rowY + 39);

      fcx += colMesW;
    });

    ctx.font = '800 14.5px ' + fontBase;
    ctx.fillStyle = geralSaldo > 0 ? '#34d399' : (geralSaldo < 0 ? '#f87171' : '#94a3b8');
    ctx.fillText(formatarSaldoTextoPlano_(geralSaldo), totalColX + colTotalW - 14, rowY + footH / 2);
  }

  // Divisórias verticais (Membro | Meses | Total)
  ctx.strokeStyle = '#263859';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(tblX + colMembroFinalW, tblY);
  ctx.lineTo(tblX + colMembroFinalW, tblY + tableH);
  ctx.stroke();

  const linhaTotalX = tblX + colMembroFinalW + (meses.length * colMesW);
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(linhaTotalX, tblY);
  ctx.lineTo(linhaTotalX, tblY + tableH);
  ctx.stroke();

  ctx.restore();

  // Borda externa da tabela
  arredondarRetanguloCanvas_(ctx, tblX, tblY, contentW, tableH, 10);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#263859';
  ctx.stroke();

  // Rodapé discreto
  ctx.fillStyle = '#64748b';
  ctx.font = '600 11px ' + fontBase;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('Portal Bolão do Ameba • Resumo Financeiro', tblX + contentW - 2, logicalH - pad + 4);

  return { canvas, nomeBolao, dados, dataGeracao };
}

function gerarPdfBlobDeCanvas_(canvas) {
  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.94);
  const base64 = jpegDataUrl.split(',')[1];
  const binStr = atob(base64);
  const imgBytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    imgBytes[i] = binStr.charCodeAt(i);
  }

  const imgW = canvas.width;
  const imgH = canvas.height;

  // Página ajustada à proporção da tabela (paisagem ou retrato) sem nunca cortar colunas
  const margin = 24;
  const targetPageW = imgW >= imgH ? 842 : 595;
  const drawW = targetPageW - (margin * 2);
  const drawH = (imgH / imgW) * drawW;
  const pageW = targetPageW;
  const pageH = Math.max(260, drawH + (margin * 2));

  const enc = str => {
    const out = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xff;
    return out;
  };

  const chunks = [];
  let offset = 0;
  const offsets = [0];

  const pushBytes = arr => {
    chunks.push(arr);
    offset += arr.length;
  };
  const pushStr = s => pushBytes(enc(s));

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // Obj 1: Catalog
  offsets.push(offset);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Obj 2: Pages
  offsets.push(offset);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // Obj 3: Page
  offsets.push(offset);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] ` +
    `/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // Obj 4: Image XObject (JPEG / DCTDecode)
  offsets.push(offset);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} ` +
    `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`
  );
  pushBytes(imgBytes);
  pushStr('\nendstream\nendobj\n');

  // Obj 5: Page Content Stream
  const contentStream = `q\n${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${margin.toFixed(2)} ${margin.toFixed(2)} cm\n/Im0 Do\nQ\n`;
  offsets.push(offset);
  pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  // Xref
  const xrefOffset = offset;
  pushStr(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i++) {
    pushStr(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
  }

  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const pdfBytes = new Uint8Array(totalLen);
  let pos = 0;
  chunks.forEach(c => {
    pdfBytes.set(c, pos);
    pos += c.length;
  });

  return new Blob([pdfBytes], { type: 'application/pdf' });
}

function canvasParaPngBlob_(canvas) {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error('Falha ao gerar imagem PNG.'));
      }, 'image/png');
    } else {
      try {
        const dataUrl = canvas.toDataURL('image/png');
        const bin = atob(dataUrl.split(',')[1]);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        resolve(new Blob([arr], { type: 'image/png' }));
      } catch (err) {
        reject(err);
      }
    }
  });
}

function montarTextoResumoWhatsApp_(nomeBolao, dados) {
  const linhas = [
    `📊 *Resumo — ${nomeBolao}*`,
    `• Total Gasto: ${formatBRL(dados.geralConsumo)}`,
    `• Total Depositado: ${formatBRL(dados.geralDepositado)}`,
    `• Crédito em Caixa: ${formatBRL(dados.geralCreditoDisp)}`,
    `• Em Aberto: ${formatBRL(dados.geralDeve)}`,
    ''
  ];

  (dados.membros || []).forEach(m => {
    const saldoTxt = formatarSaldoTextoPlano_(m.saldoTotal);
    const icone = m.saldoTotal < 0 ? '🔴' : (m.saldoTotal > 0 ? '🟢' : '⚪');
    linhas.push(`${icone} *${m.nome}*: ${saldoTxt}`);
  });

  return linhas.join('\n');
}

function abrirWhatsAppResumoTexto() {
  const bolao = typeof obterBolaoAtivoLocal === 'function' ? obterBolaoAtivoLocal() : null;
  const nomeBolao = (bolao && bolao.nome) ? String(bolao.nome) : 'Bolão do Ameba';
  const dados = calcularDadosResumoPivot_();
  const texto = montarTextoResumoWhatsApp_(nomeBolao, dados);
  window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener');
}

function dispararDownloadBlob_(blob, nomeArquivo) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1500);
}

async function exportarResumoTabela(formato) {
  const fmt = formato === 'pdf' ? 'pdf' : 'png';
  const btnPng = document.getElementById('btnExportarResumoPng');
  const btnPdf = document.getElementById('btnExportarResumoPdf');
  const waWrap = document.getElementById('exportarResumoWaWrap');

  if (btnPng) btnPng.disabled = true;
  if (btnPdf) btnPdf.disabled = true;
  if (waWrap) waWrap.classList.add('hidden');

  showMsg('exportarResumoFeedback', `Gerando ${fmt.toUpperCase()} do Resumo...`, 'warn');

  try {
    const { canvas, nomeBolao, dados } = gerarCanvasResumoTabela_();
    const slugBolao = String(nomeBolao || 'bolao')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'bolao';

    const hoje = new Date();
    const dataArq = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
    const ext = fmt === 'pdf' ? 'pdf' : 'png';
    const mime = fmt === 'pdf' ? 'application/pdf' : 'image/png';
    const nomeArquivo = `resumo_${slugBolao}_${dataArq}.${ext}`;

    const blob = fmt === 'pdf'
      ? gerarPdfBlobDeCanvas_(canvas)
      : await canvasParaPngBlob_(canvas);

    const textoShare = `📊 Resumo — ${nomeBolao} (Gasto: ${formatBRL(dados.geralConsumo)} | Depositado: ${formatBRL(dados.geralDepositado)} | Em aberto: ${formatBRL(dados.geralDeve)})`;

    // No celular (iOS Safari / Android Chrome), abre o menu nativo já com o arquivo anexado para escolher o WhatsApp
    let compartilhouNativo = false;
    if (typeof File === 'function' && navigator.share) {
      const arquivo = new File([blob], nomeArquivo, { type: mime });
      const podeArquivos = typeof navigator.canShare === 'function'
        ? navigator.canShare({ files: [arquivo] })
        : false;

      if (podeArquivos) {
        try {
          await navigator.share({
            files: [arquivo],
            title: `Resumo — ${nomeBolao}`,
            text: textoShare
          });
          compartilhouNativo = true;
          showMsg('exportarResumoFeedback', `✅ ${ext.toUpperCase()} pronto e enviado para compartilhamento!`, 'ok');
        } catch (shareErr) {
          if (shareErr && shareErr.name === 'AbortError') {
            document.getElementById('exportarResumoFeedback').innerHTML = '';
            return;
          }
          // Se o navegador recusou o share nativo, cai para o download automático abaixo
        }
      }
    }

    if (!compartilhouNativo) {
      dispararDownloadBlob_(blob, nomeArquivo);
      showMsg(
        'exportarResumoFeedback',
        `✅ <strong>${escapeHtml(nomeArquivo)}</strong> baixado! Agora é só anexar o arquivo no WhatsApp (ou toque abaixo para abrir o WhatsApp com o texto resumo).`,
        'ok'
      );
      if (waWrap) waWrap.classList.remove('hidden');
    }
  } catch (err) {
    showMsg('exportarResumoFeedback', 'Erro ao gerar arquivo: ' + escapeHtml(err && err.message ? err.message : String(err)), 'err');
  } finally {
    if (btnPng) btnPng.disabled = false;
    if (btnPdf) btnPdf.disabled = false;
  }
}
